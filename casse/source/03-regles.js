
/* ============================================================
   RÈGLES : tous les réglages du jeu sont ici. Mètres et secondes.
   La salle fait 2,6 m, on marche dans 2 m sur 2 m, départ au centre.
   ============================================================ */
const R = {
  mur: 1.3, demi: 10.5 * Math.PI / 180, balaye: 1.0, vitesse: 0.55, vitesseFuite: 0.8, vise: 1.4,
  vu: 0.22, oubli: 0.02, faux: 0.15, couic: 0.07, vitesseCouic: 1.1, repit: 5,
  pile: 3, recharge: 0.05, tour: 0.3, clin: 3, poulets: 1, poulet: 4, accroupi: 1.05
};
const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
const CAMS = [{ n: 'Gauche', p: V(-1.18, 2.2, 1.18) }, { n: 'Droite', p: V(1.18, 2.2, 1.18) }, { n: 'Fond', p: V(0, 2.2, -1.2) }];
for (const c of CAMS) { const l = Math.hypot(c.p.x, c.p.z); c.t = V(-c.p.z / l, 0, c.p.x / l); }
/* ce qui cache : [centre x, z, demi-largeur x, z, hauteur] */
const CACHES = [[-0.8, -0.75, 0.2, 0.2, 1.8], [0.8, -0.75, 0.27, 0.27, 0.95], [0, 1.08, 0.3, 0.2, 0.95]];
const POULET = V(-0.8, 1.95, -0.75), TABLEAUX = [{ p: V(-1.29, 1.4, 0.2), a: -Math.PI / 2 }, { p: V(1.29, 1.4, 0.2), a: Math.PI / 2 }, { p: V(0, 0.8, -1.29), a: Math.PI }];
const TRAITS = ['Il pourrait balayer le musée avec son visage.', 'Un couple de pigeons habite sur sa tête.', 'Il n’a payé que la moitié de ses lunettes.', 'Un lapin sort de là, dans les spectacles.', 'Il sent la pluie trois jours avant tout le monde.', 'On dirait que sa tête est servie sur une assiette.'];
const COULEURS = [['rouge', '#e5484d'], ['bleu', '#3e8bff'], ['jaune', '#ffd25e'], ['vert', '#37b36b']];
const BOUTONS = [0, 1, 2, 3].map(i => V(-0.21 + i * 0.14, 0.99, 0.93)), BUTIN = V(0, 0.966, 1.125);

function melange(L) { L = L.slice(); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }
function nouvelleManche(phase) {
  const codes = []; while (codes.length < 4) { const c = melange([0, 1, 2, 3]).slice(0, 3); if (!codes.some(d => d.join() === c.join())) codes.push(c); }
  return { phase, etape: 0, tab: melange([0, 1, 2, 3, 4, 5]).slice(0, 3), bon: Math.floor(Math.random() * 3), ouverts: [0, 0, 0], sym: Math.floor(Math.random() * 4), codes, saisie: 0, cam: 0, poulets: R.poulets, duree: 0, n: Math.random() };
}
/* le segment a-b traverse-t-il un cache ? */
function cache(a, b) {
  for (const [x, z, dx, dz, h] of CACHES) {
    let t0 = 0, t1 = 1, ok = true;
    for (const [o, d, lo, hi] of [[a.x, b.x - a.x, x - dx, x + dx], [a.y, b.y - a.y, 0, h], [a.z, b.z - a.z, z - dz, z + dz]]) {
      if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) ok = false; continue; }
      let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    }
    if (ok && t0 < t1) return true;
  } return false;
}
function voit(i, vise, p) {
  const o = CAMS[i].p, d = vise.subtract(o).normalize(), q = p.subtract(o); const l = q.length();
  return BABYLON.Vector3.Dot(d, q) / l > Math.cos(R.demi) && !cache(o, p);
}
