import * as THREE from 'three';
import { U, C, clamp, lerp, damp, smooth, rand, pick, kitMaterial, V } from './core.js';
import { noiseTex, facadeTex, circuitTex, decalTex, skylineTex, boardsTex } from './textures.js';
import { PAL, cur, mixPal, SU, makeSky } from './sky.js';
import { makeRoad, RU } from './road.js';
import { City, trackAt, TUN, CYC, ZLEN } from './city.js';
import { LIVERIES, buildBike, buildVehicles } from './models.js';
import { Post } from './post.js';
import { FX } from './fx.js';
import { Game } from './game.js';
import { Sound } from './audio.js';
import { store, save } from './store.js';
import { UI } from './ui.js';

const $ = s => document.querySelector(s), cv = $('#gl'), wait = () => new Promise(r => setTimeout(r, 16));
const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window && innerWidth < 1100, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
document.body.classList.toggle('touch', touch);
let R, scene, cam, post, city, road, sky, fx, game, ui, snd, bike, vm = {}, envs = [], reflRT, key, sun, hemi, kit, bikeMat, level = 2, scale = 1, W = 1, H = 1, blink;

async function boot() {
  const bar = p => { $('#load i').style.transform = `scaleX(${p})`; };
  try { await Promise.all(['800 italic 40px Kanit', '700 20px "Chakra Petch"', '500 20px "Chakra Petch"'].map(f => document.fonts.load(f, 'AXÉ0'))); } catch (e) { }
  bar(.12); await wait();
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { $('#load').classList.add('err'); $('#load p').textContent = 'Votre navigateur ne peut pas afficher la 3D (WebGL 2). Activez l’accélération matérielle ou ouvrez le jeu dans une version récente de Chrome, Edge, Firefox ou Safari.'; return; }
  R.info.autoReset = false; R.autoClear = false; R.toneMapping = THREE.NoToneMapping; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(65, 1, .12, 2200); cam.layers.enable(1);
  const noise = noiseTex(); bar(.24); await wait(); const tx = { facade: facadeTex() }; bar(.38); await wait(); tx.boards = boardsTex(); const skyl = skylineTex(); bar(.48); await wait();
  sky = makeSky(noise, skyl); scene.add(sky); road = makeRoad(scene, noise, circuitTex(), decalTex()); blink = makeBlink();
  key = new THREE.DirectionalLight(); key.position.set(-5, 9, 10); sun = new THREE.DirectionalLight(); hemi = new THREE.HemisphereLight(); scene.add(key, key.target, sun, sun.target, hemi);
  // environnements de réflexion pré-filtrés, un par ambiance
  const pm = new THREE.PMREMGenerator(R), es = new THREE.Scene(), sk = sky.clone(); es.add(sk);
  for (let i = 0; i < 3; i++) { mixPal(i, i, 0); applyPal(); U.uFogDen.value = 0; envs.push(pm.fromScene(es, .012, .1, 2000).texture); } pm.dispose(); bar(.6); await wait();
  city = new City(scene, tx); bar(.8); await wait();
  bikeMat = kitMaterial({}, 'kit'); kit = city.km; fx = new FX(scene); snd = new Sound(store.sound); post = new Post(R);
  vm = buildVehicles(); makeBike(); game = new Game(scene, { kit }, vm, hook); ui = new UI({ game, snd, store, touch, act, liveries: LIVERIES }); bar(.92); await wait();
  level = store.quality === 'auto' ? autoLevel() : +store.quality; resize(); addEventListener('resize', resize); input(); setZone(0, 0); city.reset(0);
  frame(performance.now(), true); bar(1); await wait(); await wait(); $('#load').classList.add('off'); setTimeout(() => $('#load').remove(), 900); ui.show('home'); last = performance.now(); requestAnimationFrame(frame);
}

