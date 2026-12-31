// Skinned characters: projected cloth maps + weave detail, probe lighting, rim light, rain beading.
import { readContainer } from './container.js'; import { COMMON, SPOTS, PROBE } from './shaders.js'; import { Skeleton, Pose, skinMatrices, NB, B } from '../anim/skeleton.js'; import { m4, quat, v3 } from '../core/math.js';
const VS = `layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNrm; layout(location=4) in vec4 aCol; layout(location=5) in vec4 aX; layout(location=6) in uvec4 aJ; layout(location=7) in vec4 aW; uniform mat4 uVP; uniform vec3 uLo, uSz; uniform vec4 uB[${NB * 3}];
#ifndef DEPTH
out vec3 vP, vBP, vBN; out vec4 vC, vX; out vec3 vR0, vR1, vR2;
#endif
void main(){ vec3 p=uLo+aPos*uSz; vec4 r0=vec4(0.),r1=vec4(0.),r2=vec4(0.); for(int i=0;i<4;i++){ int j=int(aJ[i])*3; float w=aW[i]; r0+=uB[j]*w; r1+=uB[j+1]*w; r2+=uB[j+2]*w; } vec4 q=vec4(p,1.); vec3 P=vec3(dot(r0,q),dot(r1,q),dot(r2,q));
#ifndef DEPTH
 vP=P; vBP=p; vBN=aNrm.xyz; vC=vec4(aCol.rgb*aCol.rgb*4.,aCol.a); vX=vec4(aX.xy,aNrm.w*8.,aX.z); vR0=r0.xyz; vR1=r1.xyz; vR2=r2.xyz;
#endif
 gl_Position=uVP*vec4(P,1.); }`;
