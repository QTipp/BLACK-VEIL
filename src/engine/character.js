// Skinned characters: projected cloth maps + weave detail, probe lighting, rim light, rain beading.
import { readContainer } from './container.js'; import { COMMON, SPOTS, PROBE } from './shaders.js'; import { Skeleton, Pose, skinMatrices, NB, B } from '../anim/skeleton.js'; import { m4, quat, v3 } from '../core/math.js';
const VS = `layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNrm; layout(location=4) in vec4 aCol; layout(location=5) in vec4 aX; layout(location=6) in uvec4 aJ; layout(location=7) in vec4 aW; layout(location=2) in vec2 aUv;
#ifdef FACE
layout(location=3) in vec4 aMorph; uniform float uBlink; out float vEye;
#endif
 uniform mat4 uVP; uniform vec3 uLo, uSz; uniform vec4 uB[${NB * 3}];
#ifndef DEPTH
out vec3 vP, vBP, vBN; out vec4 vC, vX; out vec2 vUv; out vec3 vR0, vR1, vR2;
#endif
void main(){ vec3 p=uLo+aPos*uSz;
#ifdef FACE
 p+=aMorph.xyz*.012*uBlink; vEye=aMorph.w;
#endif
 vec4 r0=vec4(0.),r1=vec4(0.),r2=vec4(0.); for(int i=0;i<4;i++){ int j=int(aJ[i])*3; float w=aW[i]; r0+=uB[j]*w; r1+=uB[j+1]*w; r2+=uB[j+2]*w; } vec4 q=vec4(p,1.); vec3 P=vec3(dot(r0,q),dot(r1,q),dot(r2,q));
#ifndef DEPTH
 vUv=aUv; vP=P; vBP=p; vBN=aNrm.xyz; vC=vec4(aCol.rgb*aCol.rgb,aCol.a); vX=vec4(aX.xy,aNrm.w*8.,aX.z); vR0=r0.xyz; vR1=r1.xyz; vR2=r2.xyz;
#endif
 gl_Position=uVP*vec4(P,1.); }`;
