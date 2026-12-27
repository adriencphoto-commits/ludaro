
/* ============================================================
   RÈGLES : tous les réglages du jeu sont ici. Mètres et secondes.
   La salle fait 2,6 m, on marche dans 2 m sur 2 m, départ au centre.
   Le garde fait sa ronde dans le couloir. « g » est sa place, de 0 (bout A) à 1 (bout B).
   ============================================================ */
const R = {
  duree: 300, accroupi: 1.05, vitesseCouic: 1.1,
  premiere: 38, ronde: [24, 38], pas: 0.05, alerte: 9, alerteBruit: 6, regard: [6, 8, 9], grace: 1.4,
  tete: 0.3, buste: 0.18, main: 0.08, desordre: 0.25, oubli: 0.008,
  sonne: 4.5, sonneRepos: 25,
  alarme: 24, tire: 0.08,
  cran: 6 * Math.PI / 180, tenue: 0.6, aiguille: 3.4, vertAiguille: 0.24,
  recepteurs: 8, demiRayon: 6 * Math.PI / 180, tourRayon: Math.PI / 3, tenueRayon: 0.9,
  pic: 0.18, zone: 0.08, tenuePic: 0.5, echange: 3
};
const V = (x, y, z) => new BABYLON.Vector3(x, y, z), TAU = Math.PI * 2, plie = a => Math.atan2(Math.sin(a), Math.cos(a));
const PORTES = [{ n: 'A', g: 0.2, x: -1, z: 0.86 }, { n: 'B', g: 0.8, x: 1, z: 0.86 }].map(p => ({ ...p, oeil: V(p.x * 1.1, 1.6, p.z) }));
/* ce qui cache : [centre x, z, demi-largeur x, z, hauteur] */
const CACHES = [[0.66, -0.25, 0.27, 0.27, 1.1], [0, 1.08, 0.3, 0.2, 0.95]];
/* tringle du rideau, en travers du coin */
const RID = { a: V(-1.27, 2.15, -0.2), b: V(-0.3, 2.15, -1.27), min: 0.14 }; RID.l = Math.hypot(RID.b.x - RID.a.x, RID.b.z - RID.a.z); RID.d = V((RID.b.x - RID.a.x) / RID.l, 0, (RID.b.z - RID.a.z) / RID.l);
const CROCHET = V(1.27, 1.42, -0.76), TABLEAUX = [{ p: V(-1.29, 1.4, 0.2), a: -Math.PI / 2 }, { p: V(1.29, 1.4, 0.2), a: Math.PI / 2 }, { p: V(0, 0.95, -1.29), a: Math.PI }];
/* postes fixes : p sur le mur, a son orientation. surMur donne un point en repère du mur (x à droite, z vers le mur) */
const POSTES = { laser: { p: V(-0.82, 1.18, 1.29), a: 0 }, crochet: { p: V(0.82, 1.2, 1.29), a: 0 }, cles: { p: V(0.52, 1.22, -1.29), a: Math.PI } };
const surMur = ({ p, a }, x, y, z) => V(p.x + x * Math.cos(a) + z * Math.sin(a), p.y + y, p.z - x * Math.sin(a) + z * Math.cos(a)), droite = a => V(Math.cos(a), 0, -Math.sin(a));
/* boîtiers d'alarme, tous pareils : seul le téléphone sait lequel est armé */
const ALARMES = [{ p: V(-1.28, 0.62, 0.2), a: -Math.PI / 2, h: 0 }, { p: V(1.28, 0.62, 0.2), a: Math.PI / 2, h: 0 }, { p: V(-0.82, 1.72, 1.28), a: 0, h: 2 }, { p: V(0.82, 1.72, 1.28), a: 0, h: 2 }, { p: V(0, 1.72, -1.28), a: Math.PI, h: 2 }, { p: V(0.375, 0.5, -0.25), a: Math.PI / 2, h: 0 }, { p: V(-1.28, 1.2, -0.72), a: -Math.PI / 2, h: 1 }];
const TOURELLE = V(0, 2.3, 0.3), CLES = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [-0.595 + (i % 4) * 0.085, i < 4 ? 0.13 : -0.08]); // clés : place sur leur tableau, en repère du poste
const OBJETS = [V(0.54, 1.1, -0.37), V(0.79, 1.1, -0.37), V(0.54, 1.1, -0.13), V(0.79, 1.1, -0.13)], NOMS = ['le vase', 'le globe', 'le lingot', 'le chandelier'];
const SURNOMS = ['du moustachu', 'à la perruque', 'au monocle', 'au haut-de-forme', 'au bandeau', 'à la collerette'];
const BUTIN = V(0, 0.966, 1.125), HAUTEUR = ['en bas', 'à mi-hauteur', 'en haut'];
const ACTIONS = { coffre: 'Le coffre', fils: 'Les fils', laser: 'La manivelle', crochet: 'La serrure', cles: 'Le trousseau' };

