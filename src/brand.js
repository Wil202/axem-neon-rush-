// Identité AXEM : emblème « X circuit » et logotype, tracés vectoriels partagés (SVG + Canvas)
// X : une diagonale pleine (l'élan) croise un circuit interrompu par deux nœuds (la donnée)
const SLASH = 'M8 100 L62 0 L92 0 L38 100 Z';
const TRACE_A = 'M0 9 L22 9 L34 31', TRACE_B = 'M100 91 L78 91 L66 69';
export function emblemSVG(cls = '') {
  return `<svg class="${cls}" viewBox="-8 -4 116 108" aria-hidden="true"><defs><linearGradient id="axg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#7a3dff"/><stop offset=".55" stop-color="#2bd9ff"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
  <path d="${SLASH}" fill="url(#axg)"/><g fill="none" stroke="#ff8a5c" stroke-width="12" stroke-linejoin="round"><path d="${TRACE_A}"/><path d="${TRACE_B}"/></g>
  <circle cx="35" cy="33" r="9" fill="#fff"/><circle cx="65" cy="67" r="9" fill="#fff"/></svg>`;
}
export function wordSVG(cls = '') {
  return `<svg class="${cls}" viewBox="0 -4 452 108" role="img" aria-label="AXEM"><defs><linearGradient id="axw" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#7a3dff"/><stop offset=".6" stop-color="#2bd9ff"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
  <g transform="translate(18 0) skewX(-10)"><g fill="none" stroke="#fff" stroke-width="17" stroke-linejoin="miter">
  <path d="M10 100 L10 34 L36 8.500 L92 8.500 L92 100 M36 64 L92 64"/><path d="M322 8.500 L250 8.500 L250 91.500 L322 91.500 M264 50 L312 50"/><path d="M350 100 L350 8.500 L426 8.500 L426 100 M388 14 L388 70"/></g>
  <g transform="translate(120 0)"><path d="${SLASH}" fill="url(#axw)"/><g fill="none" stroke="#ff8a5c" stroke-width="12" stroke-linejoin="round"><path d="${TRACE_A}"/><path d="${TRACE_B}"/></g><circle cx="35" cy="33" r="9" fill="#fff"/><circle cx="65" cy="67" r="9" fill="#fff"/></g></g></svg>`;
}
export function drawEmblem(g, x, y, s, o = {}) {
  g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 100, s / 100);
  g.fillStyle = o.a || '#2bd9ff'; g.fill(new Path2D(SLASH));
  g.strokeStyle = o.b || '#ff8a5c'; g.lineWidth = 12; g.lineJoin = 'round'; g.stroke(new Path2D(TRACE_A)); g.stroke(new Path2D(TRACE_B));
  g.fillStyle = o.c || '#fff'; for (const [cx, cy] of [[35, 33], [65, 67]]) { g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill(); }
  g.restore();
}
export function drawWord(g, x, y, h, o = {}) { // x,y : centre ; h : hauteur
  const k = h / 100; g.save(); g.translate(x - 226 * k, y - h / 2); g.scale(k, k); g.transform(1, 0, -.176, 1, 18, 0);
  g.strokeStyle = o.w || '#fff'; g.lineWidth = 17; g.lineJoin = 'miter';
  for (const p of ['M10 100 L10 34 L36 8.5 L92 8.5 L92 100 M36 64 L92 64', 'M322 8.5 L250 8.5 L250 91.5 L322 91.5 M264 50 L312 50', 'M350 100 L350 8.5 L426 8.5 L426 100 M388 14 L388 70']) g.stroke(new Path2D(p));
  g.translate(170, 50); drawEmblem(g, 0, 0, 100, o); g.restore();
}
