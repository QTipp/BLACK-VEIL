// Thin WebGL2 helpers: programs with #define variants, textures, render targets.
// every sampler name owns one texture unit, so frame-constant textures stay bound across programs
const UNITS = { uAlb: 0, uNrm: 1, uEnv: 2, uLm0: 3, uLmA: 4, uLmB: 5, uLmD: 6, uRefl: 7, uReflB: 8, uShadow: 9, uKeyMap: 10, uDecal: 11, uSky: 12, uT: 13, uB: 14, uB2: 15, uSkA: 12, uSkN: 13, uSkM: 15, uRainMap: 14 };
export class GL {
  constructor(canvas, opt = {}) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.preserve });
    if (!gl) throw new Error('WebGL2 is not available in this browser.'); this.gl = gl; this.canvas = canvas;
    this.floatRT = !!gl.getExtension('EXT_color_buffer_float'); this.halfRT = this.floatRT || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); this.maxAniso = this.aniso ? gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1; this.programs = new Map(); this.cur = null;
    this.quad = gl.createVertexArray(); this.lost = false; this.stats = { draws: 0, tris: 0 };
  }
  program(name, vs, fs, defs = {}) {
    const key = name + JSON.stringify(defs); let p = this.programs.get(key); if (p) return p; const gl = this.gl; const D = Object.entries(defs).filter(([, v]) => v !== false && v !== undefined).map(([k, v]) => `#define ${k} ${v === true ? 1 : v}`).join('\n');
    const head = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow; precision highp samplerCube;\n' + D + '\n'; const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, head + s); gl.compileShader(o); return o; };
    const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs), pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); p = { name, pr, v, f, u: null, units: 0, head, vs, fs }; this.programs.set(key, p); return p;
  }
  finish(p) { // reflection happens on first use, letting drivers compile in parallel
    const gl = this.gl; if (!gl.getProgramParameter(p.pr, gl.LINK_STATUS)) { const lg = [gl.getShaderInfoLog(p.v), gl.getShaderInfoLog(p.f), gl.getProgramInfoLog(p.pr)].filter(Boolean).join('\n'); const src = (p.head + p.fs).split('\n'); const m = /ERROR: \d+:(\d+)/.exec(lg); throw new Error(`shader ${p.name}: ${lg}\n${m ? src.slice(Math.max(0, m[1] - 3), +m[1] + 2).join('\n') : ''}`); }
    p.u = {}; const n = gl.getProgramParameter(p.pr, gl.ACTIVE_UNIFORMS); gl.useProgram(p.pr); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p.pr, i), nm = a.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(p.pr, a.name); const smp = [gl.SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_3D].includes(a.type); const un = smp ? UNITS[nm] : -1; if (smp && un === undefined) throw new Error('sampler without a unit: ' + nm); p.u[nm] = { loc, type: a.type, size: a.size, unit: un }; if (smp) gl.uniform1i(loc, un); } this.cur = p; return p;
  }
  use(p) { if (!p.u) this.finish(p); if (this.cur !== p) { this.gl.useProgram(p.pr); this.cur = p; } return p; }
  set(name, v) {
    const u = this.cur.u[name]; if (!u) return; const gl = this.gl, l = u.loc; switch (u.type) {
      case gl.FLOAT: u.size > 1 ? gl.uniform1fv(l, v) : gl.uniform1f(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; case gl.INT: case gl.BOOL: gl.uniform1i(l, v); break; case gl.INT_VEC4: gl.uniform4iv(l, v); break; default: throw new Error('uniform type ' + name);
    }
  }
  tex(name, t) { const u = this.cur.u[name]; if (!u || !t) return; const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(t.target, t.id); }
  texture2D(w, h, o = {}) {
    const gl = this.gl, id = gl.createTexture(), T = o.target || gl.TEXTURE_2D; const t = { id, target: T, w, h, layers: o.layers || 0, ifmt: o.ifmt || gl.RGBA8 }; gl.bindTexture(T, id); const lv = o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
    if (o.layers) gl.texStorage3D(T, lv, t.ifmt, w, h, o.layers); else gl.texStorage2D(T, lv, t.ifmt, w, h); const mn = o.filter === 'nearest' ? gl.NEAREST : o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR; gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, mn); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, o.filter === 'nearest' ? gl.NEAREST : gl.LINEAR); const wr = o.wrap || gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(T, gl.TEXTURE_WRAP_T, o.wrapT || wr);
    if (o.aniso && this.aniso) gl.texParameterf(T, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, this.maxAniso)); if (o.shadow) { gl.texParameteri(T, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(T, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } return t;
  }
  upload(t, img, layer = 0, o = {}) { const gl = this.gl; gl.bindTexture(t.target, t.id); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); const f = o.fmt || gl.RGBA, ty = o.type || gl.UNSIGNED_BYTE; if (t.layers) { if (ArrayBuffer.isView(img)) gl.texSubImage3D(t.target, 0, 0, 0, layer, t.w, t.h, 1, f, ty, img); else gl.texSubImage3D(t.target, 0, 0, 0, layer, t.w, t.h, 1, f, ty, img); } else if (ArrayBuffer.isView(img)) gl.texSubImage2D(t.target, 0, 0, 0, t.w, t.h, f, ty, img); else gl.texSubImage2D(t.target, 0, 0, 0, f, ty, img); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }
  mips(t) { const gl = this.gl; gl.bindTexture(t.target, t.id); gl.generateMipmap(t.target); }
  target(w, h, o = {}) { // render target with optional msaa and depth
    const gl = this.gl; w = Math.max(1, w | 0); h = Math.max(1, h | 0); const hdr = o.hdr !== false && this.halfRT; const ifmt = o.ifmt || (hdr ? gl.RGBA16F : gl.RGBA8); const rt = { w, h, fb: gl.createFramebuffer(), tex: null, ms: null, depth: null, hdr }; rt.tex = this.texture2D(w, h, { ifmt, mips: o.mips }); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt.tex.id, 0);
    let s = o.samples || 0; if (s) { const sup = gl.getInternalformatParameter(gl.RENDERBUFFER, ifmt, gl.SAMPLES); s = Math.min(s, sup && sup.length ? sup[0] : 0); } rt.samples = s;
    if (s) { rt.ms = gl.createFramebuffer(); rt.cb = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.ms); gl.bindRenderbuffer(gl.RENDERBUFFER, rt.cb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, ifmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rt.cb); }
    if (o.depth) { rt.db = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rt.db); if (s) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rt.db); }
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) { if (hdr && !o.ifmt) { this.freeTarget(rt); this.halfRT = this.floatRT = false; return this.target(w, h, { ...o, hdr: false }); } console.warn('incomplete framebuffer', st); } return rt;
  }
  freeTarget(rt) { const gl = this.gl; if (!rt) return; gl.deleteTexture(rt.tex.id); gl.deleteFramebuffer(rt.fb); if (rt.ms) { gl.deleteFramebuffer(rt.ms); gl.deleteRenderbuffer(rt.cb); } if (rt.db) gl.deleteRenderbuffer(rt.db); }
  bind(rt, clear) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, rt ? (rt.ms || rt.fb) : null); gl.viewport(0, 0, rt ? rt.w : this.canvas.width, rt ? rt.h : this.canvas.height); if (clear) { gl.depthMask(true); gl.colorMask(true, true, true, true); gl.clearColor(clear[0], clear[1], clear[2], clear[3] ?? 1); gl.clear(gl.COLOR_BUFFER_BIT | (rt && rt.db ? gl.DEPTH_BUFFER_BIT : 0)); } }
  resolve(rt) { if (!rt.ms) return; const gl = this.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, rt.fb); gl.blitFramebuffer(0, 0, rt.w, rt.h, 0, 0, rt.w, rt.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); if (gl.invalidateFramebuffer) { gl.bindFramebuffer(gl.FRAMEBUFFER, rt.ms); gl.invalidateFramebuffer(gl.FRAMEBUFFER, rt.db ? [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT] : [gl.COLOR_ATTACHMENT0]); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  fullscreen() { const gl = this.gl; gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLES, 0, 3); this.stats.draws++; }
  buffer(data, target) { const gl = this.gl; const b = gl.createBuffer(); target = target || gl.ARRAY_BUFFER; gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; }
}
export const FSQ = `out vec2 vUv; void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv = p; gl_Position = vec4(p*2.-1., 0., 1.); }`;
