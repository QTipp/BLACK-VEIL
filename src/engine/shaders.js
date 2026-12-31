// GLSL for BLACK VEIL. Lighting model: per-lamp light maps (or per-vertex light) + dominant direction for bump and gloss,
// probe light for moving objects, live torches with shadows, planar reflections on wet floors.
export const COMMON = `
const float PI = 3.14159265;
uniform vec3 uCam; uniform float uTime; uniform vec4 uFog; uniform vec4 uFogIn; uniform vec3 uFlash;
float sat(float x){ return clamp(x,0.,1.); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
vec3 applyFog(vec3 c, vec3 p, float indoor){ c=mix(c,vec3(0.),isnan(c)); c=clamp(c,vec3(0.),vec3(48.)); vec3 d=p-uCam; float l=length(d); vec4 F=mix(uFog,uFogIn,indoor); float h=exp(-max(0.,(p.y+uCam.y)*.5)*.05); float a=1.-exp(-l*F.a*h); float glow = pow(sat(dot(d/max(l,.001), vec3(.62,.62,-.48))),4.); return mix(c, F.rgb*(1.+glow*1.2*(1.-indoor)) + uFlash*.18*(1.-indoor), a); }
float ggx(float nh, float r){ float a=r*r, a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d+1e-5); }
`;
// ---- live spot lights (torches, muzzle flash) with two shadowed slots
export const SPOTS = `
#ifdef SPOTS
uniform int uSpotN; uniform vec4 uSpotP[SPOTS]; uniform vec4 uSpotD[SPOTS]; uniform vec3 uSpotC[SPOTS]; uniform mat4 uSpotM[2]; uniform sampler2DShadow uShadow;
float shadowAt(int i, vec3 p){ vec4 q = uSpotM[i]*vec4(p,1.); if(q.w<=0.) return 1.; q.xyz/=q.w; if(abs(q.x)>1.||abs(q.y)>1.||q.z>1.) return 1.; vec3 s=q.xyz*.5+.5; s.x = (s.x+float(i))*.5; vec2 e=vec2(1./2048.,1./1024.); s.x=clamp(s.x,float(i)*.5+e.x*2.,float(i+1)*.5-e.x*2.); float v=texture(uShadow,s); v+=texture(uShadow,s+vec3(e.x*1.5,e.y*.6,0)); v+=texture(uShadow,s+vec3(-e.x*.6,e.y*1.5,0)); v+=texture(uShadow,s+vec3(-e.x*1.5,-e.y*.6,0)); v+=texture(uShadow,s+vec3(e.x*.6,-e.y*1.5,0)); return v*.2; }
vec3 spots(vec3 P, vec3 N, vec3 V, float rough, vec3 alb, float F0){ vec3 o=vec3(0.); for(int i=0;i<SPOTS;i++){ if(i>=uSpotN) break; vec3 L=uSpotP[i].xyz-P; float d2=dot(L,L), r=uSpotP[i].w; if(d2>r*r) continue; float d=sqrt(d2); L/=d; float c=dot(-L,uSpotD[i].xyz); float cone=smoothstep(uSpotD[i].w-.10, uSpotD[i].w+.045, c); if(cone<=0.) continue; float hot=pow(sat((c-uSpotD[i].w)/(1.-uSpotD[i].w)),2.5); float a=cone*(.45+1.6*hot)*(1.-smoothstep(r*.55,r,d))/(1.+d2*.055)*mix(.22,1.,smoothstep(.3,3.6,d)); float nl=sat(dot(N,L)); if(i<2) a*=shadowAt(i,P+N*.03); vec3 H=normalize(L+V); float sp=ggx(sat(dot(N,H)),max(rough,.12))*F0*2.; o+=uSpotC[i]*a*nl*(alb+sp); } return o; }
#else
vec3 spots(vec3 P, vec3 N, vec3 V, float rough, vec3 alb, float F0){ return vec3(0.); }
#endif
`;
export const RIPPLE = `
vec2 ripples(vec2 p, float t){ vec2 g=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?1.7:2.6)+float(k)*7.3; vec2 c=floor(q), f=fract(q)-.5; vec2 h=hash22(c+float(k)*13.); float ph=fract(t*(.75+h.x*.5)+h.y); vec2 o=(h-.5)*.5; vec2 d=f-o; float r=length(d); float w=r-ph*.45; float e=sin(w*62.)*smoothstep(.07,.0,abs(w))*(1.-ph)*(1.-ph); g+=d/max(r,.001)*e; } return g; }
`;
export const WORLD_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNrm; layout(location=2) in vec4 aTan; layout(location=3) in vec4 aUv; layout(location=4) in vec4 aCol; layout(location=5) in vec4 aMisc;
#ifdef VTX
layout(location=6) in vec4 aL0; layout(location=7) in vec4 aLA; layout(location=8) in vec4 aLB; layout(location=9) in vec4 aLD;
out vec3 vL; out vec3 vD; out float vWet;
#else
out vec2 vLm;
#endif
uniform mat4 uVP; uniform vec3 uLo, uSz; uniform vec4 uUvR; uniform vec3 uG[8]; uniform float uEm[9]; uniform vec3 uBaseMul;
#ifdef CLIP
uniform float uPlaneY; out float vClip;
#endif
out vec3 vP; out vec3 vN; out vec4 vT; out vec3 vUv; out vec4 vTint; out float vFloor;
void main(){ vec3 p=uLo+aPos*uSz; vP=p; vN=aNrm.xyz; vT=vec4(aTan.xyz,aNrm.w); vUv=vec3(uUvR.xy+aUv.xy*uUvR.zw, floor(aMisc.x*255.+.5)); vec3 t=aCol.rgb; vTint.rgb=t*t*4.; int s=int(aMisc.y*255.+.5); vTint.a=aCol.a*aCol.a*16.*uEm[s]; vFloor=aMisc.z*255.;
#ifdef VTX
 vec3 b=aL0.rgb; vec4 a=aLA*aLA*8., c=aLB*aLB*8.; vL=b*b*1.5*uBaseMul + uG[0]*a.x+uG[1]*a.y+uG[2]*a.z+uG[3]*a.w+uG[4]*c.x+uG[5]*c.y+uG[6]*c.z+uG[7]*c.w; vD=aLD.xyz; vWet=aL0.a*aMisc.w;
#else
 vLm=aUv.zw;
#endif
#ifdef CLIP
 vClip=p.y-uPlaneY;
#endif
 gl_Position=uVP*vec4(p,1.); }`;
export const WORLD_FS = COMMON + SPOTS + RIPPLE + `
in vec3 vP; in vec3 vN; in vec4 vT; in vec3 vUv; in vec4 vTint; in float vFloor;
#ifdef VTX
in vec3 vL; in vec3 vD; in float vWet;
#else
in vec2 vLm; uniform sampler2D uLm0, uLmA, uLmB, uLmD; uniform vec3 uG[8]; uniform vec3 uBaseMul;
#endif
#ifdef CLIP
in float vClip;
#endif
#ifdef DECAL
uniform sampler2D uDecal;
#else
uniform sampler2DArray uAlb, uNrm;
#endif
uniform samplerCube uEnv; uniform float uIndoor, uRain; uniform vec4 uKey; uniform mat4 uKeyM; uniform float uLodBias;
#ifdef PLANAR
uniform sampler2D uRefl, uReflB; uniform vec2 uInvRes; uniform float uPlane;
#endif
#ifdef KEYSH
uniform sampler2DShadow uKeyMap;
float keyShadow(vec3 p){ vec4 q=uKeyM*vec4(p,1.); if(q.w<=0.) return 1.; q.xyz/=q.w; if(abs(q.x)>.98||abs(q.y)>.98||q.z>1.) return 1.; vec3 s=q.xyz*.5+.5; float e=1./1024.; float v=texture(uKeyMap,s)*2.; v+=texture(uKeyMap,s+vec3(e*1.7,e*.8,0)); v+=texture(uKeyMap,s+vec3(-e*.8,e*1.7,0)); v+=texture(uKeyMap,s+vec3(-e*1.7,-e*.8,0)); v+=texture(uKeyMap,s+vec3(e*.8,-e*1.7,0)); float ed=smoothstep(.98,.75,max(abs(q.x),abs(q.y))); return mix(1.,v/6.,ed); }
#endif
layout(location=0) out vec4 o;
void main(){
#ifdef CLIP
 if(vClip<.004) discard;
#endif
 vec3 Ng=normalize(vN); 
#ifdef DECAL
 vec4 dc=texture(uDecal,vUv.xy,uLodBias); if(dc.a<.004) discard; vec3 alb=dc.rgb*vTint.rgb; vec3 n=Ng; float rough=.5; float alpha=dc.a;
#else
 vec4 ax=texture(uAlb,vUv,uLodBias); float alpha=1.;
 #ifdef CUT
  alpha=ax.a;
  #ifdef TEST
   if(alpha<.38) discard; alpha=smoothstep(.38,.7,alpha);
  #else
   if(alpha<.02) discard;
  #endif
 #endif
 vec3 alb=ax.rgb*vTint.rgb; 
 #ifdef SIMPLE
  vec3 n=Ng; float rough=.6;
 #else
  vec4 nx=texture(uNrm,vUv,uLodBias); vec2 nn=nx.xy*2.-1.; vec3 T=normalize(vT.xyz), B=cross(Ng,T)*vT.w; vec3 n=normalize(T*nn.x+B*nn.y+Ng*1.0); float rough=nx.z;
 #endif
#endif
#ifdef CUT
 if(!gl_FrontFacing){ n=-n; Ng=-Ng; }
#endif
 vec3 V=uCam-vP; float dist=length(V); V/=dist;
#ifdef VTX
 vec3 L=vL, D=normalize(vD+1e-4); float wet=vWet;
#else
 vec4 b=texture(uLm0,vLm); vec4 a=texture(uLmA,vLm); vec4 c=texture(uLmB,vLm); a=a*a*8.; c=c*c*8.;
 #ifdef KEYSH
  if(uKey.x>=0.){ float ks=mix(1.,keyShadow(vP+Ng*.02),uKey.y); int i=int(uKey.x); if(i<4) a[i]*=ks; else c[i-4]*=ks; }
 #endif
 vec3 L=b.rgb*b.rgb*1.5*uBaseMul+uG[0]*a.x+uG[1]*a.y+uG[2]*a.z+uG[3]*a.w+uG[4]*c.x+uG[5]*c.y+uG[6]*c.z+uG[7]*c.w; vec3 D=normalize(texture(uLmD,vLm).xyz*2.-1.); float wet=b.a;
#endif
 L += uFlash*wet*sat(.35+.65*n.y);
 float gn=max(dot(Ng,D),.12); float bump=clamp(dot(n,D)/gn,.15,2.2); vec3 Ld=L*mix(1.,bump,.8);
 wet*=uRain; float floorK=step(.5,vFloor)*step(.7,Ng.y);
#ifndef SIMPLE
 #ifndef DECAL
 alb*=mix(1.,mix(.62,.52,floorK),wet); rough=mix(rough,rough*mix(.62,.80,floorK),wet);
 #endif
 #ifdef HIGH
  if(floorK>.5 && wet>.2 && dist<16.){ vec2 rp=ripples(vP.xz,uTime)*wet*(1.-dist/16.)*sat(1.5-rough*4.); n=normalize(n+vec3(rp.x,0.,rp.y)*.33); }
 #endif
#endif
 vec3 col=alb*Ld;
 float nv=sat(dot(n,V)); float F0=.035; float fr=F0+(1.-F0)*pow(1.-nv,5.)*(1.-rough*.75);
#ifndef SIMPLE
 vec3 H=normalize(D+V); float sp=ggx(sat(dot(n,H)),max(rough,.14))*fr*.8; col+=L*sp*sat(dot(n,D)+.1);
 vec3 R=reflect(-V,n); float lum=dot(L,vec3(.3,.5,.2)); float occ=sat(lum*2.2+.12);
 vec3 env=textureLod(uEnv,R,rough*5.5).rgb*occ;
 #ifdef PLANAR
  float pk=floorK*step(abs(vP.y-uPlane),.12); if(pk>.5){ vec2 s=gl_FragCoord.xy*uInvRes; vec2 d=(n.xz-Ng.xz); vec2 off=vec2(d.x,d.y*1.0)*vec2(.05,.11)*min(1.,5./dist); vec3 r0=texture(uRefl,clamp(s+off,.002,.998)).rgb; vec3 r1=texture(uReflB,clamp(s+off*1.6,.002,.998)).rgb; float k=smoothstep(.05,.26,rough); vec3 pr=mix(r0,r1,k); env=pr; fr=F0+(1.-F0)*pow(1.-nv,4.2)*mix(1.,.62,smoothstep(.1,.6,rough)); fr=min(1.,fr*1.5); }
 #endif
 col+=env*fr*(1.-smoothstep(.55,.95,rough)*.8);
 col+=spots(vP,n,V,rough,alb,F0);
#endif
 col+=vTint.rgb*vTint.a
#ifdef DECAL
 *dc.rgb/max(vTint.rgb,vec3(.001))
#endif
 ;
 col=applyFog(col,vP,uIndoor); o=vec4(col,alpha);
}`;
export const DEPTH_VS = `
layout(location=0) in vec3 aPos; layout(location=3) in vec4 aUv; layout(location=5) in vec4 aMisc; uniform mat4 uVP; uniform mat4 uModel; uniform vec3 uLo, uSz; uniform vec4 uUvR; void main(){ gl_Position=uVP*uModel*vec4(uLo+aPos*uSz,1.); }`;
export const DEPTH_FS = `void main(){}`;
// ---- moving objects: lit by probes (up to 4 directional lobes + ambient) -----------------------------------------
export const PROBE = `
uniform vec3 uAmb; uniform vec3 uAmbD; uniform vec4 uPL[4]; uniform vec3 uPC[4]; uniform float uRim;
uniform vec4 uKey; uniform mat4 uKeyM;
#ifdef KEYSH
uniform sampler2DShadow uKeyMap; float keySelf(vec3 p){ vec4 q=uKeyM*vec4(p,1.); if(q.w<=0.) return 1.; q.xyz/=q.w; if(abs(q.x)>.98||abs(q.y)>.98||q.z>1.) return 1.; vec3 s=q.xyz*.5+.5; float e=1./1024.; float v=texture(uKeyMap,s); v+=texture(uKeyMap,s+vec3(e*1.4,e*.7,0)); v+=texture(uKeyMap,s+vec3(-e*.7,e*1.4,0)); v+=texture(uKeyMap,s+vec3(-e*1.4,-e*.7,0)); v+=texture(uKeyMap,s+vec3(e*.7,-e*1.4,0)); return v*.2; }
#endif
#ifdef FACE
vec3 gT; float gHair;
#endif
vec3 probeShade(vec3 P, vec3 n, vec3 V, vec3 alb, float rough, float F0, float ao, samplerCube env, float wet){
 float nv=sat(dot(n,V)); float fr=F0+(1.-F0)*pow(1.-nv,5.)*(1.-rough*.7); float ad=length(uAmbD); vec3 amb=uAmb*.82*max(0.,1.+(ad>.001?dot(n,uAmbD)*1.5:0.))*ao; vec3 col=alb*amb; vec3 li=amb;
 for(int i=0;i<4;i++){ vec3 C=uPC[i]; if(C.r+C.g+C.b<.0004) continue; vec3 D=uPL[i].xyz; float dl=uPL[i].w; float nd=dot(n,D); float sh=1.;
 #ifdef KEYSH
  if(i==0 && uKey.z>0.) sh=mix(1.,keySelf(P+n*.022),uKey.z);
 #endif
  vec3 H=normalize(D+V);
 #ifdef FACE
  vec3 wr=mix(vec3(.30,.20,.16),vec3(.28),gHair); vec3 W=mix(vec3(.55+.45*nd),clamp((nd+wr)/(1.+wr),0.,1.)*mix(vec3(1.70,1.78,1.81),vec3(1.78),gHair),dl)*mix(sh,1.,.06); col+=alb*C*W*mix(ao,1.,.35); float s;
  if(gHair>.5){ float th=dot(gT,H), sn=sqrt(max(0.,1.-th*th)); s=(pow(sn,60.)*.13+pow(sn,14.)*.05)*sat(nd*.6+.45)*dl; col+=C*s*mix(vec3(.10),alb*5.,.8)*sh*ao; }
  else { s=min(ggx(sat(dot(n,H)),max(rough,.10)),22.)*sat(nd*1.2+.05)*dl; col+=C*s*(fr*.45+F0*.45)*sh*ao; }
 #else
  float w=mix(.55+.45*nd, sat(nd)*1.9, dl)*sh; col+=alb*C*max(0.,w)*mix(ao,1.,.5); float s=min(ggx(sat(dot(n,H)),max(rough,.16)),14.)*sat(nd*1.2+.08)*dl; col+=C*s*(fr*.45+F0*.45)*sh;
 #endif
  li+=C*.35; float rim=pow(1.-nv,3.)*sat(dot(n,D)*.7+.42); 
 #ifdef FACE
  rim*=mix(.30,.10,gHair);
 #endif
  col+=C*rim*uRim*(.022+.13*wet)*sh*ao; }
 vec3 R=reflect(-V,n);
#ifdef FACE
 fr*=1.-.92*gHair;
#endif
 col+=textureLod(env,R,rough*5.5).rgb*fr*.7*sat(dot(li,vec3(.4))*2.+.18)*ao; return col; }
