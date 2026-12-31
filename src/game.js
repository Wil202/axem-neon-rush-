import { clamp, lerp, damp, rand, pick, C, Scatter } from './core.js';
import { trackAt, ZNAME, TUN } from './city.js';
import { active, store } from './store.js';

export const LW = 3.5, laneX = l => (l - 2) * LW;
const PAINT = ['#ffffff', '#ff7a50', '#17c9c0', '#a78bff', '#ffc04d', '#3557ff', '#ff5f8f', '#7a3dff', '#d9e6ff'].map(C);
const HB = .34, HL = .95; // demi-gabarit de la moto

export class Game {
  constructor(scene, mats, V, hooks) {
    this.h = hooks; this.V = V; this.pool = {}; for (const n in V) this.pool[n] = new Scatter(scene, V[n].g, mats.kit, n === 'data' ? 90 : n === 'cone' ? 60 : 26, { behind: 14 });
    this.cars = []; this.stat = []; this.pk = []; this.reset('menu');
  }
  reset(state) {
    for (const n in this.pool) this.pool[n].clear(); this.cars.length = this.stat.length = this.pk.length = 0;
    Object.assign(this, { state, time: 0, dist: 0, speed: state === 'menu' ? 44 : 30, x: 0, vx: 0, tx: 2, lean: 0, yaw: 0, boost: 45, boosting: false, bv: 0, free: 0, shield: 3, inv: 0, chain: 0, mult: 1, ct: 0, score: 0, frags: 0, nears: 0, perfects: 0, gates: 0, clean: 0, maxClean: 0, cleanMark: 1, maxMult: 1, maxKmh: 0, zones: 0, rows: 0, safe: 2, prev: null, work: null, slow: 1, spin: 0, fall: 0, rowD: 250, up: false, down: false, wantBoost: false, hold: 0, dir: 0, rep: 0, streak: 0, streakT: 0, lastZ: 0, nextWork: 9, nextGate: 7, boostT: 0, recorded: false, ghost: 0 });
    this.ch = active().map(c => ({ ...c, ok: false }));
  }
  get Vt() { return 18 + 7 * this.diff(); }
  diff() { return clamp(1 - Math.exp(-this.dist / 5200)); }
  base() { const t = trackAt(this.dist); return 47 + 39 * this.diff() + (t.z === 2 && !t.tun ? 4 : 0) + Math.min(12, t.cyc * 5); }
  steer(d) { if (this.state !== 'play' && this.state !== 'count') return; const n = clamp(this.tx + d, 0, 4); if (n !== this.tx) { this.tx = n; this.h('lane', d); } else this.vx += d * 1.2; }
  startBoost() { if (this.state === 'play' && !this.boosting && this.boost >= 12) { this.boosting = true; this.boostT = 0; this.h('boost'); } }
  stopBoost() { if (this.boosting && this.free <= 0) { this.boosting = false; this.h('off'); } }
  addChain(n) { this.chain += n; this.ct = 4.8; const m = Math.min(8, 1 + Math.floor(this.chain / 7)); if (m > this.mult) { this.mult = m; this.maxMult = Math.max(m, this.maxMult); this.h('combo', m); } }
  gain(p) { this.score += p * this.mult; return Math.round(p * this.mult); }

