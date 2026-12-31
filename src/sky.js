import * as THREE from 'three';
import { C, U, uni, BEND, FOG, lerp } from './core.js';

// Trois ambiances : coucher de soleil électrique, crépuscule turquoise, matin sur la mer
export const PAL = [
  { top: '#0f3df2', mid: '#7a5cff', hor: '#ffa56e', sun: '#ffdfa8', cloudA: '#ffa08a', cloudB: '#6a3fe0', fog: '#b38af2', fogSun: '#ffb486', den: .0025, key: '#ffe9f3', keyI: 1.75, sunL: '#ff8f4e', sunI: 4.2, hemS: '#8fa4ff', hemG: '#c07a98', hemI: .8, stars: 0, lit: 1.0, sky: .8, el: .115, neonA: '#25e6ff', neonB: '#8a4dff', road: '#5c5478', tech: .35, tint: '#ffffff', bloom: .55 },
  { top: '#1c0f8a', mid: '#5a2bf0', hor: '#27d3e8', sun: '#c9fff6', cloudA: '#4cf0ea', cloudB: '#3a18c0', fog: '#4b4fd8', fogSun: '#3fdcec', den: .0029, key: '#dcd6ff', keyI: 1.35, sunL: '#3df0ff', sunI: 3.0, hemS: '#7f7dff', hemG: '#3a7fc4', hemI: .85, stars: 1, lit: 2.1, sky: 1.0, el: .05, neonA: '#1ffff0', neonB: '#ff5fd2', road: '#3f3f78', tech: 1.0, tint: '#b9b2ff', bloom: .85 },
  { top: '#0f63f5', mid: '#4fc3ff', hor: '#ffe3c4', sun: '#fff3d6', cloudA: '#ffffff', cloudB: '#86c9ff', fog: '#b5dcfb', fogSun: '#ffe7c6', den: .0016, key: '#ffffff', keyI: 2.1, sunL: '#ffd9a0', sunI: 3.4, hemS: '#bfe4ff', hemG: '#5fc7d8', hemI: 1.0, stars: 0, lit: .4, sky: .55, el: .16, neonA: '#19d8ff', neonB: '#7a4dff', road: '#6d7796', tech: .3, tint: '#ffffff', bloom: .4 },
].map(p => { for (const k in p) if (typeof p[k] === 'string') p[k] = C(p[k]); return p; });

export const cur = {}; for (const k in PAL[0]) cur[k] = PAL[0][k].isColor ? PAL[0][k].clone() : PAL[0][k];
export function mixPal(i, j, t) { const a = PAL[i], b = PAL[j]; for (const k in a) a[k].isColor ? cur[k].copy(a[k]).lerp(b[k], t) : cur[k] = lerp(a[k], b[k], t); }

export const SKYGLSL = `
uniform vec3 uTop,uMid,uHor,uSunC,uSunD; 
vec3 skyBase(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uHor,uMid,smoothstep(0.,.24,h)); c=mix(c,uTop,smoothstep(.16,.72,h));
  float s=max(dot(d,uSunD),0.);
  c+=uSunC*(pow(s,6.)*.15+pow(s,60.)*.45);
  return c;
}`;
export const SU = { uTop: { value: C('#fff') }, uMid: { value: C('#fff') }, uHor: { value: C('#fff') }, uSunC: { value: C('#fff') }, uSunD: { value: new THREE.Vector3(0, .1, -1) }, uCloudA: { value: C('#fff') }, uCloudB: { value: C('#fff') }, uStars: { value: 0 }, uSkyl: { value: 1 }, uYaw: { value: 0 } };

export function makeSky(noise, skyline) {
  const m = new THREE.ShaderMaterial({
    uniforms: uni(Object.assign({ uNoise: { value: noise }, uSkyline: { value: skyline } }, SU)), side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
    fragmentShader: SKYGLSL + `
    varying vec3 vD; uniform sampler2D uNoise,uSkyline; uniform vec3 uCloudA,uCloudB,uFogCol,uFogSun,uNeonA; uniform float uStars,uSkyl,uYaw,uTime,uLit;
    void main(){
      vec3 d=normalize(vD); vec3 c=skyBase(d);
      float s=max(dot(d,uSunD),0.);
      float az=atan(d.x,-d.z)+uYaw;
      if(d.y>0.){
        vec3 st=floor(vec3(az*140.,d.y*170.,0.)); float r=fract(sin(dot(st.xy,vec2(12.99,78.23)))*43758.5);
        vec2 f=fract(vec2(az*140.,d.y*170.))-.5; c+=uStars*step(.985,r)*smoothstep(.25,.0,length(f))*(.6+.5*sin(uTime*2.+r*900.))*smoothstep(.08,.4,d.y)*1.6;
        vec2 p=vec2(sin(az),-cos(az))*(1./(d.y+.13)); p.x*=.55;
        float n=texture2D(uNoise,p*.10+vec2(uTime*.0012,0.)).r*.65+texture2D(uNoise,p*.27+vec2(.3,uTime*.002)).r*.35;
        float cl=smoothstep(.5,.78,n)*smoothstep(.02,.16,d.y)*smoothstep(1.,.35,d.y);
        vec3 cc=mix(uCloudB,uCloudA,smoothstep(.45,.95,1.-n+.35*s+.35*(1.-d.y)));
        cc+=uSunC*pow(s,14.)*.7;
        c=mix(c,cc,cl*.72);
      }
      float disc=smoothstep(.9962,.9968,s); c=mix(c,uSunC*2.6,disc);
      // skyline lointaine
      vec4 sk=texture2D(uSkyline,vec2(az/6.28318+.5,d.y/.2)); float in_=step(0.,d.y)*step(d.y,.2);
      vec3 hz=mix(uFogCol,uFogSun,pow(s,10.));
      vec3 bc=mix(hz,uTop*.55+uMid*.2,.10+sk.b*.42); bc=mix(bc,hz,smoothstep(.07,0.,d.y)*.75);
      bc+=sk.g*(uNeonA*.35+uSunC*.4)*uLit*.55;
      c=mix(c,bc,sk.r*in_*uSkyl);
      c=mix(c,hz,smoothstep(.012,-.01,d.y));
      gl_FragColor=vec4(c,1.);
    }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