`;
export const DYN_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNrm; layout(location=2) in vec4 aTan; layout(location=3) in vec4 aUv; layout(location=4) in vec4 aCol; layout(location=5) in vec4 aMisc;
uniform mat4 uVP, uModel; uniform vec3 uLo, uSz; uniform vec4 uUvR; uniform vec4 uEmis;
#ifdef CLIP
uniform float uPlaneY; out float vClip;
#endif
out vec3 vP; out vec3 vN; out vec4 vT; out vec3 vUv; out vec4 vTint;
void main(){ vec4 p=uModel*vec4(uLo+aPos*uSz,1.); vP=p.xyz; vN=mat3(uModel)*aNrm.xyz; vT=vec4(mat3(uModel)*aTan.xyz,aNrm.w); vUv=vec3(uUvR.xy+aUv.xy*uUvR.zw,floor(aMisc.x*255.+.5)); vec3 t=aCol.rgb; vTint=vec4(t*t*4.,aCol.a*aCol.a*16.);
#ifdef CLIP
 vClip=p.y-uPlaneY;
#endif
 gl_Position=uVP*p; }`;
export const DYN_FS = COMMON + SPOTS + PROBE + `
in vec3 vP; in vec3 vN; in vec4 vT; in vec3 vUv; in vec4 vTint; uniform samplerCube uEnv; uniform float uIndoor; uniform vec4 uEmis; uniform float uFade; uniform vec3 uSide;
#ifdef CLIP
in float vClip;
#endif
#ifdef DECAL
uniform sampler2D uDecal;
#else
uniform sampler2DArray uAlb, uNrm;
#endif
layout(location=0) out vec4 o;
void main(){
#ifdef CLIP
 if(vClip<.004) discard;
#endif
 vec3 Ng=normalize(vN); if(!gl_FrontFacing) Ng=-Ng; if(dot(Ng,uSide)<-.001) discard;
#ifdef DECAL
 vec4 dc=texture(uDecal,vUv.xy); if(dc.a<.01) discard; vec3 alb=dc.rgb*vTint.rgb; vec3 n=Ng; float rough=.5, alpha=dc.a; vec3 em=dc.rgb*vTint.a;
#else
 vec3 alb=texture(uAlb,vUv).rgb*vTint.rgb; vec4 nx=texture(uNrm,vUv); vec2 nn=nx.xy*2.-1.; vec3 T=normalize(vT.xyz), B=cross(Ng,T)*vT.w; vec3 n=normalize(T*nn.x+B*nn.y+Ng); float rough=nx.z, alpha=1.; vec3 em=vTint.rgb*vTint.a;
#endif
 vec3 V=normalize(uCam-vP); vec3 col=probeShade(vP,n,V,alb,rough,.04,1.,uEnv,0.); col+=spots(vP,n,V,rough,alb,.04); col+=em*uEmis.rgb*uEmis.a; col=applyFog(col,vP,uIndoor); o=vec4(col,alpha*uFade); }`;
