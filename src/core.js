// Socle commun : uniforms partagés, courbure du monde, outils de modélisation procédurale
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[(Math.random() * a.length) | 0];
export const C = h => new THREE.Color(h);

export const U = {
  uBend: { value: new THREE.Vector2() },
  uTime: { value: 0 },
  uDist: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uSunUv: { value: new THREE.Vector3(.5, .5, 1) },
  uFogCol: { value: C('#c08bea') },
  uFogSun: { value: C('#ffb27a') },
  uFogDen: { value: .0027 },
  uNeonA: { value: C('#25e6ff') },
  uNeonB: { value: C('#8a4dff') },
  uLit: { value: 1 },
  uTun: { value: 0 },
};
export const BEND = `
uniform vec2 uBend;
vec3 bendP(vec3 p){ float d=max(0.,-p.z); p.xy+=uBend*d*d/(1.+d*.0012); return p; }`;
export const FOG = `
uniform vec3 uFogCol,uFogSun,uSunUv; uniform vec2 uRes; uniform float uFogDen,uTun;
vec3 applyFog(vec3 c,float d){
  float f=1.-exp(-uFogDen*uFogDen*d*d);
  vec2 q=(gl_FragCoord.xy/uRes-uSunUv.xy)*vec2(uRes.x/uRes.y,1.4);
  vec3 fc=mix(uFogCol,uFogSun,uSunUv.z*exp(-dot(q,q)*7.));
  return mix(c,fc,f*(1.-uTun*.55));
}`;
export const uni = (extra = {}) => Object.assign({}, U, extra);

// Injecte courbure + brouillard solaire dans les matériaux standards
export function patch(mat, key, fn) {
  mat.fog = false;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + BEND)
      .replace('#include <project_vertex>', `
        vec4 mvPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        mvPosition=instanceMatrix*mvPosition;
        #endif
        mvPosition=modelMatrix*mvPosition; mvPosition.xyz=bendP(mvPosition.xyz);
        mvPosition=viewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime,uLit; uniform vec3 uNeonA,uNeonB;\n' + FOG)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=applyFog(gl_FragColor.rgb,length(vViewPosition));');
    fn && fn(sh);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// Matériau PBR unique : couleur / rugosité / métal / émission portés par les sommets
export function kitMaterial(opts = {}, key = 'kit') {
  const m = new THREE.MeshStandardMaterial(Object.assign({ color: 0xffffff }, opts));
  return patch(m, key, sh => {
    sh.uniforms.uFlash = m.userData.uFlash = { value: 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aCol; attribute vec4 aPbr; varying vec3 vK; varying vec3 vPbr;`)
      .replace('#include <color_vertex>', `vK=aCol; vPbr=aPbr.xyz;
      #ifdef USE_INSTANCING_COLOR
      vK=mix(aCol,aCol*instanceColor,aPbr.w);
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vK; varying vec3 vPbr; uniform float uFlash;`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb=vPbr.z>0.?vK*.2:vK;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vPbr.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vPbr.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=vK*vPbr.z+uFlash;');
  });
}

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();
const _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
// mat : {c couleur, r rugosité, m métal, e émission, p sensibilité à la teinte d'instance}
export class Kit {
  constructor(fac = false) { this.p = []; this.n = []; this.c = []; this.b = []; this.f = fac ? [] : null; this.i = []; }
  add(g, mat, t = {}) {
    const run = mir => {
      const base = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, F = g.attributes.fuv;
      _e.set(...(t.r || [0, 0, 0])); _q.setFromEuler(_e); if (t.tilt) _q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), t.tilt));
      const s = t.s || [1, 1, 1];
      _m.compose(_v.set(...(t.p || [0, 0, 0])), _q, _n.set(...(typeof s === 'number' ? [s, s, s] : s)));
      _nm.getNormalMatrix(_m);
      _c.set(mat.c);
      for (let k = 0; k < P.count; k++) {
        _v.fromBufferAttribute(P, k).applyMatrix4(_m); _n.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize();
        this.p.push(mir ? -_v.x : _v.x, _v.y, _v.z); this.n.push(mir ? -_n.x : _n.x, _n.y, _n.z);
        this.c.push(_c.r, _c.g, _c.b); this.b.push(mat.r ?? .5, mat.m ?? 0, mat.e ?? 0, mat.p ?? 0);
        if (this.f) F && mat.l !== undefined ? this.f.push(F.getX(k), F.getY(k), mat.l) : this.f.push(0, 0, -1);
      }
      const I = g.index, cnt = I ? I.count : P.count, at = k => base + (I ? I.getX(k) : k);
      const neg = (_m.determinant() < 0) !== !!mir;
      for (let k = 0; k < cnt; k += 3) neg ? this.i.push(at(k), at(k + 2), at(k + 1)) : this.i.push(at(k), at(k + 1), at(k + 2));
    };
    run(false); if (t.mir) run(true);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('aCol', this.c, 3); f('aPbr', this.b, 4);
    if (this.f) f('aFuv', this.f, 3);
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rbox = (w, h, d, r = .03, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, s = 20, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);

