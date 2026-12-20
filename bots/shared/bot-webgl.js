/* Unreal 6-Era Bot Studio — Zero-Dependency WebGL Real-Time Character Renderer
 * Supports:
 *   1. UT99 JSON LodMesh vertex-frame meshes (.json)
 *   2. BVM1 Binary Vertex-Morph meshes (.bvm) for Unreal (1998) DM Bots & SP Bestiary
 *   3. BSK1 Binary Skeletal meshes (.bsk) + BAN1 Shared Animation Banks (.banim)
 *      for UT2003, UT2004, UT3 (including modular multi-part armor assembly), and UT4
 *   4. 5 GLSL render modes (Studio, Hologram, Wireframe, Hitbox X-Ray, Era Retro)
 *   5. Dynamic per-creature/per-game Collision Cylinder + Headshot Zone overlay
 *   6. Team armor tinting (with face-slot protection), smooth orbit/pan/zoom, & 2K PNG export
 */
(() => {
  'use strict';

  const VS_MESH = `
    attribute vec3 aPosA;
    attribute vec3 aPosB;
    attribute vec3 aNormA;
    attribute vec3 aNormB;
    attribute vec2 aUv;
    attribute float aSlot;

    uniform mat4 uMvp;
    uniform mat4 uModel;
    uniform float uLerp;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying float vSlot;

    void main() {
      vec3 pos = mix(aPosA, aPosB, uLerp);
      vec3 nrm = normalize(mix(aNormA, aNormB, uLerp));
      vec4 wp = uModel * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(mat3(uModel) * nrm);
      vUv = aUv;
      vSlot = aSlot;
      gl_Position = uMvp * vec4(pos, 1.0);
    }
  `;

  const FS_MESH = `
    precision mediump float;

    uniform sampler2D uTex;
    uniform vec3 uCamPos;
    uniform vec3 uAccent;
    uniform vec3 uTeamTint;
    uniform float uTeamAmt;
    uniform float uFaceSlot;
    uniform int uMode;      // 0=studio, 1=hologram, 2=wirecore, 3=xray, 4=retro
    uniform float uTime;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying float vSlot;

    void main() {
      vec3 N = normalize(vNormal);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(uCamPos - vWorldPos);
      float ndv = max(dot(N, V), 0.0);
      float fresnel = pow(1.0 - ndv, 2.5);

      vec4 texSample = texture2D(uTex, vUv);
      if (texSample.a < 0.08 && uMode != 2) discard;
      vec3 texCol = texSample.rgb;

      // Apply optional team tint to armor slots (never tint face slot when faceSlot >= 0)
      float isFace = uFaceSlot >= 0.0 ? (1.0 - step(0.5, abs(vSlot - uFaceSlot))) : 0.0;
      float tintMask = uTeamAmt * (1.0 - isFace);
      if (tintMask > 0.01) {
        float lum = dot(texCol, vec3(0.299, 0.587, 0.114));
        vec3 tinted = mix(texCol, uTeamTint * (0.35 + lum * 1.15), 0.68);
        texCol = mix(texCol, tinted, tintMask);
      }

      if (uMode == 1) {
        // Hologram mode (Fresnel + animated scanlines)
        float scan = 0.78 + 0.22 * sin(vWorldPos.y * 140.0 - uTime * 5.2);
        float lum = dot(texCol, vec3(0.3, 0.59, 0.11));
        vec3 base = mix(vec3(0.08, 0.55, 0.78), uAccent, fresnel * 0.55);
        vec3 col = base * (0.28 + lum * 0.65 + fresnel * 1.45) * scan;
        gl_FragColor = vec4(col, 0.36 + fresnel * 0.58);
        return;
      }

      if (uMode == 2) {
        // Dark core behind blueprint wireframe
        vec3 col = vec3(0.03, 0.055, 0.09) + uAccent * (fresnel * 0.25);
        gl_FragColor = vec4(col, 0.92);
        return;
      }

      if (uMode == 3) {
        // Hitbox X-Ray: ghosted translucent character so collision cylinder shines
        vec3 L = normalize(vec3(0.45, 0.65, 0.6));
        float d = max(dot(N, L), 0.0);
        vec3 col = texCol * (0.38 + d * 0.55) + vec3(0.22, 0.72, 0.95) * fresnel * 0.6;
        gl_FragColor = vec4(col, 0.62);
        return;
      }

      if (uMode == 4) {
        // Era Retro: punchy crisp lighting
        vec3 L = normalize(vec3(0.4, 0.7, 0.6));
        float d = max(dot(N, L), 0.0);
        vec3 col = texCol * (0.48 + d * 0.68);
        gl_FragColor = vec4(col, 1.0);
        return;
      }

      // 0: Studio 3-point PBR-inspired lighting + era/team-accent rim light
      vec3 Lkey  = normalize(vec3(0.55, 0.58, 0.62));
      vec3 Lfill = normalize(vec3(-0.72, 0.22, 0.58));
      vec3 Lrim  = normalize(vec3(-0.48, 0.48, -0.74));

      float dKey  = max(dot(N, Lkey), 0.0);
      float dFill = max(dot(N, Lfill), 0.0);
      float dRim  = max(dot(N, Lrim), 0.0);

      vec3 H = normalize(Lkey + V);
      float spec = pow(max(dot(N, H), 0.0), 26.0) * 0.22;

      vec3 light = vec3(0.26, 0.28, 0.33)
                 + dKey  * vec3(0.95, 0.91, 0.85)
                 + dFill * vec3(0.18, 0.30, 0.42);
      vec3 rimCol = mix(vec3(0.32, 0.83, 1.0), uAccent, 0.65);
      vec3 col = texCol * light + vec3(spec) + rimCol * fresnel * (0.38 + dRim * 0.62) * 0.62;

      gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.95)), 1.0);
    }
  `;

  const VS_LINE = `
    attribute vec3 aPos;
    attribute vec4 aCol;
    uniform mat4 uMvp;
    varying vec4 vCol;
    void main() {
      vCol = aCol;
      gl_Position = uMvp * vec4(aPos, 1.0);
    }
  `;

  const FS_LINE = `
    precision mediump float;
    varying vec4 vCol;
    void main() {
      gl_FragColor = vCol;
    }
  `;

  const VS_WIRE = `
    attribute vec3 aPosA;
    attribute vec3 aPosB;
    uniform mat4 uMvp;
    uniform float uLerp;
    void main() {
      vec3 pos = mix(aPosA, aPosB, uLerp);
      gl_Position = uMvp * vec4(pos, 1.0);
    }
  `;

  const FS_WIRE = `
    precision mediump float;
    uniform vec4 uColor;
    void main() {
      gl_FragColor = uColor;
    }
  `;

  // ==================== MATRIX & QUATERNION MATH ====================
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
  function hexToRgb(hex) {
    const h = (hex || '#f4b740').replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16) / 255,
      parseInt(h.slice(2, 4), 16) / 255,
      parseInt(h.slice(4, 6), 16) / 255,
    ];
  }

  function compileProgram(gl, vsSrc, fsSrc) {
    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, vsSrc);
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
      throw new Error('VS: ' + gl.getShaderInfoLog(vs));
    }
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsSrc);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
      throw new Error('FS: ' + gl.getShaderInfoLog(fs));
    }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Link: ' + gl.getProgramInfoLog(prog));
    }
    return prog;
  }

  function computeNormals(pos, idx) {
    const nrm = new Float32Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) {
      const i0 = idx[i] * 3, i1 = idx[i + 1] * 3, i2 = idx[i + 2] * 3;
      const ax = pos[i1] - pos[i0], ay = pos[i1 + 1] - pos[i0 + 1], az = pos[i1 + 2] - pos[i0 + 2];
      const bx = pos[i2] - pos[i0], by = pos[i2 + 1] - pos[i0 + 1], bz = pos[i2 + 2] - pos[i0 + 2];
      const nx = ay * bz - az * by;
      const ny = az * bx - ax * bz;
      const nz = ax * by - ay * bx;
      nrm[i0] += nx; nrm[i0 + 1] += ny; nrm[i0 + 2] += nz;
      nrm[i1] += nx; nrm[i1 + 1] += ny; nrm[i1 + 2] += nz;
      nrm[i2] += nx; nrm[i2 + 1] += ny; nrm[i2 + 2] += nz;
    }
    for (let i = 0; i < nrm.length; i += 3) {
      const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
      nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l;
    }
    return nrm;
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

  function buildFloorGeometry(scale = 1.0, accentRgb = [0.96, 0.72, 0.25]) {
    const floorPos = [];
    const floorCol = [];
    const pushLine = (x0, y0, z0, x1, y1, z1, r, g, b, a) => {
      floorPos.push(x0, y0, z0, x1, y1, z1);
      floorCol.push(r, g, b, a, r, g, b, a);
    };
    const segs = 48;
    [0.55 * scale, 0.92 * scale, 1.32 * scale].forEach((rad, ri) => {
      const alpha = ri === 0 ? 0.42 : ri === 1 ? 0.22 : 0.10;
      const col = ri === 0 ? [0.32, 0.83, 1.0] : accentRgb;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        pushLine(
          Math.cos(a0) * rad, 0.002, Math.sin(a0) * rad,
          Math.cos(a1) * rad, 0.002, Math.sin(a1) * rad,
          col[0], col[1], col[2], alpha
        );
      }
    });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      pushLine(
        Math.cos(a) * 0.48 * scale, 0.002, Math.sin(a) * 0.48 * scale,
        Math.cos(a) * 1.40 * scale, 0.002, Math.sin(a) * 1.40 * scale,
        0.32, 0.83, 1.0, 0.18
      );
    }
    return {
      floorPos: new Float32Array(floorPos),
      floorCol: new Float32Array(floorCol),
      floorCount: floorPos.length / 3,
    };
  }

  function buildHitboxGeometry(col) {
    // col: { r (uu), h (full height uu), eye (above center uu), hs (0..1 fraction above center), unitScale (m/uu) }
    const c = col || { r: 17, h: 78, eye: 27, hs: 0.62, unitScale: 0.02 };
    const u = c.unitScale || 0.02;
    const R = Math.max(0.15, (c.r || 17) * u);
    const H = Math.max(0.35, (c.h || 78) * u);
    const halfH = H * 0.5;
    const HS_Y = halfH + halfH * (c.hs ?? 0.62);
    const EYE_Y = Math.min(H * 0.96, halfH + (c.eye ?? (c.h * 0.34)) * u);

    const hbPos = [];
    const hbCol = [];
    const pushLine = (x0, y0, z0, x1, y1, z1, r, g, b, a) => {
      hbPos.push(x0, y0, z0, x1, y1, z1);
      hbCol.push(r, g, b, a, r, g, b, a);
    };
    const drawRing = (y, rgb, alpha) => {
      for (let i = 0; i < 36; i++) {
        const a0 = (i / 36) * Math.PI * 2;
        const a1 = ((i + 1) / 36) * Math.PI * 2;
        pushLine(Math.cos(a0) * R, y, Math.sin(a0) * R, Math.cos(a1) * R, y, Math.sin(a1) * R, rgb[0], rgb[1], rgb[2], alpha);
      }
    };
    drawRing(0.01, [0.32, 0.83, 1.0], 0.75);
    drawRing(halfH, [0.32, 0.83, 1.0], 0.35);
    drawRing(HS_Y, [1.0, 0.31, 0.47], 0.95);
    drawRing(H, [1.0, 0.31, 0.47], 0.95);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      pushLine(x, 0.01, z, x, HS_Y, z, 0.32, 0.83, 1.0, 0.48);
      pushLine(x, HS_Y, z, x, H, z, 1.0, 0.31, 0.47, 0.85);
    }
    pushLine(0, EYE_Y, 0, 0, EYE_Y, R * 3.8, 0.96, 0.72, 0.25, 0.95);
    return {
      hbPos: new Float32Array(hbPos),
      hbCol: new Float32Array(hbCol),
      hbCount: hbPos.length / 3,
    };
  }

  // ==================== BINARY PARSERS (BVM1, BSK1, BAN1) ====================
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
      return { id: s.id, label: s.label || s.id, fps: s.fps || 20, loop: s.loop !== false, frames };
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
      const pos = new Float32Array(bindPos);
      return { pos, nrm: computeNormals(pos, mesh._idx) };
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
    return { pos, nrm: computeNormals(pos, mesh._idx) };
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

  // ==================== CACHES & STAGE CLASS ====================
  const MESH_CACHE = new Map();
  const ANIM_CACHE = new Map();

  const TEAM_TINTS = {
    default: { rgb: [1, 1, 1], amt: 0.0 },
    red:     { rgb: [0.95, 0.22, 0.24], amt: 1.0 },
    blue:    { rgb: [0.22, 0.54, 1.0], amt: 1.0 },
    green:   { rgb: [0.22, 0.85, 0.48], amt: 1.0 },
    gold:    { rgb: [0.98, 0.74, 0.22], amt: 1.0 },
  };

  class UTBotStage {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.opts = opts;
      this.assetBase = opts.assetBase || '';
      this.gl = canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: !!opts.preserveDrawingBuffer,
      });
      if (!this.gl) {
        this.supported = false;
        return;
      }
      this.supported = true;
      this.extUint32 = this.gl.getExtension('OES_element_index_uint');

      const gl = this.gl;
      this.progMesh = compileProgram(gl, VS_MESH, FS_MESH);
      this.progLine = compileProgram(gl, VS_LINE, FS_LINE);
      this.progWire = compileProgram(gl, VS_WIRE, FS_WIRE);

      const floorG = buildFloorGeometry(1.0, hexToRgb(opts.accent || '#f4b740'));
      const hbG = buildHitboxGeometry(opts.collision || null);
      this.floorCount = floorG.floorCount;
      this.hbCount = hbG.hbCount;
      this.bufFloorPos = this._makeBuf(floorG.floorPos);
      this.bufFloorCol = this._makeBuf(floorG.floorCol);
      this.bufHbPos = this._makeBuf(hbG.hbPos);
      this.bufHbCol = this._makeBuf(hbG.hbCol);

      this.bufPosA = gl.createBuffer();
      this.bufPosB = gl.createBuffer();
      this.bufNormA = gl.createBuffer();
      this.bufNormB = gl.createBuffer();
      this.bufUv = gl.createBuffer();
      this.bufSlot = gl.createBuffer();
      this.bufIdx = gl.createBuffer();
      this.bufWireIdx = gl.createBuffer();

      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([40, 50, 70, 255]));
      this._setTexFilter(false);

      this.yaw = opts.initialYaw ?? -0.45;
      this.pitch = opts.initialPitch ?? 0.12;
      this.defaultDist = opts.initialDist ?? 3.35;
      this.dist = this.defaultDist;
      this.baseTargetY = opts.targetY ?? 0.86;
      this.targetY = this.baseTargetY;
      this._camAnim = null;
      this.onCameraChange = opts.onCameraChange || null;
      this.onSeqsReady = opts.onSeqsReady || null;
      this.turntable = opts.turntable ?? true;
      this.turntableSpeed = opts.turntableSpeed ?? 0.34;
      this.mode = opts.mode ?? 0;
      this.showHitbox = !!opts.showHitbox;
      this.team = 'default';
      this.accent = hexToRgb(opts.accent || '#f4b740');

      this.mesh = null;
      this.meshName = null;
      this.seq = null;
      this.seqId = opts.initialSeq || 'Breath1';
      this.playing = true;
      this.speed = 1.0;
      this.animCursor = 0;
      this.lastFrameA = -1;
      this.lastFrameB = -1;
      this.visible = true;
      this.destroyed = false;
      this._loadToken = 0;

      if (opts.interactive !== false) {
        this._bindPointer();
      }
      this._bindVisibility();
      this._lastTime = performance.now();
      this._raf = requestAnimationFrame((t) => this._loop(t));
    }

    _makeBuf(arr) {
      const gl = this.gl;
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      return b;
    }

    _updateHitbox(col, floorScale) {
      const gl = this.gl;
      const hbG = buildHitboxGeometry(col);
      this.hbCount = hbG.hbCount;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufHbPos);
      gl.bufferData(gl.ARRAY_BUFFER, hbG.hbPos, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufHbCol);
      gl.bufferData(gl.ARRAY_BUFFER, hbG.hbCol, gl.STATIC_DRAW);

      const flG = buildFloorGeometry(floorScale || 1.0, this.accent);
      this.floorCount = flG.floorCount;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufFloorPos);
      gl.bufferData(gl.ARRAY_BUFFER, flG.floorPos, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufFloorCol);
      gl.bufferData(gl.ARRAY_BUFFER, flG.floorCol, gl.STATIC_DRAW);
    }

    _setTexFilter(nearest) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      const f = nearest ? gl.NEAREST : gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    _bindPointer() {
      let dragging = false, dragMode = 'orbit', lx = 0, ly = 0;
      const el = this.canvas;
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      el.addEventListener('pointerdown', (e) => {
        this._camAnim = null;
        dragging = true;
        dragMode = (e.button === 2 || e.button === 1 || e.shiftKey) ? 'pan' : 'orbit';
        lx = e.clientX; ly = e.clientY;
        el.setPointerCapture(e.pointerId);
      });
      el.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - lx, dy = e.clientY - ly;
        lx = e.clientX; ly = e.clientY;
        if (dragMode === 'pan') {
          const maxY = (this.mesh?.height || 1.56) * 0.96;
          const panScale = this.dist * 0.0018;
          this.targetY = Math.max(0.08, Math.min(maxY, this.targetY + dy * panScale));
          this._emitCameraChange();
        } else {
          this.yaw -= dx * 0.0085;
          this.pitch = Math.max(-0.85, Math.min(1.15, this.pitch + dy * 0.007));
        }
      });
      const stop = () => { dragging = false; };
      el.addEventListener('pointerup', stop);
      el.addEventListener('pointercancel', stop);
      el.addEventListener('wheel', (e) => {
        e.preventDefault();
        this._camAnim = null;
        const oldDist = this.dist;
        const minDist = Math.max(0.42, this.defaultDist * 0.18);
        const maxDist = Math.max(4.8, this.defaultDist * 2.2);
        const newDist = Math.max(minDist, Math.min(maxDist, oldDist * Math.exp(e.deltaY * 0.0014)));
        const rect = el.getBoundingClientRect();
        const ndcY = 1.0 - 2.0 * ((e.clientY - rect.top) / Math.max(1, rect.height));
        const halfH = oldDist * Math.tan((36 * Math.PI) / 360);
        const maxY = (this.mesh?.height || 1.56) * 0.94;
        const minY = 0.08;
        const cursorY = Math.max(
          minY,
          Math.min(maxY, this.targetY + (ndcY * halfH) / Math.max(0.35, Math.cos(this.pitch)))
        );

        if (newDist < oldDist) {
          const zoomFrac = 1 - newDist / oldDist;
          const pull = Math.min(1, zoomFrac * 2.15);
          this.targetY = Math.max(minY, Math.min(maxY, this.targetY + (cursorY - this.targetY) * pull));
        } else if (newDist > oldDist) {
          if (newDist >= this.defaultDist) {
            this.targetY = this.baseTargetY;
          } else {
            const relax = Math.min(1, (newDist - oldDist) / Math.max(0.25, this.defaultDist - oldDist));
            this.targetY += (this.baseTargetY - this.targetY) * relax;
          }
        }
        this.dist = newDist;
        this._emitCameraChange();
      }, { passive: false });
      el.addEventListener('dblclick', () => this.resetCamera(true));
    }

    _emitCameraChange() {
      if (!this.onCameraChange) return;
      const h = this.mesh?.height || 1.56;
      const isFace = this.dist < this.defaultDist * 0.48 && this.targetY > h * 0.66;
      this.onCameraChange({ isFace, turntable: this.turntable, dist: this.dist, targetY: this.targetY });
    }

    _startCamAnim(goal) {
      const twoPi = Math.PI * 2;
      let goalYaw = goal.yaw;
      if (goalYaw !== undefined) {
        let diff = ((goalYaw - this.yaw + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
        goalYaw = this.yaw + diff;
      }
      this._camAnim = {
        elapsed: 0,
        dur: 0.34,
        from: { yaw: this.yaw, pitch: this.pitch, dist: this.dist, targetY: this.targetY },
        to: {
          yaw: goalYaw ?? this.yaw,
          pitch: goal.pitch ?? this.pitch,
          dist: goal.dist ?? this.dist,
          targetY: goal.targetY ?? this.targetY,
        },
      };
    }

    _bindVisibility() {
      if ('IntersectionObserver' in window) {
        this._io = new IntersectionObserver((entries) => {
          this.visible = entries[0]?.isIntersecting ?? true;
        }, { threshold: 0.02 });
        this._io.observe(this.canvas);
      }
    }

    resetCamera(animate = false) {
      const goal = {
        yaw: this.opts.initialYaw ?? -0.45,
        pitch: this.opts.initialPitch ?? 0.12,
        dist: this.defaultDist,
        targetY: this.baseTargetY,
      };
      if (animate) {
        this._startCamAnim(goal);
      } else {
        this._camAnim = null;
        this.yaw = goal.yaw;
        this.pitch = goal.pitch;
        this.dist = goal.dist;
        this.targetY = goal.targetY;
      }
      this._emitCameraChange();
    }

    focusFace(animate = true) {
      const h = this.mesh?.height || 1.56;
      this.turntable = false;
      const goal = {
        yaw: -0.14,
        pitch: 0.04,
        dist: Math.max(0.55, h * 0.56),
        targetY: h * 0.855,
      };
      if (animate) {
        this._startCamAnim(goal);
      } else {
        this._camAnim = null;
        this.yaw = goal.yaw;
        this.pitch = goal.pitch;
        this.dist = goal.dist;
        this.targetY = goal.targetY;
      }
      this._emitCameraChange();
    }

    setMode(modeIndex) {
      this.mode = modeIndex;
      if (this.supported) this._setTexFilter(modeIndex === 4);
    }

    setTeam(teamKey) {
      this.team = TEAM_TINTS[teamKey] ? teamKey : 'default';
    }

    setAnimation(seqId) {
      if (!this.mesh || !this.mesh.seqs || !this.mesh.seqs.length) {
        this.seqId = seqId;
        return;
      }
      const found = this.mesh.seqs.find((s) => s.id === seqId) || this.mesh.seqs[0];
      this.seq = found;
      this.seqId = found.id;
      this.animCursor = 0;
    }

    async loadBot(bot, assetBaseOverride) {
      if (!this.supported || !bot) return;
      const token = ++this._loadToken;
      const base = assetBaseOverride !== undefined ? assetBaseOverride : this.assetBase;
      this.accent = hexToRgb(bot.accent || this.opts.accent || '#f4b740');

      const meshUrl = bot.meshFile
        ? (base + bot.meshFile)
        : `${base}data/meshes/${bot.mesh}.json`;
      const texUrl = bot.skinImg ? (base + bot.skinImg) : null;

      let meshPromise;
      if (Array.isArray(bot.parts) && bot.parts.length > 0) {
        meshPromise = this._loadModularBot(bot, base);
      } else {
        meshPromise = this._loadMeshUrl(meshUrl, base, bot.animFile ? (base + bot.animFile) : null);
      }

      const [meshData] = await Promise.all([
        meshPromise,
        texUrl ? this._loadTexture(texUrl, token) : Promise.resolve(),
      ]);
      if (token !== this._loadToken || this.destroyed) return;

      this.faceSlot = bot.faceSlot !== undefined
        ? bot.faceSlot
        : (meshData.faceSlot !== undefined && meshData.faceSlot >= 0
            ? meshData.faceSlot
            : (bot.mesh === 'Commando' ? 1.0 : 3.0));

      const cacheKey = bot.parts ? (`mod:${bot.id}`) : meshUrl;
      if (this.meshName !== cacheKey) {
        this._bindMesh(meshData, cacheKey, bot.collision || meshData.collision);
      } else if (bot.collision) {
        const floorScale = Math.max(0.8, (meshData.radius || 0.45) / 0.45);
        this._updateHitbox(bot.collision, floorScale);
      }

      this.setAnimation(this.seqId);
      if (this.onSeqsReady) this.onSeqsReady(this.mesh.seqs, this.seqId);
    }

    async _loadAnimUrl(animUrl) {
      if (!animUrl) return null;
      if (ANIM_CACHE.has(animUrl)) return ANIM_CACHE.get(animUrl);
      const p = fetch(animUrl).then((r) => {
        if (!r.ok) throw new Error(`Anim HTTP ${r.status}: ${animUrl}`);
        return r.arrayBuffer();
      }).then((buf) => parseBAN(buf));
      ANIM_CACHE.set(animUrl, p);
      return p;
    }

    async _loadMeshUrl(url, base, animUrlOverride) {
      const cacheKey = animUrlOverride ? `${url}|${animUrlOverride}` : url;
      if (MESH_CACHE.has(cacheKey)) return MESH_CACHE.get(cacheKey);
      const p = (async () => {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`Mesh HTTP ${resp.status}: ${url}`);
        if (url.endsWith('.json')) {
          const raw = await resp.json();
          raw.kind = 'json';
          raw._idx = new Uint16Array(raw.idx);
          raw._wireIdx = buildWireIndices(raw._idx);
          raw._uv = new Float32Array(raw.uv);
          raw._slot = new Float32Array(raw.slot);
          raw._decoded = new Map();
          return raw;
        }
        const buf = await resp.arrayBuffer();
        const magic = td.decode(new Uint8Array(buf, 0, 4));
        if (magic === 'BVM1') {
          return parseBVM(buf);
        }
        if (magic === 'BSK1') {
          const bsk = parseBSK(buf);
          let anim = bsk.embeddedAnim;
          const aUrl = animUrlOverride || (bsk.animFile ? (base + bsk.animFile) : null);
          if (aUrl) {
            anim = await this._loadAnimUrl(aUrl);
          }
          attachAnimToBSK(bsk, anim);
          return bsk;
        }
        throw new Error('Unknown mesh format: ' + magic);
      })();
      MESH_CACHE.set(cacheKey, p);
      return p;
    }

    async _loadModularBot(bot, base) {
      const cacheKey = `mod:${base}:${bot.id}`;
      if (MESH_CACHE.has(cacheKey)) return MESH_CACHE.get(cacheKey);
      const p = (async () => {
        const partPromises = bot.parts.map((pt) => {
          const u = base + pt.meshFile;
          return fetch(u).then((r) => {
            if (!r.ok) throw new Error(`Part HTTP ${r.status}: ${u}`);
            return r.arrayBuffer();
          }).then((buf) => parseBSK(buf));
        });
        const animUrl = bot.animFile ? (base + bot.animFile) : null;
        const [partMeshes, anim] = await Promise.all([
          Promise.all(partPromises),
          animUrl ? this._loadAnimUrl(animUrl) : Promise.resolve(null),
        ]);
        return mergeBSKParts(partMeshes, bot.parts, anim, bot.id);
      })();
      MESH_CACHE.set(cacheKey, p);
      return p;
    }

    _getDecodedFrame(mesh, frameIndex) {
      if (mesh._decoded.has(frameIndex)) return mesh._decoded.get(frameIndex);
      let pair;
      if (mesh.kind === 'json') {
        const q = mesh.frames[frameIndex];
        const pos = new Float32Array(q.length);
        for (let i = 0; i < q.length; i++) pos[i] = q[i] * 0.001;
        pair = { pos, nrm: computeNormals(pos, mesh._idx) };
      } else if (mesh.kind === 'bvm') {
        const v3 = mesh.vCount * 3;
        const start = frameIndex * v3;
        const src = mesh._framesI16;
        const pos = new Float32Array(v3);
        const s = mesh.posScale;
        const ox = mesh.posOffset[0], oy = mesh.posOffset[1], oz = mesh.posOffset[2];
        for (let i = 0; i < mesh.vCount; i++) {
          pos[i * 3 + 0] = ox + src[start + i * 3 + 0] * s;
          pos[i * 3 + 1] = oy + src[start + i * 3 + 1] * s;
          pos[i * 3 + 2] = oz + src[start + i * 3 + 2] * s;
        }
        pair = { pos, nrm: computeNormals(pos, mesh._idx) };
      } else if (mesh.kind === 'bsk') {
        pair = skinBSKFrame(mesh, frameIndex);
      } else {
        throw new Error('Unsupported mesh kind: ' + mesh.kind);
      }
      // Keep decoded frame cache bounded for very large meshes
      if (mesh._decoded.size > 160) {
        const firstKey = mesh._decoded.keys().next().value;
        mesh._decoded.delete(firstKey);
      }
      mesh._decoded.set(frameIndex, pair);
      return pair;
    }

    _bindMesh(mesh, cacheKey, collision) {
      const gl = this.gl;
      const h = mesh.height || 1.56;
      const r = mesh.radius || 0.45;
      const prevH = this.mesh?.height || null;
      const prevFrac = prevH ? this.targetY / prevH : null;

      this.mesh = mesh;
      this.meshName = cacheKey;
      this.baseTargetY = Math.max(0.28, h * 0.50);
      // Auto-scale default camera distance to fit creatures from tiny Pupae to giant Titans
      const fitDim = Math.max(h, r * 2.3);
      this.defaultDist = Math.max(1.8, fitDim * 2.15);
      if (this.opts.initialDist && Math.abs(h - 1.56) < 0.35 && r < 0.7) {
        this.defaultDist = this.opts.initialDist;
      }
      if (!prevH || Math.abs(h - prevH) > 0.65) {
        this.dist = this.defaultDist;
        this.targetY = this.baseTargetY;
      } else {
        this.targetY = Math.max(0.08, Math.min(h * 0.94, prevFrac * h));
      }

      const floorScale = Math.max(0.75, Math.min(2.8, r / 0.45));
      this._updateHitbox(collision || mesh.collision, floorScale);

      this.lastFrameA = -1;
      this.lastFrameB = -1;

      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufUv);
      gl.bufferData(gl.ARRAY_BUFFER, mesh._uv, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufSlot);
      gl.bufferData(gl.ARRAY_BUFFER, mesh._slot, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufIdx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh._idx, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufWireIdx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh._wireIdx, gl.STATIC_DRAW);
    }

    _loadTexture(url, token) {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (this.destroyed || (token !== undefined && token !== this._loadToken)) return resolve();
          const gl = this.gl;
          gl.bindTexture(gl.TEXTURE_2D, this.tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          this._setTexFilter(this.mode === 4);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = url;
      });
    }

    _uploadFramePair(fA, fB) {
      const gl = this.gl;
      if (fA !== this.lastFrameA) {
        const dA = this._getDecodedFrame(this.mesh, fA);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufPosA);
        gl.bufferData(gl.ARRAY_BUFFER, dA.pos, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufNormA);
        gl.bufferData(gl.ARRAY_BUFFER, dA.nrm, gl.DYNAMIC_DRAW);
        this.lastFrameA = fA;
      }
      if (fB !== this.lastFrameB) {
        const dB = this._getDecodedFrame(this.mesh, fB);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufPosB);
        gl.bufferData(gl.ARRAY_BUFFER, dB.pos, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufNormB);
        gl.bufferData(gl.ARRAY_BUFFER, dB.nrm, gl.DYNAMIC_DRAW);
        this.lastFrameB = fB;
      }
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
      const ch = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== cw || this.canvas.height !== ch) {
        this.canvas.width = cw;
        this.canvas.height = ch;
      }
    }

    _loop(now) {
      if (this.destroyed) return;
      const dt = Math.min(0.05, (now - this._lastTime) / 1000);
      this._lastTime = now;

      if (this.visible && this.mesh && this.seq) {
        if (this._camAnim) {
          this._camAnim.elapsed += dt;
          const t = Math.min(1, this._camAnim.elapsed / this._camAnim.dur);
          const e = 1 - Math.pow(1 - t, 3);
          const { from, to } = this._camAnim;
          this.yaw = from.yaw + (to.yaw - from.yaw) * e;
          this.pitch = from.pitch + (to.pitch - from.pitch) * e;
          this.dist = from.dist + (to.dist - from.dist) * e;
          this.targetY = from.targetY + (to.targetY - from.targetY) * e;
          if (t >= 1) {
            this._camAnim = null;
            this._emitCameraChange();
          }
        } else if (this.turntable) {
          this.yaw += dt * this.turntableSpeed;
        }
        if (this.playing) {
          const n = this.seq.frames.length;
          if (n > 1) {
            this.animCursor += dt * (this.seq.fps || 20) * this.speed;
            if (this.seq.loop) {
              this.animCursor = this.animCursor % n;
            } else {
              this.animCursor = Math.min(this.animCursor, n - 1.0001);
            }
          } else {
            this.animCursor = 0;
          }
        }
        this.render(now * 0.001);
      }
      this._raf = requestAnimationFrame((t) => this._loop(t));
    }

    render(timeSec) {
      const gl = this.gl;
      this._resize();
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      const proj = mat4Perspective(36 * Math.PI / 180, aspect, 0.05, 60);
      const camX = Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist;
      const camY = this.targetY + Math.sin(this.pitch) * this.dist;
      const camZ = Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist;
      const view = mat4LookAt([camX, camY, camZ], [0, this.targetY, 0], [0, 1, 0]);
      const model = mat4Identity();
      const vp = mat4Mul(proj, view);
      const mvp = mat4Mul(vp, model);

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      // 1. Floor pedestal rings
      this._drawLines(this.bufFloorPos, this.bufFloorCol, this.floorCount, mvp);

      // 2. Upload current animated vertex frame pair
      const frames = this.seq.frames;
      const n = frames.length;
      const idx0 = Math.floor(this.animCursor) % n;
      const idx1 = this.seq.loop ? (idx0 + 1) % n : Math.min(idx0 + 1, n - 1);
      const lerp = n > 1 ? (this.animCursor - Math.floor(this.animCursor)) : 0;
      this._uploadFramePair(frames[idx0], frames[idx1]);

      const idxType = this.mesh._idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;

      // 3. Draw character mesh
      const p = this.progMesh;
      gl.useProgram(p);
      gl.uniformMatrix4fv(gl.getUniformLocation(p, 'uMvp'), false, mvp);
      gl.uniformMatrix4fv(gl.getUniformLocation(p, 'uModel'), false, model);
      gl.uniform1f(gl.getUniformLocation(p, 'uLerp'), lerp);
      gl.uniform3f(gl.getUniformLocation(p, 'uCamPos'), camX, camY, camZ);
      gl.uniform3fv(gl.getUniformLocation(p, 'uAccent'), this.accent);
      const tint = TEAM_TINTS[this.team] || TEAM_TINTS.default;
      gl.uniform3fv(gl.getUniformLocation(p, 'uTeamTint'), tint.rgb);
      gl.uniform1f(gl.getUniformLocation(p, 'uTeamAmt'), tint.amt);
      gl.uniform1f(gl.getUniformLocation(p, 'uFaceSlot'), this.faceSlot ?? -1.0);
      gl.uniform1i(gl.getUniformLocation(p, 'uMode'), this.mode);
      gl.uniform1f(gl.getUniformLocation(p, 'uTime'), timeSec);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(gl.getUniformLocation(p, 'uTex'), 0);

      this._bindAttr(p, 'aPosA', this.bufPosA, 3);
      this._bindAttr(p, 'aPosB', this.bufPosB, 3);
      this._bindAttr(p, 'aNormA', this.bufNormA, 3);
      this._bindAttr(p, 'aNormB', this.bufNormB, 3);
      this._bindAttr(p, 'aUv', this.bufUv, 2);
      this._bindAttr(p, 'aSlot', this.bufSlot, 1);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufIdx);
      if (this.mode === 1 || this.mode === 3) {
        gl.depthMask(false);
        gl.drawElements(gl.TRIANGLES, this.mesh._idx.length, idxType, 0);
        gl.depthMask(true);
      } else {
        gl.drawElements(gl.TRIANGLES, this.mesh._idx.length, idxType, 0);
      }

      // 4. Wireframe overlay
      if (this.mode === 2 || this.mode === 1) {
        const pw = this.progWire;
        gl.useProgram(pw);
        gl.uniformMatrix4fv(gl.getUniformLocation(pw, 'uMvp'), false, mvp);
        gl.uniform1f(gl.getUniformLocation(pw, 'uLerp'), lerp);
        if (this.mode === 2) {
          gl.uniform4f(gl.getUniformLocation(pw, 'uColor'), 0.32, 0.83, 1.0, 0.78);
        } else {
          gl.uniform4f(gl.getUniformLocation(pw, 'uColor'), this.accent[0], this.accent[1], this.accent[2], 0.16);
        }
        this._bindAttr(pw, 'aPosA', this.bufPosA, 3);
        this._bindAttr(pw, 'aPosB', this.bufPosB, 3);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufWireIdx);
        const wType = this.mesh._wireIdx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
        gl.drawElements(gl.LINES, this.mesh._wireIdx.length, wType, 0);
      }

      // 5. Collision cylinder + Headshot zone
      if (this.mode === 3 || this.showHitbox) {
        this._drawLines(this.bufHbPos, this.bufHbCol, this.hbCount, mvp);
      }
    }

    _bindAttr(prog, name, buf, size) {
      const gl = this.gl;
      const loc = gl.getAttribLocation(prog, name);
      if (loc < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    }

    _drawLines(posBuf, colBuf, count, mvp) {
      const gl = this.gl;
      const pl = this.progLine;
      gl.useProgram(pl);
      gl.uniformMatrix4fv(gl.getUniformLocation(pl, 'uMvp'), false, mvp);
      this._bindAttr(pl, 'aPos', posBuf, 3);
      this._bindAttr(pl, 'aCol', colBuf, 4);
      gl.drawArrays(gl.LINES, 0, count);
    }

    snapshotDataUrl() {
      this.render(performance.now() * 0.001);
      return this.canvas.toDataURL('image/png');
    }

    destroy() {
      this.destroyed = true;
      if (this._raf) cancelAnimationFrame(this._raf);
      if (this._io) this._io.disconnect();
    }
  }

  window.UTBotStage = UTBotStage;
})();
