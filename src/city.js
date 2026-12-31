import * as THREE from 'three';
import { C, U, uni, BEND, FOG, Kit, Scatter, patch, kitMaterial, rand, pick, V, rbox, box, cyl, sweep, prism, rect, ngon, chamfer, clamp } from './core.js';
import { SU } from './sky.js';
import { signTex } from './textures.js';

// ---------- Parcours : trois zones reliées par des tunnels ----------
export const ZLEN = [2600, 3000, 3400], TUN = 260, CYC = 9000;
export const ZNAME = ['AXEM CITY', 'DATA DISTRICT', 'HORIZON RUN'];
export function trackAt(d) {
  const cyc = Math.floor(d / CYC); let l = d - cyc * CYC, z = 0; while (z < 2 && l >= ZLEN[z]) l -= ZLEN[z++];
  return { cyc, z, l, len: ZLEN[z], tun: l > ZLEN[z] - TUN, next: d - l + ZLEN[z], start: d - l };
}

const WHITE = { c: '#dedaf2', r: .45 }, PALE = { c: '#a9a2d6', r: .55 }, DARK = { c: '#2a2560', r: .45, m: .3 }, GLASS = { c: '#5a7fd8', r: .08, m: .85 };
const CY = { c: '#25e6ff', e: 2.2 }, VI = { c: '#8a4dff', e: 2 }, CO = { c: '#ff8a5c', e: 2 };

function facadeMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff });
  return patch(m, 'facade', sh => {
    sh.uniforms.uFac = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aCol,aFuv; attribute vec4 aPbr; attribute vec2 aSeed; varying vec3 vK,vPbr,vF; varying float vS;`)
      .replace('#include <color_vertex>', `vK=aCol; vPbr=aPbr.xyz; vF=vec3(aFuv.x/32.+aSeed.x,aFuv.y/32.+floor(aSeed.x*8.)/8.,aFuv.z); vS=aSeed.y;
      #ifdef USE_INSTANCING_COLOR
      vK=mix(aCol,aCol*instanceColor,aPbr.w);
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vK,vPbr,vF; varying float vS; uniform mediump sampler2DArray uFac;`)
      .replace('#include <color_fragment>', `vec3 fc=vec3(0.); float gl=0.;
        if(vF.z>-.5){ fc=texture(uFac,vec3(vF.xy,floor(vF.z+.5))).rgb; gl=smoothstep(.4,.75,fc.r); diffuseColor.rgb=mix(vK*(.62+fc.r*1.7),mix(vec3(.10,.20,.62),vec3(.05,.46,.60),vS)*(.55+.45*fc.r),gl); }
        else diffuseColor.rgb=vPbr.z>0.?vK*.2:vK;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vPbr.x,.10,gl);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vPbr.y,.82,gl);')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance=vF.z>-.5?gl*fc.g*fc.g*mix(vec3(1.,.72,.42),vec3(.45,.85,1.),step(.5,fract(fc.g*37.+vS)))*uLit*.95+smoothstep(.2,.9,fc.b)*mix(uNeonA,uNeonB,vS)*(.55+uLit*.75):vK*vPbr.z*(.5+.5*uLit);`);
  });
}

