/* Mesh loading for every Unreal generation, without dependencies.
 *   .json  UT99 LodMesh vertex frames
 *   .bvm   Unreal (1998) vertex-morph frames
 *   .bsk   skeletal meshes (UT2003, UT2004, UT3 in parts, UT4)
 *   .banim shared animation banks
 * loadMesh() returns one shape for all of them, frame() gives positions and normals.
 */

function mat4Identity() {
  return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
}
function mat4Mul(a, b, out) {
  out = out || new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    out[c * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}
function mat4FromQuatTrans(qx, qy, qz, qw, tx, ty, tz, out) {
  out = out || new Float32Array(16);
  const l = Math.hypot(qx, qy, qz, qw) || 1;
  qx /= l; qy /= l; qz /= l; qw /= l;
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
  const xx = qx * x2, xy = qx * y2, xz = qx * z2;
  const yy = qy * y2, yz = qy * z2, zz = qz * z2;
  const wx = qw * x2, wy = qw * y2, wz = qw * z2;
  out[0] = 1 - (yy + zz); out[1] = xy + wz;       out[2]  = xz - wy;       out[3]  = 0;
  out[4] = xy - wz;       out[5] = 1 - (xx + zz); out[6]  = yz + wx;       out[7]  = 0;
  out[8] = xz + wy;       out[9] = yz - wx;       out[10] = 1 - (xx + yy); out[11] = 0;
  out[12] = tx;           out[13] = ty;           out[14] = tz;            out[15] = 1;
  return out;
}
function mat4InvertRigid(m, out) {
  // Rigid transform (orthonormal rotation + translation)
  out = out || new Float32Array(16);
  const r00 = m[0], r01 = m[4], r02 = m[8];
  const r10 = m[1], r11 = m[5], r12 = m[9];
  const r20 = m[2], r21 = m[6], r22 = m[10];
  const tx = m[12], ty = m[13], tz = m[14];
  out[0] = r00; out[1] = r01; out[2] = r02; out[3] = 0;
  out[4] = r10; out[5] = r11; out[6] = r12; out[7] = 0;
  out[8] = r20; out[9] = r21; out[10] = r22; out[11] = 0;
  out[12] = -(r00 * tx + r10 * ty + r20 * tz);
  out[13] = -(r01 * tx + r11 * ty + r21 * tz);
  out[14] = -(r02 * tx + r12 * ty + r22 * tz);
  out[15] = 1;
  return out;
}
function mat4Perspective(fovyRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovyRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, (2 * far * near) * nf, 0,
  ]);
}
function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let rl = 1 / (Math.hypot(zx, zy, zz) || 1);
  zx *= rl; zy *= rl; zz *= rl;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  rl = 1 / (Math.hypot(xx, xy, xz) || 1);
  xx *= rl; xy *= rl; xz *= rl;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}
function buildWireIndices(idx) {
  // Cap edge deduplication cleanly; if mesh is large (>40k tris), sample edges directly
  const seen = new Set();
  const out = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a0 = idx[i], a1 = idx[i + 1], a2 = idx[i + 2];
    const edges = [[a0, a1], [a1, a2], [a2, a0]];
    for (let e = 0; e < 3; e++) {
      const a = edges[e][0], b = edges[e][1];
      const key = a < b ? (a * 65536 + b) : (b * 65536 + a);
      if (!seen.has(key)) {
        seen.add(key);
        out.push(a, b);
      }
    }
  }
  return idx instanceof Uint32Array ? new Uint32Array(out) : new Uint16Array(out);
}

const td = new TextDecoder('utf-8');
const align4 = (n) => (n + 3) & ~3;