// ---- sky ------------------------------------------------------------------------------------------------------------
export const SKY_VS = `uniform mat4 uIVP; out vec3 vDir; uniform vec3 uCam; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; vec4 a=uIVP*vec4(p,1.,1.); vDir=a.xyz/a.w-uCam; gl_Position=vec4(p,1.,1.); }`;
export const SKY_FS = `
in vec3 vDir; uniform sampler2D uSky; uniform vec4 uSkyMap; uniform float uTime, uSkyYaw; uniform vec3 uFlash; uniform vec3 uSkyMul; uniform float uSkyLod; uniform vec4 uSkyGlow; uniform vec2 uSkyGlowR; uniform vec3 uDawn; layout(location=0) out vec4 o;
#ifdef CITY
uniform sampler2D uT; uniform vec4 uCityMap; uniform float uCityMul;
#endif
void main(){ vec3 d=normalize(vDir); float az=atan(d.x,-d.z)+uSkyYaw; float el=asin(clamp(d.y,-1.,1.)); float a2=az+uTime*.0012*smoothstep(.02,.35,el); vec2 uv=vec2(a2/6.2831853+.5, 1.-(el-uSkyMap.x)/(uSkyMap.y-uSkyMap.x)); vec2 dx=dFdx(uv), dy=dFdy(uv); if(abs(dx.x)>.5) dx.x=0.; if(abs(dy.x)>.5) dy.x=0.; vec4 c=textureGrad(uSky,vec2(uv.x,clamp(uv.y,0.002,.998)),dx*uSkyLod,dy*uSkyLod); vec3 k=c.rgb*c.rgb*uSkyMap.z; float sky=smoothstep(.02,.16,el); if(uSkyGlow.w>0.){ float da=az-uSkyGlow.x; da-=6.2831853*floor(da/6.2831853+.5); vec2 q=vec2(da,el-uSkyGlow.y)/uSkyGlowR; float m=exp(-dot(q,q)); float l=dot(c.rgb,vec3(.3,.4,.3)); k*=1.+uSkyGlow.w*m*(.16+pow(l*1.9,2.4)*2.6); k+=vec3(.030,.044,.066)*m*uSkyGlow.w*l; } k*=uSkyMul; k+=uFlash*sky*(.25+k*6.)*(.4+.6*smoothstep(.2,.9,sin(az*3.+1.)*.5+.5));
#ifdef CITY
 float ca=az; ca=ca>3.14159265?ca-6.2831853:(ca<-3.14159265?ca+6.2831853:ca); vec2 cu=vec2((ca-uCityMap.x)/(uCityMap.y-uCityMap.x),(uCityMap.w-el)/(uCityMap.w-uCityMap.z)); if(cu.x>.0&&cu.x<1.&&cu.y>.0){ vec2 q=vec2(uCityMap.y-uCityMap.x,uCityMap.w-uCityMap.z); vec2 gx=dx*vec2(6.2831853,uSkyMap.y-uSkyMap.x)/q, gy=dy*vec2(6.2831853,uSkyMap.y-uSkyMap.x)/q; vec4 t=textureGrad(uT,vec2(cu.x,min(cu.y,.995)),gx*uSkyLod*.8,gy*uSkyLod*.8); vec3 cc=t.rgb*t.rgb*2.*uCityMul; float e=smoothstep(0.,.03,cu.x)*smoothstep(1.,.97,cu.x); k=mix(k,cc+uFlash*.05,t.a*e); } if(el<uCityMap.z+.03) k=mix(k,vec3(.0045,.0065,.0095)*(1.+uFlash*3.),smoothstep(uCityMap.z+.03,uCityMap.z-.015,el)); 
#endif
 if(uDawn.r>0.){ float h=exp(-max(el,0.)*7.5)*(.55+.45*cos(az-1.15)); float l=dot(c.rgb,vec3(.3,.4,.3)); k+=uDawn*h*(.10+1.15*l)+vec3(.16,.11,.17)*uDawn.r*l*.5; } o=vec4(k,1.); }`;
