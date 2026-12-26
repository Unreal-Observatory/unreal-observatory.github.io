/* The photo studio: draws characters on a coloured paper backdrop.
 * Painter = one WebGL canvas that can draw any number of figures, each in its own rectangle.
 * Stage   = one figure with camera, poses and pointer control (Bots page).
 * The backdrop itself is CSS; the canvas is transparent and only adds figure and shadow.
 */
import { loadMesh, loadGun, loadGrips, gunStill, frame, held, footing, mat4Mul, mat4Perspective, mat4LookAt } from './meshes.js';

const FOV = (28 * Math.PI) / 180;
// Idle poses are not all built facing the same way; this turns each game to the same three-quarter view.
export const FRONT = { unreal: -0.4, ut99: -0.35, ut2003: -0.45, ut2004: -0.4, ut3: -0.5, ut4: -0.3 };
const FLYERS = { 'sp-gasbag': 0.75, 'sp-fly': 0.6, 'sp-manta': 0.45, 'sp-devilfish': 0.4 };

const VS_FIGURE = `
attribute vec3 aPosA; attribute vec3 aPosB; attribute vec3 aNrmA; attribute vec3 aNrmB;
attribute vec2 aUv; attribute float aSlot;
uniform mat4 uVP; uniform mat4 uModel; uniform float uLerp; uniform float uFace;
varying vec2 vUv; varying float vCloth; varying vec3 vN; varying vec3 vW;
void main() {
  vec4 w = uModel * vec4(mix(aPosA, aPosB, uLerp), 1.0);
  vW = w.xyz;
  vN = mat3(uModel) * mix(aNrmA, aNrmB, uLerp);
  vUv = aUv;
  vCloth = abs(aSlot - uFace) < 0.5 ? 0.0 : 1.0;
  gl_Position = uVP * w;
}`;

const FS_FIGURE = `
precision highp float;
uniform sampler2D uTex; uniform vec3 uCam; uniform vec3 uPaper; uniform vec3 uInk;
uniform float uLift; uniform float uTime; uniform int uMode; uniform vec4 uTeam;
varying float vCloth; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCam - vW);
  float edge = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec4 t = texture2D(uTex, vUv);
  if (t.a < 0.08) discard;
  float grey = dot(t.rgb, vec3(0.3, 0.59, 0.11));
  t.rgb = mix(t.rgb, uTeam.rgb * (0.12 + grey * 1.7), uTeam.a * vCloth);
  if (uMode == 1) {
    float scan = 0.80 + 0.20 * sin(vW.y * 130.0 - uTime * 4.0);
    gl_FragColor = vec4(uInk * (0.35 + grey * 0.9 + edge) * scan, 0.22 + grey * 0.35 + edge * 0.6);
    return;
  }
  if (uMode == 2) { gl_FragColor = vec4(mix(uPaper, uInk, 0.06 + edge * 0.16), 1.0); return; }
  vec3 key  = normalize(vec3(0.62, 0.72, 0.66));
  vec3 fill = normalize(vec3(-0.80, 0.18, 0.60));
  vec3 kick = normalize(vec3(-0.55, 0.45, -0.80));
  if (uMode == 4) {
    gl_FragColor = vec4(t.rgb * (0.55 + 0.75 * max(dot(N, key), 0.0)), 1.0);
    return;
  }
  vec3 bounce = mix(vec3(0.5), uPaper, 0.6);
  vec3 light = mix(bounce * 0.42, vec3(0.44, 0.45, 0.48), N.y * 0.5 + 0.5)
             + vec3(1.02, 0.98, 0.92) * max(dot(N, key), 0.0)
             + (bounce * 0.5 + 0.12) * max(dot(N, fill), 0.0);
  float shine = pow(max(dot(N, normalize(key + V)), 0.0), 32.0) * 0.20;
  vec3 c = t.rgb * light * uLift;
  c += shine + (uPaper * 0.55 + 0.22) * (edge * 0.55 + max(dot(N, kick), 0.0) * 0.18) * edge;
  c = c / (1.0 + max(c - 0.72, 0.0));
  gl_FragColor = vec4(c, uMode == 3 ? 0.80 : 1.0);
}`;