function parseBVM(buf) {
  const dv = new DataView(buf);
  const magic = td.decode(new Uint8Array(buf, 0, 4));
  if (magic !== 'BVM1') throw new Error('Invalid BVM magic: ' + magic);
  const hdrLen = dv.getUint32(4, true);
  const hdr = JSON.parse(td.decode(new Uint8Array(buf, 8, hdrLen)));
  let off = align4(8 + hdrLen);

  const vCount = hdr.vCount;
  const fCount = hdr.fCount;
  const frameCount = hdr.frameCount;

  let idx;
  if (hdr.idx32) {
    idx = new Uint32Array(buf, off, fCount * 3);
    off = align4(off + fCount * 3 * 4);
  } else {
    idx = new Uint16Array(buf, off, fCount * 3);
    off = align4(off + fCount * 3 * 2);
  }
  const uvU16 = new Uint16Array(buf, off, vCount * 2);
  off = align4(off + vCount * 2 * 2);
  const uv = new Float32Array(vCount * 2);
  for (let i = 0; i < uv.length; i++) uv[i] = uvU16[i] / 65535.0;

  const slotU8 = new Uint8Array(buf, off, vCount);
  off = align4(off + vCount);
  const slot = new Float32Array(vCount);
  for (let i = 0; i < vCount; i++) slot[i] = slotU8[i];

  const framesI16 = new Int16Array(buf, off, frameCount * vCount * 3);

  return {
    kind: 'bvm',
    mesh: hdr.mesh,
    vCount,
    fCount,
    frameCount,
    height: hdr.height || 1.56,
    radius: hdr.radius || 0.45,
    posScale: hdr.posScale || 0.001,
    posOffset: hdr.posOffset || [0, 0, 0],
    collision: hdr.collision || null,
    faceSlot: hdr.faceSlot ?? -1,
    seqs: hdr.seqs || [],
    _idx: idx,
    _wireIdx: buildWireIndices(idx),
    _uv: uv,
    _slot: slot,
    _framesI16: framesI16,
    _decoded: new Map(),
  };
}

function parseBAN(buf) {
  const dv = new DataView(buf);
  const magic = td.decode(new Uint8Array(buf, 0, 4));
  if (magic !== 'BAN1') throw new Error('Invalid BAN magic: ' + magic);
  const hdrLen = dv.getUint32(4, true);
  const hdr = JSON.parse(td.decode(new Uint8Array(buf, 8, hdrLen)));
  const off = align4(8 + hdrLen);
  const bCount = hdr.bCount;
  const totalFrames = hdr.totalFrames;
  const trackI16 = new Int16Array(buf, off, totalFrames * bCount * 7);
  const boneIndexByName = new Map();
  (hdr.bones || []).forEach((name, i) => boneIndexByName.set(String(name).toLowerCase(), i));
  return {
    kind: 'ban',
    skeleton: hdr.skeleton,
    bCount,
    bones: hdr.bones || [],
    boneIndexByName,
    totalFrames,
    posScale: hdr.posScale || 0.0005,
    rotationOnly: !!hdr.rotationOnly,
    refHipsY: hdr.refHipsY || 0,
    seqs: hdr.seqs || [],
    trackI16,
  };
}

