/* ============================================================
   RÈGLES : la cible, le 301 et le 501, les conseils et les bots.
   Mètres et secondes. Le repère part du centre de la cible :
   x vers la droite, y vers le haut, z du mur vers le joueur.
   ============================================================ */
const ORDRE = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const RAYON = { centre: 0.00635, demi: 0.0159, triple0: 0.099, triple1: 0.107, double0: 0.162, double1: 0.170, bord: 0.2255 };
const FACE = 0.062, G = 9.81, LARGE = 0.29, HAUTE = 0.30; // devant de la cible, demi-largeur et demi-hauteur du cabinet
const SECT = Math.PI / 10;

/* ce que vaut un point de la cible : n le numéro, m le multiplicateur, v les points */
function zone(x, y) {
  const r = Math.hypot(x, y); if (r <= RAYON.centre) return { n: 25, m: 2, v: 50 }; if (r <= RAYON.demi) return { n: 25, m: 1, v: 25 };
  if (r > RAYON.double1) return { n: 0, m: 0, v: 0 };
  const n = ORDRE[Math.floor(Math.atan2(x, y) / SECT + 20.5) % 20], m = r >= RAYON.double0 ? 2 : r >= RAYON.triple0 && r <= RAYON.triple1 ? 3 : 1; return { n, m, v: n * m };
}
const lieuDe = (n, m) => { if (n === 25) return m === 2 ? [0, 0] : [0, -0.0112]; const a = ORDRE.indexOf(n) * SECT, r = m === 3 ? 0.103 : m === 2 ? 0.166 : 0.134; return [Math.sin(a) * r, Math.cos(a) * r]; };
const court = z => !z || !z.v ? '0' : z.n === 25 ? '' + z.v : (z.m === 3 ? 'T' : z.m === 2 ? 'D' : '') + z.n;
const long = z => !z || !z.v ? 'À côté' : z.v === 50 ? 'Plein centre' : z.v === 25 ? 'Demi-centre' : (z.m === 3 ? 'Triple ' : z.m === 2 ? 'Double ' : '') + z.n;

/* une manche : depart vaut 301, 501 ou 0 (entraînement, on additionne) */
const manche = (depart, double, n, ouvre) => ({ depart, double, n, ouvre, s: Array(n).fill(depart), tour: ouvre, f: 0, debut: depart, vol: [], gagnant: -1, parti: Array(n).fill(false), st: Array.from({ length: n }, () => ({ pts: 0, f: 0, best: 0, volees: 0 })) });
/* une fléchette plantée en z ; rend ce qui s'est passé */
function compterFlechette(M, z) {
  const e = M.tour, q = M.st[e]; if (!M.f) M.debut = M.s[e]; M.f++; q.f++; M.vol.push(z); const r = { e, z, creve: false, gagne: false, fin: false };
  if (!M.depart) M.s[e] += z.v; else { const reste = M.s[e] - z.v; r.creve = reste < 0 || M.double && (reste === 1 || reste === 0 && z.m !== 2); if (r.creve) M.s[e] = M.debut; else M.s[e] = reste; r.gagne = !r.creve && reste === 0; }
  r.fin = r.creve || r.gagne || M.f === 3; r.total = r.creve ? 0 : M.vol.reduce((a, b) => a + b.v, 0);
  if (r.fin) { q.pts += r.total; q.volees++; q.best = Math.max(q.best, r.total); } if (r.gagne) M.gagnant = e; return r;
}
function suivant(M) { do M.tour = (M.tour + 1) % M.n; while (M.parti[M.tour] && M.parti.includes(false)); M.f = 0; M.vol = []; M.debut = M.s[M.tour]; }

/* le joueur du tour est parti pour de bon : on passe, et s'il n'en reste qu'un, il gagne */
function forfait(M) { M.parti[M.tour] = true; const L = M.parti.map((p, e) => p ? -1 : e).filter(e => e >= 0); if (L.length === 1) M.gagnant = L[0]; else suivant(M); }

