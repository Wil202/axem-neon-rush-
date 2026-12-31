// Tout le son est synthétisé en direct (Web Audio) : moteur, effets et musique générative originale
export class Sound {
  constructor(on) { this.on = on; this.zone = 0; this.int = 0; this.playing = false; }
  init() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; let c; try { c = this.c = new AC(); } catch (e) { return; }
    const comp = c.createDynamicsCompressor(); comp.connect(c.destination); this.out = c.createGain(); this.out.gain.value = this.on ? .85 : 0; this.out.connect(comp);
    this.sfx = this.g(.9); this.mus = this.g(.34); this.eng = this.g(0);
    const d = c.createDelay(1); d.delayTime.value = .33; const f = c.createGain(); f.gain.value = .32; const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2600; this.echo = c.createGain(); this.echo.gain.value = .3; this.echo.connect(d); d.connect(dl); dl.connect(f); f.connect(d); dl.connect(this.out);
    const n = c.sampleRate * 2, b = this.nb = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    // moteur électrique : dents de scie désaccordées + sous-octave + sifflement
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 3; this.lp.connect(this.eng); this.os = [['sawtooth', 1, .22], ['sawtooth', 1.007, .22], ['square', .5, .16], ['triangle', 4.02, .05]].map(([t, m, v]) => { const o = c.createOscillator(), q = c.createGain(); o.type = t; q.gain.value = v; o.connect(q); q.connect(this.lp); o.start(); return [o, m]; });
    const w = c.createBufferSource(); w.buffer = b; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.Q.value = .6; this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf); this.wf.connect(this.wg); this.wg.connect(this.out); w.start();
    this.next = c.currentTime + .1; this.step = 0; this.tm = setInterval(() => this.seq(), 40);
  }
  g(v) { const g = this.c.createGain(); g.gain.value = v; g.connect(this.out); return g; }
  set(on) { this.on = on; if (this.c) this.out.gain.setTargetAtTime(on ? .85 : 0, this.c.currentTime, .03); }
  pauseAll(p) { this.hush = p; if (this.c) this.mus.gain.setTargetAtTime(p ? .1 : .34, this.c.currentTime, .1); }
  engine(v, boost, active, lat = 0) {
    if (!this.c) return; const t = this.c.currentTime, k = Math.min(1.4, v / 90), gear = (v / 17) % 1, f = 52 + k * 92 + gear * 26 + boost * 46 + Math.abs(lat) * 5;
    for (const [o, m] of this.os) o.frequency.setTargetAtTime(f * m, t, .05); this.lp.frequency.setTargetAtTime(260 + k * 900 + boost * 1700, t, .08); this.eng.gain.setTargetAtTime(active ? .10 + k * .04 + boost * .05 : 0, t, .12); this.wf.frequency.setTargetAtTime(500 + k * 1300 + boost * 900, t, .1); this.wg.gain.setTargetAtTime(active ? .015 + k * .06 + boost * .10 : 0, t, .15);
  }
  tone(f, d = .2, { type = 'sine', v = .2, to, at = 0, dest, a = .004, echo } = {}) { const c = this.c; if (!c) return; const t = Math.max(at, c.currentTime), o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0006, t + d); o.connect(g); g.connect(dest || this.sfx); if (echo) g.connect(this.echo); o.start(t); o.stop(t + d + .02); }
  noise(d, { f = 1200, to, q = .8, v = .3, type = 'bandpass', at = 0, dest } = {}) { const c = this.c; if (!c) return; const t = Math.max(at, c.currentTime), s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0006, t + d); s.connect(b); b.connect(g); g.connect(dest || this.sfx); s.start(t, Math.random()); s.stop(t + d + .02); }
  play(n, p = 0) {
    if (!this.c || !this.on) return; const T = this.c.currentTime, P = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24]; const nt = s => 440 * 2 ** (s / 12);
    ({ data: () => { const s = P[Math.min(10, p % 11)]; this.tone(nt(3 + s), .16, { type: 'triangle', v: .2, echo: 1 }); this.tone(nt(15 + s), .1, { v: .09, at: T + .03 }); },
      cell: () => [0, 7, 12, 19].forEach((s, i) => this.tone(nt(s), .22, { type: 'square', v: .07, at: T + i * .045, echo: 1 })), boost: () => { this.noise(1.1, { f: 300, to: 5200, v: .4 }); this.tone(70, .9, { type: 'sawtooth', v: .22, to: 420 }); this.tone(52, .5, { v: .5, to: 34 }); }, off: () => this.noise(.5, { f: 2600, to: 300, v: .14 }),
      near: () => { this.noise(.32, { f: 900, to: 3800, v: .32, q: 1.6 }); this.tone(nt(p ? 24 : 19), .2, { type: 'triangle', v: .12, echo: 1 }); }, lane: () => this.noise(.16, { f: 700, to: 1500, v: .06 }), hit: () => { this.noise(.6, { f: 1900, to: 120, v: .8, type: 'lowpass' }); this.tone(150, .45, { type: 'square', v: .28, to: 34 }); }, cone: () => { this.noise(.12, { f: 900, v: .2 }); this.tone(220, .1, { type: 'square', v: .08, to: 90 }); },
      crash: () => { this.noise(1.6, { f: 3200, to: 60, v: 1, type: 'lowpass' }); this.tone(110, 1.4, { type: 'sawtooth', v: .4, to: 22 }); this.noise(.9, { f: 5200, to: 1800, v: .2, at: T + .1, q: 3 }); }, gate: () => [0, 4, 7, 12, 16].forEach((s, i) => this.tone(nt(7 + s), .3, { type: 'sawtooth', v: .06, at: T + i * .04, echo: 1 })), combo: () => [0, 5, 12].forEach((s, i) => this.tone(nt(10 + s + p), .18, { type: 'square', v: .06, at: T + i * .05, echo: 1 })), zone: () => [0, 7, 12, 16, 19, 24].forEach((s, i) => this.tone(nt(s - 5), .7, { type: 'triangle', v: .13, at: T + i * .08, echo: 1 })), record: () => [0, 4, 7, 12, 7, 12, 16, 24].forEach((s, i) => this.tone(nt(s), .4, { type: 'square', v: .08, at: T + i * .1, echo: 1 })), end: () => [12, 7, 3, 0].forEach((s, i) => this.tone(nt(s - 12), .6, { type: 'triangle', v: .15, at: T + i * .14, echo: 1 })), ui: () => { this.tone(nt(12), .07, { type: 'triangle', v: .14 }); this.tone(nt(19), .09, { type: 'triangle', v: .1, at: T + .045 }); }, hover: () => this.tone(nt(19), .035, { type: 'triangle', v: .035 }), count: () => this.tone(nt(p ? 12 : 0), p ? .6 : .18, { type: 'square', v: .13, echo: 1 }) })[n]?.();
  }
  seq() { // séquenceur : basse, arpège, nappe, batterie
    const c = this.c; if (c.state !== 'running') { this.next = c.currentTime + .1; return; } if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;
    const bpm = [112, 124, 118][this.zone] + this.int * 10, st = 60 / bpm / 4, CH = [[[0, 'm'], [-4, 'M'], [3, 'M'], [-2, 'M']], [[0, 'm'], [0, 'm'], [-5, 'm'], [-4, 'M']], [[-4, 'M'], [-2, 'M'], [0, 'm'], [3, 'M']]][this.zone], nt = s => 110 * 2 ** (s / 12);
    while (this.next < c.currentTime + .16) {
      const s = this.step++, b = s % 16, [root, q] = CH[(s >> 4) % 4], tr = [0, q === 'm' ? 3 : 4, 7, 12, q === 'm' ? 15 : 16, 19], t = this.next, m = { dest: this.mus }, run = this.playing;
      if (run) { if (b % 4 === 0) { this.tone(145, .2, { ...m, v: .8, to: 40, at: t }); this.noise(.02, { ...m, f: 3000, v: .12, at: t }); } if (b % 8 === 4) this.noise(.17, { ...m, f: 1700, v: .34, at: t, q: .5 }); if (b % 2 === 0 || this.zone) this.noise(b % 4 === 2 ? .07 : .025, { ...m, f: 8500, v: b % 4 === 2 ? .17 : .08, type: 'highpass', at: t });
        if (b % 4 !== 0) this.tone(nt(root - 12 + (b % 8 === 7 ? 12 : 0)), st * 1.1, { ...m, type: 'sawtooth', v: .2, at: t, a: .008 }); }
      const pat = [0, 2, 3, 1, 4, 2, 5, 3]; if (run || b % 2 === 0) this.tone(nt(root + 12 + tr[pat[(run ? s : s >> 1) % 8]] + (this.zone === 1 && b > 11 ? 12 : 0)), st * 1.7, { ...m, type: this.zone === 1 ? 'square' : 'triangle', v: this.zone === 1 ? .06 : .13, at: t, echo: !this.hush });
      if (b === 0) for (const i of [0, 1, 2]) { this.tone(nt(root + 12 + tr[i]), st * 17, { ...m, type: 'sawtooth', v: .032, at: t, a: .35 }); this.tone(nt(root + 12.08 + tr[i]), st * 17, { ...m, type: 'triangle', v: .06, at: t, a: .35 }); }
      this.next += st;
    }
  }
}