function parseBSK(buf) {
  const dv = new DataView(buf);
  const magic = td.decode(new Uint8Array(buf, 0, 4));
  if (magic !== 'BSK1') throw new Error('Invalid BSK magic: ' + magic);
  const hdrLen = dv.getUint32(4, true);
  const hdr = JSON.parse(td.decode(new Uint8Array(buf, 8, hdrLen)));
  let off = align4(8 + hdrLen);

  const vCount = hdr.vCount;
  const fCount = hdr.fCount;
  const bCount = hdr.bCount;

  let idx;
  if (hdr.idx32) {
    idx = new Uint32Array(buf, off, fCount * 3);
    off = align4(off + fCount * 3 * 4);
  } else {
    idx = new Uint16Array(buf, off, fCount * 3);
    off = align4(off + fCount * 3 * 2);
  }

  const posI16 = new Int16Array(buf, off, vCount * 3);
  off = align4(off + vCount * 3 * 2);
  const posScale = hdr.posScale || 0.0002;
  const ox = (hdr.posOffset && hdr.posOffset[0]) || 0;
  const oy = (hdr.posOffset && hdr.posOffset[1]) || 0;
  const oz = (hdr.posOffset && hdr.posOffset[2]) || 0;
  const bindPos = new Float32Array(vCount * 3);
  for (let i = 0; i < vCount; i++) {
    bindPos[i * 3 + 0] = ox + posI16[i * 3 + 0] * posScale;
    bindPos[i * 3 + 1] = oy + posI16[i * 3 + 1] * posScale;
    bindPos[i * 3 + 2] = oz + posI16[i * 3 + 2] * posScale;
  }

  const uvU16 = new Uint16Array(buf, off, vCount * 2);
  off = align4(off + vCount * 2 * 2);
  const uv = new Float32Array(vCount * 2);
  for (let i = 0; i < uv.length; i++) uv[i] = uvU16[i] / 65535.0;

  const slotU8 = new Uint8Array(buf, off, vCount);
  off = align4(off + vCount);
  const slot = new Float32Array(vCount);
  for (let i = 0; i < vCount; i++) slot[i] = slotU8[i];

  const boneIdx = new Uint8Array(buf, off, vCount * 4);
  off = align4(off + vCount * 4);
  const boneWtU8 = new Uint8Array(buf, off, vCount * 4);
  off = align4(off + vCount * 4);
  const boneWt = new Float32Array(vCount * 4);
  for (let i = 0; i < boneWt.length; i++) boneWt[i] = boneWtU8[i] / 255.0;

  // Precompute bind-pose local, world, and inverse-bind matrices
  const bones = hdr.bones || [];
  const bindLocal = new Array(bCount);
  const bindWorld = new Array(bCount);
  const invBind = new Array(bCount);
  for (let b = 0; b < bCount; b++) {
    const bo = bones[b];
    const p = bo.pos || [0, 0, 0];
    const q = bo.quat || [0, 0, 0, 1];
    bindLocal[b] = mat4FromQuatTrans(q[0], q[1], q[2], q[3], p[0], p[1], p[2]);
    if (bo.parent >= 0 && bo.parent < b) {
      bindWorld[b] = mat4Mul(bindWorld[bo.parent], bindLocal[b]);
    } else {
      bindWorld[b] = new Float32Array(bindLocal[b]);
    }
    invBind[b] = mat4InvertRigid(bindWorld[b]);
  }

  let embeddedAnim = null;
  if (hdr.embeddedFrames && hdr.embeddedFrames > 0) {
    const trackI16 = new Int16Array(buf, off, hdr.embeddedFrames * bCount * 7);
    const boneIndexByName = new Map();
    bones.forEach((bo, i) => boneIndexByName.set(String(bo.name).toLowerCase(), i));
    embeddedAnim = {
      kind: 'ban',
      skeleton: hdr.mesh,
      bCount,
      bones: bones.map((bo) => bo.name),
      boneIndexByName,
      totalFrames: hdr.embeddedFrames,
      posScale: hdr.animPosScale || 0.0005,
      seqs: hdr.seqs || [],
      trackI16,
    };
  }

  return {
    kind: 'bsk',
    mesh: hdr.mesh,
    vCount,
    fCount,
    bCount,
    height: hdr.height || 1.80,
    radius: hdr.radius || 0.50,
    collision: hdr.collision || null,
    faceSlot: hdr.faceSlot ?? -1,
    bones,
    bindPos,
    bindLocal,
    bindWorld,
    invBind,
    boneIdx,
    boneWt,
    animFile: hdr.animFile || null,
    embeddedAnim,
    seqs: hdr.seqs || [],
    _idx: idx,
    _wireIdx: buildWireIndices(idx),
    _uv: uv,
    _slot: slot,
    _decoded: new Map(),
    _anim: null,
    _boneMap: null,
  };
}

