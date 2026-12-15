/* UT99 Bot Studio — Zero-Dependency WebGL Real-Time Character Renderer
 * Supports all 5 UT99 LodMesh classes, smooth vertex-frame animation, 2x2 skin atlases,
 * 5 custom GLSL render modes (Studio, Hologram, Wireframe, Hitbox X-Ray, 1999 Crisp),
 * team armor tinting, interactive 3D orbit/zoom, and 2K PNG snapshot export.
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

      vec3 texCol = texture2D(uTex, vUv).rgb;

      // Apply optional UT team tint to armor slots (never tint face slot)
      float isFace = 1.0 - step(0.5, abs(vSlot - uFaceSlot));
      float tintMask = uTeamAmt * (1.0 - isFace);
      if (tintMask > 0.01) {
        float lum = dot(texCol, vec3(0.299, 0.587, 0.114));
        vec3 tinted = mix(texCol, uTeamTint * (0.35 + lum * 1.15), 0.68);
        texCol = mix(texCol, tinted, tintMask);
      }

      if (uMode == 1) {
        // UT99 Hologram mode (cyan/gold Fresnel + animated scanlines)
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
        // 1999 Crisp: punchy retro lighting
        vec3 L = normalize(vec3(0.4, 0.7, 0.6));
        float d = max(dot(N, L), 0.0);
        vec3 col = texCol * (0.48 + d * 0.68);
        gl_FragColor = vec4(col, 1.0);
        return;
      }

      // 0: Studio 3-point PBR-inspired lighting + team-accent rim light
      vec3 Lkey  = normalize(vec3(0.55, 0.58, 0.62));
      vec3 Lfill = normalize(vec3(-0.72, 0.22, 0.58));
      vec3 Lrim  = normalize(vec3(-0.48, 0.48, -0.74));

      float dKey  = max(dot(N, Lkey), 0.0);
      float dFill = max(dot(N, Lfill), 0.0);
      float dRim  = max(dot(N, Lrim), 0.0);

      vec3 H = normalize(Lkey + V);
      float spec = pow(max(dot(N, H), 0.0), 26.0) * 0.22;

      vec3 light = vec3(0.24, 0.26, 0.31)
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

  // Minimal 4x4 matrix math (column-major for WebGL)
  function mat4Identity() {
    return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  }
  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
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
    let rl = 1 / Math.hypot(zx, zy, zz);
    zx *= rl; zy *= rl; zz *= rl;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    rl = 1 / Math.hypot(xx, xy, xz);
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
  function mat4RotY(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return new Float32Array([
      c, 0, -s, 0,
      0, 1, 0, 0,
      s, 0, c, 0,
      0, 0, 0, 1,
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
    const seen = new Set();
    const out = [];
    for (let i = 0; i < idx.length; i += 3) {
      const tri = [idx[i], idx[i + 1], idx[i + 2]];
      for (let e = 0; e < 3; e++) {
        const a = tri[e], b = tri[(e + 1) % 3];
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push(a, b);
        }
      }
    }
    return new Uint16Array(out);
  }

  function buildFloorAndHitboxGeometry() {
    // Ground pedestal rings + subtle tactical grid
    const floorPos = [];
    const floorCol = [];
    const pushLine = (arrP, arrC, x0, y0, z0, x1, y1, z1, r, g, b, a) => {
      arrP.push(x0, y0, z0, x1, y1, z1);
      arrC.push(r, g, b, a, r, g, b, a);
    };

    const segs = 48;
    [0.55, 0.92, 1.32].forEach((rad, ri) => {
      const alpha = ri === 0 ? 0.42 : ri === 1 ? 0.22 : 0.1;
      const col = ri === 0 ? [0.32, 0.83, 1.0] : [0.96, 0.72, 0.25];
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        pushLine(floorPos, floorCol,
          Math.cos(a0) * rad, 0.002, Math.sin(a0) * rad,
          Math.cos(a1) * rad, 0.002, Math.sin(a1) * rad,
          col[0], col[1], col[2], alpha);
      }
    });
    // Crosshair ticks
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      pushLine(floorPos, floorCol,
        Math.cos(a) * 0.48, 0.002, Math.sin(a) * 0.48,
        Math.cos(a) * 1.4, 0.002, Math.sin(a) * 1.4,
        0.32, 0.83, 1.0, 0.18);
    }

    // Real UT99 Collision Cylinder: CollisionRadius = 17 uu (0.34m), CollisionHeight = 39 uu half-height (total 1.56m)
    // Sniper headshot threshold: z > 0.62 * CollisionHeight above center => y > (1 + 0.62) * 0.78 = 1.2636m
    const hbPos = [];
    const hbCol = [];
    const R = 17 * 0.02;      // 0.34m
    const H = 78 * 0.02;      // 1.56m
    const HS_Y = H * 0.5 + (39 * 0.02) * 0.62; // 1.2636m

    const drawRing = (y, col, alpha) => {
      for (let i = 0; i < 36; i++) {
        const a0 = (i / 36) * Math.PI * 2;
        const a1 = ((i + 1) / 36) * Math.PI * 2;
        pushLine(hbPos, hbCol, Math.cos(a0) * R, y, Math.sin(a0) * R, Math.cos(a1) * R, y, Math.sin(a1) * R, col[0], col[1], col[2], alpha);
      }
    };
    drawRing(0.01, [0.32, 0.83, 1.0], 0.75);
    drawRing(H * 0.5, [0.32, 0.83, 1.0], 0.35);
    drawRing(HS_Y, [1.0, 0.31, 0.47], 0.95);
    drawRing(H, [1.0, 0.31, 0.47], 0.95);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      pushLine(hbPos, hbCol, x, 0.01, z, x, HS_Y, z, 0.32, 0.83, 1.0, 0.48);
      pushLine(hbPos, hbCol, x, HS_Y, z, x, H, z, 1.0, 0.31, 0.47, 0.85);
    }
    // Eye-height gaze laser (BaseEyeHeight = 27 uu above center => y = 0.78 + 0.54 = 1.32m)
    pushLine(hbPos, hbCol, 0, 1.32, 0, 0, 1.32, 1.35, 0.96, 0.72, 0.25, 0.95);

    return {
      floorPos: new Float32Array(floorPos),
      floorCol: new Float32Array(floorCol),
      floorCount: floorPos.length / 3,
      hbPos: new Float32Array(hbPos),
      hbCol: new Float32Array(hbCol),
      hbCount: hbPos.length / 3,
    };
  }

  const MESH_CACHE = new Map();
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

      const gl = this.gl;
      this.progMesh = compileProgram(gl, VS_MESH, FS_MESH);
      this.progLine = compileProgram(gl, VS_LINE, FS_LINE);
      this.progWire = compileProgram(gl, VS_WIRE, FS_WIRE);

      this.geom = buildFloorAndHitboxGeometry();
      this.bufFloorPos = this._makeBuf(this.geom.floorPos);
      this.bufFloorCol = this._makeBuf(this.geom.floorCol);
      this.bufHbPos = this._makeBuf(this.geom.hbPos);
      this.bufHbCol = this._makeBuf(this.geom.hbCol);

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

      // Camera & state
      this.yaw = opts.initialYaw ?? -0.45;
      this.pitch = opts.initialPitch ?? 0.12;
      this.dist = opts.initialDist ?? 3.35;
      this.baseTargetY = opts.targetY ?? 0.86;
      this.targetY = this.baseTargetY;
      this._camAnim = null;
      this.onCameraChange = opts.onCameraChange || null;
      this.turntable = opts.turntable ?? true;
      this.turntableSpeed = opts.turntableSpeed ?? 0.34;
      this.mode = opts.mode ?? 0;
      this.showHitbox = !!opts.showHitbox;
      this.team = 'default';
      this.accent = hexToRgb('#f4b740');

      this.mesh = null;
      this.meshName = null;
      this.seq = null;
      this.seqId = 'Breath1';
      this.playing = true;
      this.speed = 1.0;
      this.animCursor = 0;
      this.lastFrameA = -1;
      this.lastFrameB = -1;
      this.frameCache = new Map();
      this.visible = true;
      this.destroyed = false;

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
          const maxY = (this.mesh?.height || 1.56) * 0.94;
          const panScale = this.dist * 0.0018;
          this.targetY = Math.max(0.14, Math.min(maxY, this.targetY + dy * panScale));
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
        const newDist = Math.max(0.58, Math.min(4.8, oldDist * Math.exp(e.deltaY * 0.0014)));
        const rect = el.getBoundingClientRect();
        const ndcY = 1.0 - 2.0 * ((e.clientY - rect.top) / Math.max(1, rect.height));
        const halfH = oldDist * Math.tan((36 * Math.PI) / 360);
        const maxY = (this.mesh?.height || 1.56) * 0.93;
        const minY = 0.14;
        const cursorY = Math.max(
          minY,
          Math.min(maxY, this.targetY + (ndcY * halfH) / Math.max(0.35, Math.cos(this.pitch)))
        );

        if (newDist < oldDist) {
          // Zooming in: glide targetY toward whatever height (e.g. face) is under the cursor
          const zoomFrac = 1 - newDist / oldDist;
          const pull = Math.min(1, zoomFrac * 2.15);
          this.targetY = Math.max(minY, Math.min(maxY, this.targetY + (cursorY - this.targetY) * pull));
        } else if (newDist > oldDist) {
          // Zooming out: smoothly re-center on full body as distance returns toward default
          const defaultDist = this.opts.initialDist ?? 3.35;
          if (newDist >= defaultDist) {
            this.targetY = this.baseTargetY;
          } else {
            const relax = Math.min(1, (newDist - oldDist) / Math.max(0.25, defaultDist - oldDist));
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
      const isFace = this.dist < 1.55 && this.targetY > h * 0.68;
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
        dist: this.opts.initialDist ?? 3.35,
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
        dist: 0.88,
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
      if (!this.mesh) { this.seqId = seqId; return; }
      const found = this.mesh.seqs.find((s) => s.id === seqId) || this.mesh.seqs[0];
      this.seq = found;
      this.seqId = found.id;
      this.animCursor = 0;
    }

    async loadBot(bot) {
      if (!this.supported) return;
      this.accent = hexToRgb(bot.accent || '#f4b740');
      this.faceSlot = bot.mesh === 'Commando' ? 1.0 : 3.0;

      // Load mesh (cached per class) + skin texture in parallel
      const [meshData] = await Promise.all([
        this._loadMesh(bot.mesh),
        this._loadTexture(this.assetBase + bot.skinImg),
      ]);

      if (this.meshName !== bot.mesh) {
        this._bindMesh(meshData);
      }
      this.setAnimation(this.seqId || 'Breath1');
    }

    async _loadMesh(meshName) {
      const cacheKey = this.assetBase + meshName;
      if (MESH_CACHE.has(cacheKey)) return MESH_CACHE.get(cacheKey);
      const p = fetch(`${this.assetBase}data/meshes/${meshName}.json`).then((r) => {
        if (!r.ok) throw new Error(`Mesh HTTP ${r.status}`);
        return r.json();
      }).then((raw) => {
        raw._idx = new Uint16Array(raw.idx);
        raw._wireIdx = buildWireIndices(raw._idx);
        raw._uv = new Float32Array(raw.uv);
        raw._slot = new Float32Array(raw.slot);
        raw._decoded = new Map();
        return raw;
      });
      MESH_CACHE.set(cacheKey, p);
      return p;
    }

    _getDecodedFrame(mesh, frameIndex) {
      if (mesh._decoded.has(frameIndex)) return mesh._decoded.get(frameIndex);
      const q = mesh.frames[frameIndex];
      const pos = new Float32Array(q.length);
      for (let i = 0; i < q.length; i++) pos[i] = q[i] * 0.001;
      const nrm = computeNormals(pos, mesh._idx);
      const pair = { pos, nrm };
      mesh._decoded.set(frameIndex, pair);
      return pair;
    }

    _bindMesh(mesh) {
      const gl = this.gl;
      const prevH = this.mesh?.height || null;
      const prevFrac = prevH ? this.targetY / prevH : null;
      this.mesh = mesh;
      this.meshName = mesh.mesh;
      this.baseTargetY = Math.max(0.75, mesh.height * 0.50);
      this.targetY = prevFrac !== null
        ? Math.max(0.14, Math.min(mesh.height * 0.93, prevFrac * mesh.height))
        : this.baseTargetY;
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

    _loadTexture(url) {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (this.destroyed) return resolve();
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
          this.animCursor += dt * this.seq.fps * this.speed;
          const n = this.seq.frames.length;
          if (this.seq.loop) {
            this.animCursor = this.animCursor % n;
          } else {
            this.animCursor = Math.min(this.animCursor, n - 1.0001);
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
      const proj = mat4Perspective(36 * Math.PI / 180, aspect, 0.05, 30);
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

      // 1. Draw floor pedestal lines
      this._drawLines(this.bufFloorPos, this.bufFloorCol, this.geom.floorCount, mvp);

      // 2. Upload current animated vertex frame pair
      const frames = this.seq.frames;
      const n = frames.length;
      const idx0 = Math.floor(this.animCursor) % n;
      const idx1 = this.seq.loop ? (idx0 + 1) % n : Math.min(idx0 + 1, n - 1);
      const lerp = this.animCursor - Math.floor(this.animCursor);
      this._uploadFramePair(frames[idx0], frames[idx1]);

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
      gl.uniform1f(gl.getUniformLocation(p, 'uFaceSlot'), this.faceSlot ?? 3.0);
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
        gl.drawElements(gl.TRIANGLES, this.mesh._idx.length, gl.UNSIGNED_SHORT, 0);
        gl.depthMask(true);
      } else {
        gl.drawElements(gl.TRIANGLES, this.mesh._idx.length, gl.UNSIGNED_SHORT, 0);
      }

      // 4. Wireframe overlay (for Wireframe mode & Hologram subtle edge accent)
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
        gl.drawElements(gl.LINES, this.mesh._wireIdx.length, gl.UNSIGNED_SHORT, 0);
      }

      // 5. Real UT99 Collision Cylinder + Headshot Zone (mode 3 or toggle)
      if (this.mode === 3 || this.showHitbox) {
        this._drawLines(this.bufHbPos, this.bufHbCol, this.geom.hbCount, mvp);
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
  }

  window.UTBotStage = UTBotStage;
})();