  // ---------- Génération : un couloir praticable est garanti à chaque rangée ----------
  car(d, lane, o = {}) {
    const z = trackAt(Math.max(0, d)).z, D = this.diff(), t = o.t || pick(z === 0 ? ['city', 'city', 'taxi', 'van', 'future', 'taxi', 'truck'] : z === 1 ? ['future', 'city', 'van', 'taxi', 'bus', 'truck', 'future'] : ['future', 'future', 'truck', 'city', 'bus', 'taxi']);
    const v = this.V[t], c = { t, d, lane, x: laneX(lane), y: 0, w: v.w, l: v.l, h: v.h, color: pick(PAINT), tIn: -9, ry: 0, prevZ: -999 }; if (this.pool[t].add(c)) this.cars.push(c); return c;
  }
  row() {
    const D = this.diff(), d = this.rowD, rel = Math.max(20, this.base() - this.Vt); this.rows++;
    const work = this.work && d < this.work.until ? this.work.lanes : null; if (!work) this.work = null;
    let s = this.safe; const r = Math.random(); if (r < .30 + D * .35) s = clamp(s + pick([-1, 1]), 0, 4); if (work && work.includes(s)) s = this.safe; this.safe = s;
    const free = [0, 1, 2, 3, 4].filter(l => l !== s && !(work && work.includes(l)) && !(this.prev && this.prev.s === l && Math.random() < .7)), n = Math.min(free.length, work ? 1 : Math.round(rand(.8, 1.7 + D * 2.1))); const used = [];
    for (let i = 0; i < n; i++) { const l = free.splice((Math.random() * free.length) | 0, 1)[0]; used.push(l); this.car(d + rand(-3, 3), l); }
    // changement de file annoncé par clignotant, jamais vers le couloir libre
    if (this.prev && this.rows > 8 && Math.random() < .10 + D * .3) { const P = this.prev, c = pick(P.cars.filter(c => c.t !== 'truck' && c.t !== 'bus')); if (c) { const t = c.lane + pick([-1, 1]); if (t >= 0 && t < 5 && t !== P.s && t !== s && t !== P.ps && !P.used.includes(t) && !used.includes(t) && !P.work && !work) { c.mv = t; c.at = rand(75, 115); } } }
    const gap = Math.max(27, rel * (lerp(1.5, .86, D) - .1 * Math.min(1, trackAt(this.dist).cyc))), ps = this.prev ? this.prev.s : s;
    // objets : ils flottent avec le flux
    const p = Math.random(); if (this.rows >= this.nextGate) { this.nextGate = this.rows + 14 + (rand(8) | 0); this.item('gate', d - gap * .5, laneX(s)); }
    else if (p < .52) { const k = 5; for (let i = 0; i < k; i++) { const f = i / (k - 1), e = f * f * (3 - 2 * f); this.item('data', d - gap * .85 + f * gap * .7, lerp(laneX(ps), laneX(s), e), i); } }
    else if (p < .68) this.item('cell', d - gap * .45, laneX(pick(work ? [s] : [s, clamp(s + 1, 0, 4), clamp(s - 1, 0, 4)])));
    this.prev = { s, ps, used, work, cars: this.cars.slice(this.cars.length - n) }; this.rowD += gap;
    // chantier : obstacle fixe, dont les voies sont libérées de tout trafic en amont
    if (!this.work && this.rows >= this.nextWork) {
      const v = this.base(), Vt = this.Vt, S = this.dist + (this.rowD + 14 - this.dist) / (1 - Vt / v), ta = trackAt(S), tb = trackAt(S + 60);
      if (!ta.tun && !tb.tun && ta.l > 60) { let L = pick([[0], [4], [0, 1], [4, 3]]); if (D > .45 && Math.random() < .35) L = [pick([1, 3])]; L = L.filter(l => l !== s); if (L.length) { this.work = { lanes: L, until: this.rowD + (S - this.rowD) + 70 }; this.nextWork = this.rows + 17 + (rand(8) | 0); this.site(S, L); } else this.nextWork = this.rows + 1; }
      else this.nextWork = this.rows + 2;
    }
  }
  site(S, L) {
    const e = L.some(l => l <= 1) ? -1 : 1, xs = L.map(laneX), inner = e < 0 ? Math.max(...xs) + LW / 2 : Math.min(...xs) - LW / 2, outer = L.length > 1 || L[0] % 4 === 0 ? e * 8.75 : null;
    for (let i = 0; i < 6; i++) this.fix('cone', S - 34 + i * 6, outer === null ? xs[0] + (i % 2 ? 1 : -1) * 1.3 : lerp(outer - e * .6, inner + e * .5, i / 5));
    xs.forEach((x, i) => { this.fix(i ? 'barrier' : 'arrow', S + 3, x, e > 0 ? -1 : 1); this.fix('barrier', S + 18, x); if (L.length > 1 || Math.random() < .5) this.fix('barrier', S + 34, x); });
  }
  fix(t, d, x, sx = 1) { const v = this.V[t], o = { t, d, x, y: 0, sx, w: v.w, l: v.l, h: v.h, ry: 0, prevZ: -999, fixed: 1 }; if (this.pool[t].add(o)) this.stat.push(o); }
  item(t, d, x, i = 0) { const o = { t, d, x, y: t === 'gate' ? .1 : 1.0, ry: rand(6), ph: i * .5, prevZ: -999 }; if (this.pool[t].add(o)) this.pk.push(o); }