function attachAnimToBSK(mesh, anim) {
  mesh._anim = anim;
  mesh._decoded.clear();
  if (!anim) {
    mesh.seqs = [{ id: 'Bind', label: 'Bind Pose', fps: 1, loop: true, frames: [0] }];
    return;
  }
  const map = new Int32Array(mesh.bCount);
  for (let b = 0; b < mesh.bCount; b++) {
    const nm = String(mesh.bones[b].name || '').toLowerCase();
    map[b] = anim.boneIndexByName.has(nm) ? anim.boneIndexByName.get(nm) : -1;
  }
  mesh._boneMap = map;
  // Normalize sequence descriptor so every seq has a .frames array
  mesh.seqs = (anim.seqs || []).map((s) => {
    if (Array.isArray(s.frames)) return s;
    const start = s.start ?? s.frameStart ?? 0;
    const count = s.count ?? s.frameCount ?? 1;
    const frames = [];
    for (let i = 0; i < count; i++) frames.push(start + i);
    return { id: s.id, label: s.label || s.id, fps: s.fps || 20, loop: s.loop !== false, held: !!s.held, frames };
  });
  if (!mesh.seqs.length) {
    mesh.seqs = [{ id: 'Bind', label: 'Bind Pose', fps: 1, loop: true, frames: [0] }];
  }
}

function skinBSKFrame(mesh, frameIndex) {
  const vCount = mesh.vCount;
  const bCount = mesh.bCount;
  const bindPos = mesh.bindPos;
  const boneIdx = mesh.boneIdx;
  const boneWt = mesh.boneWt;
  const anim = mesh._anim;

  if (!anim || frameIndex < 0 || frameIndex >= anim.totalFrames) {
    const pos = mirror(new Float32Array(bindPos));
    return { pos, nrm: smoothNormals(mesh, pos), grip: mesh.bindWorld[gripBone(mesh)] };
  }

  const world = new Array(bCount);
  const skin = new Array(bCount);
  const tmp = new Float32Array(16);
  const track = anim.trackI16;
  const animBCount = anim.bCount;
  const pScale = anim.posScale;
  const fOff = frameIndex * animBCount * 7;
  const bMap = mesh._boneMap;

  for (let b = 0; b < bCount; b++) {
    const ab = bMap[b];
    let local;
    if (ab >= 0) {
      const o = fOff + ab * 7;
      const bp = mesh.bones[b].pos || [0, 0, 0];
      let tx, ty, tz;
      if (anim.rotationOnly && b >= 2) {
        // Pure rotation-only retargeting (UE3 bAnimRotationOnly / UE4 skeleton retarget):
        // preserve each character's own RefSkeleton bone lengths (prevents female/male/skaarj joint distortion)
        tx = bp[0];
        ty = bp[1];
        tz = bp[2];
      } else {
        tx = track[o + 0] * pScale;
        ty = track[o + 1] * pScale;
        tz = track[o + 2] * pScale;
        if (anim.rotationOnly && b === 1 && anim.refHipsY > 0.1 && Math.abs(bp[1]) > 0.1) {
          const r = bp[1] / anim.refHipsY;
          tx *= r;
          ty *= r;
          tz *= r;
        }
      }
      const qx = track[o + 3] / 32767.0;
      const qy = track[o + 4] / 32767.0;
      const qz = track[o + 5] / 32767.0;
      const qw = track[o + 6] / 32767.0;
      local = mat4FromQuatTrans(qx, qy, qz, qw, tx, ty, tz, tmp);
    } else {
      local = mesh.bindLocal[b];
    }
    const pIdx = mesh.bones[b].parent;
    if (pIdx >= 0 && pIdx < b) {
      world[b] = mat4Mul(world[pIdx], local);
    } else {
      world[b] = new Float32Array(local);
    }
    skin[b] = mat4Mul(world[b], mesh.invBind[b]);
  }

  const pos = new Float32Array(vCount * 3);
  for (let v = 0; v < vCount; v++) {
    const vx = bindPos[v * 3 + 0];
    const vy = bindPos[v * 3 + 1];
    const vz = bindPos[v * 3 + 2];
    let sx = 0, sy = 0, sz = 0, wSum = 0;
    const base = v * 4;
    for (let k = 0; k < 4; k++) {
      const w = boneWt[base + k];
      if (w <= 0.0001) continue;
      const bi = boneIdx[base + k];
      const m = skin[bi] || mesh.bindLocal[0];
      sx += (m[0] * vx + m[4] * vy + m[8]  * vz + m[12]) * w;
      sy += (m[1] * vx + m[5] * vy + m[9]  * vz + m[13]) * w;
      sz += (m[2] * vx + m[6] * vy + m[10] * vz + m[14]) * w;
      wSum += w;
    }
    if (wSum > 0.001) {
      const inv = 1.0 / wSum;
      pos[v * 3 + 0] = sx * inv;
      pos[v * 3 + 1] = sy * inv;
      pos[v * 3 + 2] = sz * inv;
    } else {
      pos[v * 3 + 0] = vx;
      pos[v * 3 + 1] = vy;
      pos[v * 3 + 2] = vz;
    }
  }
  mirror(pos);
  return { pos, nrm: smoothNormals(mesh, pos), grip: world[gripBone(mesh)] };
}

