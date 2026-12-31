import * as THREE from 'three';
import { U, uni, BEND, FOG } from './core.js';
import { SKYGLSL, SU } from './sky.js';

export const RU = { uRefl: { value: null }, uReflOn: { value: 0 }, uAmb: { value: new THREE.Color(1, 1, 1) }, uTech: { value: .3 }, uBike: { value: new THREE.Vector4(0, 0, 0, 0) }, uBikeC: { value: new THREE.Color('#25e6ff') }, uBr: { value: new THREE.Vector2(1, 1) }, uTr: { value: new THREE.Vector2(1, 1) } };
function strip(x0, x1, nx, z0, z1, nz, y) {
  const g = new THREE.PlaneGeometry(x1 - x0, 1, nx, nz); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = .5 - p.getY(i); p.setXYZ(i, p.getX(i) + (x0 + x1) / 2, y, z0 + (z1 - z0) * Math.pow(t, 1.6)); }
  return g;
}
const VS = BEND + `varying vec3 vP; varying vec3 vW; void main(){ vP=position; vec3 w=bendP(position); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const COMMON = SKYGLSL + FOG + `
varying vec3 vP,vW; uniform sampler2D uNoise,uCirc,uDecal,uRefl; uniform float uReflOn,uDist,uTime,uTech; uniform vec3 uAmb,uNeonA,uNeonB,uBikeC; uniform vec4 uBike; uniform vec2 uBr,uTr;
float line(float x,float c,float w){ float a=fwidth(x)*.75; return smoothstep(w+a,w-a,abs(x-c)); }
vec3 mirror(vec3 v,vec2 nz,float rough){
  vec3 r=reflect(v,normalize(vec3(nz.x,1.,nz.y))); r.y=abs(r.y);
  vec3 s=mix(skyBase(normalize(r)),uFogCol,.25);
  if(uReflOn>.5){
    vec2 uv=gl_FragCoord.xy/uRes+nz*vec2(.35,.9); vec3 a=vec3(0.);
    for(int i=0;i<5;i++){ float k=float(i)-2.; a+=textureLod(uRefl,uv+vec2(0.,k*.011*rough),rough*1.6).rgb; }
    s=min(a/5.,vec3(6.));
  }
  return s;
}`;
const FS = COMMON + `
void main(){
  float s=uDist-vP.z, x=vP.x, dc=length(vW-cameraPosition); vec3 v=normalize(vW-cameraPosition);
  vec3 n1=texture2D(uNoise,vec2(x,s)*.09).rgb, n2=texture2D(uNoise,vec2(x*.05,s*.011)).rgb, n3=texture2D(uNoise,vec2(x,s)*.6).rgb;
  float inTr=step(vP.z,uTr.x)*step(uTr.y,vP.z);
  vec3 a=uAmb*(.40+.17*n1.r+.12*(n3.b-.5)*smoothstep(60.,5.,dc));
  float lx=(x+8.75)/3.5, f=fract(lx); // traces de roulement
  a*=1.-.16*(smoothstep(.1,0.,abs(f-.27))+smoothstep(.1,0.,abs(f-.73)));
  a*=1.-.35*line(mod(s,24.),12.,.05);
  float far=smoothstep(420.,40.,dc);
  float mark=0.;
  for(int i=0;i<4;i++){ mark+=line(x,-5.25+3.5*float(i),.085)*smoothstep(0.,.25,mod(s,12.))*smoothstep(4.75,4.5,mod(s,12.)); }
  float edge=line(abs(x),8.62,.10);
  vec2 dq=vec2(x/9.+.5,mod(s,480.)/15.); float dec=0.; if(dq.y<1.&&abs(x)<4.5) dec=texture2D(uDecal,dq).r;
  mark=max(mark,dec*.55*(.6+.4*n1.g));
  a=mix(a,vec3(.93,.92,1.)*(.75+.4*dot(uAmb,vec3(.33))),clamp(mark+edge,0.,1.)*(.72+.25*n3.r));
  // circuit imprimé : impulsions de données qui remontent la chaussée
  float ci=texture2D(uCirc,vec2(x/17.5+.5,s/17.5)).r*smoothstep(130.,10.,dc);
  float pulse=pow(.5+.5*sin(s*.11-uTime*5.),12.);
  float side=smoothstep(3.,8.6,abs(x));
  vec3 em=mix(uNeonA,uNeonB,.5+.5*sin(s*.02))*ci*(.05+pulse*.9)*uTech*(.25+side);
  em+=uNeonA*line(abs(x),8.95,.07)*(1.1+.9*pulse);
  // reflet mouillé
  float wet=smoothstep(.38,.72,n2.g)*.55+.3; wet*=1.-.6*clamp(mark,0.,1.);
  vec2 nz=(n1.rg-.5)*.03+(n3.rg-.5)*.02*smoothstep(50.,0.,dc);
  float fr=pow(1.-max(-v.y,0.),5.);
  vec3 rf=mirror(v,nz,1.4-wet);
  vec3 c=a; c=mix(c,rf,clamp((.10+.9*fr)*wet*1.15,0.,.82)*(1.-inTr*.35));
  // halo de la moto
  vec2 bd=vec2(x-uBike.x,vP.z-uBike.y); c+=uBikeC*exp(-dot(bd*vec2(.9,.42),bd*vec2(.9,.42)))*uBike.z;
  vec2 hd=vec2((x-uBike.x)/(1.+max(0.,-vP.z)*.11),0.); c+=vec3(1.,.96,.9)*a*exp(-hd.x*hd.x*1.4)*smoothstep(-2.,-9.,vP.z)*smoothstep(-60.,-8.,vP.z)*uBike.w;
  float strips=inTr*(line(mod(s,20.),10.,1.2)); c=mix(c,c*.75+strips*uNeonA*.35,inTr);
  c+=em;
  gl_FragColor=vec4(applyFog(c,dc),1.);
}`;
const GS = COMMON + `
void main(){
  if(vP.z<uBr.x&&vP.z>uBr.y) discard;
  float s=uDist-vP.z, x=abs(vP.x), dc=length(vW-cameraPosition); vec3 v=normalize(vW-cameraPosition);
  vec3 n1=texture2D(uNoise,vec2(x,s)*.05).rgb;
  float fine=smoothstep(140.,15.,dc);
  vec3 a=uAmb*vec3(.98,.95,1.08)*(.62+.2*n1.r);
  vec2 g=vec2(x*.5,s*.5+floor(x*.5)*.5); a*=1.-.18*fine*max(line(fract(g.x),.5,.012),line(fract(g.y),.5,.012));
  a=mix(a,uAmb*1.15,line(x,9.9,.35));
  float ci=texture2D(uCirc,vec2(x/24.,s/24.)).r*fine; float pulse=pow(.5+.5*sin(s*.09-uTime*4.+x*.2),10.);
  vec3 em=uNeonA*ci*(.06+.8*pulse)*(.3+uTech)*.6+uNeonB*line(x,13.2,.06)*1.2;
  float grass=line(mod(s,36.),18.,7.)*line(x,14.7,.9); a=mix(a,vec3(.10,.42,.36)*uAmb*1.7*(.6+.8*n1.g),grass); 
  float fr=pow(1.-max(-v.y,0.),5.); vec3 rf=mirror(v,(n1.rg-.5)*.03,1.2);
  vec3 c=mix(a,rf,clamp((.05+.7*fr)*(1.-grass),0.,.55))+em*(1.-grass);
  gl_FragColor=vec4(applyFog(c,dc),1.);
}`;
const WS = COMMON + `
void main(){
  float dc=length(vW-cameraPosition); vec3 v=normalize(vW-cameraPosition); vec2 p=vec2(vP.x,uDist-vP.z);
  vec2 n=texture2D(uNoise,p*.013+vec2(uTime*.012,uTime*.02)).rg-.5; n+=(texture2D(uNoise,p*.045-vec2(uTime*.03,0.)).rg-.5)*.6; n+=(texture2D(uNoise,p*.15+uTime*.03).rg-.5)*.3*smoothstep(260.,20.,dc);
  n*=mix(.55,.16,smoothstep(0.,500.,dc));
  vec3 N=normalize(vec3(n.x,1.,n.y)); vec3 r=reflect(v,N); r.y=abs(r.y)+.01; r=normalize(r);
  float fr=.04+.96*pow(1.-max(dot(-v,N),0.),5.);
  vec3 deep=mix(vec3(.0,.22,.42),vec3(.02,.55,.62),.5+n.x*1.4);
  vec3 c=mix(deep,skyBase(r),clamp(fr*.9,0.,.9));
  float sp=max(dot(r,uSunD),0.); c+=uSunC*(pow(sp,220.)*5.+pow(sp,26.)*.35);
  gl_FragColor=vec4(applyFog(c,dc),1.);
}`;
export function makeRoad(scene, noise, circ, decal) {
  const un = () => uni(Object.assign({ uNoise: { value: noise }, uCirc: { value: circ }, uDecal: { value: decal } }, SU, RU));
  const mk = (g, fs) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: un(), vertexShader: VS, fragmentShader: fs, side: THREE.DoubleSide })); m.frustumCulled = false; m.layers.set(1); scene.add(m); return m; };
  const road = mk(strip(-9.5, 9.5, 2, 30, -900, 170, 0), FS);
  const gL = strip(-260, -9.5, 12, 30, -900, 120, .12), gR = strip(9.5, 260, 12, 30, -900, 120, .12);
  const l = mk(gL, GS), r = mk(gR, GS);
  const water = mk(strip(-1600, 1600, 30, 60, -1500, 110, -16), WS); water.renderOrder = 2;
  return { road, l, r, water };
}