// ---------- Bibliothèque architecturale ----------
function buildings() {
  const B = {}, k = () => new Kit(true), W = (l, c = '#f3f0ff') => ({ c, r: .5, p: 1, l });
  const roof = (K, w, d, y) => { K.add(rbox(w * .5, 3, d * .4, .2), PALE, { p: [0, y + 1.5, 0] }); K.add(cyl(.6, .8, 2.4, 10), DARK, { p: [w * .3, y + 1.2, d * .2] }); K.add(box(w * .18, 1.4, d * .5), DARK, { p: [-w * .32, y + .7, 0] }); };
  const band = (K, poly, y, s = 1.02, m = WHITE, h = .9) => K.add(prism(poly, [[y, s], [y + h, s]]), m);
  { const K = k(), p = chamfer(22, 20, 2.5); // tour à retraits successifs
    K.add(prism(p, [[0, 1.06], [7, 1.06]]), W(6)); band(K, p, 7, 1.12); K.add(prism(p, [[8, 1], [62, 1]]), W(0)); band(K, p, 62); band(K, p, 62.9, 1.0, CY, .35);
    K.add(prism(p, [[63, .8], [92, .8]]), W(3)); band(K, p, 92, .84); K.add(prism(p, [[93, .55], [108, .5]]), W(0)); K.add(cyl(.15, .5, 26, 8), WHITE, { p: [0, 121, 0] }); K.add(rbox(1, 1, 1, .4), CO, { p: [0, 134, 0] });
    for (const x of [-11.3, 11.3]) K.add(box(.5, 54, .7), VI, { p: [x, 35, 0] }); B.setback = K.build(); }
  { const K = k(), p = chamfer(21, 21, 5), L = []; for (let i = 0; i <= 22; i++) { const t = i / 22; L.push([6 + t * 104, 1 - .28 * t + .08 * Math.sin(t * 6), t * 1.5]); } // tour torsadée
    K.add(prism(p, [[0, 1.08], [6, 1.08]]), W(6)); K.add(prism(p, L), W(1)); for (let i = 3; i < 22; i += 3) K.add(prism(p, [[L[i][0], L[i][1] * 1.025, L[i][2]], [L[i][0] + .5, L[i][1] * 1.025, L[i][2]]]), i % 2 ? WHITE : CY); B.twist = K.build(); }
  { const K = k(), p = ngon(28, 10); // cylindre à couronne
    K.add(prism(p, [[0, 1.1], [6, 1.1]], { smoothN: true }), W(6)); K.add(prism(p, [[6, 1], [78, 1]], { smoothN: true }), W(3)); for (const y of [6, 30, 54, 78]) band(K, p, y, 1.05, WHITE, 1); K.add(prism(p, [[79, .8], [88, .7]], { smoothN: true }), W(0));
    K.add(new THREE.TorusGeometry(11.5, .55, 8, 48), CY, { p: [0, 86, 0], r: [Math.PI / 2 + .12, 0, 0] }); K.add(new THREE.TorusGeometry(12.6, .25, 6, 48), WHITE, { p: [0, 86, 0], r: [Math.PI / 2 + .12, 0, 0] }); K.add(cyl(.1, .4, 18, 8), WHITE, { p: [0, 97, 0] }); B.ring = K.build(); }
  { const K = k(), p = ngon(6, 13, .52); K.add(prism(p, [[0, 1], [5, 1]]), W(6)); K.add(prism(p, [[5, .98], [70, .74], [104, .3]]), W(5)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .52; K.add(sweep([[Math.cos(a) * 13.1, 0, Math.sin(a) * 13.1, .28, .28], [Math.cos(a) * 9.8, 70, Math.sin(a) * 9.8, .28, .28], [Math.cos(a) * 3.9, 105, Math.sin(a) * 3.9, .2, .2], [0, 122, 0, .1, .1]], { sub: 2, rad: 6, up: V(1, 0, .3) }), i % 2 ? WHITE : CY); } B.spire = K.build(); } // flèche
  { const K = k(); let y = 0; for (let i = 0; i < 7; i++) { const w = 24 - i * 2.1, dx = Math.sin(i * 1.7) * 2.2, dz = Math.cos(i * 1.3) * 1.5, h = i ? 7 : 9; // terrasses végétales
      K.add(prism(chamfer(w, w * .85, 2), [[y, 1, 0, dx, dz], [y + h, 1, 0, dx, dz]]), W(i ? 2 : 6)); K.add(prism(chamfer(w + 2.4, w * .85 + 2.4, 2.5), [[y + h, 1, 0, dx, dz], [y + h + .7, 1, 0, dx, dz]]), WHITE);
      for (let q = 0; q < 9; q++) { const a = q / 9 * 6.283 + i; K.add(new THREE.IcosahedronGeometry(rand(.9, 1.7), 1), { c: pick(['#1fae92', '#38d6a4', '#7be08a', '#c86bff']), r: .8 }, { p: [dx + Math.cos(a) * w * .5, y + h + 1.2, dz + Math.sin(a) * w * .42] }); } y += h + .7; } B.garden = K.build(); }
  { const K = k(); // tour biseautée
    const w = 18, d = 18, g = prism(rect(w, d), [[0, 1], [74, 1]], { cap: false }), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 50) P.setY(i, 74 + P.getX(i) * 1.5); K.add(g, W(0));
    K.add(sweep([[-9, 60.6, -8.9, .4, .4], [9, 87.6, -8.9, .4, .4]], { sub: 1, rad: 6 }), CO); K.add(sweep([[-9, 60.6, 8.9, .4, .4], [9, 87.6, 8.9, .4, .4]], { sub: 1, rad: 6 }), CO); K.add(rbox(18, .8, 18, .1), WHITE, { p: [0, 74, 0], r: [0, 0, Math.atan(1.5)], s: [1.8, 1, 1] }); band(K, rect(w, d), 5, 1.08); B.wedge = K.build(); }
  { const K = k(); for (const [x, h, l] of [[-8, 88, 3], [8, 70, 1]]) { K.add(prism(chamfer(10, 18, 1.5), [[0, 1, 0, x], [h, 1, 0, x]]), W(l)); K.add(prism(chamfer(10.6, 18.6, 1.5), [[h, 1, 0, x], [h + 1.2, 1, 0, x]]), WHITE); roof(K, 8, 12, h + 1); } // tours jumelles et passerelle
    K.add(prism(rect(8, 6), [[44, 1], [50, 1]]), W(0)); K.add(box(8, .4, 6.6), CY, { p: [0, 43.8, 0] }); K.add(box(8, .6, 6.6), WHITE, { p: [0, 50.3, 0] }); K.add(prism(rect(28, 20), [[0, 1], [6, 1]]), W(6)); band(K, rect(28, 20), 6, 1.03); B.twin = K.build(); }
  for (let v = 0; v < 3; v++) { const K = k(), h = [13, 19, 25][v], w = [22, 18, 20][v]; // immeubles de rue
    K.add(prism(rect(w, 16), [[0, 1], [5.4, 1]]), W(6)); K.add(rbox(w + 1.6, .5, 18.5, .15), [CO, VI, CY][v], { p: [0, 5.5, 0] }); K.add(rbox(w + 1.8, .35, 18.8, .1), WHITE, { p: [0, 5.95, 0] });
    K.add(prism(v == 1 ? chamfer(w - 1, 15, 3) : rect(w - 1, 15), [[6, 1], [h, 1]]), W([2, 1, 4][v])); band(K, rect(w - 1, 15), h, 1.05, WHITE, .8); roof(K, w * .8, 10, h + .8);
    if (v != 1) for (let q = 0; q < 6; q++) K.add(new THREE.IcosahedronGeometry(rand(.8, 1.4), 1), { c: pick(['#1fae92', '#38d6a4']), r: .8 }, { p: [rand(-w / 2.6, w / 2.6), h + 1.3, pick([-6, 6])] }); B['low' + v] = K.build(); }
  { const K = k(); // siège AXEM : deux lames croisées formant le X
    K.add(prism(chamfer(30, 20, 3), [[0, 1], [9, 1]]), W(6)); K.add(rbox(32, 1, 22, .3), WHITE, { p: [0, 9.5, 0] });
    for (const s of [-1, 1]) K.add(prism(rect(11, 13), [[10, 1, 0, -s * 15, s * 1.2], [96, 1, 0, s * 15, s * 1.2]]), W(s > 0 ? 0 : 4)); for (const s of [-1, 1]) for (const z of [-6.9, 6.9]) K.add(sweep([[-s * 15, 10, z + s * 1.2, .45, .45], [s * 15, 96, z + s * 1.2, .45, .45]], { sub: 1, rad: 6, up: V(0, 0, 1) }), s > 0 ? CY : CO); B.hq = K.build(); }
  return B;
}