// The mesh again, flattened onto the floor away from the key light.
const VS_SHADOW = `
attribute vec3 aPosA; attribute vec3 aPosB;
uniform mat4 uVP; uniform mat4 uModel; uniform float uLerp;
varying float vFar;
void main() {
  vec4 w = uModel * vec4(mix(aPosA, aPosB, uLerp), 1.0);
  vec2 p = w.xz - vec2(0.86, 0.62) * max(w.y, 0.0);
  vFar = length(p);
  gl_Position = uVP * vec4(p.x, 0.002, p.y, 1.0);
}`;
const FS_SHADOW = `
precision mediump float;
uniform vec3 uColor; uniform float uAlpha; uniform float uReach; varying float vFar;
void main() { gl_FragColor = vec4(uColor, uAlpha * (1.0 - smoothstep(0.1, uReach, vFar))); }`;

const VS_BLOB = `
attribute vec2 aPos; uniform mat4 uVP; uniform float uSize; varying vec2 vP;
void main() { vP = aPos; gl_Position = uVP * vec4(aPos.x * uSize, 0.001, aPos.y * uSize, 1.0); }`;
const FS_BLOB = `
precision mediump float; varying vec2 vP; uniform vec3 uColor; uniform float uAlpha;
void main() { float d = max(0.0, 1.0 - length(vP)); gl_FragColor = vec4(uColor, uAlpha * d * d); }`;

const VS_FLAT = `
attribute vec3 aPosA; attribute vec3 aPosB; uniform mat4 uVP; uniform mat4 uModel; uniform float uLerp;
void main() { gl_Position = uVP * uModel * vec4(mix(aPosA, aPosB, uLerp), 1.0); }`;
const FS_FLAT = `precision mediump float; uniform vec4 uRgba; void main() { gl_FragColor = uRgba; }`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, a = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const n = gl.getActiveUniform(p, i).name;
    u[n] = gl.getUniformLocation(p, n);
  }
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) {
    const n = gl.getActiveAttrib(p, i).name;
    a[n] = gl.getAttribLocation(p, n);
  }
  return { p, u, a };
}

const picture = (src) => new Promise((res) => {
  const i = new Image();
  i.onload = () => res(i);
  i.onerror = () => res(null);
  i.src = src;
});

export const MODES = { lit: 0, holo: 1, wire: 2, hitbox: 3, retro: 4 };