function makeBike() {
  const L = LIVERIES[store.livery] || LIVERIES[0], g = buildBike(L), old = bike; const m = x => { const q = new THREE.Mesh(x, bikeMat); q.frustumCulled = false; return q; };
  bike = new THREE.Group(); bike.rotation.order = 'YZX'; bike.tilt = new THREE.Group(); bike.rider = m(g.rider); bike.f = m(g.front); bike.r = m(g.rear); bike.f.position.set(0, .34, -.78); bike.r.position.set(0, .34, .76); bike.tilt.add(m(g.body), bike.rider, bike.f, bike.r, ...fx.flames); bike.add(bike.tilt); scene.add(bike);
  if (old) { scene.remove(old); old.traverse(o => o.isMesh && !fx.flames.includes(o) && o.geometry.dispose()); } fx.livery(L.l); RU.uBikeC.value.set(L.l);
}
// clignotants : halos instanciés
function makeBlink() { const n = 24, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.9, .25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n); m.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <opaque_fragment>', 'float q=max(0.,1.-length(vQ)*2.); gl_FragColor=vec4(diffuseColor.rgb*q*q,1.);'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position.xy;'); }; m.frustumCulled = false; m.count = 0; scene.add(m); return m; }

// ---------- Ambiance ----------
let envI = -1;
function applyPal() {
  SU.uTop.value.copy(cur.top); SU.uMid.value.copy(cur.mid); SU.uHor.value.copy(cur.hor); SU.uSunC.value.copy(cur.sun); SU.uCloudA.value.copy(cur.cloudA); SU.uCloudB.value.copy(cur.cloudB); SU.uStars.value = cur.stars; SU.uSkyl.value = cur.sky; const a = .13; SU.uSunD.value.set(Math.sin(a) * Math.cos(cur.el), Math.sin(cur.el), -Math.cos(a) * Math.cos(cur.el)).normalize();
  U.uFogCol.value.copy(cur.fog); U.uFogSun.value.copy(cur.fogSun); U.uFogDen.value = cur.den; U.uLit.value = cur.lit; U.uNeonA.value.copy(cur.neonA); U.uNeonB.value.copy(cur.neonB); RU.uTech.value = cur.tech;
}
function setZone(dist, dt) {
  const t = trackAt(Math.max(0, dist)), k = smooth(ZLEN[t.z] - TUN + 30, ZLEN[t.z] - 30, t.l), nz = (t.z + 1) % 3; mixPal(t.z, nz, k); applyPal();
  const inn = smooth(ZLEN[t.z] - TUN - 5, ZLEN[t.z] - TUN + 25, t.l) * (1 - smooth(ZLEN[t.z] - 25, ZLEN[t.z], t.l)); U.uTun.value = inn; const e = k > .5 ? nz : t.z; if (e !== envI) { envI = e; scene.environment = envs[e]; }
  scene.environmentIntensity = lerp(.8, .5, inn); key.color.copy(cur.key); key.intensity = cur.keyI * (1 - inn * .5); sun.color.copy(cur.sunL); sun.intensity = cur.sunI * (1 - inn * .95); sun.position.copy(SU.uSunD.value).multiplyScalar(50).add(V(0, 9, 0)); hemi.color.copy(cur.hemS); hemi.groundColor.copy(cur.hemG); hemi.intensity = cur.hemI * (1 - inn * .35);
  RU.uAmb.value.copy(cur.road).multiplyScalar(lerp(1.15, .8, inn)); post.f.uBloom.value = cur.bloom * .85;
  const c = Math.floor(dist / CYC) * CYC, bs = c + ZLEN[0] + ZLEN[1], be = c + CYC - TUN; const o = dist > be + 60 ? CYC : 0; RU.uBr.value.set(dist - bs - o, dist - be - o); road.water.visible = dist > bs + o - 900 && dist < be + o + 80;
  const ts = t.next - TUN; RU.uTr.value.set(dist - ts, dist - t.next); if (snd) snd.zone = t.z;
}