function screenMat(tex, layered = true) {
  return new THREE.ShaderMaterial({
    uniforms: uni({ uMap: { value: tex } }), side: THREE.DoubleSide,
    vertexShader: BEND + `varying vec2 vU; varying vec3 vW; attribute vec2 aSeed; varying float vS;
      void main(){ ${layered ? 'float l=aSeed.x; vU=vec2((uv.x+mod(l,2.))*.5,1.-(floor(l*.5)+1.-uv.y)*.25);' : 'vU=uv;'} vS=${layered ? 'aSeed.y' : '0.'};
      vec4 w=vec4(position,1.);
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;
      #endif
      w=modelMatrix*w; w.xyz=bendP(w.xyz); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: FOG + `varying vec2 vU; varying vec3 vW; varying float vS; uniform sampler2D uMap; uniform float uTime,uLit;
      void main(){ vec3 c=texture2D(uMap,vU).rgb; float dc=length(vW-cameraPosition); c*=(.95+.45*uLit)*(1.+.06*sin(vU.y*900.)*smoothstep(90.,20.,dc)); c+=smoothstep(.985,1.,sin(vU.y*3.+uTime*1.3+vS*9.))*.18; gl_FragColor=vec4(applyFog(c,dc),1.); }`,
  });
}
const holoMat = () => new THREE.ShaderMaterial({
  uniforms: uni({}), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: BEND + 'attribute vec3 aCol; varying vec3 vK,vW,vN; void main(){ vK=aCol; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); w.xyz=bendP(w.xyz); vW=w.xyz; vN=normalize(mat3(modelMatrix*instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: 'varying vec3 vK,vW,vN; uniform float uTime,uFogDen; void main(){ float f=1.-abs(dot(normalize(vN),normalize(cameraPosition-vW))); float dc=length(vW-cameraPosition); gl_FragColor=vec4(vK*(.30+1.1*f*f)*(.8+.3*sin(vW.y*5.-uTime*6.))*exp(-dc*dc*uFogDen*uFogDen),1.); }',
});

export class City {
  constructor(scene, tx) {
    this.scene = scene; const S = this.S = {}, km = this.km = kitMaterial({ side: THREE.DoubleSide }), fm = facadeMaterial(tx.facade), hm = holoMat();
    const B = buildings(); this.pools = {}; for (const n in B) this.pools[n] = new Scatter(scene, B[n], fm, n == 'hq' ? 4 : 34, { seed: true, behind: 45 });
    const add = (n, K, cap, o) => S[n] = new Scatter(scene, K.build ? K.build() : K, o?.mat || km, cap, o);
    { const K = new Kit(); // glissière de sécurité modulaire
      K.add(sweep([[0, .42, 6, .16, .42, 5], [0, .42, -6, .16, .42, 5]], { sub: 1, rad: 12 }), WHITE); K.add(box(.06, .07, 11.8), CY, { p: [-.17, .66, 0] }); K.add(box(.06, .07, 11.8), CY, { p: [.17, .66, 0] });
      K.add(sweep([[0, 1.12, 6, .05, .05], [0, 1.12, -6, .05, .05]], { sub: 1, rad: 8 }), DARK); for (const z of [-4.5, -1.5, 1.5, 4.5]) K.add(box(.07, .4, .12), DARK, { p: [0, .95, z] }); K.add(box(.34, .3, .5), { c: '#7a4dff', r: .4 }, { p: [0, .3, 5.6] }); add('rail', K, 130); }
    { const K = new Kit(); // lampadaire courbe
      K.add(sweep([[0, 0, 0, .16, .2], [.1, 4, 0, .12, .14], [.1, 7.2, 0, .09, .11], [-.9, 8.9, 0, .08, .1], [-3.4, 9.3, 0, .06, .12]], { sub: 5, rad: 10, up: V(0, 0, 1) }), WHITE); K.add(rbox(2.6, .09, .34, .04), { c: '#fff1dc', e: 3.2 }, { p: [-2.6, 9.12, 0] }); K.add(box(.05, 3, .22), CY, { p: [-.13, 3.2, 0] }); K.add(cyl(.32, .42, .5, 12), DARK, { p: [0, .25, 0] }); add('lamp', K, 80); }
    const foliage = [['#19b394', '#31d1a0', '#7fe39a'], ['#b04dff', '#d66bff', '#ff8ad0'], ['#ff8f6b', '#ffb27a', '#ffd08a']];
    foliage.forEach((cs, i) => { const K = new Kit(); K.add(sweep([[0, 0, 0, .2, .2], [.1, 1.6, .05, .13, .13], [0, 3, 0, .09, .09]], { sub: 3, rad: 7, up: V(0, 0, 1) }), { c: '#6a5590', r: .8 });
      for (let q = 0; q < 24; q++) { const a = q * 2.4, h = q / 23, r = 1.55 * Math.sin(.55 + h * 2.4); K.add(new THREE.IcosahedronGeometry(rand(.6, .92), 1), { c: cs[h < .3 ? 0 : h < .72 ? (q % 2 ? 1 : 0) : 2 - q % 2], r: .85 }, { p: [Math.cos(a) * r, 2.7 + h * 2.9, Math.sin(a) * r], s: [1, .82, 1], r: [q, q, 0] }); } K.add(cyl(1.1, .9, .5, 8), WHITE, { p: [0, .25, 0] }); add('tree' + i, K, 60); });
    { const K = new Kit(); // totem publicitaire
      K.add(rbox(12.6, 6.7, .5, .15), DARK, { p: [0, 9, -.35] }); K.add(box(12.7, .12, .7), CY, { p: [0, 12.35, -.3] }); K.add(box(12.7, .12, .7), CO, { p: [0, 5.65, -.3] }); for (const x of [-3.5, 3.5]) K.add(sweep([[x * 1.3, 0, -.4, .3, .3], [x, 5.8, -.4, .2, .2]], { sub: 1, rad: 8, up: V(0, 0, 1) }), WHITE); add('frame', K, 24); }
    S.board = new Scatter(scene, new THREE.PlaneGeometry(12, 6).translate(0, 9, .02), screenMat(tx.boards), 24, { color: false, seed: true });
    S.tall = new Scatter(scene, new THREE.PlaneGeometry(1, 1), S.board.mesh.material, 30, { color: false, seed: true });
    { const K = new Kit(); // portique de signalisation
      for (const x of [-10.6, 10.6]) { K.add(sweep([[x * 1.06, 0, 0, .4, .5, 4], [x, 7.6, 0, .28, .35, 4]], { sub: 1, rad: 12, up: V(0, 0, 1) }), WHITE); K.add(box(.1, 5, .2), CY, { p: [x * .98, 4, .32] }); } K.add(rbox(22.6, .7, .9, .2), WHITE, { p: [0, 8, 0] }); K.add(box(21, .1, .1), CY, { p: [0, 7.6, .4] }); add('gantry', K, 6); }
    { const K = new Kit(); // arche-circuit
      for (const [o, m, w] of [[0, WHITE, .45], [.62, CY, .1], [-.62, VI, .1]]) { const y = 13 + o, q = 4; K.add(sweep([[-13 - o, 0, 0, w, w, 5], [-13 - o, y - q, 0, w, w, 5]], { sub: 1, rad: 10, up: V(0, 0, 1) }), m, { mir: 1 }); K.add(sweep([[-13 - o, y - q, 0, w, w, 5], [-13 - o + q, y, 0, w, w, 5]], { sub: 1, rad: 10, up: V(0, 0, 1) }), m, { mir: 1 }); K.add(sweep([[-9 - o, y, 0, w, w, 5], [9 + o, y, 0, w, w, 5]], { sub: 1, rad: 10, up: V(0, 0, 1) }), m); }
      for (const x of [-13, 13]) K.add(cyl(.95, .95, 1.1, 20), CO, { p: [x, 9, 0], r: [Math.PI / 2, 0, 0] }); add('arch', K, 12); }
    { const K = new Kit(true), w = { c: '#f3f0ff', r: .5, l: 1 }; // passerelle habitée
      K.add(prism(rect(44, 7), [[17, 1], [22, 1]]), w); K.add(rbox(45, .8, 8, .2), WHITE, { p: [0, 22.4, 0] }); K.add(rbox(45, .8, 8, .2), WHITE, { p: [0, 16.8, 0] }); K.add(box(44, .2, .3), CY, { p: [0, 16.3, 4] }); K.add(box(44, .2, .3), CO, { p: [0, 22.9, 4] }); S.sky = new Scatter(scene, K.build(), fm, 6, { seed: true }); }
    { const K = new Kit(); // voussoir de tunnel
      const N = 14, R = 11.4, H = 8.6; const at = a => [Math.cos(a) * R, Math.max(0, Math.sin(a)) ** .8 * H]; const g = new THREE.BufferGeometry(), p = [], id = [];
      for (let z = 0; z <= 4; z++) for (let i = 0; i <= N; i++) { const q = at(i / N * Math.PI); p.push(q[0], q[1], 10 - z * 5); }
      for (let z = 0; z < 4; z++) for (let i = 0; i < N; i++) { const a = z * (N + 1) + i; id.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), n.getZ(i)); for (let i = 0; i < id.length; i += 3) [id[i + 1], id[i + 2]] = [id[i + 2], id[i + 1]]; g.setIndex(id); }
      K.add(g, { c: '#4a3fa8', r: .38, m: .35 });
      const rib = (z, w, m, off) => { const q = []; for (let i = 0; i <= N; i++) { const c = at(i / N * Math.PI); q.push([c[0] * off, c[1] * off, z, w, w * 1.4, 4]); } K.add(sweep(q, { sub: 1, rad: 6, up: V(0, 0, 1) }), m); };
      rib(0, .28, WHITE, .985); rib(.5, .07, CY, .955); rib(-9.4, .1, VI, .975);
      for (const y of [.18, .3]) { const q = at(Math.PI * y); K.add(box(.12, .22, 19), y < .2 ? CO : { c: '#ffffff', e: 2.4 }, { p: [q[0] * .975, q[1] * .975, 0], mir: 1 }); }
      for (const z of [-7, -4.5, 3, 5.5]) K.add(rbox(.2, 1.5, 2, .06), { c: '#8d7dff', r: .3, m: .4 }, { p: [11, 1.7, z], mir: 1 }); add('tube', K, 40, { behind: 40 }); }
    { const K = new Kit(); // portail monumental
      const s = new THREE.Shape(); s.moveTo(-34, 0); s.lineTo(-30, 17); s.lineTo(-15, 22); s.lineTo(15, 22); s.lineTo(30, 17); s.lineTo(34, 0); s.lineTo(11.4, 0); for (let i = 1; i <= 24; i++) { const a = i / 24 * Math.PI; s.lineTo(Math.cos(a) * 11.4, Math.max(0, Math.sin(a)) ** .8 * 8.6); } s.lineTo(-34, 0);
      K.add(new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: true, bevelSize: .3, bevelThickness: .3, bevelSegments: 2 }), { c: '#d8d0ff', r: .4, m: .1 });
      const q = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; q.push([Math.cos(a) * 11.9, Math.max(0, Math.sin(a)) ** .8 * 9.1, 3.5, .22, .22]); } K.add(sweep(q, { sub: 1, rad: 6, up: V(0, 0, 1) }), CY);
      for (const x of [14, 18, 22, 26]) K.add(box(.35, 13 - (x - 14) * .35, .3), x % 4 == 2 ? VI : { c: '#3a2f9a', r: .4 }, { p: [x, 8, 3.4], mir: 1 }); K.add(rbox(21, 5.6, .8, .2), DARK, { p: [0, 14.6, 3.4] }); add('portal', K, 4, { behind: 40 }); }
    this.signs = ZNAME.map((n, i) => { const m = new Scatter(scene, new THREE.PlaneGeometry(20, 5), screenMat(signTex(n, ['ZONE 01 — LA VILLE QUI PENSE', 'ZONE 02 — LE FLUX S’INTENSIFIE', 'ZONE 03 — CAP SUR LE LARGE'][i], ['#5a18e8', '#c02bd0', '#ff6b4a'][i]), false), 6, { color: false, behind: 40 }); return m; });
    { const K = new Kit(); // pylône haubané
      const leg = m => K.add(sweep([[-13.5, -18, 0, 1.3, 1.6, 4], [-12.6, 6, 0, 1, 1.3, 4], [-9.5, 36, 0, .8, 1, 4], [-2.2, 62, 0, .7, .9, 4]], { sub: 5, rad: 14, up: V(0, 0, 1) }), m, { mir: 1 }); leg(WHITE);
      K.add(sweep([[-12.9, 7, .95, .12, .12], [-9.8, 36, 1.05, .12, .12], [-2.7, 60, .95, .12, .12]], { sub: 5, rad: 6, up: V(0, 0, 1) }), CY, { mir: 1 }); K.add(rbox(6, 14, 2.2, .5), WHITE, { p: [0, 67, 0] }); K.add(rbox(19, 1.4, 1.6, .3), WHITE, { p: [0, 37, 0] }); K.add(box(17, .2, .2), CO, { p: [0, 36.2, .9] });
      for (const s of [-1, 1]) for (let i = 1; i <= 9; i++) K.add(sweep([[-2.4, 72 - i * 2.2, s * .6, .06, .06], [-10.2, .6, s * i * 8.6, .06, .06]], { sub: 1, rad: 5 }), { c: '#ffffff', r: .4 }, { mir: 1 }); add('pylon', K, 6, { behind: 90 }); }
    { const K = new Kit(); K.add(rbox(21.6, 1.6, 12, .3), PALE, { p: [0, -.95, 0] }); K.add(box(.2, .2, 11), CY, { p: [10.85, -.7, 0], mir: 1 }); K.add(rbox(.8, 2.4, .8, .2), WHITE, { p: [10.4, -1.2, 0], mir: 1 }); add('deck', K, 80); }
    { const K = new Kit(); // navette aérienne
      K.add(sweep([[0, 0, 3.4, .3, .15], [0, 0, 2.4, .95, .42], [0, 0, 0, 1.15, .55], [0, -.05, -2.4, .8, .36], [0, -.1, -3.5, .15, .08]], { sub: 5, rad: 18 }), { c: '#ffffff', r: .2, m: .3, p: 1 }); K.add(sweep([[0, .28, 1.4, .5, .2], [0, .36, -.4, .68, .36], [0, .15, -2.3, .4, .15]], { sub: 5, rad: 14 }), GLASS); K.add(rbox(1.7, .12, 1.5, .05), DARK, { p: [1.7, 0, .8], mir: 1 }); K.add(cyl(.42, .42, .2, 18), CY, { p: [2.5, 0, .8], mir: 1 }); K.add(box(1.1, .1, .1), CO, { p: [0, .05, 3.4] }); add('ship', K, 26, { behind: 60 }); }
    { const K = new Kit(); // X holographique
      for (const s of [-1, 1]) K.add(rbox(1.5, 10, .8, .1, 1), { c: s > 0 ? '#2bd9ff' : '#ff7a50' }, { r: [0, 0, s * .52] }); K.add(new THREE.TorusGeometry(6.6, .16, 6, 60), { c: '#8a4dff' }); K.add(new THREE.TorusGeometry(7.4, .08, 6, 60), { c: '#25e6ff' }); S.holo = new Scatter(scene, K.build(), hm, 10, { color: false }); }
    { const K = new Kit(); for (let i = 0; i < 3; i++) { K.add(new THREE.IcosahedronGeometry(3.2 - i * .9, 1), { c: ['#25e6ff', '#8a4dff', '#ff5fd2'][i] }); } K.add(cyl(3.6, 1.2, 9, 24, true), { c: '#1b7f9a' }, { p: [0, -7, 0] }); S.core = new Scatter(scene, K.build(), hm, 10, { color: false }); }
    { const K = new Kit(); // monorail
      K.add(rbox(1.5, 1.1, 24, .15), WHITE, { p: [0, 12, 0] }); K.add(box(.06, .16, 23.6), VI, { p: [.78, 12, 0], mir: 1 }); K.add(sweep([[0, 0, 0, .9, .7, 4], [0, 9, 0, .6, .5, 4], [0, 11.5, 0, 1.2, .6, 4]], { sub: 3, rad: 14, up: V(0, 0, 1) }), PALE); add('mono', K, 34); }
    { const K = new Kit(); for (let i = 0; i < 4; i++) { K.add(sweep([[0, 14.1, i * 9 + 8.6, 1.3, 1.35, 5], [0, 14.1, i * 9, 1.3, 1.35, 5]], { sub: 2, rad: 16 }), WHITE); K.add(rbox(2.7, .95, 8, .1), { c: '#7fe9ff', e: 1.3 }, { p: [0, 14.5, i * 9 + 4.3] }); K.add(box(2.68, .14, 8.4), CO, { p: [0, 13.4, i * 9 + 4.3] }); } add('train', K, 3, { behind: 60 }); }
    this.tints = [['#ffffff', '#f6efff', '#ffeadb', '#d6e8ff', '#cbbfff', '#ffd8c4'], ['#8f86e8', '#6f8fe8', '#b39cff', '#5fb5d8', '#9a78e0'], ['#ffffff', '#e2f3ff', '#fff0dc']].map(a => a.map(C));
    this.reset(0);
  }
  reset(dist) {
    for (const s of [...Object.values(this.pools), ...Object.values(this.S), ...this.signs]) s.clear();
    this.cL = [dist - 60, dist - 40, dist - 50]; this.cR = [dist - 50, dist - 60, dist - 30]; this.cP = Math.floor((dist - 40) / 12) * 12; this.dist = dist; this.lastHq = -9999;
    this.evt = {}; this.update(dist, 0);
  }
  building(d, side, row) {
    const t = trackAt(d); if (t.z === 2 && !t.tun || trackAt(d + 26).z === 2 && !trackAt(d + 26).tun || trackAt(Math.max(0, d - 26)).z === 2) return 30;
    const z = t.z === 2 ? 0 : t.z; let n, s = 1, w, x;
    if (row === 0) n = z === 0 ? pick(['low0', 'low1', 'low2', 'low0', 'garden', 'low2', 'wedge']) : pick(['low2', 'low1', 'twin', 'setback', 'low2', 'ring']);
    else n = pick(z === 0 ? ['setback', 'twist', 'ring', 'garden', 'wedge', 'twin', 'spire'] : ['twist', 'spire', 'setback', 'twin', 'ring', 'setback']);
    if (row === 1 && d - this.lastHq > 1300 && d > 140) { n = 'hq'; this.lastHq = d; }
    w = { low0: 26, low1: 22, low2: 24, garden: 30, wedge: 22, twin: 32, setback: 28, ring: 27, twist: 28, spire: 30, hq: 46 }[n];
    s = n.startsWith('low') ? 1 : rand(.72, 1.12) * (z === 1 && row ? 1.16 : 1); x = [27.5, 62, 104][row] + (row ? rand(-5, 7) : (n.startsWith('low') ? 0 : 5 * s + 1)); if (n === 'hq') { x = 66; s = 1.15; }
    this.pools[n].add({ d: d + w / 2, x: side * x, y: 0, ry: n === 'hq' ? 0 : -side * Math.PI / 2 + (row && Math.random() < .3 ? .3 : 0), sx: s, sz: s, sy: s * (row ? rand(.8, 1.3) : rand(.9, 1.1)), color: pick(this.tints[z]), seed: (rand(16) | 0) / 16, seed2: Math.random() });
    if (row === 0 && n.startsWith('low') && Math.random() < (z ? .55 : .3)) this.S.tall.add({ d: d + w / 2, x: side * 18.7, y: z ? 15 : 12.6, ry: -side * Math.PI / 2, sx: 13, sy: 6.5, sz: 1, seed: rand(8) | 0, seed2: Math.random() });
    return (w + (row ? rand(4, 16) : rand(1, 5))) * (n.startsWith('low') ? 1 : Math.max(.85, s));
  }
  prop(d) { // appelé tous les 12 m
    const S = this.S, t = trackAt(d), i = Math.round(d / 12), sea = t.z === 2 && !t.tun, once = (k, p, o = 0) => ((i + o) % p + p) % p === 0;
    if (!t.tun) for (const s of [-1, 1]) S.rail.add({ d: d + 6, x: s * 9.6, y: 0 });
    if (sea || trackAt(d + 30).z === 2 && t.tun === false) S.deck.add({ d: d + 6 });
    if (t.tun) return;
    if (once('l', 3)) for (const s of [-1, 1]) S.lamp.add({ d: d, x: s * 10.6, y: 0, ry: s > 0 ? 0 : Math.PI });
    if (sea) {
      if (i % 14 === 4) S.pylon.add({ d, y: 0 }); if (Math.random() < .10) S.ship.add({ d: d + rand(8), x: pick([-1, 1]) * rand(26, 120), y: rand(12, 60), v: rand(-14, 30), ry: 0, s: rand(1, 1.8), behind: 60, color: pick([C('#fff'), C('#ffb08a'), C('#b79bff')]) });
      if (i % 28 === 18) { S.holo.add({ d, x: 0, y: 24, spin: .5, s: 1.1 }); }
    } else {
      for (const s of [-1, 1]) { if (((i % 3) + 3) % 3 === 1) S['tree' + (t.z ? 1 : pick([0, 0, 1, 2]))].add({ d: d + 2, x: s * 14.7, y: .1, ry: rand(6), s: rand(.8, 1.15) }); }
      if (Math.random() < (t.z ? .085 : .06) && t.l > 60) { const s = pick([-1, 1]), o = { d, x: s * 16.6, y: 0, ry: -s * .42, seed: rand(8) | 0, seed2: Math.random() }; S.frame.add(o); S.board.add({ ...o }); }
      if (i % 24 === 11) S.arch.add({ d }); if (t.z === 1 && i % 26 === 3 || t.z === 0 && i % 60 === 40) S.sky.add({ d, seed: .25, seed2: Math.random() });
      if (t.z === 1) { if (i % 2 === 0) S.mono.add({ d: d + 12, x: -17.6, y: 0 }); if (i % 11 === 5) S.core.add({ d, x: pick([-1, 1]) * 17, y: 16, spin: .8, s: rand(.7, 1) }); if (i % 40 === 20) S.holo.add({ d, y: 19, spin: .5, s: .9 }); if (i % 45 === 9) S.train.add({ d: d + 100, x: -17.6, v: 48, behind: 60 }); }
      if (Math.random() < (t.z ? .16 : .09)) S.ship.add({ d, x: pick([-1, 1]) * rand(9, 34), y: rand(22, 50), v: rand(-24, 40), s: rand(.8, 1.4), behind: 60, color: pick([C('#fff'), C('#ffb08a'), C('#b79bff'), C('#7fe9ff')]) });
    }
  }
  update(dist, dt) {
    this.dist = dist; const far = dist + 660;
    for (let r = 0; r < 3; r++) { while (this.cL[r] < far) this.cL[r] += this.building(this.cL[r], -1, r); while (this.cR[r] < far) this.cR[r] += this.building(this.cR[r], 1, r); }
    while (this.cP < far) { this.prop(this.cP); this.cP += 12; }
    // tunnels et portails de zone
    for (const q of [dist, dist + 640]) { const t = trackAt(Math.max(0, q)), a = t.next - TUN; if (!this.evt[a] && a - 10 < far && dist < t.next + 40) { this.evt[a] = 1; const nz = (t.z + 1) % 3; for (let k = 0; k < 13; k++) this.S.tube.add({ d: a + 10 + k * 20 }); this.S.portal.add({ d: a + 1 }); this.signs[nz].add({ d: a - 3, y: 14.6 }); if (a > 420) { this.S.gantry.add({ d: a - 300 }); this.signs[nz].add({ d: a - 300.6, y: 10.4, s: .72 }); } } }
    for (const n of ['ship', 'train']) for (const o of this.S[n].items) { o.d += o.v * dt; if (o.v < 0) o.ry = Math.PI; }
    for (const n of ['holo', 'core']) for (const o of this.S[n].items) o.ry = (o.ry || 0) + o.spin * dt;
    for (const s of Object.values(this.pools)) s.update(dist); for (const s of Object.values(this.S)) s.update(dist); for (const s of this.signs) s.update(dist);
  }
}
