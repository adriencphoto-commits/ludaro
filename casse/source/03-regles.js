
/* ============================================================
   RÈGLES : tous les réglages du jeu sont ici. Mètres et secondes.
   La salle fait 2,6 m, on marche dans 2 m sur 2 m, départ au centre.
   Le garde fait sa ronde dans le couloir. « g » est sa place, de 0 (bout gauche) à 1 (bout droit).
   ============================================================ */
const R = {
  duree: 300, accroupi: 1.05, vitesseCouic: 1.1,
  premiere: 24, ronde: [15, 28], pas: 0.05, alerte: 7, alerteBruit: 4.5, regard: [6, 8, 9], grace: 1.2, meFiance: [0.35, 0.35, 0.3],
  tete: 0.3, buste: 0.18, main: 0.08, desordre: 0.25, oubli: 0.008,
  pile: 3, recharge: 0.03, tour: 0.3, sonne: 4.5
};
const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
const PORTES = [{ g: 0.2, x: -1, z: 0.86 }, { g: 0.8, x: 1, z: 0.86 }].map(p => ({ ...p, oeil: V(p.x * 1.1, 1.6, p.z) }));
/* ce qui cache : [centre x, z, demi-largeur x, z, hauteur] */
const CACHES = [[0.66, -0.25, 0.27, 0.27, 1.1], [0, 1.08, 0.3, 0.2, 0.95]];
/* tringle du rideau, en travers du coin */
const RID = { a: V(-1.27, 2.15, -0.2), b: V(-0.3, 2.15, -1.27), min: 0.14 }; RID.l = Math.hypot(RID.b.x - RID.a.x, RID.b.z - RID.a.z); RID.d = V((RID.b.x - RID.a.x) / RID.l, 0, (RID.b.z - RID.a.z) / RID.l);
const CROCHET = V(1.27, 1.42, -0.76), TABLEAUX = [{ p: V(-1.29, 1.4, 0.2), a: -Math.PI / 2 }, { p: V(1.29, 1.4, 0.2), a: Math.PI / 2 }, { p: V(0, 0.8, -1.29), a: Math.PI }];
const TRAITS = ['Il pourrait balayer le musée avec son visage.', 'Un couple de pigeons habite sur sa tête.', 'Il n’a payé que la moitié de ses lunettes.', 'Un lapin sort de là, dans les spectacles.', 'Il ne dort que d’un œil.', 'On dirait que sa tête est servie sur une assiette.'];
const COULEURS = [['rouge', '#c8402f'], ['bleu', '#2f74a8'], ['jaune', '#e6ae35'], ['vert', '#4f9460']];
const BOUTONS = [0, 1, 2, 3].map(i => V(-0.21 + i * 0.14, 0.99, 0.93)), BUTIN = V(0, 0.966, 1.125);

function melange(L) { L = L.slice(); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }
/* tab : portrait au mur, ordre : murs dans l'ordre du code, syms : dessin derrière chaque mur, teintes : couleur de chaque dessin */
function nouvelleManche(phase) { return { phase, etape: 0, tab: melange([0, 1, 2, 3, 4, 5]).slice(0, 3), ordre: melange([0, 1, 2]), syms: melange([0, 1, 2, 3]).slice(0, 3), teintes: melange([0, 1, 2, 3]), ouverts: [0, 0, 0], saisie: 0, duree: 0, motif: '', n: Math.random() }; }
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