// ---------- Rendu ----------
const QN = [{ pr: .8, s: 0, r: 0 }, { pr: 1.25, s: 2, r: 0 }, { pr: 1.5, s: 4, r: 1 }];
function resize() {
  W = innerWidth || 1280; H = innerHeight || 720; const q = QN[level]; let pr = Math.min(devicePixelRatio || 1, q.pr) * scale; const mx = [1.1e6, 2.1e6, 3.4e6][level]; pr = Math.min(pr, Math.sqrt(mx / (W * H))); R.setPixelRatio(pr); R.setSize(W, H, false); const w = Math.max(2, W * pr | 0), h = Math.max(2, H * pr | 0);
  post.size(w, h, q.s); U.uRes.value.set(w, h); post.f.uAsp.value = W / H; reflRT?.dispose(); reflRT = null; RU.uReflOn.value = q.r;
  if (q.r) { reflRT = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); RU.uRefl.value = reflRT.texture; } else RU.uRefl.value = null;
  fx.pts.material.uniforms.uH.value = h * .9; cam.aspect = W / H; ui?.layout();
}
const quality = { t: 0, n: 0, bad: 0, skip: 1 };
function adapt(rdt) {
  if (store.quality !== 'auto' || document.hidden || !innerWidth) return; quality.t += rdt; quality.n++; if (quality.t < 1) return;
  const ms = quality.t / quality.n * 1000; quality.t = quality.n = 0; if (quality.skip > 0) { quality.skip--; return; } // on ignore la mesure qui suit un réglage
  quality.bad = ms > 21.5 ? quality.bad + 1 : 0; if (ms < 32 && quality.bad < 2) return; quality.bad = 0;
  if (ms > 32 && level > 0) { level--; scale = 1; } else if (scale > .6) scale -= .15; else if (level > 0) { level--; scale = 1; } else return;
  quality.skip = 1; store.auto = { level, scale }; save(); resize();
}
// Point de départ du mode automatique : dernier réglage stable, sinon selon la carte graphique
function autoLevel() {
  if (store.auto) { scale = store.auto.scale; return store.auto.level; } let n = ''; try { const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { }
  return touch || /Intel(?!.*(Arc|Iris Xe))|Mali|Adreno|SwiftShader|llvmpipe/i.test(n) ? 1 : 2;
}

const cp = V(), cl = V(), mp = V(), ml = V(), tmp = V(), M = new THREE.Matrix4(); let fov = 65, shake = 0, swoop = 1, roll = 0, orbit = .6, fade = 0, wheelRot = 0, headKick = 0;
function camera(dt) {
  const g = game, S = g.state, port = H > W, sp = clamp((g.speed - 40) / 60), T = g.time; orbit += dt * .16;
  // plan d'accueil
  const a = .50 + Math.sin(orbit) * .26, rr = port ? 6.5 : 4.1; mp.set(g.x - Math.sin(a) * rr, 1.15 + .3 * Math.sin(orbit * .7), Math.cos(a) * rr + .1); ml.set(g.x + (port ? .25 : .1), port ? 1.05 : .98, -.55);
  // plan de poursuite
  cp.set(g.x * .86, 2.42 - g.bv * .28, (port ? 5.7 : 4.9) + g.bv * .55 - sp * .25); cl.set(g.x * .93 + g.vx * .02, 1.42, -9);
  let f = 60 + sp * 11 + g.bv * 15; if (port) { const hf = (43 + sp * 6 + g.bv * 9) * Math.PI / 180; f = 2 * Math.atan(Math.tan(hf / 2) / cam.aspect) * 180 / Math.PI; f = Math.min(f, 104); }
  const menu = S === 'menu'; swoop = menu ? 0 : Math.min(1, swoop + dt / 1.7); const k = swoop * swoop * (3 - 2 * swoop);
  if (S === 'crash' || S === 'over') { const q = clamp(g.fall / 2); cp.lerp(tmp.set(g.x * .5 - 3.4 * q, 1.5 + q * .8, 5.4), q); cl.lerp(tmp.set(g.x, .5, -1.5), q); f = lerp(f, port ? 80 : 58, q); }
  cam.position.lerpVectors(mp, cp, k); tmp.lerpVectors(ml, cl, k); fov = damp(fov, lerp(port ? 62 : 47, f, k), menu ? 5 : 7, dt); cam.fov = fov;
  const off = 1 - k; port ? cam.setViewOffset(W, H, 0, H * .035 * off, W, H) : cam.setViewOffset(W, H, -W * .215 * off, H * .055 * off, W, H);
  shake = damp(shake, 0, 4.2, dt); const am = calm ? 0 : shake + (S === 'play' ? sp * .010 + g.bv * .022 : 0); cam.position.x += Math.sin(T * 47) * am * .6 + Math.sin(T * 31.7) * am * .4; cam.position.y += Math.sin(T * 53.3) * am * .6; if (cam.position.y < .4) cam.position.y = .4;
  cam.up.set(0, 1, 0); cam.lookAt(tmp); roll = damp(roll, k * -g.lean * .13, 8, dt); cam.rotateZ(roll + (calm ? 0 : Math.sin(T * 41) * shake * .03)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
function pose(dt) {
  const g = game, S = g.state; bike.position.set(g.x, 0, 0); let ln = g.lean, yw = -g.yaw; if (S === 'crash' || S === 'over') { const q = clamp(g.fall / .55); ln = (g.vx < 0 ? -1 : 1) * 1.32 * q * q; yw = (g.vx < 0 ? 1 : -1) * Math.min(1.5, g.fall * 1.1); bike.position.y = .22 * q; if (g.speed > 3 && Math.random() < .7) fx.emit(3, tmp.set(g.x + rand(-.5, .5), .1, rand(-.6, .8)), { c: ['#ffcf7a', '#ff8a4a', '#fff'], speed: 5, k: 4, size: .07 }); }
  bike.rotation.set(0, yw, -ln); bike.tilt.rotation.x = damp(bike.tilt.rotation.x, g.bv * .055 + (g.speed < 5 ? 0 : Math.sin(g.time * 23) * .0025), 8, dt); bike.tilt.position.y = Math.sin(g.time * 19) * .004 + g.bv * .02;
  bike.rider.rotation.z = -g.lean * .16; bike.rider.position.x = Math.sin(g.lean) * .05; bike.rider.rotation.x = -g.bv * .035; wheelRot -= g.speed * dt / .34; bike.f.rotation.set(wheelRot % 6.283, 0, 0); bike.r.rotation.x = wheelRot % 6.283; bike.f.rotation.y = 0;
  bike.visible = !(g.inv > 0 && S === 'play' && Math.sin(g.time * 34) > .35); bikeMat.userData.uFlash && (bikeMat.userData.uFlash.value = 0);
  RU.uBike.value.set(g.x, .9, .35 + g.bv * 1.5, .5 + U.uTun.value * .8 + cur.stars * .5);
}
const Qb = new THREE.Quaternion(), Sb = V(), Pb = V();
function extras() {
  const g = game; let n = 0; const on = Math.sin(g.time * 17) > -.1; if (on) for (const c of g.cars) if (c.mv !== undefined && c.bl !== undefined && n < 23) { const s = c.mv > c.lane ? 1 : -1, z = g.dist - c.d, d = Math.max(0, -z - c.l), b = U.uBend.value; for (const h of [.8, .8]) { Pb.set(c.x + s * c.w * .86 + b.x * d * d, h + b.y * d * d, z + c.l + .12); M.compose(Pb, Qb, Sb.setScalar(n % 2 ? 1.5 : .7)); blink.setMatrixAt(n++, M); } } blink.count = n; blink.instanceMatrix.needsUpdate = true;
  const sh = fx.shadow; sh.items.length = 0; sh.add({ d: g.dist - .05, x: g.x, y: .03, sx: 1.15, sz: 3.0, sy: 1 }); for (const c of g.cars) if (!c.hit || c.y < 1) sh.add({ d: c.d, x: c.x, y: .03, sx: c.w * 2.75, sz: c.l * 2.5, sy: 1, ry: c.ry }); for (const c of g.stat) if (!c.hit) sh.add({ d: c.d, x: c.x, y: .03, sx: c.w * 2.6, sz: c.l * 2.6 + .4, sy: 1 }); sh.update(g.dist);
}
function render() {
  const g = game; sky.position.copy(cam.position); tmp.copy(SU.uSunD.value).multiplyScalar(500).add(cam.position).project(cam); U.uSunUv.value.set(tmp.x * .5 + .5, tmp.y * .5 + .5, tmp.z < 1 ? 1 : 0);
  if (QN[level].r && reflRT) { RU.uRefl.value = null; RU.uReflOn.value = 0; scene.scale.y = -1; scene.updateMatrixWorld(true); cam.layers.disable(1); const r = U.uRes.value; r.multiplyScalar(.5); sky.position.y = -cam.position.y; sky.updateMatrixWorld(); R.setRenderTarget(reflRT); R.clear(); R.render(scene, cam); r.multiplyScalar(2); scene.scale.y = 1; sky.position.copy(cam.position); scene.updateMatrixWorld(true); cam.layers.enable(1); RU.uRefl.value = reflRT.texture; RU.uReflOn.value = 1; }
  R.setRenderTarget(post.main); R.clear(); R.render(scene, cam);
  const f = post.f; tmp.set(g.x, 1, 0).project(cam); f.uB.value.set(tmp.x * .5 + .5, tmp.y * .5 + .5); const sp = clamp((g.speed - 45) / 60), pl = g.state === 'play' ? 1 : .15; f.uBlur.value = calm ? 0 : (level ? 1 : .0) * pl * (sp * .035 + g.bv * .15); f.uCa.value = pl * (g.bv * .035 + shake * .2); f.uFade.value = fade; f.uVig.value = .32 + g.bv * .25; post.render(); R.info.reset();
}
let last = 0, act_t = 0;
function step(dt) {
  const g = game; U.uTime.value = (U.uTime.value + dt) % 3600; g.slow = g.state === 'crash' ? damp(g.slow, .32, 6, dt) : damp(g.slow, 1, 5, dt); const p0 = g.dist; g.update(dt); const gd = dt * g.slow;
  const cx = (Math.sin(g.dist / 430) * .00030 + Math.sin(g.dist / 173 + 1) * .00015) * smooth(60, 420, g.dist), cy = (Math.sin(g.dist / 390 + 2) * .00012 - .00002) * smooth(40, 300, g.dist); U.uBend.value.set(cx, cy); SU.uYaw.value += cx * 2 * (g.dist - p0) * .35; U.uDist.value = g.dist % 9600;
  setZone(g.dist, dt); city.update(g.dist, gd); pose(gd); fx.update(gd, { x: g.x, lean: g.lean, speed: g.speed, boost: g.bv, play: g.state === 'play', trail: g.state !== 'crash' && g.state !== 'over' }); if (g.bv > .5 && Math.random() < .6) fx.emit(1, tmp.set(g.x + rand(-.2, .2), .8, 1.3), { c: [LIVERIES[store.livery].l, '#ff9a5c', '#fff'], speed: 2, g: 1, size: .06, life: .5, k: 3 });
  extras(); camera(dt); fade = damp(fade, 0, 5, dt); const run = g.state === 'play' || g.state === 'count' || g.state === 'crash'; snd.engine(g.speed, g.bv, run || g.state === 'menu' && false, g.vx); snd.int = g.diff(); snd.playing = g.state === 'play' || g.state === 'count'; ui.tick(dt, g);
}
function frame(now, once) {
  if (!once) requestAnimationFrame(frame); const rdt = Math.min(.25, Math.max(0, (now - last) / 1000)); last = now; if (document.hidden && !once) return;
  if (game.state === 'pause') { snd.engine(0, 0, false); if (dirty) { render(); dirty = 0; } return; }
  if (!once) adapt(rdt); let t = Math.min(.1, rdt); while (t > 0.0001) { const d = Math.min(t, 1 / 40); step(d); t -= d; } render();
}
let dirty = 0;

// ---------- Événements de jeu -> effets, sons, interface ----------
const vib = p => { try { store.sound && navigator.vibrate?.(p); } catch (e) { } };
function hook(n, p) {
  const g = game; switch (n) {
    case 'lane': snd.play('lane'); break;
    case 'boost': snd.play('boost'); shake = .10; fx.shock(g.x, 1, LIVERIES[store.livery].l); ui.pop('BOOST ACTIVÉ', 'boost'); vib(30); break;
    case 'off': snd.play('off'); break;
    case 'data': snd.play('data', p.n); fx.emit(12, tmp.set(p.o.x, 1, 0), { c: ['#3defff', '#fff', '#a78bff'], speed: 5, g: 2, size: .10, life: .6 }); ui.gain('+' + p.p + ' DONNÉES', 'cy'); break;
    case 'cell': snd.play('cell'); fx.emit(16, tmp.set(p.o.x, 1, 0), { c: ['#ff9a4a', '#ffd98a'], speed: 6, g: 2 }); ui.gain('+34 % BOOST', 'co'); break;
    case 'gate': snd.play('gate'); snd.play('boost'); shake = .12; fx.shock(g.x, 1.7, '#ff9a4a'); fx.emit(26, tmp.set(g.x, 1.6, 0), { c: ['#ff9a4a', '#ffd98a', '#fff'], speed: 9, spread: 1.2 }); ui.pop('PORTAIL FRANCHI', 'boost', '+' + p.p); vib(40); break;
    case 'near': snd.play('near', p.perfect); fx.emit(14, tmp.set((g.x + p.o.x) / 2, .8, -.4), { c: ['#fff', '#ffcf7a', '#25e6ff'], speed: 7, size: .07 }); ui.pop(p.perfect ? 'DÉPASSEMENT PARFAIT' : 'DÉPASSEMENT RAPPROCHÉ', p.perfect ? 'perfect' : 'near', '+' + p.p); break;
    case 'combo': snd.play('combo', p); ui.pop('COMBO x' + p, 'combo'); break;
    case 'clean': ui.gain('SANS-FAUTE +' + p, 'wh'); break;
    case 'cone': snd.play('cone'); fx.emit(6, tmp.set(p.x, .4, -.5), { c: '#ff8a4a' }); shake = Math.max(shake, .06); break;
    case 'hit': snd.play('hit'); shake = .55; boom(p, 40); ui.flash(); ui.pop('BOUCLIER −1', 'hit', g.shield + ' restant' + (g.shield > 1 ? 's' : '')); vib([60, 40, 60]); break;
    case 'crash': snd.play('crash'); shake = .9; boom(p, 120); fx.shock(g.x, 1, '#ff8a4a'); ui.flash(); ui.hud(false); vib(300); break;
    case 'zone': snd.play('zone'); ui.zone(p); break;
    case 'record': snd.play('record'); ui.pop('NOUVEAU RECORD', 'record'); party(); break;
    case 'challenge': snd.play('record'); ui.toast(p); store.chDone.push(p.i); save(); break;
    case 'over': over(); break;
  }
}
function boom(o, n) { fx.emit(n, tmp.set((game.x + o.x) / 2, .9, -.6), { c: ['#ffcf7a', '#ff7a45', '#fff', '#8a4dff', '#25e6ff'], speed: 13, spread: .6, size: .17, life: 1.2, k: 3 }); }
function party() { for (const s of [-1, 1]) fx.emit(60, tmp.set(game.x + s * 2.4, 1, -3), { c: ['#25e6ff', '#8a4dff', '#ff8a5c', '#fff'], speed: 8, g: 6, life: 1.8, size: .13, dir: V(0, 7, 0) }); }
function over() {
  const g = game, sc = Math.round(g.score), rec = sc > store.best; store.runs++; store.km += g.dist / 1000; store.frags += g.frags; store.bestZone = Math.max(store.bestZone, g.zones); const before = LIVERIES.filter(l => l.need <= store.best).length; if (rec) store.best = sc; store.top.push({ s: sc, d: Math.round(g.dist), f: g.frags }); store.top.sort((a, b) => b.s - a.s); store.top.length = Math.min(5, store.top.length); save();
  const un = LIVERIES.filter(l => l.need <= store.best); snd.play(rec ? 'record' : 'end'); ui.over({ sc, rec, unlock: un.length > before ? un[un.length - 1] : null }); if (rec) { party(); setTimeout(party, 500); }
}
let cd = 0;
function start() { clearTimeout(cd); snd.init(); snd.pauseAll(false); fade = 1; game.reset('count'); city.reset(0); fx.hist.length = 0; swoop = 0; shake = 0; ui.show('hud'); ui.hud(true); let n = 3; const go = () => { if (game.state === 'pause') { cd = setTimeout(go, 200); return; } if (game.state !== 'count') return; if (n > 0) { ui.count(n--); snd.play('count'); cd = setTimeout(go, 620); } else { ui.count('GO'); snd.play('count', 1); game.state = 'play'; ui.hints(); } }; cd = setTimeout(go, 350); }
let prev = 'play';
function pause() { if (!['play', 'count'].includes(game.state)) return; prev = game.state; game.state = 'pause'; game.dir = 0; game.wantBoost = false; snd.pauseAll(true); snd.playing = false; ui.show('pause'); }
function act(a, v) {
  if (a !== 'hover') { snd.init(); snd.play('ui'); }
  switch (a) {
    case 'hover': snd.play('hover'); break; case 'play': case 'restart': start(); break; case 'pause': pause(); break;
    case 'resume': game.state = prev; snd.pauseAll(false); ui.show('hud'); last = performance.now(); break;
    case 'home': clearTimeout(cd); fade = 1; snd.pauseAll(false); game.reset('menu'); city.reset(0); fx.hist.length = 0; ui.hud(false); ui.show('home'); break;
    case 'help': case 'scores': ui.show(a); break; case 'back': ui.show('home'); break;
    case 'sound': store.sound = !store.sound; snd.set(store.sound); save(); ui.refresh(); if (store.sound) snd.play('ui'); break;
    case 'quality': { const o = ['auto', '2', '1', '0']; store.quality = o[(o.indexOf(String(store.quality)) + 1) % 4]; scale = 1; store.auto = null; level = store.quality === 'auto' ? autoLevel() : +store.quality; save(); resize(); dirty = 1; ui.refresh(); break; }
    case 'livery': if (LIVERIES[v].need <= store.best) { store.livery = +v; save(); makeBike(); fx.shock(game.x, 1, LIVERIES[v].l); ui.refresh(); } else ui.lock(LIVERIES[v]); break;
  }
}

// ---------- Commandes : clavier (QWERTY et AZERTY), tactile, glissement ----------
function input() {
  const L = e => e.code === 'ArrowLeft' || e.code === 'KeyA' || /^[aq]$/i.test(e.key), Rr = e => e.code === 'ArrowRight' || /^d$/i.test(e.key) || e.code === 'KeyD', Up = e => e.code === 'ArrowUp' || e.code === 'KeyW' || /^[wz]$/i.test(e.key), Dn = e => e.code === 'ArrowDown' || e.code === 'KeyS'; const held = { l: 0, r: 0 };
  addEventListener('keydown', e => {
    const g = game, on = ['play', 'count'].includes(g.state); if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.key === 'Escape' || /^p$/i.test(e.key)) { if (e.repeat) return; if (on) act('pause'); else if (g.state === 'pause') act('resume'); else if (['help', 'scores'].includes(ui.cur)) act('back'); return; }
    if (/^m$/i.test(e.key) && !e.repeat) { act('sound'); return; } if (/^r$/i.test(e.key) && !e.repeat && ['over', 'pause'].includes(g.state) && ui.cur !== 'hud') { act('restart'); return; }
    if (!on) { if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.code)) { ui.nav(e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : -1); e.preventDefault(); } return; }
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); if (e.repeat) return;
    if (L(e)) { held.l = 1; g.dir = -1; g.rep = 0; g.steer(-1); } else if (Rr(e)) { held.r = 1; g.dir = 1; g.rep = 0; g.steer(1); } else if (Up(e)) g.up = true; else if (Dn(e)) g.down = true; else if (e.code === 'Space') g.wantBoost = true;
  });
  addEventListener('keyup', e => { const g = game; if (L(e)) { held.l = 0; g.dir = held.r ? 1 : 0; } else if (Rr(e)) { held.r = 0; g.dir = held.l ? -1 : 0; } else if (Up(e)) g.up = false; else if (Dn(e)) g.down = false; else if (e.code === 'Space') { g.wantBoost = false; if (ui.cur === 'hud') e.preventDefault(); } });
  const T = $('#touch'), P = new Map(); T.addEventListener('pointerdown', e => { e.preventDefault(); P.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0, t: e.timeStamp }); try { T.setPointerCapture(e.pointerId); } catch (_) { } });
  T.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, th = Math.max(22, Math.min(48, W * .07)); if (Math.abs(dx) > th && Math.abs(dx) > Math.abs(dy)) { game.steer(Math.sign(dx)); p.x += Math.sign(dx) * th * 1.5; p.y = e.clientY; p.m = 1; } else if (dy < -60 && !p.b) { p.m = p.b = 1; game.wantBoost = true; } });
  const end = e => { const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); if (p.b) game.wantBoost = false; if (!p.m && e.type === 'pointerup' && e.timeStamp - p.t < 500) game.steer(e.clientX < W / 2 ? -1 : 1); }; T.addEventListener('pointerup', end); T.addEventListener('pointercancel', end);
  const B = $('#bbtn'), bo = v => e => { e.preventDefault(); game.wantBoost = v; B.classList.toggle('on', v); }; B.addEventListener('pointerdown', bo(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) B.addEventListener(n, bo(false));
  document.addEventListener('contextmenu', e => { if (touch) e.preventDefault(); }); const lose = () => { held.l = held.r = 0; game.dir = 0; game.up = game.down = game.wantBoost = false; if (['play', 'count'].includes(game.state)) pause(); }; addEventListener('blur', lose); document.addEventListener('visibilitychange', () => { if (document.hidden) { lose(); snd.c?.suspend(); } else { snd.c?.resume(); last = performance.now(); } });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
}
if (__DEV__) window.AX = { get g() { return game; }, get R() { return R; }, step, render, act, get ui() { return ui; }, get fx() { return fx; }, setLevel(l) { level = l; store.quality = String(l); resize(); }, get cam() { return cam; }, get city() { return city; }, trackAt, store, snd: () => snd, get scene() { return scene; }, freeze: f => { frozen = f; } };
let frozen = false;
boot().catch(e => { console.error(e); const l = $('#load'); if (l) { l.classList.add('err'); $('#load p').textContent = 'Le chargement a été interrompu. Rechargez la page pour relancer AXEM City.'; } });
