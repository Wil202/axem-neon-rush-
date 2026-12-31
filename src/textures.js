import * as THREE from 'three';
import { rand, pick, clamp } from './core.js';
import { drawEmblem, drawWord } from './brand.js';
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
export const DISP = 'Kanit,sans-serif', TXT = '"Chakra Petch",sans-serif';

// Bruit de valeur répétable, 4 octaves dans R, autre graine dans G
export function noiseTex(S = 256) {
  const d = new Uint8Array(S * S * 4), oct = ch => {
    const f = new Float32Array(S * S);
    for (let o = 0, n = 4, a = .5; o < 6; o++, n *= 2, a *= .55) {
      const g = Float32Array.from({ length: n * n }, () => Math.random());
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S * n, v = y / S * n, i = u | 0, j = v | 0; let p = u - i, q = v - j; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q);
        const h = (a, b) => g[(b % n) * n + a % n];
        f[y * S + x] += a * ((h(i, j) * (1 - p) + h(i + 1, j) * p) * (1 - q) + (h(i, j + 1) * (1 - p) + h(i + 1, j + 1) * p) * q);
      }
    }
    let lo = 9, hi = -9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < f.length; i++) d[i * 4 + ch] = (f[i] - lo) / (hi - lo) * 255;
  };
  oct(0); oct(1); for (let i = 0; i < S * S; i++) { d[i * 4 + 2] = Math.random() * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// Façades (32 m × 32 m) : R = vitrage, G = éclairage intérieur, B = liserés lumineux
export function facadeTex() {
  const S = 512, L = 7, data = new Uint8Array(S * S * 4 * L);
  const styles = [
    g => { // mur-rideau à meneaux fins
      for (let f = 0; f < 8; f++) for (let c = 0; c < 16; c++) win(g, c * 32 + 2, f * 64 + 10, 28, 52, .28); },
    g => { // bandeaux horizontaux
      for (let f = 0; f < 8; f++) { for (let c = 0; c < 8; c++) win(g, c * 64 + 1, f * 64 + 22, 62, 36, .3); red(g, 0, f * 64 + 6, 512, 3, 40); } },
    g => { // résidentiel : loggias décalées
      for (let f = 0; f < 8; f++) for (let c = 0; c < 6; c++) { const x = c * 85.3 + (f % 2 ? 30 : 6); win(g, x, f * 64 + 14, 46, 42, .4); red(g, x - 4, f * 64 + 58, 54, 5, 70); } },
    g => { // lames verticales
      for (let c = 0; c < 8; c++) { for (let f = 0; f < 16; f++) win(g, c * 64 + 14, f * 32 + 2, 40, 28, .25); blue(g, c * 64 + 3, 0, 3, 512, 150); } },
    g => { // grille technologique / circuits
      for (let f = 0; f < 8; f++) for (let c = 0; c < 8; c++) if ((c * 7 + f * 3) % 5) win(g, c * 64 + 6, f * 64 + 6, 52, 52, .3);
      g.strokeStyle = 'rgb(0,0,220)'; g.lineWidth = 3; g.lineJoin = 'round';
      for (let k = 0; k < 9; k++) { let x = (rand(8) | 0) * 64, y = (rand(8) | 0) * 64; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 5; q++) { q % 2 ? x += pick([-64, 64, 128]) : y += pick([64, 128, -64]); g.lineTo(x, y); } g.stroke(); g.fillStyle = 'rgb(0,0,255)'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } },
    g => { // diagrid
      for (let f = 0; f < 8; f++) for (let c = 0; c < 8; c++) win(g, c * 64 + 1, f * 64 + 2, 62, 60, .32);
      g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgb(60,0,0)'; g.lineWidth = 9;
      for (let k = -8; k < 16; k += 2) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64 + 512, 512); g.moveTo(k * 64 + 512, 0); g.lineTo(k * 64, 512); g.stroke(); } },
    g => { // vitrines de rez-de-chaussée
      for (let f = 0; f < 4; f++) { for (let c = 0; c < 4; c++) { g.fillStyle = `rgb(230,${pick([90, 170, 230, 140])},0)`; g.fillRect(c * 128 + 6, f * 128 + 20, 116, 88); g.fillStyle = 'rgb(230,60,0)'; for (let q = 0; q < 4; q++) g.fillRect(c * 128 + 14 + q * 27, f * 128 + 78 - rand(26), 14, 30); g.fillStyle = 'rgb(40,0,0)'; g.fillRect(c * 128 + 62, f * 128 + 20, 4, 88); } blue(g, 0, f * 128 + 10, 512, 5, 230); } },
  ];
  function win(g, x, y, w, h, p) { const l = Math.random() < p ? rand(110, 255) | 0 : rand(0, 26) | 0; g.fillStyle = `rgb(${rand(205, 255) | 0},${l},0)`; g.fillRect(x, y, w, h); if (l > 100) { g.fillStyle = `rgb(220,${l * .55 | 0},0)`; g.fillRect(x, y + h * rand(.5, .7), w * rand(.3, 1), h * .3); } }
  function red(g, x, y, w, h, v) { g.fillStyle = `rgb(${v},0,0)`; g.fillRect(x, y, w, h); }
  function blue(g, x, y, w, h, v) { g.fillStyle = `rgb(0,0,${v})`; g.fillRect(x, y, w, h); }
  styles.forEach((fn, i) => {
    const [, g] = cv(S, S); g.fillStyle = 'rgb(24,0,0)'; g.fillRect(0, 0, S, S); fn(g);
    data.set(g.getImageData(0, 0, S, S).data, i * S * S * 4);
  });
  const t = new THREE.DataArrayTexture(data, S, S, L);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// Motif « circuit imprimé » répétable, utilisé sur la chaussée et les places