// The skeletal files keep Unreal's left-handed space, where right and left are swapped for WebGL.
function mirror(pos) {
  for (let i = 0; i < pos.length; i += 3) pos[i] = -pos[i];
  return pos;
}

// The bone that carries the weapon: UT2003 and UT2004, UT3, UT4.
const GRIPS = ['bone_weapon', 'b_rightweapon', 'weapon_r'];
function gripBone(mesh) {
  if (mesh._grip === undefined) mesh._grip = mesh.bones.findIndex((b) => GRIPS.includes(String(b.name).toLowerCase()));
  return mesh._grip;
}

// Merge modular BSK parts (e.g. UT3 Head + Torso + Arms + Legs) into one unified BSK
function mergeBSKParts(partMeshes, partDefs, anim, mergedId) {
  let totalV = 0, totalF = 0;
  let maxH = 1.80, maxR = 0.50;
  const boneNameToIdx = new Map();
  const mergedBones = [];
  const bindLocal = [];
  const bindWorld = [];
  const invBind = [];

  // Build unified bone table from all parts (preserving topological parent order)
  partMeshes.forEach((pm) => {
    maxH = Math.max(maxH, pm.height || 0);
    maxR = Math.max(maxR, pm.radius || 0);
    totalV += pm.vCount;
    totalF += pm.fCount;
    pm.bones.forEach((bo, bi) => {
      const key = String(bo.name).toLowerCase();
      if (!boneNameToIdx.has(key)) {
        const newIdx = mergedBones.length;
        let parentIdx = -1;
        if (bo.parent >= 0 && bo.parent < pm.bones.length) {
          const pKey = String(pm.bones[bo.parent].name).toLowerCase();
          if (boneNameToIdx.has(pKey)) parentIdx = boneNameToIdx.get(pKey);
        }
        boneNameToIdx.set(key, newIdx);
        mergedBones.push({ name: bo.name, parent: parentIdx, pos: bo.pos, quat: bo.quat });
        bindLocal.push(pm.bindLocal[bi]);
        bindWorld.push(pm.bindWorld[bi]);
        invBind.push(pm.invBind[bi]);
      }
    });
  });

  const use32 = totalV > 65535;
  const idx = use32 ? new Uint32Array(totalF * 3) : new Uint16Array(totalF * 3);
  const bindPos = new Float32Array(totalV * 3);
  const uv = new Float32Array(totalV * 2);
  const slot = new Float32Array(totalV);
  const boneIdx = new Uint8Array(totalV * 4);
  const boneWt = new Float32Array(totalV * 4);

  let vOff = 0, iOff = 0;
  partMeshes.forEach((pm, pi) => {
    const pDef = partDefs[pi] || {};
    const rect = pDef.uvRect || [0, 0, 1, 1]; // [u0, v0, uScale, vScale]
    const slotOverride = pDef.slot;
    const localBoneMap = new Uint8Array(pm.bCount);
    for (let b = 0; b < pm.bCount; b++) {
      localBoneMap[b] = boneNameToIdx.get(String(pm.bones[b].name).toLowerCase()) ?? 0;
    }

    bindPos.set(pm.bindPos, vOff * 3);
    for (let v = 0; v < pm.vCount; v++) {
      uv[(vOff + v) * 2 + 0] = rect[0] + pm._uv[v * 2 + 0] * rect[2];
      uv[(vOff + v) * 2 + 1] = rect[1] + pm._uv[v * 2 + 1] * rect[3];
      slot[vOff + v] = slotOverride !== undefined ? slotOverride : pm._slot[v];
      for (let k = 0; k < 4; k++) {
        boneIdx[(vOff + v) * 4 + k] = localBoneMap[pm.boneIdx[v * 4 + k]] || 0;
        boneWt[(vOff + v) * 4 + k] = pm.boneWt[v * 4 + k];
      }
    }
    for (let i = 0; i < pm._idx.length; i++) {
      idx[iOff + i] = pm._idx[i] + vOff;
    }
    vOff += pm.vCount;
    iOff += pm._idx.length;
  });

  const merged = {
    kind: 'bsk',
    mesh: mergedId,
    vCount: totalV,
    fCount: totalF,
    bCount: mergedBones.length,
    height: maxH,
    radius: maxR,
    collision: partMeshes[0]?.collision || null,
    faceSlot: 1,
    bones: mergedBones,
    bindPos,
    bindLocal,
    bindWorld,
    invBind,
    boneIdx,
    boneWt,
    seqs: [],
    _idx: idx,
    _wireIdx: buildWireIndices(idx),
    _uv: uv,
    _slot: slot,
    _decoded: new Map(),
    _anim: null,
    _boneMap: null,
  };
  attachAnimToBSK(merged, anim);
  return merged;
}