const FS = COMMON + SPOTS + PROBE + `
in vec3 vP, vBP, vBN; in vec4 vC, vX; in vec3 vR0, vR1, vR2; uniform samplerCube uEnv; uniform sampler2DArray uAlb, uNrm; uniform float uIndoor, uWet, uFade, uGhost, uWeave, uEmisK; uniform vec4 uProj;
#ifdef PROJ
uniform sampler2D uSkA, uSkN;
#endif
layout(location=0) out vec4 o;
void main(){ vec3 bn=normalize(vBN); vec3 V=normalize(uCam-vP); 
#ifdef GHOST
 vec3 Ng=normalize(vec3(dot(vR0,bn),dot(vR1,bn),dot(vR2,bn))); float f=pow(1.-abs(dot(Ng,V)),1.6); float scan=.55+.45*sin(vP.y*190.-uTime*3.); float g=hash12(floor(gl_FragCoord.xy*.5)+floor(uTime*12.)); o=vec4(vec3(.62,.74,.86)*(.10+f*.95)*scan*(.6+.5*g)*uGhost,1.); return;
#else
 vec3 alb=vC.rgb; float rough=vC.a; vec3 n=bn; vec3 an=abs(bn); float cam=distance(uCam,vP);
#ifdef PROJ
 { float w=vX.x*smoothstep(.12,.40,an.z); float s=bn.z>=0.?1.:-1.; vec2 k=vec2(.5/(uProj.y-uProj.x),-1./(uProj.w-uProj.z)); vec2 uv=vec2((vBP.x*s-uProj.x)*k.x+(s>0.?0.:.5),1.+(vBP.y-uProj.z)*k.y); vec2 dx=dFdx(vBP.xy)*k, dy=dFdy(vBP.xy)*k; vec3 a=textureGrad(uSkA,uv,dx*.6,dy*.6).rgb; vec3 m=textureGrad(uSkN,uv,dx*.6,dy*.6).rgb; vec2 q=m.xy*2.-1.; vec3 nb=vec3(q,sqrt(max(.0,1.-dot(q,q)))*s); alb=mix(alb,a,w); rough=mix(rough,m.b,w); n=normalize(mix(n,nb,w)); }
#endif
#ifndef PROJ
 { float q=vnoise(vBP.xy*9.+vBP.z*7.)*.6+vnoise(vBP.xy*31.+vBP.z*23.)*.4; alb*=mix(1.,.72+.52*q,vX.w); }
#endif
 float amber=smoothstep(.10,.30,alb.r-alb.b*2.)*step(vX.w,.6);
 if(uWeave>0.){ vec2 c; vec3 t,b; if(an.z>=an.x&&an.z>=an.y){ c=vBP.xy; t=vec3(1,0,0); b=vec3(0,1,0); } else if(an.x>=an.y){ c=vBP.zy; t=vec3(0,0,1); b=vec3(0,1,0); } else { c=vBP.xz; t=vec3(1,0,0); b=vec3(0,0,1); } float k=smoothstep(.12,.45,rough)*uWeave*vX.w; float wd=1.-smoothstep(2.5,9.,cam)*.8; vec3 wn=texture(uNrm,vec3(c*7.5,7.)).xyz; float wa=texture(uAlb,vec3(c*7.5,7.)).g; vec2 g=(wn.xy*2.-1.)*k*.5*wd; n=normalize(n+t*g.x+b*g.y); alb*=mix(1.,.55+wa*7.5,k*.75);
 #ifdef HIGH
  if(uWet>.05 && cam<5.){ float near=1.-smoothstep(2.,5.,cam); for(int L=0;L<2;L++){ vec2 u=c*(L==0?95.:190.); u.y+=float(L)*3.7; vec2 id=floor(u), f=fract(u)-.5; vec2 h=hash22(id+float(L)*31.); float r=length((f-(h-.5)*.55)*vec2(1.,.8)); float R=.10+.24*h.x*h.x; float m=smoothstep(R,R*.55,r)*step(.52,h.y)*uWet*near*sat(.35+n.y*.9+.35*bn.y); if(m>0.){ vec2 q=(f-(h-.5)*.55)/R; n=normalize(n+(t*q.x+b*q.y)*m*.9); rough=mix(rough,.09,m); alb*=1.-m*.25; } } }
 #endif
 }
 vec3 N=normalize(vec3(dot(vR0,n),dot(vR1,n),dot(vR2,n))); if(!gl_FrontFacing) N=-N; float wet=uWet*smoothstep(.2,.5,vC.a+vX.x); alb*=1.-wet*.30; rough=mix(rough,rough*.80,wet*.8); float ao=mix(1.,vX.y,.9);
 vec3 col=probeShade(vP,N,V,alb,rough,mix(.045,.06,wet),ao,uEnv,wet); col+=spots(vP,N,V,rough,alb,.04)*ao; col+=alb*amber*.55; col+=vC.rgb*vX.z*uEmisK; float up=sat(N.y*.6+.4); float fr=pow(1.-sat(dot(N,V)),3.5); col+=uFlash*alb*4.*up+uFlash*fr*.4;
 col+=(uAmb*.62+vec3(.003,.005,.008))*fr*uRim*(.35+.65*up)*(.6+.6*wet)*ao; col=applyFog(col,vP,uIndoor); o=vec4(col,uFade);
#endif
}`;
export class CharModel {
  static async load(R, ab, getImage, texName) { const { meta, data } = await readContainer(ab); const m = new CharModel(); m.meta = meta; m.sk = new Skeleton(meta.bones); const g = R.g, gl = g.gl; m.lods = meta.lods.map((l, i) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const D = k => data[`${i}.${k}`]; const p4 = new Uint16Array(l.n * 4), p = D('p'); for (let v = 0; v < l.n; v++) { p4[v * 4] = p[v * 3]; p4[v * 4 + 1] = p[v * 3 + 1]; p4[v * 4 + 2] = p[v * 3 + 2]; } const at = (loc, b, n, ty, st, off) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, ty, true, st, off); }; at(0, g.buffer(p4), 3, gl.UNSIGNED_SHORT, 8, 0); at(1, g.buffer(D('n')), 4, gl.BYTE, 4, 0); const c = g.buffer(D('c')); at(4, c, 4, gl.UNSIGNED_BYTE, 8, 0); at(5, c, 4, gl.UNSIGNED_BYTE, 8, 4); const j = g.buffer(D('j')); gl.bindBuffer(gl.ARRAY_BUFFER, j); gl.enableVertexAttribArray(6); gl.vertexAttribIPointer(6, 4, gl.UNSIGNED_BYTE, 4, 0); at(7, g.buffer(D('w')), 4, gl.UNSIGNED_BYTE, 4, 0); g.buffer(D('i'), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { vao, ni: l.ni, lo: l.lo, sz: l.hi.map((h, q) => h - l.lo[q]) }; });
    if (texName) { const mk = async (n, srgb) => { const im = await getImage(`ch/${n}.webp`); const t = g.texture2D(im.naturalWidth || im.width, im.naturalHeight || im.height, { ifmt: srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, mips: true, aniso: 4 }); g.upload(t, im); g.mips(t); return t; }; m.ta = await mk(texName + '_a', true); m.tn = await mk(texName + '_n', false); m.proj = meta.proj; } return m; }
}
export class Character {
  constructor(model) { this.m = model; this.pose = new Pose(); this.root = { p: [0, 0, 0], yaw: 0, q: null }; this.mat = new Float32Array(NB * 12); this.wq = Array.from({ length: NB }, () => [0, 0, 0, 1]); this.wp = Array.from({ length: NB }, () => [0, 0, 0]); this.light = { lights: [], amb: [.02, .03, .05], ambDir: [0, 1, 0] }; this.zone = -1; this.wet = 0; this.rim = 1; this.weave = 1; this.hidden = false; this.ghost = 0; this.indoor = 0; this.keyG = null; this.keyK = 0; this.lodBias = 0; this.emisK = 1; }
  update() { skinMatrices(this.m.sk, this.pose, this.root, this.mat, this.wq, this.wp); this.c = [this.wp[0][0], this.wp[0][1] - .05, this.wp[0][2]]; }
  bone(name) { const i = B[name]; return { p: this.wp[i], q: this.wq[i] }; }
  attach(name, offP, offQ, s = 1) { const b = this.bone(name); return m4.trs(v3.add(b.p, quat.rot(b.q, offP)), quat.mul(b.q, offQ), s); }
  vis(fr) { return !fr.some(p => p[0] * this.c[0] + p[1] * this.c[1] + p[2] * this.c[2] + p[3] < -1.25); }
  lod(cam, mode) { const d = Math.hypot(cam.pos[0] - this.c[0], cam.pos[1] - this.c[1], cam.pos[2] - this.c[2]) * (cam.fov / .75); const n = this.m.lods.length - 1; let l = d < 9 ? 0 : d < 24 ? 1 : 2; if (mode === 'refl') l++; return Math.min(n, Math.max(0, l + this.lodBias)); }
  draw(R, sc, cam, mode) {
    if (this.hidden || !this.vis(cam.fr)) return; const g = R.g, gl = g.gl, L = this.m.lods[this.lod(cam, mode)]; const def = { PROJ: !!this.m.ta, GHOST: this.ghost > 0 }; if (mode === 'main' && !this.ghost) { if (R.q.high) def.HIGH = true; if (R.q.spots) def.SPOTS = R.q.spots; if (this.keyK > 0 && R.q.keySh) def.KEYSH = true; } const P = g.use(g.program('char', VS, FS, def)); R.frameUniforms(sc, cam); g.set('uLo', L.lo); g.set('uSz', L.sz); g.set('uB', this.mat); g.set('uIndoor', this.indoor); g.set('uWet', this.wet); g.set('uFade', 1); g.set('uRim', this.rim); g.set('uGhost', this.ghost); g.set('uWeave', this.weave); g.set('uEmisK', this.emisK); g.set('uProj', this.m.proj || [0, 1, 0, 1]); g.set('uKey', [0, 0, this.keyK, 0]); if (sc.key) g.set('uKeyM', sc.key.m); if (def.KEYSH) g.tex('uKeyMap', R.ks); R.probeUniforms(this.light, this.keyG); g.tex('uEnv', R.env[this.zone] || R.envDefault || R.blackCube()); g.tex('uAlb', R.mat.Sa); g.tex('uNrm', R.mat.Sn); if (this.m.ta) { g.tex('uSkA', this.m.ta); g.tex('uSkN', this.m.tn); }
    if (this.ghost > 0) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); } gl.disable(gl.CULL_FACE); gl.bindVertexArray(L.vao); gl.drawElements(gl.TRIANGLES, L.ni, gl.UNSIGNED_SHORT, 0); gl.enable(gl.CULL_FACE); if (this.ghost > 0) { gl.disable(gl.BLEND); gl.depthMask(true); } R.stats.draws++; R.stats.tris += L.ni / 3;
  }
  drawDepth(R, vp, fr) { if (this.hidden || this.ghost || this.noShadow || !this.vis(fr)) return; const g = R.g, gl = g.gl, L = this.m.lods[Math.min(this.m.lods.length - 1, this.shadowLod ?? 1)]; g.use(g.program('charDepth', VS, 'void main(){}', { DEPTH: true })); g.set('uVP', vp); g.set('uLo', L.lo); g.set('uSz', L.sz); g.set('uB', this.mat); gl.bindVertexArray(L.vao); gl.drawElements(gl.TRIANGLES, L.ni, gl.UNSIGNED_SHORT, 0); R.stats.draws++; }
}