const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// Balayage de sections super-elliptiques : [x,y,z, rx, ry, n] -> carrosseries, membres, carénages
export function sweep(sec, { sub = 4, rad = 20, up = V(0, 1, 0), cap = true, n = 2, mono = false } = {}) {
  const K = [];
  for (let i = 0; i < sec.length - 1; i++) {
    const a = sec[Math.max(0, i - 1)], b = sec[i], c = sec[i + 1], d = sec[Math.min(sec.length - 1, i + 2)];
    for (let s = 0; s < sub; s++) K.push([0, 1, 2, 3, 4, 5].map(k => { const B = b[k] ?? n, D = c[k] ?? n, v = cr(a[k] ?? n, B, D, d[k] ?? n, s / sub); return mono ? (k === 2 ? lerp(B, D, s / sub) : clamp(v, Math.min(B, D), Math.max(B, D))) : v; }));
  }
  K.push([0, 1, 2, 3, 4, 5].map(k => sec[sec.length - 1][k] ?? n));
  const pos = [], idx = [], T = V(), S = V(), W = V();
  const ring = (i, out) => {
    const a = K[Math.max(0, i - 1)], b = K[Math.min(K.length - 1, i + 1)], k = K[i];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    S.crossVectors(T, up).normalize(); W.crossVectors(S, T);
    for (let j = 0; j < rad; j++) {
      const an = j / rad * Math.PI * 2, co = Math.cos(an), si = Math.sin(an), e = 2 / Math.max(1.2, k[5]);
      const x = Math.sign(co) * Math.abs(co) ** e * Math.max(.001, k[3]), y = Math.sign(si) * Math.abs(si) ** e * Math.max(.001, k[4]);
      out.push(k[0] + S.x * x + W.x * y, k[1] + S.y * x + W.y * y, k[2] + S.z * x + W.z * y);
    }
  };
  for (let i = 0; i < K.length; i++) ring(i, pos);
  for (let i = 0; i < K.length - 1; i++) for (let j = 0; j < rad; j++) {
    const a = i * rad + j, b = i * rad + (j + 1) % rad;
    idx.push(a, a + rad, b, b, a + rad, b + rad);
  }
  if (cap) for (const [i, fl] of [[0, 0], [K.length - 1, 1]]) {
    const o = pos.length / 3; ring(i, pos); pos.push(K[i][0], K[i][1], K[i][2]);
    for (let j = 0; j < rad; j++) fl ? idx.push(o + rad, o + (j + 1) % rad, o + j) : idx.push(o + rad, o + j, o + (j + 1) % rad);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Prisme vertical avec UV en mètres (façades) — niveaux : [y, échelle, rotation, dx, dz]
export function prism(poly, levels, { smoothN = false, cap = true } = {}) {
  const pos = [], nor = [], fuv = [], idx = [];
  const pt = (p, l) => { const c = Math.cos(l[2] || 0), s = Math.sin(l[2] || 0); return V((p[0] * c - p[1] * s) * l[1] + (l[3] || 0), l[0], (p[0] * s + p[1] * c) * l[1] + (l[4] || 0)); };
  for (let i = 0; i < levels.length - 1; i++) {
    let u = 0;
    for (let j = 0; j < poly.length; j++) {
      const A = poly[j], B = poly[(j + 1) % poly.length], w = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const a = pt(A, levels[i]), b = pt(B, levels[i]), c = pt(A, levels[i + 1]), d = pt(B, levels[i + 1]);
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize().negate();
      const o = pos.length / 3;
      for (const [q, uu, vv] of [[a, u, levels[i][0]], [b, u + w, levels[i][0]], [c, u, levels[i + 1][0]], [d, u + w, levels[i + 1][0]]]) {
        pos.push(q.x, q.y, q.z); fuv.push(uu, vv);
        if (smoothN) { const l = Math.hypot(q.x, q.z) || 1; nor.push(q.x / l, 0, q.z / l); } else nor.push(n.x, n.y, n.z);
      }
      idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); u += w;
    }
  }
  if (cap) {
    const L = levels[levels.length - 1], o = pos.length / 3;
    poly.forEach(p => { const q = pt(p, L); pos.push(q.x, q.y, q.z); nor.push(0, 1, 0); fuv.push(0, 0); });
    for (let j = 1; j < poly.length - 1; j++) idx.push(o, o + j + 1, o + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('fuv', new THREE.Float32BufferAttribute(fuv, 2)); g.setIndex(idx);
  return g;
}
export const rect = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
export const ngon = (n, r, o = 0) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.28318 + o) * r, Math.sin(i / n * 6.28318 + o) * r]);
export function chamfer(w, d, c) { const x = w / 2, z = d / 2; return [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]]; }