// ==================== SMOOTH NORMALS ====================
// The exporters split vertices at every UV seam. Averaging normals only inside one split
// vertex shows each seam as a hard edge, so vertices at the same place share a normal,
// unless the surface really folds there (more than about 70 degrees).
function faceNormalSum(pos, idx, out) {
  out.fill(0);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ax = pos[b] - pos[a], ay = pos[b + 1] - pos[a + 1], az = pos[b + 2] - pos[a + 2];
    const bx = pos[c] - pos[a], by = pos[c + 1] - pos[a + 1], bz = pos[c + 2] - pos[a + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    out[a] += nx; out[a + 1] += ny; out[a + 2] += nz;
    out[b] += nx; out[b + 1] += ny; out[b + 2] += nz;
    out[c] += nx; out[c + 1] += ny; out[c + 2] += nz;
  }
  return out;
}

function buildWeld(mesh, pos) {
  const n = pos.length / 3;
  const nrm = faceNormalSum(pos, mesh._idx, new Float32Array(pos.length));
  const cells = new Map();
  const group = new Int32Array(n);
  const rep = [];
  for (let v = 0; v < n; v++) {
    const x = nrm[v * 3], y = nrm[v * 3 + 1], z = nrm[v * 3 + 2];
    const l = Math.hypot(x, y, z) || 1;
    const key = `${Math.round(pos[v * 3] * 2000)},${Math.round(pos[v * 3 + 1] * 2000)},${Math.round(pos[v * 3 + 2] * 2000)}`;
    let list = cells.get(key);
    if (!list) cells.set(key, (list = []));
    let g = -1;
    for (const c of list) {
      const r = rep[c];
      if ((r[0] * x + r[1] * y + r[2] * z) / l > 0.34) { g = c; break; }
    }
    if (g < 0) {
      g = rep.length;
      rep.push([x / l, y / l, z / l]);
      list.push(g);
    }
    group[v] = g;
  }
  mesh._weld = { group, count: rep.length };
}

function smoothNormals(mesh, pos) {
  if (!mesh._weld) buildWeld(mesh, pos);
  const { group, count } = mesh._weld;
  const nrm = faceNormalSum(pos, mesh._idx, new Float32Array(pos.length));
  const sum = new Float32Array(count * 3);
  for (let v = 0; v < group.length; v++) {
    const g = group[v] * 3;
    sum[g] += nrm[v * 3]; sum[g + 1] += nrm[v * 3 + 1]; sum[g + 2] += nrm[v * 3 + 2];
  }
  for (let g = 0; g < sum.length; g += 3) {
    const l = Math.hypot(sum[g], sum[g + 1], sum[g + 2]) || 1;
    sum[g] /= l; sum[g + 1] /= l; sum[g + 2] /= l;
  }
  for (let v = 0; v < group.length; v++) {
    const g = group[v] * 3;
    nrm[v * 3] = sum[g]; nrm[v * 3 + 1] = sum[g + 1]; nrm[v * 3 + 2] = sum[g + 2];
  }
  return nrm;
}