const FS = COMMON + SPOTS + PROBE + `
in vec3 vP, vBP, vBN; in vec4 vC, vX; in vec2 vUv; in vec3 vR0, vR1, vR2; uniform samplerCube uEnv; uniform sampler2DArray uAlb, uNrm; uniform float uIndoor, uWet, uFade, uGhost, uWeave, uEmisK; 
#if defined(ATLAS) || defined(FACE)
uniform sampler2D uSkA, uSkN, uSkM;
#endif
#ifdef FACE
in float vEye; uniform float uBlink, uPass; float gA=1.;
#endif
layout(location=0) out vec4 o;
void main(){ vec3 bn=normalize(vBN); vec3 V=normalize(uCam-vP); 
#ifdef GHOST
 vec3 Ng=normalize(vec3(dot(vR0,bn),dot(vR1,bn),dot(vR2,bn))); float f=pow(1.-abs(dot(Ng,V)),1.6); float scan=.55+.45*sin(vP.y*190.-uTime*3.); float g=hash12(floor(gl_FragCoord.xy*.5)+floor(uTime*12.)); o=vec4(vec3(.62,.74,.86)*(.10+f*.95)*scan*(.6+.5*g)*uGhost,1.); return;
#else
 vec3 alb=vC.rgb; float rough=vC.a; vec3 n=bn; vec3 an=abs(bn); float cam=distance(uCam,vP);
#if defined(ATLAS) || defined(FACE)
 { float w=vX.x; vec2 q=vec2(texture(uSkN,vUv).r,texture(uSkM,vUv).r)*2.-1.; q*=w; float a=1./max(.0004,1.+bn.y), k=-bn.x*bn.z*a; vec3 T=vec3(1.-bn.x*bn.x*a,-bn.x,k), Bt=vec3(k,-bn.z,1.-bn.z*bn.z*a); n=normalize(T*q.x+Bt*q.y+bn*sqrt(max(.02,1.-dot(q,q))));
 #ifdef FACE
  vec4 t=texture(uSkA,vUv); gHair=step(.5,vX.w); if(gHair>.5 ? (uPass<.5 ? t.a<.55 : (t.a>=.55||t.a<.04)) : uPass>.5) discard; gA=t.a; float lid=vEye*smoothstep(.15,.6,uBlink); alb*=mix(t.rgb,vec3(.33,.195,.14),lid); rough=mix(rough,.55,lid); vec3 d1=dFdx(vP), d2=dFdy(vP); vec2 u1=dFdx(vUv), u2=dFdy(vUv); gT=d2*u1.x-d1*u2.x; gT/=max(length(gT),1e-9); gT*=sign(u1.x*u2.y-u2.x*u1.y+1e-12);
 #else
  float cav=mix(1.,texture(uSkA,vUv).r*2.,w); alb*=cav; rough=clamp(rough-(cav-1.)*.16*w,.06,1.);
 #endif
 }
#endif
#if !defined(ATLAS) && !defined(FACE)
 { float q=vnoise(vBP.xy*9.+vBP.z*7.)*.6+vnoise(vBP.xy*31.+vBP.z*23.)*.4; alb*=mix(1.,.72+.52*q,vX.w); }
#endif
 float amber=smoothstep(.10,.30,alb.r-alb.b*2.)*step(vX.w,.6);
 #ifndef FACE
 if(uWeave>0.){ vec2 c; vec3 t,b; if(an.z>=an.x&&an.z>=an.y){ c=vBP.xy; t=vec3(1,0,0); b=vec3(0,1,0); } else if(an.x>=an.y){ c=vBP.zy; t=vec3(0,0,1); b=vec3(0,1,0); } else { c=vBP.xz; t=vec3(1,0,0); b=vec3(0,0,1); } float k=smoothstep(.12,.45,rough)*uWeave*vX.w; float wd=1.-smoothstep(2.5,9.,cam)*.8; vec3 wn=texture(uNrm,vec3(c*15.,7.)).xyz; float wa=texture(uAlb,vec3(c*15.,7.)).g; vec2 g=(wn.xy*2.-1.)*k*.62*wd; n=normalize(n+t*g.x+b*g.y); float mel=vnoise(c*420.)*.5+vnoise(c*900.)*.5; alb*=mix(1.,(.62+wa*6.2)*(.80+.40*mix(.5,mel,wd)),k*.8);
 #ifdef HIGH
  if(uWet>.05 && cam<5.){ float near=1.-smoothstep(2.,5.,cam); for(int L=0;L<2;L++){ vec2 u=c*(L==0?95.:190.); u.y+=float(L)*3.7; vec2 id=floor(u), f=fract(u)-.5; vec2 h=hash22(id+float(L)*31.); float r=length((f-(h-.5)*.55)*vec2(1.,.8)); float R=.10+.24*h.x*h.x; float m=smoothstep(R,R*.55,r)*step(.52,h.y)*uWet*near*sat(.35+n.y*.9+.35*bn.y); if(m>0.){ vec2 q=(f-(h-.5)*.55)/R; n=normalize(n+(t*q.x+b*q.y)*m*.9); rough=mix(rough,.09,m); alb*=1.-m*.25; } } }
 #endif
 }
 #endif
 vec3 N=normalize(vec3(dot(vR0,n),dot(vR1,n),dot(vR2,n))); if(!gl_FrontFacing) N=-N; float wet=uWet*smoothstep(.2,.5,vC.a+vX.x); alb*=1.-wet*.30; rough=mix(rough,rough*.80,wet*.8); float ao=mix(1.,vX.y,.9); 
 #ifdef FACE
  float fab=0.; amber=0.;
 #else
  float fab=smoothstep(.5,.9,vX.w); rough=mix(rough,mix(.86,.56,wet),fab*.8);
 #endif

 vec3 col=probeShade(vP,N,V,alb,rough,mix(mix(.045,.022,fab),.055,wet),ao,uEnv,wet); col+=spots(vP,N,V,rough,alb,.04)*ao; col+=alb*amber*.55; col+=vC.rgb*vX.z*uEmisK; float up=sat(N.y*.6+.4); float fr=pow(1.-sat(dot(N,V)),3.5); col+=uFlash*alb*4.*up+uFlash*fr*.4;

#ifdef FACE
 fr*=mix(.30,.05,gHair);
#endif
 col+=(uAmb*.62+vec3(.003,.005,.008))*fr*uRim*(.35+.65*up)*(.6+.6*wet)*ao*(1.-.6*fab); col=applyFog(col,vP,uIndoor); o=vec4(col,uFade);
#ifdef FACE
 if(uPass>.5) o.a=gA*1.5;
#endif

#endif
}`;
// Hair, beard and brows ship as centre lines and are grown into ribbons on load (a tenth of the download).
function growStrands(l, data, groups) {
  let nv = l.n, ni = l.ni; for (const q of groups) { nv += q.k * q.m * 2; ni += q.k * (q.m - 1) * 6; }
  const P = new Uint16Array(nv * 4), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 8), U = new Uint16Array(nv * 2), J = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4), M = new Int8Array(nv * 4), I = new Uint32Array(ni);
  const p0 = data['0.p']; for (let i = 0; i < l.n; i++) { P[i * 4] = p0[i * 3]; P[i * 4 + 1] = p0[i * 3 + 1]; P[i * 4 + 2] = p0[i * 3 + 2]; } N.set(data['0.n']); C.set(data['0.c']); U.set(data['0.u']); J.set(data['0.j']); W.set(data['0.w']); if (data['0.m']) M.set(data['0.m']); I.set(data['0.i']);
  const lo = l.lo, sz = l.hi.map((h, i) => h - lo[i]); let v = l.n, o = l.ni; const X = new Float32Array(64 * 3), norm = a => { const d = 1 / (Math.hypot(a[0], a[1], a[2]) + 1e-12); a[0] *= d; a[1] *= d; a[2] *= d; return a; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  groups.forEach((q, gi) => { const sp = data[`s${gi}.p`], sc = data[`s${gi}.c`], so = data[`s${gi}.o`], m = q.m;
    for (let k = 0; k < q.k; k++) { const w = so[k * 4] / 255 * .0051 * .5, tile = q.t[so[k * 4 + 1]], tw = (so[k * 4 + 2] - 128) / 100, ro = so[k * 4 + 3], ct = Math.cos(tw), st = Math.sin(tw); for (let i = 0; i < m; i++) for (let a = 0; a < 3; a++) X[i * 3 + a] = lo[a] + sp[(k * m + i) * 3 + a] / 65535 * sz[a];
      for (let i = 0; i < m; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(m - 1, i + 1) * 3, x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2]; const t = norm([X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]]); const r = norm(q.c ? [(x - q.c[0]) / q.ax[0] ** 2, (y - q.c[1]) / q.ax[1] ** 2, (z - q.c[2]) / q.ax[2] ** 2] : [x, 0, z - .01]); let s = norm(cross(t, r)); const h = cross(t, s); s = [s[0] * ct + h[0] * st, s[1] * ct + h[1] * st, s[2] * ct + h[2] * st]; const f = i / (m - 1), hw = w * (.6 + .4 * Math.min(1, f / .12)) * (1 - .4 * f * f), t2 = Math.round(ss(1.53, 1.62, y) * 255), ci = (k * m + i) * 3;
        for (let e = -1; e <= 1; e += 2, v++) { P[v * 4] = Math.min(65535, Math.max(0, (x + s[0] * hw * e - lo[0]) / sz[0] * 65535)); P[v * 4 + 1] = Math.min(65535, Math.max(0, (y + s[1] * hw * e - lo[1]) / sz[1] * 65535)); P[v * 4 + 2] = Math.min(65535, Math.max(0, (z + s[2] * hw * e - lo[2]) / sz[2] * 65535)); const n = norm([r[0] + s[0] * e * .42, r[1] + s[1] * e * .42, r[2] + s[2] * e * .42]); N[v * 4] = n[0] * 127; N[v * 4 + 1] = n[1] * 127; N[v * 4 + 2] = n[2] * 127; const c = v * 8; C[c] = sc[ci]; C[c + 1] = sc[ci + 1]; C[c + 2] = sc[ci + 2]; C[c + 3] = ro; C[c + 4] = 0; C[c + 5] = 235; C[c + 6] = 255; U[v * 2] = (e < 0 ? tile[0] : tile[1]) * 65535; U[v * 2 + 1] = (q.v[0] + (q.v[1] - q.v[0]) * f) * 65535; J[v * 4] = B.head; J[v * 4 + 1] = B.neck; W[v * 4] = t2; W[v * 4 + 1] = 255 - t2; }
        if (i) { const g = v - 4; I[o++] = g; I[o++] = g + 1; I[o++] = g + 2; I[o++] = g + 1; I[o++] = g + 3; I[o++] = g + 2; } } } });
  Object.assign(data, { '0.p4': P, '0.n': N, '0.c': C, '0.u': U, '0.j': J, '0.w': W, '0.m': M, '0.i': I }); l.n = nv; l.ni = ni; l.big = true;
}
export class CharModel {
  static async load(R, ab, getImage, texName) { const { meta, data } = await readContainer(ab); const m = new CharModel(); m.meta = meta; m.sk = new Skeleton(meta.bones); const g = R.g, gl = g.gl; m.lods = meta.lods.map((l, i) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); if (i === 0 && meta.strands) growStrands(l, data, meta.strands); const D = k => data[`${i}.${k}`]; let p4 = D('p4'); if (!p4) { p4 = new Uint16Array(l.n * 4); const p = D('p'); for (let v = 0; v < l.n; v++) { p4[v * 4] = p[v * 3]; p4[v * 4 + 1] = p[v * 3 + 1]; p4[v * 4 + 2] = p[v * 3 + 2]; } } const at = (loc, b, n, ty, st, off) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, ty, true, st, off); }; at(0, g.buffer(p4), 3, gl.UNSIGNED_SHORT, 8, 0); at(1, g.buffer(D('n')), 4, gl.BYTE, 4, 0); const c = g.buffer(D('c')); at(4, c, 4, gl.UNSIGNED_BYTE, 8, 0); at(5, c, 4, gl.UNSIGNED_BYTE, 8, 4); const j = g.buffer(D('j')); gl.bindBuffer(gl.ARRAY_BUFFER, j); gl.enableVertexAttribArray(6); gl.vertexAttribIPointer(6, 4, gl.UNSIGNED_BYTE, 4, 0); at(7, g.buffer(D('w')), 4, gl.UNSIGNED_BYTE, 4, 0); if (D('m')) at(3, g.buffer(D('m')), 4, gl.BYTE, 4, 0); if (D('u')) at(2, g.buffer(D('u')), 2, gl.UNSIGNED_SHORT, 4, 0); g.buffer(D('i'), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { vao, ni: l.ni, ty: l.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, lo: l.lo, sz: l.hi.map((h, q) => h - l.lo[q]) }; });
    if (texName) { m.face = !!meta.face; const mk = async k => { const im = await getImage(`ch/${texName}_${k}.webp`), rgb = k === 'c'; const t = g.texture2D(im.naturalWidth || im.width, im.naturalHeight || im.height, { ifmt: rgb ? gl.SRGB8_ALPHA8 : gl.R8, mips: true, aniso: 4 }); g.upload(t, im, 0, { fmt: rgb ? gl.RGBA : gl.RED }); g.mips(t); return t; }; [m.ta, m.tn, m.tm] = await Promise.all([m.face ? 'c' : 'l', 'x', 'y'].map(mk)); } return m; }
}
export class Character {
  constructor(model) { this.m = model; this.pose = new Pose(); this.root = { p: [0, 0, 0], yaw: 0, q: null }; this.mat = new Float32Array(NB * 12); this.wq = Array.from({ length: NB }, () => [0, 0, 0, 1]); this.wp = Array.from({ length: NB }, () => [0, 0, 0]); this.light = { lights: [], amb: [.02, .03, .05], ambDir: [0, 1, 0] }; this.zone = -1; this.wet = 0; this.rim = 1; this.weave = 1; this.hidden = false; this.ghost = 0; this.indoor = 0; this.keyG = null; this.keyK = 0; this.lodBias = 0; this.emisK = 1; }
  update() { skinMatrices(this.m.sk, this.pose, this.root, this.mat, this.wq, this.wp); this.c = [this.wp[0][0], this.wp[0][1] - .05, this.wp[0][2]]; }
  // a head worn by this body: shares its pose, matrices and light
  wear(model) { const h = new Character(model); h.body = this; h.pose = this.pose; h.root = this.root; h.mat = this.mat; h.wq = this.wq; h.wp = this.wp; Object.defineProperties(h, Object.fromEntries(['light', 'zone', 'wet', 'rim', 'hidden', 'ghost', 'indoor', 'keyG', 'keyK', 'c', 'lodBias'].map(k => [k, { get: () => this[k], set() {} }]))); h.update = () => {}; this.head = h; return h; }
  bone(name) { const i = B[name]; return { p: this.wp[i], q: this.wq[i] }; }
  attach(name, offP, offQ, s = 1) { const b = this.bone(name); return m4.trs(v3.add(b.p, quat.rot(b.q, offP)), quat.mul(b.q, offQ), s); }
  vis(fr) { return !fr.some(p => p[0] * this.c[0] + p[1] * this.c[1] + p[2] * this.c[2] + p[3] < -1.25); }
  lod(cam, mode) { const d = Math.hypot(cam.pos[0] - this.c[0], cam.pos[1] - this.c[1], cam.pos[2] - this.c[2]) * (cam.fov / .75); const n = this.m.lods.length - 1; let l = d < 9 ? 0 : d < 24 ? 1 : 2; if (mode === 'refl') l++; return Math.min(n, Math.max(0, l + this.lodBias)); }
  draw(R, sc, cam, mode) {
    if (this.hidden || !this.vis(cam.fr)) return; const g = R.g, gl = g.gl, L = this.m.lods[this.lod(cam, mode)]; const def = { ATLAS: !!this.m.ta && !this.m.face, FACE: this.m.face, GHOST: this.ghost > 0 }; if (mode === 'main' && !this.ghost) { if (R.q.high) def.HIGH = true; if (R.q.spots) def.SPOTS = R.q.spots; if (this.keyK > 0 && R.q.keySh) def.KEYSH = true; } const P = g.use(g.program('char', VS, FS, def)); R.frameUniforms(sc, cam); g.set('uLo', L.lo); g.set('uSz', L.sz); g.set('uB', this.mat); g.set('uIndoor', this.indoor); g.set('uWet', this.wet); g.set('uFade', 1); g.set('uRim', this.rim); g.set('uGhost', this.ghost); g.set('uWeave', this.weave); g.set('uEmisK', this.emisK); if (this.m.face) { g.set('uBlink', this.blink || 0); g.set('uPass', 0); } g.set('uKey', [0, 0, this.keyK, 0]); if (sc.key) g.set('uKeyM', sc.key.m); if (def.KEYSH) g.tex('uKeyMap', R.ks); R.probeUniforms(this.light, this.keyG); g.tex('uEnv', R.env[this.zone] || R.envDefault || R.blackCube()); g.tex('uAlb', R.mat.Sa); g.tex('uNrm', R.mat.Sn); if (this.m.ta) { g.tex('uSkA', this.m.ta); g.tex('uSkN', this.m.tn); g.tex('uSkM', this.m.tm); }
    if (this.ghost > 0) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); } gl.disable(gl.CULL_FACE); gl.bindVertexArray(L.vao); gl.drawElements(gl.TRIANGLES, L.ni, L.ty, 0); if (this.m.face && mode === 'main') { g.set('uPass', 1); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, L.ni, L.ty, 0); gl.depthMask(true); gl.disable(gl.BLEND); } gl.enable(gl.CULL_FACE); if (this.ghost > 0) { gl.disable(gl.BLEND); gl.depthMask(true); } R.stats.draws++; R.stats.tris += L.ni / 3;
  }
  drawDepth(R, vp, fr) { if (this.hidden || this.ghost || this.noShadow || !this.vis(fr)) return; const g = R.g, gl = g.gl, L = this.m.lods[Math.min(this.m.lods.length - 1, this.shadowLod ?? 1)]; g.use(g.program('charDepth', VS, 'void main(){}', { DEPTH: true })); g.set('uVP', vp); g.set('uLo', L.lo); g.set('uSz', L.sz); g.set('uB', this.mat); gl.bindVertexArray(L.vao); gl.drawElements(gl.TRIANGLES, L.ni, L.ty, 0); R.stats.draws++; }
}