const M4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), E0 = new THREE.Euler(), P0 = V(), S0 = V();
// Groupe d'instances recyclées, positionnées par distance absolue sur le parcours
export class Scatter {
  constructor(scene, geo, mat, cap, { behind = 30, color = true, seed = false, layer = 0 } = {}) {
    this.items = []; this.cap = cap; this.behind = behind;
    this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.layers.set(layer);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (color) { this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    if (seed) { this.seed = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); geo.setAttribute('aSeed', this.seed); }
    scene.add(this.mesh);
  }
  add(o) { if (this.items.length >= this.cap) return null; this.items.push(o); return o; }
  clear() { this.items.length = 0; this.mesh.count = 0; }
  update(dist) {
    const a = this.items; let w = 0;
    for (let i = 0; i < a.length; i++) { const o = a[i]; if (!o.dead && dist - o.d < (o.behind ?? this.behind)) a[w++] = o; }
    a.length = w; this.mesh.count = w; if (!w) return;
    const col = this.mesh.instanceColor;
    for (let i = 0; i < w; i++) {
      const o = a[i]; E0.set(o.rx || 0, o.ry || 0, o.rz || 0); Q0.setFromEuler(E0); const s = o.s ?? 1;
      M4.compose(P0.set(o.x || 0, o.y || 0, dist - o.d), Q0, S0.set(o.sx ?? s, o.sy ?? s, o.sz ?? s)); this.mesh.setMatrixAt(i, M4);
      if (col) { const c = o.color; c ? col.setXYZ(i, c.r, c.g, c.b) : col.setXYZ(i, 1, 1, 1); }
      if (this.seed) this.seed.setXY(i, o.seed || 0, o.seed2 || 0);
    }
    this.mesh.instanceMatrix.needsUpdate = true; if (col) col.needsUpdate = true; if (this.seed) this.seed.needsUpdate = true;
  }
}