function melange(L) { L = L.slice(); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }
const tire = (a, b) => a + Math.random() * (b - a);
/* huit clés à quatre dents (0 absente, 1 courte, 2 longue), toutes différentes, dont des presque pareilles */
function trousseau() { const bon = [0, 0, 0, 0].map(() => Math.floor(Math.random() * 3)), L = [bon]; let garde = 0; while (L.length < 8 && garde++ < 500) { const c = bon.slice(); for (let k = 0; k < (L.length < 5 ? 1 : 2); k++) c[Math.floor(Math.random() * 4)] = Math.floor(Math.random() * 3); if (!L.some(d => d.join() === c.join())) L.push(c); } const M = melange(L); return { cles: M, bonne: M.indexOf(bon) }; }
/* étapes : 0 courant, 1 alarmes, 2 actions, 3 contrepoids, 4 fuite. niches : ce que cache chaque portrait */
function nouvelleManche(phase) {
  const loin = (a, d) => { let b; do b = tire(-Math.PI, Math.PI); while (Math.abs(plie(b - a)) < d); return b; }, c1 = loin(0, 1.2), c2 = loin(c1, 1.2), c3 = loin(c2, 1.2), r1 = 1 + Math.floor(Math.random() * 3), r2 = (r1 + 2 + Math.floor(Math.random() * 4)) % 8, f = melange([0, 1, 2, 3, 4]);
  return { phase, etape: 0, tab: melange([0, 1, 2, 3, 4, 5]).slice(0, 3), niches: melange(['courant', 'coffre', 'fils']), ouverts: [0, 0, 0], levier: Math.floor(Math.random() * 3), leves: [0, 0, 0], alarmes: melange([0, 1, 2, 3, 4, 5, 6]).slice(0, 3), al: 0, deb: [0, 0, 0, 0, 0, 0, 0], actions: melange(Object.keys(ACTIONS)).slice(0, 3), act: 0, k: 0, crans: [c1, c2, c3], fils: f.slice(0, 2), coupes: [0, 0, 0, 0, 0], rayons: [r1, r2], pins: [0, 1, 2, 3].map(() => tire(0.4, 0.8)), ...trousseau(), poids: melange([14, 19, 24, 31]), cible: Math.floor(Math.random() * 4), pose: -1, duree: 0, motif: '', n: Math.random() };
}
/* le regard de a vers b est-il arrêté par un meuble ou par le rideau tiré à « r » ? */
function cache(a, b, r = 0) {
  for (const [x, z, dx, dz, h] of CACHES) {
    let t0 = 0, t1 = 1, ok = true;
    for (const [o, d, lo, hi] of [[a.x, b.x - a.x, x - dx, x + dx], [a.y, b.y - a.y, 0, h], [a.z, b.z - a.z, z - dz, z + dz]]) {
      if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) ok = false; continue; }
      let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    }
    if (ok && t0 < t1 && t1 < 0.999) return true; // la tête dans le meuble ne compte pas
  }
  if (!r) return false; const dx = b.x - a.x, dz = b.z - a.z, D = dx * RID.d.z - dz * RID.d.x; if (Math.abs(D) < 1e-6) return false;
  const ex = RID.a.x - a.x, ez = RID.a.z - a.z, t = (ex * RID.d.z - ez * RID.d.x) / D, u = (ex * dz - ez * dx) / D; return t > 0 && t < 1 && u >= -0.05 && u <= r * RID.l && a.y + (b.y - a.y) * t < RID.a.y;
}