// ==================== FRAMES ====================
const KEEP_FRAMES = 160;

export function frame(mesh, index) {
  const hit = mesh._decoded.get(index);
  if (hit) return hit;
  let out;
  if (mesh.kind === 'bsk') {
    out = skinBSKFrame(mesh, index);
  } else {
    let pos;
    if (mesh.kind === 'json') {
      const q = mesh.frames[index];
      pos = new Float32Array(q.length);
      for (let i = 0; i < q.length; i++) pos[i] = q[i] * 0.001;
    } else {
      const n = mesh.vCount * 3;
      const src = mesh._framesI16;
      const at = index * n;
      pos = new Float32Array(n);
      for (let i = 0; i < n; i++) pos[i] = mesh.posOffset[i % 3] + src[at + i] * mesh.posScale;
    }
    out = { pos, nrm: smoothNormals(mesh, pos), grip: mesh.grips?.[index] };
  }
  if (mesh._decoded.size >= KEEP_FRAMES) mesh._decoded.delete(mesh._decoded.keys().next().value);
  mesh._decoded.set(index, out);
  return out;
}

// A weapon in the hand of the figure, in one frame of the figure's animation.
export function held(gun, mesh, index) {
  const g = frame(mesh, index).grip;
  const m = g && mesh.hand ? mat4Mul(g, mesh.hand) : g;
  const src = gun._still || (gun._still = frame(gun, 0).pos);
  const pos = new Float32Array(src.length);
  if (m) {
    for (let i = 0; i < src.length; i += 3) {
      const x = src[i], y = src[i + 1], z = src[i + 2];
      pos[i] = m[0] * x + m[4] * y + m[8] * z + m[12];
      pos[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      pos[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    }
    if (mesh.kind === 'bsk') mirror(pos);
  }
  return { pos, nrm: smoothNormals(gun, pos) };
}

export const loadGun = (url) => once(meshes, url, async () => parseBVM(await bytes(url)));

// Standalone weapon display: orient each game's local grip coordinates so the barrel points along +X and top faces +Y.
const GUN_TURN = {
  unreal: (x, y, z) => [x, z, -y],
  ut99: (x, y, z) => [x, z, -y],
  ut2003: (x, y, z) => [-y, z, x],
  ut2004: (x, y, z) => [-y, z, x],
  ut3: (x, y, z) => [z, y, x],
  ut4: (x, y, z) => [z, y, x],
};

export function gunStill(gun, era) {
  if (gun._display) return gun._display;
  const raw = frame(gun, 0).pos;
  const turn = GUN_TURN[era] || ((x, y, z) => [x, y, z]);
  const pos = new Float32Array(raw.length);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < raw.length; i += 3) {
    const [nx, ny, nz] = turn(raw[i], raw[i + 1], raw[i + 2]);
    pos[i] = nx; pos[i + 1] = ny; pos[i + 2] = nz;
    if (nx < x0) x0 = nx; if (nx > x1) x1 = nx;
    if (ny < y0) y0 = ny; if (ny > y1) y1 = ny;
    if (nz < z0) z0 = nz; if (nz > z1) z1 = nz;
  }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const span = Math.max(0.1, x1 - x0, y1 - y0, z1 - z0);
  // Normalize every weapon to a comfortable ~1.25m studio length so pistols and Redeemers frame cleanly.
  const k = 1.25 / span;
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = (pos[i] - cx) * k;
    pos[i + 1] = (pos[i + 1] - y0) * k;
    pos[i + 2] = (pos[i + 2] - cz) * k;
  }
  const height = Math.max(0.12, (y1 - y0) * k);
  const radius = Math.max(0.18, Math.hypot((x1 - x0) * k, (z1 - z0) * k) / 2);
  const tmp = { _idx: gun._idx, _weld: null };
  const nrm = smoothNormals(tmp, pos);
  gun._display = { pos, nrm, foot: { floor: 0, height, cx: 0, cz: 0, radius } };
  return gun._display;
}