// ---- glass -------------------------------------------------------------------------------------------------------------
export const GLASS_FS = COMMON + SPOTS + `
in vec3 vP; in vec3 vN; in vec4 vT; in vec3 vUv; in vec4 vTint; in float vFloor; in vec3 vL; in vec3 vD; in float vWet; uniform samplerCube uEnv; uniform float uIndoor, uRain; layout(location=0) out vec4 o;
#ifdef CLIP
in float vClip;
#endif
void main(){
#ifdef CLIP
 if(vClip<.004) discard;
#endif
 vec3 n=normalize(vN); vec3 V=normalize(uCam-vP); if(dot(n,V)<0.) n=-n; vec2 q=abs(vN.x)>.5?vP.zy:vP.xy; float w=uRain*(1.-uIndoor*.0); float drops=0.; vec2 g=vec2(0.);
 #ifdef HIGH
 for(int k=0;k<2;k++){ vec2 u=q*vec2(k==0?9.:16.,k==0?4.5:9.); u.y+=uTime*(k==0?.32:.12)*(.4+hash12(vec2(floor(u.x),3.+float(k)))); vec2 c=floor(u), f=fract(u)-.5; vec2 h=hash22(c); vec2 d=(f-(h-.5)*.6)*vec2(1.,.62); float r=length(d); float m=smoothstep(.19*h.x+.05,.02,r)*step(.45,h.y); g+=d*m*6.; drops+=m; } drops*=w; g*=w;
 #endif
 n=normalize(n+vec3(abs(vN.x)>.5?0.:g.x,g.y,abs(vN.x)>.5?g.x:0.)*.9); float nv=sat(dot(n,V)); float f=.05+.95*pow(1.-nv,5.); vec3 R=reflect(-V,n); vec3 c=textureLod(uEnv,R,1.2).rgb*(.6+drops*1.2)*vTint.rgb+vL*.012; c+=spots(vP,n,V,.2,vec3(.01),.06); float a=clamp(f*.75+.05+drops*.24,0.,1.); c=applyFog(c*max(f,.12)/max(a,.05),vP,uIndoor); o=vec4(c,a); }`;
