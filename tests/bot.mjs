// Robot joueur : vérifie sur de vraies parties simulées la jouabilité et l'équité du trafic
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
await p.addInitScript(() => { const r = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => window.__hold ? 0 : r(f); });
await p.goto(new URL('../dev.html', import.meta.url).href); await p.waitForFunction(() => window.AX && AX.ui && AX.ui.cur === 'home', null, { timeout: 120000 }); await p.evaluate(() => { window.__hold = 1; });
for (const skill of [{ n: 'attentif', look: 95, every: 6, boost: 1 }, { n: 'moyen', look: 60, every: 22, boost: 1 }, { n: 'immobile', look: 0, every: 9999, boost: 0 }]) {
  const out = []; for (let k = 0; k < 5; k++) out.push(await p.evaluate(sk => {
    const g = AX.g; AX.store.chDone = []; g.reset('play'); AX.city.reset(0); const X = l => (l - 2) * 3.5; let f = 0, hits = [], sh = 3, walls = 0, maxd = 0; const t0 = performance.now();
    while (g.state === 'play' && g.dist < 20000 && performance.now() - t0 < 24000) {
      f++; if (f % sk.every === 0) { const ob = g.cars.concat(g.stat).filter(o => !o.hit && o.t !== 'cone'); const free = l => { let m = 999; for (const o of ob) { const z = o.d - g.dist, xs = [o.x]; if (o.mv !== undefined) xs.push(X(o.mv)); if (z > -o.l - 1.5 && xs.some(x => Math.abs(x - X(l)) < o.w + .75)) m = Math.min(m, z - o.l); } return m; };
        const fr = [0, 1, 2, 3, 4].map(free); let best = g.tx, bs = -1; for (let l = 0; l < 5; l++) { let ok = 1; for (let q = Math.min(l, g.tx); q <= Math.max(l, g.tx); q++) if (q !== g.tx && fr[q] < 9) ok = 0; if (!ok) continue; const s = Math.min(fr[l], sk.look + 40) - Math.abs(l - g.tx) * 6 + (l === g.tx ? 4 : 0); if (s > bs) { bs = s; best = l; } } if (fr[g.tx] < sk.look + 40 && best !== g.tx) g.steer(Math.sign(best - g.tx)); g.wantBoost = sk.boost && g.boost > 40 && fr[g.tx] > 110 || g.boosting && fr[g.tx] > 80; }
      g.update(1 / 60); if (f % 60 === 0) AX.city.update(g.dist, 0); if (g.shield < sh) hits.push(Math.round(g.dist)); sh = g.shield;
    } return { d: Math.round(g.dist), t: Math.round(g.time), sc: Math.round(g.score), z: g.zones, m: g.maxMult, near: g.nears, perf: g.perfects, fr: g.frags, v: Math.round(g.maxKmh), hits: hits.join(',') };
  }, skill)); console.log(skill.n); out.forEach(o => console.log(' ', JSON.stringify(o))); }
await b.close();