export function circuitTex(S = 512) {
  const [c, g] = cv(S, S); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.lineJoin = 'round'; const u = S / 16;
  for (let k = 0; k < 26; k++) {
    let x = (rand(16) | 0) * u, y = (rand(16) | 0) * u; const pts = [[x, y]];
    for (let q = 0; q < 4; q++) { const l = u * (1 + (rand(4) | 0)); const m = q % 2 ? pick([[1, 1], [-1, 1]]) : [0, 1]; x += m[0] * l; y += m[1] * l; pts.push([x, y]); }
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0]) {
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] + ox, p[1] + oy)); g.stroke();
      for (const p of [pts[0], pts[pts.length - 1]]) { g.beginPath(); g.arc(p[0] + ox, p[1] + oy, 6, 0, 7); g.fillStyle = '#000'; g.fill(); g.stroke(); }
    }
  }
  return tex(c, true);
}
function tex(c, rep) { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function decalTex() { const [c, g] = cv(512, 512); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); drawEmblem(g, 256, 256, 420, { a: '#fff', b: '#fff', c: '#fff' }); return tex(c); }

// Ligne d'horizon lointaine : R = couverture, G = fenêtres, B = profondeur de couche
export function skylineTex() {
  const W = 4096, H = 256, [c, g] = cv(W, H); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const tower = (x, w, h, b) => {
    const y = H - h; g.fillStyle = `rgb(255,0,${b})`;
    const k = Math.random();
    if (k < .3) { g.fillRect(x, y, w, h); g.fillRect(x + w * .25, y - h * .12, w * .5, h * .13); g.fillRect(x + w * .47, y - h * .3, 2, h * .3); }
    else if (k < .5) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + w * .15, y); g.quadraticCurveTo(x + w * .5, y - 14, x + w * .85, y + 8); g.lineTo(x + w, H); g.fill(); }
    else if (k < .7) { g.beginPath(); g.moveTo(x, H); g.lineTo(x, y + h * .2); g.lineTo(x + w, y); g.lineTo(x + w, H); g.fill(); }
    else if (k < .85) { g.beginPath(); g.moveTo(x, H); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, H); g.fill(); }
    else g.fillRect(x, y, w, h);
    g.fillStyle = `rgb(255,255,${b})`; for (let yy = y + 10; yy < H - 20; yy += 5) for (let xx = x + 3; xx < x + w - 3; xx += 4) if (Math.random() < .2) g.fillRect(xx, yy, 2, 2);
  };
  for (let x = 0; x < W; x += rand(14, 30)) tower(x, rand(18, 44), rand(40, 120), 90);
  for (let x = 0; x < W; x += rand(26, 60)) tower(x, rand(22, 60), rand(24, 90) * (Math.random() < .15 ? 1.9 : 1), 220);
  for (const X of [2048 + 160, 700, 3300]) { // tours repères : aiguille AXEM à anneau
    g.fillStyle = 'rgb(255,0,150)'; g.beginPath(); g.moveTo(X - 26, H); g.quadraticCurveTo(X - 5, 120, X - 3, 14); g.lineTo(X + 3, 14); g.quadraticCurveTo(X + 5, 120, X + 26, H); g.fill();
    g.strokeStyle = 'rgb(255,120,150)'; g.lineWidth = 6; g.beginPath(); g.ellipse(X, 84, 30, 11, 0, 0, 7); g.stroke();
  }
  const t = tex(c); t.wrapS = THREE.RepeatWrapping; return t;
}

