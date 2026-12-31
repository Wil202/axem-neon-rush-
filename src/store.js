// Sauvegarde locale, tolérante aux navigateurs qui bloquent le stockage
const KEY = 'axem-neon-rush-v1', D = { best: 0, top: [], runs: 0, km: 0, frags: 0, sound: true, quality: 'auto', livery: 0, chIdx: 0, chDone: [], seenHelp: false, bestZone: 0 };
let s = { ...D }; try { Object.assign(s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
export const store = s; export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } };
export const CHALL = [
  { t: 'Collecter 25 fragments', k: 'frags', g: 25 }, { t: 'Réussir 5 dépassements rapprochés', k: 'nears', g: 5 }, { t: 'Parcourir 2 km', k: 'dist', g: 2000 },
  { t: 'Atteindre DATA DISTRICT', k: 'zones', g: 1 }, { t: 'Atteindre un multiplicateur x4', k: 'maxMult', g: 4 }, { t: 'Franchir 3 portails de boost', k: 'gates', g: 3 },
  { t: 'Marquer 60 000 points', k: 'score', g: 60000 }, { t: 'Rouler 2 km sans collision', k: 'maxClean', g: 2000 }, { t: 'Réussir 8 dépassements parfaits', k: 'perfects', g: 8 },
  { t: 'Atteindre HORIZON RUN', k: 'zones', g: 2 }, { t: 'Collecter 80 fragments', k: 'frags', g: 80 }, { t: 'Atteindre 380 km/h', k: 'maxKmh', g: 380 },
  { t: 'Atteindre un multiplicateur x8', k: 'maxMult', g: 8 }, { t: 'Marquer 250 000 points', k: 'score', g: 250000 }, { t: 'Boucler les trois zones', k: 'zones', g: 3 }, { t: 'Marquer 700 000 points', k: 'score', g: 700000 },
];
export const active = () => CHALL.map((c, i) => ({ ...c, i })).filter(c => !s.chDone.includes(c.i)).slice(0, 3);