/* le chemin le plus simple pour finir : C[k][r] est l'effort avec k fléchettes pour r points */
const COUPS = (() => { const L = []; for (const n of [...ORDRE].sort((a, b) => b - a)) L.push({ n, m: 1, v: n, d: 1 }); for (const n of ORDRE) L.push({ n, m: 2, v: 2 * n, d: 2.6 + (n % 4 ? 0.12 : 0) + (n % 2 ? 0.2 : 0) }, { n, m: 3, v: 3 * n, d: 2.8 + (20 - n) * 0.02 }); L.push({ n: 25, m: 1, v: 25, d: 3 }, { n: 25, m: 2, v: 50, d: 4 }); return L; })();
const chemins = {};
function chemin(reste, k, double) {
  const cle = reste + ',' + k + ',' + double; if (cle in chemins) return chemins[cle]; let m = null;
  if (reste > 0 && k > 0) for (const c of COUPS) { const r = reste - c.v; if (r < 0 || double && r === 1) continue; if (!r) { if (!double || c.m === 2) { if (!m || c.d < m.d) m = { d: c.d, L: [c] }; } } else if (k > 1) { const s = chemin(r, k - 1, double); if (s && (!m || c.d + s.d < m.d)) m = { d: c.d + s.d, L: [c, ...s.L] }; } }
  return chemins[cle] = m;
}
/* que viser : finir si on peut, sinon marquer ou se laisser un bon double */
const BONS = { 40: 0, 32: 0, 36: 0.2, 24: 0.4, 16: 0.4, 20: 0.4, 12: 0.7, 8: 0.7, 28: 0.7, 4: 1, 2: 1.4 };
function conseil(M, fort = true) {
  const reste = M.s[M.tour], k = 3 - M.f, gros = { n: 20, m: fort ? 3 : 1, v: fort ? 60 : 20 }; if (!M.depart) return { n: 20, m: 3, v: 60 };
  const c = chemin(reste, k, M.double); if (c) return { ...c.L[0], finit: c.L.length === 1, suite: c.L };
  if (reste > 100 || reste - 60 > 60) return gros; let m = null; for (const q of COUPS) { const r = reste - q.v; if (r < 2) continue; const d = q.d * 0.5 + (r in BONS ? BONS[r] : r > 60 ? 2.2 : 1.8); if (!m || d < m.d) m = { ...q, d }; } return m || gros;
}

/* les habitués : leur main tremble plus ou moins, en mètres sur la cible */
const FORCE = [{ s: 0.040, fort: false }, { s: 0.027, fort: false }, { s: 0.0165, fort: true }, { s: 0.0095, fort: true }];
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += Math.random(); return (s - 3) / 0.7071; };

/* ---------- le vol : une parabole, donc un résultat exact ---------- */
// où et quand la fléchette arrive sur le plan de la cible
function arrivee(p, v) { if (v[2] > -0.5) return null; const t = (FACE - p[2]) / v[2]; if (t <= 0) return null; return { x: p[0] + v[0] * t, y: p[1] + v[1] * t - G / 2 * t * t, t }; }
// la vitesse qui mène de p au point (x, y), avec l'élan vz vers la cible
function tirVers(p, x, y, elan) { const t = (p[2] - FACE) / elan; return [(x - p[0]) / t, (y - p[1]) / t + G / 2 * t, -elan]; }
/* l'aide rapproche le lancer du point visé sans l'y poser : l'erreur est tassée */
const AIDES = [null, { max: 0.17, r: 0.30 }, { max: 0.075, r: 0.30 }];
function corriger(p, v, vise, aide) {
  const a = arrivee(p, v), k = AIDES[aide]; if (!k || !a || !vise) return v; const ex = a.x - vise[0], ey = a.y - vise[1], e = Math.hypot(ex, ey); if (e > 1.6 || e < 1e-5) return v;
  const f = Math.min(1, k.max * Math.tanh(e / k.r) / e); return tirVers(p, vise[0] + ex * f, vise[1] + ey * f, Math.max(-v[2], 4.6));
}
/* le lancer du bras, avec aide : même direction, mais une course tendue, et plus vive si le bras l'est.
   Lancer droit sur la case ou un peu au-dessus, c'est aussi juste : seul ce qui dépasse compte comme une erreur. */
function bras(p, v, vise, aide) {
  if (!aide || !vise || v[2] > -0.5) return v; const elan = Math.min(9.5, Math.hypot(v[2], 4.8)), k = elan / -v[2], a = arrivee(p, v.map(q => q * k)); if (!a) return v; const chute = G / 2 * a.t * a.t * (aide === 2 ? 1 : 0.5), bas = a.y - vise[1], haut = bas + chute;
  const ey = (bas > 0 ? bas : haut < 0 ? haut : 0) + 0.15 * (bas + chute / 2); return corriger(p, tirVers(p, a.x, vise[1] + ey, elan), vise, aide);
}
if (typeof module !== 'undefined') module.exports = { ORDRE, zone, lieuDe, court, long, manche, compterFlechette, suivant, forfait, chemin, conseil, FORCE, gauss, arrivee, tirVers, corriger, bras, FACE };