// Hands of the 1998 and 1999 figures: twelve numbers for every frame (three axes and the place).
// For the later games: how much a body's grip differs from the human one, only where it does.
export async function loadGrips(mesh, url) {
  if (mesh.grips || mesh.hand) return;
  const all = await once(anims, url, async () => JSON.parse(td.decode(await bytes(url))));
  if (mesh.kind === 'bsk') { mesh.hand = all[mesh.mesh] || mat4Identity(); return; }
  mesh.grips = (all[mesh.mesh] || []).map(([a, b, c, d, e, f, g, h, i, x, y, z]) => [a, b, c, 0, d, e, f, 0, g, h, i, 0, x, y, z, 1]);
  mesh._decoded.clear();
}

// Where the figure really stands in one animation: floor height, centre and size.
// The files do not agree on this, which is why figures used to float above the floor.
export function footing(mesh, seq) {
  mesh._footing = mesh._footing || new Map();
  if (mesh._footing.has(seq.id)) return mesh._footing.get(seq.id);
  const n = seq.frames.length;
  const step = Math.max(1, Math.floor(n / 6));
  const lows = [];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = -Infinity;
  for (let f = 0; f < n; f += step) {
    const { pos } = frame(mesh, seq.frames[f]);
    let low = Infinity;
    for (let i = 0; i < pos.length; i += 3) {
      if (pos[i + 1] < low) low = pos[i + 1];
      if (pos[i + 1] > top) top = pos[i + 1];
      if (pos[i] < x0) x0 = pos[i];
      if (pos[i] > x1) x1 = pos[i];
      if (pos[i + 2] < z0) z0 = pos[i + 2];
      if (pos[i + 2] > z1) z1 = pos[i + 2];
    }
    lows.push(low);
  }
  lows.sort((a, b) => a - b);
  const floor = lows[Math.floor(lows.length * 0.2)];
  const out = {
    floor,
    height: Math.max(0.2, top - floor),
    cx: (x0 + x1) / 2,
    cz: (z0 + z1) / 2,
    radius: Math.max(x1 - x0, z1 - z0) / 2,
  };
  mesh._footing.set(seq.id, out);
  return out;
}

// ==================== LOADING ====================
const meshes = new Map();
const anims = new Map();

const once = (map, key, make) => {
  if (!map.has(key)) {
    map.set(key, make().catch((err) => { map.delete(key); throw err; }));
  }
  return map.get(key);
};
const bytes = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.arrayBuffer();
};
const loadAnim = (url) => once(anims, url, async () => parseBAN(await bytes(url)));

export function loadMesh(bot, base) {
  if (bot.parts && bot.parts.length) {
    return once(meshes, `parts:${base}${bot.id}`, async () => {
      const [parts, anim] = await Promise.all([
        Promise.all(bot.parts.map(async (p) => parseBSK(await bytes(base + p.meshFile)))),
        bot.animFile ? loadAnim(base + bot.animFile) : null,
      ]);
      return mergeBSKParts(parts, bot.parts, anim, bot.id);
    });
  }
  const url = base + (bot.meshFile || `data/meshes/${bot.mesh}.json`);
  return once(meshes, `${url}|${bot.animFile || ''}`, async () => {
    if (url.endsWith('.json')) {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      const raw = await r.json();
      raw.kind = 'json';
      raw._idx = new Uint16Array(raw.idx);
      raw._wireIdx = buildWireIndices(raw._idx);
      raw._uv = new Float32Array(raw.uv);
      raw._slot = new Float32Array(raw.slot);
      raw._decoded = new Map();
      return raw;
    }
    const buf = await bytes(url);
    if (td.decode(new Uint8Array(buf, 0, 4)) === 'BVM1') return parseBVM(buf);
    const mesh = parseBSK(buf);
    const animUrl = bot.animFile || mesh.animFile;
    attachAnimToBSK(mesh, animUrl ? await loadAnim(base + animUrl) : mesh.embeddedAnim);
    return mesh;
  });
}

export { mat4Mul, mat4Perspective, mat4LookAt };