  // ---------- Simulation ----------
  update(rdt) {
    const S = this.state; if (S === 'pause') return; const dt = rdt * this.slow; this.time += dt;
    const play = S === 'play', t = trackAt(this.dist);
    // vitesse
    let target = S === 'menu' ? 44 : S === 'count' ? 40 : S === 'crash' || S === 'over' ? 0 : this.base() * (this.up ? 1.1 : this.down ? .82 : 1);
    if (this.boosting) target = target * 1.34 + 8; this.speed = damp(this.speed, target, S === 'crash' ? 1.6 : this.boosting ? 2.6 : this.speed > target ? 1.8 : .85, dt); this.dist += this.speed * dt; const kmh = this.kmh = this.speed * 3.6;
    // direction : ressort amorti, inclinaison déduite de la vitesse latérale
    if (this.dir) { this.rep += rdt; if (this.rep > .24) { this.rep = .06; this.steer(this.dir); } }
    if (S !== 'crash' && S !== 'over') { const k = 95 + this.speed * .75, c = 2 * Math.sqrt(k) * .88, ax = (laneX(this.tx) - this.x) * k - this.vx * c; this.vx += ax * dt; this.vx = clamp(this.vx, -21, 21); this.x += this.vx * dt; }
    else { this.x = clamp(this.x + this.vx * dt, -8.4, 8.4); this.vx *= Math.exp(-1.5 * dt); }
    const wob = Math.sin(this.time * 1.7) * .012; this.lean = damp(this.lean, clamp(this.vx * .052, -.80, .80) + wob, 13, dt); this.yaw = damp(this.yaw, clamp(this.vx * .013, -.2, .2), 12, dt);
    // boost
    if (this.wantBoost && play) this.startBoost();
    if (this.boosting) { this.boostT += dt; if (this.free > 0) this.free -= dt; else { this.boost -= 27 * dt; if (this.boost <= 0 || !this.wantBoost && this.boostT > .7) { this.boost = Math.max(0, this.boost); this.boosting = false; this.h('off'); } } } else if (play) this.boost = Math.min(100, this.boost + 2.6 * dt);
    this.bv = damp(this.bv, this.boosting ? 1 : 0, this.boosting ? 7 : 3.5, dt); this.inv = Math.max(0, this.inv - dt); if (this.streakT > 0 && (this.streakT -= dt) <= 0) this.streak = 0;
    if (play) {
      const m = this.speed * dt; this.score += m * 1.5 * this.mult * (this.boosting ? 2 : 1); this.maxKmh = Math.max(this.maxKmh, kmh); this.clean += m; this.maxClean = Math.max(this.maxClean, this.clean);
      if (this.clean > this.cleanMark * 1000) { this.cleanMark++; this.h('clean', this.gain(500)); }
      if (this.ct > 0) { this.ct -= dt; if (this.ct <= 0) { this.chain = 0; if (this.mult > 1) this.h('comboEnd'); this.mult = 1; } }
      const zi = t.cyc * 3 + t.z; if (zi > this.lastZ) { this.lastZ = this.zones = zi; const up = this.shield < 3; this.shield = Math.min(3, this.shield + 1); this.score += 2500 * zi; this.h('zone', { z: t.z, cyc: t.cyc, up, b: 2500 * zi }); }
      if (!this.recorded && store.best > 0 && this.score > store.best) { this.recorded = true; this.h('record'); }
      for (const c of this.ch) if (!c.ok && this[c.k] >= c.g) { c.ok = true; this.score += 3000; this.h('challenge', c); }
    }
    // génération
    this.rowD += this.Vt * dt; if (S === 'play') while (this.rowD < this.dist + 430) this.row();
    if (S === 'menu') { this.rowD = Math.max(this.rowD, this.dist + 60); while (this.rowD < this.dist + 430) { this.car(this.rowD, pick([0, 1, 3, 4])); this.rowD += rand(28, 70); } }
    // trafic
    const Vt = this.Vt; this.warn = 0;
    for (const o of this.cars) {
      if (o.hit) { o.d += o.hv * dt; o.x += o.hx * dt; o.y += o.hy * dt; o.hy -= 16 * dt; if (o.y < 0) { o.y = 0; o.hy *= -.35; } o.ry += o.hr * dt; o.rz = (o.rz || 0) + o.hr * .35 * dt; continue; }
      o.d += Vt * dt; const z = o.d - this.dist;
      if (o.mv !== undefined && z < o.at) { const X = laneX(o.mv); if (o.bl === undefined) o.bl = 0; o.bl += dt; if (o.bl > .45) { const s = Math.sign(X - o.x); o.x += s * Math.min(Math.abs(X - o.x), 3.1 * dt); o.ry = -s * clamp(Math.abs(X - o.x)) * .07; if (Math.abs(X - o.x) < .02) { o.lane = o.mv; o.mv = undefined; o.bl = undefined; } } }
      if (z < 70 && z > 0 && Math.abs(o.x - this.x) < o.w + HB + .25) o.tIn = this.time;
      this.collide(o, z, play);
    }
    for (const o of this.stat) { if (o.hit) { o.d += o.hv * dt; o.x += o.hx * dt; o.y += o.hy * dt; o.hy -= 16 * dt; if (o.y < 0) { o.y = 0; o.hy *= -.3; } o.rx = (o.rx || 0) + o.hr * dt; continue; } this.collide(o, o.d - this.dist, play); }
    for (const o of this.pk) {
      o.d += Vt * dt; const z = o.d - this.dist; if (o.t !== 'gate') { o.ry += 2.6 * dt; o.y = 1.0 + Math.sin(this.time * 4 + o.ph) * .12; } else o.ry = 0;
      if (play && z < 26 && z > 0 && o.t !== 'gate' && Math.abs(o.x - this.x) < 1.9) o.x = damp(o.x, this.x, 5 + this.bv * 4, dt); // aimantation légère
      if (play && !o.dead && z <= .6 && o.prevZ > -.6 && o.prevZ !== -999) { const w = o.t === 'gate' ? 1.75 : 1.15; if (Math.abs(o.x - this.x) < w) this.take(o); } o.prevZ = z;
    }
    const keep = o => !o.dead && this.dist - o.d < 14; this.cars = this.cars.filter(keep); this.stat = this.stat.filter(keep); this.pk = this.pk.filter(keep);
    for (const n in this.pool) this.pool[n].update(this.dist);
    if (S === 'crash') { this.fall += rdt; if (this.fall > 2.1) { this.state = 'over'; this.h('over'); } }
  }
  take(o) {
    if (o.t !== 'gate') o.dead = true;
    if (o.t === 'data') { this.frags++; this.streak = this.streakT > 0 ? this.streak + 1 : 0; this.streakT = 1.3; this.boost = Math.min(100, this.boost + 2.5); this.addChain(1); this.h('data', { p: this.gain(100), o, n: this.streak }); }
    else if (o.t === 'cell') { this.boost = Math.min(100, this.boost + 34); this.addChain(1); this.h('cell', { p: this.gain(150), o }); }
    else { this.gates++; o.prevZ = -999; this.free = 2.4; this.boost = Math.min(100, this.boost + 12); this.boosting = true; this.boostT = 0; this.addChain(2); this.h('gate', { p: this.gain(400), o }); }
  }
  // Collision continue : l'intervalle balayé entre deux images est testé, aucun objet n'est traversé
  collide(o, z, play) {
    const pz = o.prevZ === -999 ? z : o.prevZ; o.prevZ = z; if (!play) return;
    const lo = Math.min(z, pz), hi = Math.max(z, pz), dx = Math.abs(o.x - this.x), L = o.l * .95 + HL;
    if (lo < L && hi > -L && dx < o.w * .93 + HB) {
      if (o.t === 'cone') { this.fling(o); this.speed *= .97; this.h('cone', o); return; }
      if (this.inv <= 0) { this.fling(o); this.impact(o); return; } if (z < L * .8) this.fling(o);
    }
    if (!o.fixed && !o.passed && pz > 0 && z <= 0) { o.passed = 1; const dl = this.time - o.tIn; if (dl < .42 || dx < o.w + 1.15) this.near(o, 1); else if (dl < .95 || dx < o.w + 1.7) this.near(o, 0); else if (this.boosting) this.gain(25); }
  }
  near(o, perfect) { this.nears++; if (perfect) this.perfects++; this.boost = Math.min(100, this.boost + (perfect ? 9 : 5)); this.addChain(perfect ? 3 : 2); this.h('near', { perfect, p: this.gain((perfect ? 300 : 150) * (this.boosting ? 2 : 1)), o, boost: this.boosting }); }
  fling(o) { const s = Math.sign(o.x - this.x) || pick([-1, 1]); o.hit = 1; o.hv = this.speed * rand(1.05, 1.3); o.hx = s * rand(5, 11); o.hy = o.t === 'cone' ? rand(4, 8) : rand(3, 6); o.hr = s * rand(-4, -2); }
  impact(o) {
    this.shield--; this.clean = 0; this.cleanMark = 1; this.chain = 0; this.mult = 1; this.ct = 0; this.boosting = false; this.free = 0;
    if (this.shield <= 0) { this.state = 'crash'; this.fall = 0; this.vx = -(Math.sign(o.x - this.x) || 1) * 5; this.dir = 0; this.speed *= .55; this.h('crash', o); }
    else { this.speed *= .5; this.inv = 2.3; this.vx -= (Math.sign(o.x - this.x) || 0) * 3; this.h('hit', o); }
  }
}