export class Painter {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    const want = { alpha: true, antialias: true, stencil: true, premultipliedAlpha: false, ...opts };
    this.gl = canvas.getContext('webgl2', want) || canvas.getContext('webgl', want);
    if (!this.gl) return;
    const gl = this.gl;
    this.v2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    if (!this.v2) gl.getExtension('OES_element_index_uint');
    this.figure = program(gl, VS_FIGURE, FS_FIGURE);
    this.shadow = program(gl, VS_SHADOW, FS_SHADOW);
    this.blob = program(gl, VS_BLOB, FS_BLOB);
    this.flat = program(gl, VS_FLAT, FS_FLAT);
    this.quad = this.buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.box = gl.createBuffer();
  }

  get ok() { return !!this.gl; }

  buffer(data, target) {
    const gl = this.gl, b = gl.createBuffer(), t = target || gl.ARRAY_BUFFER;
    gl.bindBuffer(t, b);
    gl.bufferData(t, data, gl.STATIC_DRAW);
    return b;
  }

  async load(bot, base) {
    const gl = this.gl;
    const [mesh, img] = await Promise.all([loadMesh(bot, base), picture(base + bot.skinImg)]);
    const fig = {
      bot, mesh,
      uv: this.buffer(mesh._uv),
      slot: this.buffer(mesh._slot || new Float32Array(mesh._uv.length / 2)),
      face: bot.faceSlot ?? (bot.mesh === 'Commando' || /commando/i.test(bot.mesh || '') ? 1 : base.includes('ut99') ? 3 : mesh.faceSlot ?? -1),
      idx: this.buffer(mesh._idx, gl.ELEMENT_ARRAY_BUFFER),
      wire: null,
      posA: gl.createBuffer(), posB: gl.createBuffer(), nrmA: gl.createBuffer(), nrmB: gl.createBuffer(),
      fa: -1, fb: -1,
      type: mesh._idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
      tex: this.texture(img),
      poses: mesh.seqs, pose: mesh.seqs[0], time: 0,
      yaw: 0, lift: FLYERS[bot.id] || 0,
    };
    fig.foot = footing(mesh, fig.pose);
    fig.size = { height: fig.foot.height, radius: fig.foot.radius };
    return fig;
  }

  /* Standalone weapon figure for the Armory studio and portraits. */
  async loadWeapon(weapon, era) {
    const gl = this.gl, base = `/bots/${era}/`;
    const [mesh, img] = await Promise.all([
      loadGun(`${base}data/weapons/${weapon.id}.bvm`),
      picture(`${base}img/weapons/${weapon.id}.webp`),
    ]);
    const still = gunStill(mesh, era);
    const fig = {
      isWeapon: true, weapon, era, mesh,
      uv: this.buffer(mesh._uv),
      slot: this.buffer(mesh._slot || new Float32Array(mesh._uv.length / 2)),
      face: 0,
      idx: this.buffer(mesh._idx, gl.ELEMENT_ARRAY_BUFFER),
      wire: null,
      posA: this.buffer(still.pos), posB: this.buffer(still.pos),
      nrmA: this.buffer(still.nrm), nrmB: this.buffer(still.nrm),
      fa: 0, fb: 0,
      type: mesh._idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
      tex: this.texture(img),
      poses: [{ id: 'still', label: 'Display', fps: 1, loop: true, frames: [0] }],
      pose: { id: 'still', label: 'Display', fps: 1, loop: true, frames: [0] },
      time: 0, yaw: -0.45, lift: 0.24,
      foot: still.foot,
      size: { height: still.foot.height, radius: still.foot.radius },
    };
    return fig;
  }

  texture(img) {
    const gl = this.gl, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    if (this.v2) gl.generateMipmap(gl.TEXTURE_2D);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    return tex;
  }

  /* Puts a weapon into the figure's hand. weapon = an entry of data/weapons.json, null = empty hand. */
  async arm(fig, weapon, base) {
    const want = (fig.wants = weapon ? weapon.id : null);
    if (!weapon) { this.drop(fig); return; }
    const [mesh, img] = await Promise.all([
      loadGun(`${base}data/weapons/${weapon.id}.bvm`), picture(`${base}img/weapons/${weapon.id}.webp`),
      loadGrips(fig.mesh, `${base}data/weapons/grips.json`),
    ]);
    if (fig.wants !== want || fig.gone) return;
    const gl = this.gl;
    this.drop(fig);
    fig.gun = {
      weapon, mesh, face: 0, fa: -1, fb: -1, wire: null, tex: this.texture(img),
      uv: this.buffer(mesh._uv), slot: this.buffer(mesh._slot), idx: this.buffer(mesh._idx, gl.ELEMENT_ARRAY_BUFFER),
      type: gl.UNSIGNED_SHORT,
      posA: gl.createBuffer(), posB: gl.createBuffer(), nrmA: gl.createBuffer(), nrmB: gl.createBuffer(),
    };
    fig.fa = fig.fb = -1;
    this.reach(fig);
  }

  drop(fig) {
    if (fig.gun) this.release(fig.gun);
    fig.gun = null;
    this.reach(fig);
  }

  // A long gun needs more room in the picture than the empty hand, and UT3's Redeemer rises above the head.
  reach(fig) {
    const { cx, cz } = fig.foot, f = fig.pose.frames;
    let r = fig.body ?? (fig.body = fig.size.radius), top = 0;
    if (fig.gun) {
      for (let i = 0; i < f.length; i += Math.ceil(f.length / 3)) {
        const { pos } = held(fig.gun.mesh, fig.mesh, f[i]);
        for (let v = 0; v < pos.length; v += 3) {
          r = Math.max(r, Math.hypot(pos[v] - cx, pos[v + 2] - cz) * 0.9);
          top = Math.max(top, pos[v + 1] - fig.foot.floor);
        }
      }
    }
    fig.size.radius = r;
    fig.size.over = Math.max(0, top - fig.size.height);
  }

  release(fig) {
    if (!fig) return;
    const gl = this.gl;
    fig.gone = true;
    if (fig.gun) this.release(fig.gun);
    for (const k of ['uv', 'slot', 'idx', 'wire', 'posA', 'posB', 'nrmA', 'nrmB']) if (fig[k]) gl.deleteBuffer(fig[k]);
    gl.deleteTexture(fig.tex);
  }

  setPose(fig, id) {
    const p = fig.poses.find((s) => s.id === id);
    if (!p || p === fig.pose) return;
    fig.pose = p;
    fig.time = 0;
    fig.foot = footing(fig.mesh, p);
    this.reach(fig);
  }

  advance(fig, dt) {
    const n = fig.pose.frames.length;
    if (n < 2) return;
    fig.time += dt * (fig.pose.fps || 20);
    if (fig.pose.loop === false) fig.time = Math.min(fig.time, n - 1.001);
    else fig.time %= n;
  }

  begin(dprMax = 2) {
    const gl = this.gl, c = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, dprMax);
    const w = Math.max(1, Math.round(c.clientWidth * dpr)), h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.dpr = dpr;
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  }

  attr(prog, name, buf, size) {
    const gl = this.gl, loc = prog.a[name];
    if (loc === undefined || loc < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  }

  frames(fig) {
    if (fig.isWeapon) return 0;
    const gl = this.gl, f = fig.pose.frames, n = f.length;
    const i = Math.floor(fig.time) % n;
    const j = fig.pose.loop === false ? Math.min(i + 1, n - 1) : (i + 1) % n;
    const put = (part, key, want, pos, nrm) => {
      if (part[key] === want) return;
      const d = part === fig ? frame(fig.mesh, want) : held(part.mesh, fig.mesh, want);
      gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.bufferData(gl.ARRAY_BUFFER, d.pos, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, nrm); gl.bufferData(gl.ARRAY_BUFFER, d.nrm, gl.DYNAMIC_DRAW);
      part[key] = want;
    };
    for (const part of fig.gun ? [fig, fig.gun] : [fig]) {
      put(part, 'fa', f[i], part.posA, part.nrmA);
      put(part, 'fb', f[j], part.posB, part.nrmB);
    }
    return n > 1 ? fig.time - Math.floor(fig.time) : 0;
  }

  /* view: { rect:[x,y,w,h] css px from the top left, cam:{pitch,dist,y}, shift:[x,y] in half-screens,
   *         look:{ paper, ink, lift, shadow, mark }, mode, shadow:bool } */
  draw(fig, view) {
    const gl = this.gl, k = this.dpr;
    const [x, y, w, h] = view.rect.map((v) => Math.round(v * k));
    if (w < 2 || h < 2) return;
    const ch = gl.drawingBufferHeight;
    gl.viewport(x, ch - y - h, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, ch - y - h, w, h);

    const { cam, look } = view;
    const mode = view.mode || 0;
    const eye = [0, cam.y + Math.sin(cam.pitch) * cam.dist, Math.cos(cam.pitch) * cam.dist];
    const proj = mat4Perspective(FOV, w / h, 0.05, 80);
    if (view.shift) { proj[8] = -view.shift[0]; proj[9] = -view.shift[1]; }
    const vp = mat4Mul(proj, mat4LookAt(eye, [0, cam.y, 0], [0, 1, 0]));
    const s = Math.sin(-fig.yaw), c = Math.cos(-fig.yaw), { cx, cz, floor } = fig.foot;
    const model = new Float32Array([
      c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0,
      -(c * cx + s * cz), fig.lift - floor, s * cx - c * cz, 1,
    ]);
    const lerp = this.frames(fig);
    const parts = fig.gun ? [fig, fig.gun] : [fig];

    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);

    if (view.shadow !== false && mode !== 1) {
      const b = this.blob;
      gl.useProgram(b.p);
      gl.uniformMatrix4fv(b.u.uVP, false, vp);
      gl.uniform1f(b.u.uSize, Math.min(fig.size.radius * 1.5, fig.size.height * 0.62));
      gl.uniform3fv(b.u.uColor, look.shadow);
      gl.uniform1f(b.u.uAlpha, fig.lift ? 0.22 : 0.5);
      this.attr(b, 'aPos', this.quad, 2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      const q = this.shadow;
      gl.useProgram(q.p);
      gl.uniformMatrix4fv(q.u.uVP, false, vp);
      gl.uniformMatrix4fv(q.u.uModel, false, model);
      gl.uniform1f(q.u.uLerp, lerp);
      gl.uniform3fv(q.u.uColor, look.shadow);
      gl.uniform1f(q.u.uAlpha, 0.42);
      gl.uniform1f(q.u.uReach, fig.size.height * 1.15 + fig.lift);
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 0, 255);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      for (const part of parts) {
        this.attr(q, 'aPosA', part.posA, 3);
        this.attr(q, 'aPosB', part.posB, 3);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.idx);
        gl.drawElements(gl.TRIANGLES, part.mesh._idx.length, part.type, 0);
      }
      gl.disable(gl.STENCIL_TEST);
    }

    gl.enable(gl.DEPTH_TEST);
    const p = this.figure;
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uVP, false, vp);
    gl.uniformMatrix4fv(p.u.uModel, false, model);
    gl.uniform1f(p.u.uLerp, lerp);
    gl.uniform3fv(p.u.uCam, eye);
    gl.uniform3fv(p.u.uPaper, look.paper);
    gl.uniform3fv(p.u.uInk, look.ink);
    gl.uniform1f(p.u.uLift, look.lift || 1);
    gl.uniform1f(p.u.uTime, performance.now() / 1000);
    gl.uniform1i(p.u.uMode, mode);
    gl.activeTexture(gl.TEXTURE0);
    const near = mode === 4;
    if (mode === 1) gl.depthMask(false);
    for (const part of parts) {
      gl.bindTexture(gl.TEXTURE_2D, part.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : this.v2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      this.attr(p, 'aPosA', part.posA, 3); this.attr(p, 'aPosB', part.posB, 3);
      this.attr(p, 'aNrmA', part.nrmA, 3); this.attr(p, 'aNrmB', part.nrmB, 3);
      this.attr(p, 'aUv', part.uv, 2);
      this.attr(p, 'aSlot', part.slot, 1);
      gl.uniform1f(p.u.uFace, part.face);
      gl.uniform4fv(p.u.uTeam, part === fig && view.team ? view.team : [0, 0, 0, 0]);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.idx);
      gl.drawElements(gl.TRIANGLES, part.mesh._idx.length, part.type, 0);
    }
    gl.depthMask(true);

    if (mode === 1 || mode === 2) {
      const f = this.useFlat(vp, model, lerp, [...look.ink, mode === 2 ? 0.75 : 0.14]);
      gl.depthFunc(gl.LEQUAL);
      for (const part of parts) {
        if (!part.wire) part.wire = this.buffer(part.mesh._wireIdx, gl.ELEMENT_ARRAY_BUFFER);
        this.attr(f, 'aPosA', part.posA, 3); this.attr(f, 'aPosB', part.posB, 3);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.wire);
        gl.drawElements(gl.LINES, part.mesh._wireIdx.length, part.mesh._wireIdx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
      }
      gl.depthFunc(gl.LESS);
    }
    if (mode === 3) this.hitbox(fig, vp, look);
    gl.disable(gl.SCISSOR_TEST);
  }

  /* Copies the current WebGL drawing buffer into a plain 2D canvas via readPixels so screenshots
   * never depend on browser-specific ctx.drawImage(webglCanvas) / loseContext timing. */
  readCanvas() {
    const gl = this.gl;
    if (!gl || gl.isContextLost()) return null;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (w < 1 || h < 1) return null;
    gl.finish();
    const raw = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(w, h);
    const dst = img.data;
    const row = w * 4;
    for (let y = 0; y < h; y++) {
      const s = (h - 1 - y) * row, d = y * row;
      for (let x = 0; x < row; x += 4) {
        const a = raw[s + x + 3];
        if (!a) continue;
        if (a === 255) {
          dst[d + x] = raw[s + x];
          dst[d + x + 1] = raw[s + x + 1];
          dst[d + x + 2] = raw[s + x + 2];
          dst[d + x + 3] = 255;
        } else {
          // Painter.draw blends with SRC_ALPHA / ONE_MINUS_SRC_ALPHA and alpha ONE / ONE_MINUS_SRC_ALPHA,
          // so translucent pixels in the framebuffer are premultiplied; unpremultiply for 2D ImageData.
          const k = 255 / a;
          dst[d + x] = Math.min(255, Math.round(raw[s + x] * k));
          dst[d + x + 1] = Math.min(255, Math.round(raw[s + x + 1] * k));
          dst[d + x + 2] = Math.min(255, Math.round(raw[s + x + 2] * k));
          dst[d + x + 3] = a;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  useFlat(vp, model, lerp, rgba) {
    const gl = this.gl, f = this.flat;
    gl.useProgram(f.p);
    gl.uniformMatrix4fv(f.u.uVP, false, vp);
    gl.uniformMatrix4fv(f.u.uModel, false, model);
    gl.uniform1f(f.u.uLerp, lerp);
    gl.uniform4fv(f.u.uRgba, rgba);
    return f;
  }

  // Collision cylinder, headshot zone and eye line, in the game's own numbers.
  hitbox(fig, vp, look) {
    const gl = this.gl;
    const c = fig.bot.collision || fig.mesh.collision || { r: 17, h: 78, eye: 27, hs: 0.62, unitScale: 0.02 };
    const u = c.unitScale || 0.02, R = c.r * u, H = c.h * u;
    const hs = H / 2 + (H / 2) * (c.hs ?? 0.62), eye = H / 2 + (c.eye ?? c.h * 0.34) * u;
    const sn = Math.sin(-fig.yaw), cs = Math.cos(-fig.yaw), y0 = fig.lift;
    const turn = new Float32Array([cs, 0, -sn, 0, 0, 1, 0, 0, sn, 0, cs, 0, 0, y0, 0, 1]);
    const N = 40, ring = (y) => Array.from({ length: N + 1 }, (_, i) => {
      const a = (i / N) * Math.PI * 2;
      return [Math.cos(a) * R, y, Math.sin(a) * R];
    });
    const tube = (a, b) => ring(a).flatMap((p, i) => [...p, ...ring(b)[i]]);
    const put = (data, kind, rgba) => {
      const f = this.useFlat(vp, turn, 0, rgba);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.box);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
      this.attr(f, 'aPosA', this.box, 3); this.attr(f, 'aPosB', this.box, 3);
      gl.drawArrays(kind, 0, data.length / 3);
    };
    gl.depthMask(false);
    put(tube(0, hs), gl.TRIANGLE_STRIP, [...look.ink, 0.10]);
    put(tube(hs, H), gl.TRIANGLE_STRIP, [...look.mark, 0.34]);
    for (const y of [0.004, hs]) put(ring(y).flat(), gl.LINE_STRIP, [...look.ink, 0.8]);
    put(ring(H).flat(), gl.LINE_STRIP, [...look.mark, 1]);
    put([0, eye, 0, 0, eye, R * 4], gl.LINES, [...look.mark, 1]);
    gl.depthMask(true);
  }
}

export const fit = (fig, w, h, fillH = 0.8, fillW = 0.86) => {
  const t = 2 * Math.tan(FOV / 2), H = fig.size.height + (fig.size.over || 0) + fig.lift;
  return Math.max(H / (t * fillH), (fig.size.radius * 2) / (t * fillW * (w / h))) + fig.size.radius * 0.35;
};

export class Stage {
  constructor(canvas, { onCamera } = {}) {
    this.canvas = canvas;
    this.paint = new Painter(canvas);
    this.onCamera = onCamera || (() => {});
    this.fig = null;
    this.look = { paper: [0.2, 0.2, 0.2], ink: [1, 1, 1], shadow: [0, 0, 0], mark: [1, 0.85, 0.3], lift: 1 };
    this.mode = 0;
    this.speed = 1;
    this.playing = true;
    this.spin = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.zoom = 1;
    this.aim = null;      // height the camera looks at, null = whole body
    this.pitch = 0.05;
    this.shift = [0, 0];
    this.fill = [0.8, 0.86];
    this.token = 0;
    this.seen = true;
    if (!this.paint.ok) return;
    this.pointer();
    this.io = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; });
    this.io.observe(canvas);
    this.last = performance.now();
    const loop = (t) => {
      if (this.dead) return;
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      if (this.seen && this.fig) this.tick(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  get ok() { return this.paint.ok; }

  async show(bot, base, weapon = null) {
    const token = ++this.token;
    this.canvas.style.opacity = 0;
    let fig;
    try {
      fig = await this.paint.load(bot, base);
      if (weapon) {
        await this.paint.arm(fig, weapon, base);
        this.paint.setPose(fig, weapon.pose);
      }
    } catch (err) {
      if (token === this.token) throw err;
      return null;
    }
    if (token !== this.token || this.dead) { this.paint.release(fig); return null; }
    const old = this.fig;
    this.front = FRONT[base.split('/').filter(Boolean).pop()] || 0;
    this.base = base;
    fig.yaw = this.spin && old ? old.yaw : this.front;
    this.paint.release(old);
    this.fig = fig;
    if (this.aim !== null) this.aim = fig.size.height * 0.9;
    this.now = null;
    this.tick(0);
    this.canvas.style.opacity = 1;
    return fig;
  }

  async showWeapon(weapon, era) {
    const token = ++this.token;
    this.canvas.style.opacity = 0;
    let fig;
    try {
      fig = await this.paint.loadWeapon(weapon, era);
    } catch (err) {
      if (token === this.token) throw err;
      return null;
    }
    if (token !== this.token || this.dead) { this.paint.release(fig); return null; }
    const old = this.fig;
    this.front = -0.42;
    this.base = `/bots/${era}/`;
    fig.yaw = this.spin && old ? old.yaw : this.front;
    this.pitch = 0.14;
    this.paint.release(old);
    this.fig = fig;
    this.aim = null;
    this.now = null;
    this.tick(0);
    this.canvas.style.opacity = 1;
    return fig;
  }

  /* Weapon into the hand and the figure into the pose that goes with it; null puts it away again. */
  async arm(weapon) {
    const fig = this.fig;
    if (!fig) return;
    await this.paint.arm(fig, weapon, this.base);
    if (fig !== this.fig || (fig.gun?.weapon ?? null) !== weapon) return;
    if (weapon) this.setPose(weapon.pose);
    else if (fig.pose.held) this.setPose(fig.poses[0].id);
  }

  setPose(id) { if (this.fig) { this.paint.setPose(this.fig, id); this.playing = true; } }

  goal() {
    const f = this.fig, H = f.size.height + (f.size.over || 0) + f.lift;
    const whole = fit(f, this.canvas.clientWidth, this.canvas.clientHeight, ...this.fill);
    const close = this.aim !== null;
    return {
      dist: (close ? Math.max(0.7, f.size.height * 0.62) : whole) / this.zoom,
      y: close ? this.aim : H / 2,
      sy: close ? 0 : this.shift[1],
    };
  }

  tick(dt) {
    const g = this.goal();
    if (!this.now) this.now = { ...g };
    const k = 1 - Math.exp(-dt * 9);
    for (const n of ['dist', 'y', 'sy']) this.now[n] += (g[n] - this.now[n]) * k;
    if (this.spin && !this.drag) this.fig.yaw += dt * 0.32;
    if (this.playing) this.paint.advance(this.fig, dt * this.speed);
    this.paint.begin();
    this.paint.draw(this.fig, this.view([0, 0, this.canvas.clientWidth, this.canvas.clientHeight], this.shift[0]));
  }

  view(rect, sx) {
    return {
      rect, look: this.look, mode: this.mode, team: this.team, shift: [sx, this.now.sy],
      cam: { pitch: this.pitch, dist: this.now.dist, y: this.now.y },
    };
  }

  face(on) {
    this.aim = on ? this.fig.size.height * 0.9 : null;
    this.zoom = 1;
    if (on) { this.spin = false; this.fig.yaw = this.front * 0.5; this.pitch = 0.03; }
    this.onCamera();
  }

  pointer() {
    const el = this.canvas, fingers = new Map();
    let gap = 0;
    el.addEventListener('pointerdown', (e) => {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      el.setPointerCapture(e.pointerId);
      this.drag = true;
    });
    el.addEventListener('pointermove', (e) => {
      const p = fingers.get(e.pointerId);
      if (!p || !this.fig) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (gap) this.setZoom(this.zoom * (d / gap));
        gap = d;
        return;
      }
      this.fig.yaw -= dx * 0.009;
      if (e.pointerType === 'mouse') this.pitch = Math.max(-0.1, Math.min(1.1, this.pitch + dy * 0.006));
    });
    const up = (e) => { fingers.delete(e.pointerId); gap = 0; this.drag = fingers.size > 0; };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    // Plain scrolling moves the page; Ctrl or a pinch zooms.
    el.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      this.setZoom(this.zoom * Math.exp(-e.deltaY * 0.004));
    }, { passive: false });
  }

  setZoom(z) { this.zoom = Math.max(0.6, Math.min(4, z)); this.onCamera(); }

  // Portrait-format picture, with the backdrop painted in or as a cut-out.
  picture(paperCss, w = 1600, h = 2000) {
    const gl = this.paint.gl, f = this.fig;
    if (!gl || !f || gl.isContextLost()) return Promise.resolve(null);
    const c = this.canvas;
    const prevW = c.width, prevH = c.height, prevDpr = this.paint.dpr;
    const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) || [4096, 4096];
    const maxDim = Math.min(dims[0], dims[1], gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096);
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const rw = Math.max(2, Math.round(w * scale)), rh = Math.max(2, Math.round(h * scale));
    let layer = null;
    try {
      c.width = rw;
      c.height = rh;
      const bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight;
      this.paint.dpr = 1;
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, bw, bh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      const close = this.aim !== null;
      const H = f.size.height + (f.size.over || 0) + f.lift;
      const dist = (close ? Math.max(0.7, f.size.height * 0.62) : fit(f, bw, bh, 0.8, 0.86)) / this.zoom;
      const y = this.now ? this.now.y : (close ? this.aim : H / 2);
      this.paint.draw(f, {
        rect: [0, 0, bw, bh], look: this.look, mode: this.mode, team: this.team, shift: [0, 0],
        cam: { pitch: this.pitch, dist, y },
      });
      layer = this.paint.readCanvas();
    } finally {
      c.width = prevW;
      c.height = prevH;
      this.paint.dpr = prevDpr;
      if (this.fig && c.clientWidth > 0 && c.clientHeight > 0) this.tick(0);
    }
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const ctx = out.getContext('2d');
    if (paperCss) {
      const g = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, h * 0.75);
      paperCss.forEach((col, i) => g.addColorStop(i / (paperCss.length - 1), col));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (layer) ctx.drawImage(layer, 0, 0, w, h);
    return new Promise((res) => out.toBlob(res, 'image/png'));
  }

  destroy() {
    this.dead = true;
    this.io?.disconnect();
    this.paint.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
