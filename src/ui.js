import { emblemSVG, wordSVG } from './brand.js';
import { clamp, pick } from './core.js';
import { trackAt, ZNAME } from './city.js';
import { active, CHALL } from './store.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], F = n => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0');
export class UI {
  constructor(o) {
    Object.assign(this, o); this.cur = ''; this.c = {}; this.ss = 0;
    $$('[data-word]').forEach(e => e.innerHTML = wordSVG()); $$('[data-emb]').forEach(e => e.innerHTML = emblemSVG());
    document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) this.act(b.dataset.a, b.dataset.v); });
    $$('button').forEach(b => b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && this.act('hover')));
    $('#segs').innerHTML = '<i></i>'.repeat(14); this.segs = $$('#segs i'); this.arc = $('#arc'); this.al = this.arc.getTotalLength(); this.arc.style.strokeDasharray = this.al; this.ba = $('#barc'); this.bl = this.ba.getTotalLength(); this.ba.style.strokeDasharray = this.bl;
    this.liv(); this.refresh();
  }
  liv() { $('#liv').innerHTML = this.liveries.map((l, i) => `<button data-a="livery" data-v="${i}" aria-label="Livrée ${l.n}" style="--a:${l.a};--b:${l.b};--l:${l.l}"><s></s><span>${l.n}</span><em>${F(l.need)}</em></button>`).join(''); }
  refresh() {
    const s = this.store; $$('[data-best]').forEach(e => e.textContent = F(s.best)); $$('[data-snd]').forEach(e => { e.textContent = s.sound ? 'SON ACTIVÉ' : 'SON COUPÉ'; e.closest('button').setAttribute('aria-pressed', s.sound); e.closest('button').classList.toggle('mute', !s.sound); }); $$('[data-q]').forEach(e => e.textContent = { auto: 'AUTO', 2: 'HAUTE', 1: 'MOYENNE', 0: 'BASSE' }[s.quality]);
    [...$('#liv').children].forEach((b, i) => { const k = this.liveries[i].need > s.best; b.classList.toggle('lock', k); b.classList.toggle('sel', i === s.livery); });
    const ch = active(), h = ch.length ? ch.map(c => `<li><b></b><span>${c.t}</span><em>${this.prog(c)}</em></li>`).join('') : '<li class="ok"><b></b><span>Tous les défis sont relevés. Légende AXEM.</span></li>'; $$('[data-ch]').forEach(e => e.innerHTML = h); $$('[data-chn]').forEach(e => e.textContent = `${s.chDone.length} / ${CHALL.length}`);
  }
  prog(c) { const g = this.game, v = g && ['pause', 'over'].includes(g.state) ? Math.min(c.g, Math.floor(g[c.k])) : null; return v === null ? '' : `${F(v)} / ${F(c.g)}`; }
  lock(l) { const e = $('#lmsg'); e.textContent = `${l.n} se débloque à ${F(l.need)} points`; e.classList.remove('sh'); void e.offsetWidth; e.classList.add('sh'); }
  show(n) { this.cur = n; document.body.dataset.s = n; $$('.scr').forEach(e => { const on = e.id === n; e.classList.toggle('on', on); e.inert = !on; }); this.refresh(); if (n === 'scores') this.scores(); if (n !== 'hud' && !this.touch) setTimeout(() => $('#' + n + ' [data-f]')?.focus({ preventScroll: true }), 60); else document.activeElement?.blur(); }
  nav(d) { const b = $$('#' + this.cur + ' button').filter(e => e.offsetParent); if (!b.length) return; const i = b.indexOf(document.activeElement); b[(i + d + b.length) % b.length].focus(); this.act('hover'); }
  scores() { const s = this.store; $('#top').innerHTML = s.top.length ? s.top.map((t, i) => `<li><i>${i + 1}</i><b>${F(t.s)}</b><span>${(t.d / 1000).toFixed(2).replace('.', ',')} km</span><span>${t.f} fragments</span></li>`).join('') : '<li class="empty">Aucune course enregistrée. La première place est à prendre.</li>'; $('#stats').innerHTML = [['Courses', F(s.runs)], ['Distance totale', s.km.toFixed(1).replace('.', ',') + ' km'], ['Fragments', F(s.frags)]].map(x => `<div><b>${x[1]}</b><span>${x[0]}</span></div>`).join(''); }
  layout() { }
  hud(v) { document.body.classList.toggle('live', v); }
  set(id, v) { if (this.c[id] !== v) { this.c[id] = v; $(id).textContent = v; } }
  tick(dt, g) {
    if (this.cur !== 'hud') return; this.ss = Math.abs(g.score - this.ss) < 3 || g.score < this.ss ? g.score : this.ss + (g.score - this.ss) * Math.min(1, dt * 12);
    this.set('#sc', F(this.ss)); this.set('#bs', F(Math.max(this.store.best, g.score))); this.set('#kmh', String(Math.round(g.kmh || 0))); this.set('#ds', (g.dist / 1000).toFixed(2).replace('.', ',')); this.set('#fr', String(g.frags)); this.set('#mu', 'x' + g.mult);
    const st = (e, k, v) => { if (this.c[k] !== v) { this.c[k] = v; return true; } }; const a = (this.al * (1 - clamp((g.kmh || 0) / 460))).toFixed(1); if (st(0, 'arc', a)) this.arc.style.strokeDashoffset = a; const n = Math.round(g.boost / 100 * 14), key = n + (g.boosting ? 'b' : ''); if (st(0, 'sg', key)) this.segs.forEach((e, i) => e.className = i < n ? 'on' : ''); const ba = (this.bl * (1 - g.boost / 100)).toFixed(1); if (st(0, 'ba', ba)) this.ba.style.strokeDashoffset = ba;
    const b = document.body.classList; if (st(0, 'bo', g.boosting)) b.toggle('boosting', g.boosting); if (st(0, 'rd', g.boost >= 12)) b.toggle('ready', g.boost >= 12); if (st(0, 'mm', g.mult)) { b.toggle('multi', g.mult > 1); const e = $('#mul'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } $('#mt').style.transform = `scaleX(${clamp(g.ct / 4.8)})`;
    if (st(0, 'sh', g.shield)) $$('#shl i').forEach((e, i) => e.className = i < g.shield ? 'on' : ''); const t = trackAt(g.dist); if (st(0, 'zn', t.z + '-' + t.cyc)) { this.set('#zn', ZNAME[t.z]); $$('#trk i').forEach((e, i) => e.className = i < t.z ? 'done' : i === t.z ? 'cur' : ''); } $('#trk').style.setProperty('--p', (t.l / t.len).toFixed(3));
  }
  el(p, h, c, ms) { const e = document.createElement('div'); e.className = c; e.innerHTML = h; $(p).appendChild(e); setTimeout(() => e.remove(), ms); return e; }
  pop(t, c, s) { const P = $('#pops'); while (P.children.length > 1) P.firstChild.remove(); this.el('#pops', `<b>${t}</b>${s ? `<span>${s}</span>` : ''}`, 'pop ' + c, 1150); }
  gain(t, c) { const P = $('#gains'); while (P.children.length > 2) P.firstChild.remove(); this.el('#gains', t, 'gain ' + c, 800); }
  toast(c) { this.el('#toasts', `<u>DÉFI RÉUSSI</u><b>${c.t}</b><span>+3 000</span>`, 'toast', 3200); }
  zone(p) { this.el('#zones', `<u>ZONE 0${p.z + 1}${p.cyc ? ' · BOUCLE ' + (p.cyc + 1) : ''}</u><b>${ZNAME[p.z]}</b><span>+${F(p.b)}${p.up ? ' · BOUCLIER RESTAURÉ' : ''}</span>`, 'zone', 3000); }
  count(n) { $('#cnt').innerHTML = ''; this.el('#cnt', n, n === 'GO' ? 'go' : '', 700); if (n === 3) this.el('#zones', '<u>ZONE 01</u><b>AXEM CITY</b>', 'zone', 2600); }
  flash() { const f = $('#flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  hints() { if (this.store.runs > 2) return; const T = this.touch, a = [[900, T ? 'Glissez ou touchez un côté pour changer de voie' : '<kbd>←</kbd> <kbd>→</kbd> changer de voie'], [6500, 'Suivez les fragments : ils tracent une voie libre'], [12500, T ? 'Maintenez BOOST pour accélérer' : 'Maintenez <kbd>ESPACE</kbd> pour le boost'], [19000, 'Déboîtez au dernier moment : dépassement parfait']], id = this.hid = Math.random(); for (const [t, h] of a) setTimeout(() => this.hid === id && this.game.state === 'play' && this.el('#hint', h, 'hint', 4200), t); }
  over(o) {
    const g = this.game, s = o.sc, G = [[600000, 'S+', 'LÉGENDE AXEM'], [300000, 'S', 'VISIONNAIRE'], [120000, 'A', 'EXPERT'], [30000, 'B', 'PILOTE'], [0, 'C', 'EXPLORATEUR']].find(x => s >= x[0]); $('#ogr').textContent = G[1]; $('#ogn').textContent = G[2]; $('#od').textContent = (g.dist / 1000).toFixed(2).replace('.', ',') + ' km'; $('#of').textContent = g.frags; $('#on').textContent = g.nears; $('#ov').textContent = Math.round(g.maxKmh) + ' km/h';
    $('#omsg').textContent = o.rec ? 'Mission accomplie. Vous repoussez les limites.' : pick(g.zones > 1 ? ['Vous repoussez les limites.', 'L’innovation ne ralentit jamais.'] : ['L’innovation ne ralentit jamais.', 'Prêt pour une nouvelle course ?', 'Chaque course entraîne la suivante. Relancez.']);
    $('#over').classList.toggle('rec', o.rec); const u = $('#oun'); u.hidden = !o.unlock; if (o.unlock) u.textContent = 'Nouvelle livrée débloquée : ' + o.unlock.n; this.show('over'); this.hud(false); const t0 = performance.now(), e = $('#osc'), run = t => { const k = clamp((t - t0) / 1100); e.textContent = F(s * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(run); }; requestAnimationFrame(run); setTimeout(() => { if (this.cur === 'over') e.textContent = F(s); }, 1400);
    const cf = $('#conf'); cf.innerHTML = ''; if (o.rec) for (let i = 0; i < 70; i++) { const c = document.createElement('i'); c.style.cssText = `left:${Math.random() * 100}%;background:${pick(['#25e6ff', '#ff8a5c', '#fff', '#a78bff', '#ffd98a'])};animation-delay:${Math.random() * 1.6}s;animation-duration:${2.2 + Math.random() * 2}s;--r:${Math.random() * 900 - 450}deg;--x:${Math.random() * 160 - 80}px`; cf.appendChild(c); }
  }
}
