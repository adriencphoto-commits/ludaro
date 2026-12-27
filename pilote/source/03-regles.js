
/* ============================================================
   RÈGLES : tous les réglages du jeu sont ici. Mètres et secondes.
   L'avion part de z = 0 et va vers la piste, à z = L. x vers la droite.
   Le relief est calculé à partir de E.graine : le même sur les deux appareils.
   ============================================================ */
const R = {
  duree: 300, L: 12500, piste: 1800, large: 48, sol: 20, depart: 430,
  vMin: 42, vMax: 84, roulis: 0.52, tangage: 0.21, virage: 19.6, plane: 3,
  gel: 900, gelVite: 0.085, zoneGel: 650,
  choc: 0.22, foudre: 0.14, erreur: 0.06, rebond: 0.12, vPose: 68,
  portee: 0.14, tenueRadio: 0.8, justeRadio: 0.032,
  finale: 2700
};
const V = (x, y, z) => new BABYLON.Vector3(x, y, z), TAU = Math.PI * 2, plie = a => Math.atan2(Math.sin(a), Math.cos(a)), doux = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const tire = (a, b) => a + Math.random() * (b - a);
function melange(L) { L = L.slice(); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }

/* commandes de la panne : ce que le téléphone lit dans le manuel */
const COMMANDES = [{ n: 'levier rouge', v: 'Baisse le levier rouge' }, { n: 'tirette jaune', v: 'Tire la tirette jaune' }, { n: 'pompe verte', v: 'Pompe trois fois, à droite' }, { n: 'gros bouton', v: 'Appuie sur le gros bouton blanc' }];
/* six voyants : une à trois gouttes, avec une flamme ou un éclair */
const VOYANTS = [0, 1, 2, 3, 4, 5].map(i => ({ gouttes: i % 3 + 1, eclair: i > 2 })), nomVoyant = i => `${VOYANTS[i].gouttes} goutte${VOYANTS[i].gouttes > 1 ? 's' : ''} et ${VOYANTS[i].eclair ? 'un éclair' : 'une flamme'}`;

/* étapes : 0 régler la radio, 1 en vol, 2 approche, 3 roule sur la piste */
function nouvelleManche(phase) {
  const c = tire(-1, 1) > 0 ? 1 : -1, orages = [[0.17, c], [0.4, -c], [0.545, c], [0.745, -c]].map(([f, s]) => ({ z: R.L * f + tire(-150, 150), s: s * tire(215, 260), r: tire(235, 275) }));
  return {
    n: Math.floor(Math.random() * 1e9), phase, motif: '', etape: 0, duree: 0, graine: Math.floor(Math.random() * 1e6),
    va: [Math.random() * TAU, Math.random() * TAU, Math.random() < 0.5 ? 1 : -1], cols: [[R.L * tire(0.335, 0.35), tire(230, 300)], [R.L * tire(0.655, 0.67), tire(260, 330)]],
    orages, gels: [R.L * 0.285, R.L * 0.49], pannes: [R.L * tire(0.2, 0.23), R.L * tire(0.575, 0.6)], coupure: R.L * tire(0.44, 0.47),
    radio: 0, freq: tire(0.15, 0.85), panne: 0, nPanne: 0, sym: 0, k: 0, manuel: VOYANTS.map(() => melange([0, 1, 2, 3]).slice(0, 3)), chocs: 0, foudres: 0
  };
}

/* ---------- relief ---------- */
const hache = (x, z, g) => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(g | 0, 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function onde(x, z, g) { const i = Math.floor(x), j = Math.floor(z), a = doux(x - i), b = doux(z - j); return (hache(i, j, g) * (1 - a) + hache(i + 1, j, g) * a) * (1 - b) + (hache(i, j + 1, g) * (1 - a) + hache(i + 1, j + 1, g) * a) * b; }
/* milieu de la vallée */
function milieu(z, E) { const e = doux(z / 1500) * doux((R.L - 2500 - z) / 1700); return e * (520 * E.va[2] * Math.sin(z / 5200 * TAU + E.va[0]) + 150 * Math.sin(z / 2900 * TAU + E.va[1])); }
function relief(x, z, E) {
  const g = E.graine, fin = doux((z - (R.L - 3300)) / 1100), d = Math.abs(x - milieu(z, E)), w = 500 + 700 * fin, m = doux((d - w * 0.72) / 430);
  let sol = R.sol + (1 - fin) * (35 + 70 * onde(x / 260, z / 260, g)); for (const [c, h] of E.cols) sol += h * Math.exp(-(((z - c) / 520) ** 2)) * (0.82 + 0.36 * onde(x / 170, z / 170, g + 5));
  if (m <= 0) return sol; const haut = 560 + 720 * onde(x / 640, z / 640, g + 1) + 210 * (1 - Math.abs(2 * onde(x / 190, z / 190, g + 2) - 1)) + 60 * onde(x / 75, z / 75, g + 3); return sol + (Math.max(haut, sol + 100) - sol) * m;
}
/* grille du terrain, calculée une fois par manche */
const T0 = { pas: 50, x0: -2000, z0: -900, nx: 81, nz: 0, h: null, n: 0 }; T0.nz = Math.ceil((R.L + R.piste + 2200 - T0.z0) / T0.pas) + 1;
function terrain(E) { if (T0.n === E.n) return false; T0.n = E.n; const { pas, x0, z0, nx, nz } = T0, h = T0.h = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = relief(x0 + i * pas, z0 + j * pas, E); return true; }
function hauteur(x, z) { const { pas, x0, z0, nx, nz, h } = T0, a = clamp((x - x0) / pas, 0, nx - 1.001), b = clamp((z - z0) / pas, 0, nz - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * nx + i; return (h[q] * (1 - u) + h[q + 1] * u) * (1 - v) + (h[q + nx] * (1 - u) + h[q + nx + 1] * u) * v; }
const placeOrage = (o, t) => ({ x: milieu(o.z, E) + o.s + 40 * Math.sin(t * 0.13 + o.z), z: o.z, r: o.r });
/* hauteur idéale pendant l'approche */
const pente = z => clamp(R.sol + 6 + (R.L + 120 - z) * 0.125, R.sol, 340);
/* le point à viser : le milieu de la vallée, décalé pour éviter un orage. Sert aux conseils de la tour */
function viseVallee() { const z = P.z + 600; let x = milieu(z, E); for (const o of E.orages) if (o.z > P.z - 200 && o.z - P.z < 1000) x = milieu(z, E) - Math.sign(o.s) * 260; return plie(Math.atan2(x - P.x, z - P.z) - P.h); }