// Panneaux de la ville : 8 visuels dans un atlas 2×4
export function boardsTex() {
  const [c, g] = cv(2048, 2048), W = 1024, H = 512;
  const bg = (i, a, b, d) => { const x = (i % 2) * W, y = (i >> 1) * H; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, W, H); g.clip(); const q = g.createLinearGradient(0, H, W, 0); q.addColorStop(0, a); q.addColorStop(.55, b); q.addColorStop(1, d || b); g.fillStyle = q; g.fillRect(0, 0, W, H); };
  const txt = (s, x, y, z, f = DISP, w = '800 italic', col = '#fff', al = 'left') => { g.font = `${w} ${z}px ${f}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
  const tr = (col, n = 9) => { g.strokeStyle = col; g.lineWidth = 5; for (let k = 0; k < n; k++) { let x = rand(W), y = rand(H); g.beginPath(); g.moveTo(x, y); x += 90; g.lineTo(x, y); x += 50; y += 50; g.lineTo(x, y); x += 120; g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); } };
  bg(0, '#5a18e8', '#8b3dff', '#25d9ff'); tr('rgba(255,255,255,.18)'); drawWord(g, W / 2, 205, 190); txt('PRENEZ UNE LONGUEUR D’AVANCE', W / 2, 410, 54, TXT, '700', '#fff', 'center'); g.restore();
  bg(1, '#ff6b4a', '#ff9d5c', '#ffd9a0'); drawEmblem(g, 800, 250, 400, { a: '#fff', b: '#5a18e8', c: '#5a18e8' }); txt('NEON', 60, 230, 210); txt('RUSH', 40, 420, 210); g.restore();
  bg(2, '#04b8c9', '#16e0d0', '#c9fff4'); txt('JARDINS', 60, 220, 170, DISP, '800 italic', '#13104a'); txt('SUSPENDUS', 60, 380, 170, DISP, '800 italic', '#fff'); g.restore();
  bg(3, '#1b1464', '#3b27c9', '#8b3dff'); tr('rgba(43,217,255,.5)', 14); txt('L’INNOVATION', 60, 220, 138); txt('NE RALENTIT', 60, 340, 138, DISP, '800 italic', '#2bd9ff'); txt('JAMAIS', 60, 460, 138); g.restore();
  bg(4, '#e9e4ff', '#ffffff', '#cfe9ff'); drawEmblem(g, 230, 256, 330, { a: '#6a2bff', b: '#ff7a50', c: '#13104a' }); txt('CAFÉ', 460, 230, 170, DISP, '800 italic', '#13104a'); txt('QUANTIQUE', 460, 360, 104, DISP, '800 italic', '#6a2bff'); g.restore();
  bg(5, '#0d1b7a', '#2347ff', '#25d9ff'); for (let i = 0; i < 26; i++) { const h = 40 + 300 * Math.abs(Math.sin(i * .55) * Math.cos(i * .21)); g.fillStyle = i % 5 ? 'rgba(255,255,255,.85)' : '#ff8a5c'; g.fillRect(50 + i * 36, 470 - h, 20, h); } txt('DATA DISTRICT', 50, 130, 120); g.restore();
  bg(6, '#ff4f7b', '#ff7a50', '#ffc36b'); g.fillStyle = 'rgba(255,255,255,.9)'; for (let k = 0; k < 3; k++) { g.beginPath(); const x = 560 + k * 140; g.moveTo(x, 90); g.lineTo(x + 90, 90); g.lineTo(x + 200, 256); g.lineTo(x + 90, 422); g.lineTo(x, 422); g.lineTo(x + 110, 256); g.fill(); } txt('CAP', 60, 240, 190); txt('HORIZON', 60, 400, 130); g.restore();
  bg(7, '#7a3dff', '#c04dff', '#ff9dbb'); txt('L’INTELLIGENCE', 60, 235, 120); txt('EN MOUVEMENT', 60, 365, 120, DISP, '800 italic', '#13104a'); drawEmblem(g, 900, 120, 130, { a: '#fff', b: '#fff', c: '#fff' }); g.restore();
  const t = tex(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function signTex(l1, l2, col = '#5a18e8') {
  const [c, g] = cv(1024, 256); const q = g.createLinearGradient(0, 0, 1024, 0); q.addColorStop(0, col); q.addColorStop(1, '#13b7e6'); g.fillStyle = q; g.fillRect(0, 0, 1024, 256);
  drawEmblem(g, 130, 128, 150, { a: '#fff', b: '#ffb08a', c: '#fff' });
  g.fillStyle = '#fff'; g.font = `800 italic 122px ${DISP}`; g.fillText(l1, 245, 138); g.font = `700 56px ${TXT}`; g.fillStyle = '#d9f8ff'; g.fillText(l2, 252, 212);
  const t = tex(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
