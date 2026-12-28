
/* ============================================================
   RÈGLES : tous les réglages du jeu sont ici. Mètres et secondes.
   L'avion part de z = 0 et va vers la piste, à z = L. x vers la droite.
   Le relief est calculé à partir de E.graine : le même sur les deux appareils.
   ============================================================ */
const R = {
  duree: 300, L: 13400, piste: 1800, large: 48, sol: 20, depart: 430,
  vMin: 42, vMax: 84, roulis: 0.52, tangage: 0.21, virage: 19.6, plane: 3,
  gelVite: 0.085, zoneGel: 650,
  choc: 0.22, foudre: 0.14, erreur: 0.06, rebond: 0.12, vPose: 68,
  portee: 0.14, tenueRadio: 1.6, justeRadio: 0.032,
  finale: 2700
};
const V = (x, y, z) => new BABYLON.Vector3(x, y, z), TAU = Math.PI * 2, plie = a => Math.atan2(Math.sin(a), Math.cos(a)), doux = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const tire = (a, b) => a + Math.random() * (b - a);
function melange(L) { L = L.slice(); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }

/* commandes de la panne : ce que le téléphone lit dans le manuel */
const COMMANDES = [{ n: 'levier rouge', v: 'Baisse le levier rouge' }, { n: 'tirette jaune', v: 'Tire la tirette jaune' }, { n: 'pompe verte', v: 'Pompe trois fois, à droite' }, { n: 'gros bouton', v: 'Appuie sur le gros bouton blanc' }];
/* douze voyants : une à trois gouttes, une flamme ou un éclair, avec ou sans cercle */
const VOYANTS = Array.from({ length: 12 }, (_, i) => ({ gouttes: i % 3 + 1, eclair: i % 6 > 2, cercle: i > 5 })), nomVoyant = i => `${VOYANTS[i].gouttes} goutte${VOYANTS[i].gouttes > 1 ? 's' : ''} et ${VOYANTS[i].eclair ? 'un éclair' : 'une flamme'}${VOYANTS[i].cercle ? ', dans un cercle' : ''}`;

/* gestes demandés par la patrouille : main gauche puis main droite, autour de la tête (x à droite, y en haut, z devant) */
const GESTES = [
  { n: 'Les deux bras en l’air', g: [-0.34, 0.3, 0.12], d: [0.34, 0.3, 0.12], ok: (g, d) => g.y > 0.12 && d.y > 0.12 && (g.x < -0.2 && d.x > 0.2 || g.y > 0.36 && d.y > 0.36) },
  { n: 'Les bras en croix', g: [-0.58, -0.14, 0.12], d: [0.58, -0.14, 0.12], ok: (g, d) => g.x < -0.36 && d.x > 0.36 && Math.abs(g.y + 0.17) < 0.29 && Math.abs(d.y + 0.17) < 0.29 },
  { n: 'Le bras gauche en l’air', g: [-0.26, 0.3, 0.12], d: [0.24, -0.46, 0.2], ok: (g, d) => g.y > 0.12 && d.y < -0.17 },
  { n: 'Le bras droit en l’air', g: [-0.24, -0.46, 0.2], d: [0.26, 0.3, 0.12], ok: (g, d) => d.y > 0.12 && g.y < -0.17 },
  { n: 'Les mains sur la tête', g: [-0.08, 0.15, 0], d: [0.08, 0.15, 0], ok: (g, d) => [g, d].every(m => Math.abs(m.x) < 0.24 && m.y > 0.05 && m.y < 0.34 && m.z < 0.24) },
  { n: 'Les mains en jumelles', g: [-0.06, -0.02, 0.1], d: [0.06, -0.02, 0.1], ok: (g, d) => [g, d].every(m => Math.abs(m.x) < 0.22 && Math.abs(m.y + 0.05) < 0.14 && m.z > 0 && m.z < 0.34) },
  { n: 'Les bras croisés sur la poitrine', g: [0.13, -0.3, 0.16], d: [-0.13, -0.3, 0.16], ok: (g, d) => g.x - d.x > 0.03 && [g, d].every(m => m.y < -0.12 && m.y > -0.66) }
];

const INS8 = [0, 1, 2, 3, 4, 5, 6, 7], auHasard = (L, s) => L[(s || 0) % L.length];
/* ---------- chaque vol est tiré au sort : lieu, heure, relief, météo, épreuves ---------- */
/* large : largeur de la vallée. vue : portée par beau temps. gel : altitude où la vitre givre. airs : colonnes d'air chaud */
const LIEUX = [
  { n: 'la vallée de Cocora', court: 'La Vallée de Cocora', regle: 'Un vol calme entre les palmiers géants, pour prendre la main.', villes: ['Salento', 'Filandia', 'Jardín'], arbre: 'palme', herbe: [[0.3, 0.53, 0.33], [0.55, 0.68, 0.35]], roche: [[0.36, 0.45, 0.38], [0.58, 0.6, 0.42]], neige: 980, eau: 14, strates: 0, arbres: 120, pins: ['#3d7a45', '#5b8f45'], haut: 1, large: 1, vue: 2200, gel: 900, airs: 0 },
  { n: 'le canyon du Chicamocha', court: 'Canyon du Chicamocha', regle: 'Le canyon est étroit. L’air chaud soulève l’avion ou le plaque au sol.', villes: ['Barichara', 'San Gil', 'Zapatoca'], arbre: 'cactus', herbe: [[0.76, 0.52, 0.31], [0.85, 0.67, 0.42]], roche: [[0.7, 0.36, 0.23], [0.85, 0.52, 0.31]], neige: 6000, eau: 16, strates: 1, arbres: 80, pins: ['#5f7a42', '#7c8a45'], haut: 0.92, large: 0.86, vue: 2300, gel: 1100, airs: 4 },
  { n: 'la forêt des nuages', court: 'La Forêt des nuages', regle: 'La brume cache tout. Le passager ne voit presque rien.', villes: ['Nuquí', 'Quibdó', 'Pizarro'], arbre: 'jungle', herbe: [[0.16, 0.38, 0.29], [0.28, 0.5, 0.32]], roche: [[0.17, 0.35, 0.3], [0.31, 0.47, 0.35]], neige: 6000, eau: 95, strates: 0, arbres: 210, pins: ['#1f5a3f', '#3a7a48'], haut: 1, large: 1, vue: 1150, gel: 900, airs: 0 },
  { n: 'la sierra du Cocuy', court: 'La Sierra du Cocuy', regle: 'Il gèle dès 640 mètres. Il faut passer bas, entre les cols.', villes: ['Güicán', 'Chita', 'El Espino'], arbre: 'frailejon', herbe: [[0.62, 0.66, 0.5], [0.86, 0.9, 0.9]], roche: [[0.36, 0.43, 0.56], [0.5, 0.56, 0.66]], neige: 210, eau: 26, strates: 0, arbres: 110, pins: ['#8f9a5c', '#b0ad6a'], haut: 1.1, large: 1, vue: 2300, gel: 640, airs: 0 }
];
/* une affiche par lieu et par heure : haut du ciel, milieu, horizon, brume, sombre, puis ombre, moyen et clair des nuages */
const AFFICHES = [
  { matin: '2f7f86 6fb3a6 f3dfa6 9cc0a4 1f4a50 7fa79f dfe3c4 fbf3d8', soir: '3f4a74 c9705a f6c26b a8695c 3a2f45 7c4f63 e08a62 fbd690', nuit: '0e1c3a 1f3f63 5f8f98 27465c 081120 1a2f4a 345873 86adb0' },
  { matin: '1f8a94 7cc3b4 f7e2ac e0a777 5a2c2a c99478 f0d5ac fff4d8', soir: '5a3560 d4543f f9b84c b4533f 3c1c2e 80394a e27347 ffd07a', nuit: '141a40 2d3a6b a06a72 4a3a55 0e0c20 2a2a4c 5a4f72 b79a9a' },
  { matin: '3f7f86 93bfb0 eceacb a3c4b2 15382f 7fa89c cfdfcf f8f6e2', soir: '35466a 97808a f5bb86 8d8584 1b2c33 5c5f74 c09690 f7d3a4', nuit: '0a1c30 14454f 5aa58c 1d4b4b 05120f 13333a 2c665f 8ec8ac' },
  { matin: '1d5fa0 6aaed2 fdf0cf bcd6dd 1c3f66 8fb4cf dfebec ffffff', soir: '35498c d98aa0 ffd79a b28fae 2a2f5c 7a6ea0 eaa5a5 ffe3bd', nuit: '0c1640 23407e 8fb2cc 3a5684 080d26 24386a 4f71a0 b5cfe0' }
];
const HEURES = [{ n: 'en journée', de: 'matin', a: 'soir' }, { n: 'à la tombée de la nuit', de: 'soir', a: 'nuit' }, { n: 'au petit matin', de: 'nuit', a: 'matin' }];
/* le mot laissé par le pilote sur le tableau de bord, et ce qu'on apprend à l'arrivée */
const HISTOIRES = [
  ['Parti chercher du pain.', 'Je reviens.', 'Le pilote faisait la queue à la boulangerie.'], ['J’ai le vertige.', 'Désolé.', 'Le pilote a pris le train. Il va mieux.'],
  ['Rendez-vous galant.', 'Ne touchez à rien.', 'Le pilote s’est fiancé pendant votre vol.'], ['J’ai oublié le gaz', 'à la maison.', 'La maison du pilote va bien, merci pour lui.'],
  ['Je n’ai jamais eu', 'mon brevet.', 'Le pilote était en fait le cuisinier.'], ['Mon chapeau s’est envolé.', 'Je vais le chercher.', 'On a retrouvé le chapeau. Pas le pilote.'],
  ['Pause déjeuner.', 'Retour à 14 h.', 'Il est 14 h. Le pilote est en retard.'], ['C’est mon dernier jour.', 'Bonne retraite à moi.', 'Le pilote prend sa retraite. Vous êtes embauchés.']
];
/* ce que chaque niveau ajoute : épreuves, orages, brouillards givrants, longueur du code, épreuves doublées d'une panne */
const NIVEAUX = [[2, 2, 1, 3, 0], [3, 3, 1, 3, 0], [3, 3, 1, 4, 1], [4, 3, 2, 4, 1], [4, 4, 1, 5, 2], [5, 4, 2, 5, 2]], parNiveau = (L, n) => L[Math.min(n, L.length) - 1], niveauDe = n => parNiveau(NIVEAUX, n), essence = n => Math.max(262, 312 - 8 * Math.max(0, n - 2));
/* postes de radio sur le cadran, signes de leur indicatif, gestes du moteur, largeur du verrou du train, tolérance des faisceaux */
const DUR = { postes: [3, 3, 4, 4, 5, 5], signes: [3, 3, 4, 4, 4, 5], moteur: [3, 3, 4, 4, 4, 4], train: [0.07, 0.06, 0.05, 0.05, 0.04, 0.04], roule: [1.2, 0.8, 0.5, 0.5, 0.5, 0.5], chauffe: [0.1, 0.24, 0.28, 0.33, 0.36, 0.38], travers: [0, 0, 0.024, 0.03, 0.036, 0.04], faisceau: [125, 110, 100, 92, 85, 80], porte: [0.32, 0.28, 0.25, 0.23, 0.21, 0.2] }, dur = k => parNiveau(DUR[k], E.niveau);
/* le cadran de la radio : plusieurs postes, un seul est la tour. Le dernier ne fait que de la musique */
function tirerPostes(niveau) { const n = parNiveau(DUR.postes, niveau), l = parNiveau(DUR.signes, niveau), vus = new Set(), P = Array.from({ length: n }, (_, i) => { let c; do c = Array.from({ length: l }, () => Math.random() < 0.5 ? 0 : 1); while (vus.has(c.join()) || new Set(c).size < 2); vus.add(c.join()); return { f: 0.09 + (i + 0.5) / n * 0.82 + tire(-0.02, 0.02), c }; }); const m = melange(P); m[n - 1].c = null; return { postes: P, poste: P.indexOf(m[0]), freq: m[0].f }; }
/* manche lâché, l'avion suit la vallée tout seul au premier vol, de moins en moins ensuite. Et chaque coup abîme un peu plus */
const aideVol = n => parNiveau([1, 0.75, 0.5, 0.4, 0.3, 0.22], n), dureteDe = n => Math.min(1.5, 1 + 0.08 * (n - 1));
let passe = { lieu: -1, heure: -1, ep: '', hist: -1 }; // pour ne pas retomber sur le vol précédent
/* étapes : 0 régler la radio, 1 en vol, 2 approche, 3 roule sur la piste */
function nouvelleManche(phase, niveau = 1) {
  const [nE, nO, nG, nC, nD] = niveauDe(niveau), L = R.L, autre = (n, a) => { let k; do k = Math.floor(Math.random() * n); while (k === a); return k; }, lieu = niveau === 1 ? 0 : autre(LIEUX.length, passe.lieu), heure = autre(HEURES.length, passe.heure), hist = autre(HISTOIRES.length, passe.hist);
  // épreuves : jamais deux fois de suite la même. Au milieu, le manche casse et la tour pilote
  let ep, essai = 0; do ep = [...melange(['panne', 'feu', 'porte', 'patrouille']), 'radio'].slice(0, nE); while (ep.join() === passe.ep && essai++ < 20); if (nE > 4) { const d = ep.pop(); ep.splice(1 + Math.floor(Math.random() * 3), 0, d); }
  const dbl = melange(ep.filter(t => /feu|porte|patrouille/.test(t))).slice(0, nD); ep.splice(1 + Math.floor(Math.random() * (nE - 1)), 0, 'guide');
  passe = { lieu, heure, hist, ep: ep.filter(t => t !== 'guide').join() }; const n1 = ep.length, places = Array.from({ length: nO }, (_, i) => 0.12 + (i + 0.5) / nO * 0.6), cote = Math.random() < 0.5 ? 1 : -1, codes = INS8.map(() => melange(GESTES.map((_, i) => i)).slice(0, nC)), insigne = Math.floor(Math.random() * 8), rad = tirerPostes(niveau);
  let z = 0.1 * L; const pasE = 0.44 * L / n1, suite = ep.map(t => { const o = { t, z: z + pasE * tire(0.15, 0.4), d: dbl.includes(t) ? 1 : 0 }; z += pasE; return o; });
  return {
    n: Math.floor(Math.random() * 1e9), phase, motif: '', etape: 0, duree: 0, niveau, lieu, heure, hist, ville: auHasard(LIEUX[lieu].villes, Math.floor(Math.random() * 99)), graine: Math.floor(Math.random() * 1e6),
    va: [Math.random() * TAU, Math.random() * TAU, Math.random() < 0.5 ? 1 : -1, tire(400, 540), tire(4700, 5700), tire(90, 160)], cols: melange([tire(0.3, 0.37), tire(0.5, 0.56), tire(0.65, 0.68)]).slice(0, lieu === 3 ? 3 : Math.random() < 0.4 ? 1 : 2).map(f => [L * f, tire(220, 320)]),
    orages: places.map((f, i) => ({ z: L * f + tire(-220, 220), s: (i % 2 ? -1 : 1) * cote * tire(215, 262), r: tire(225, 275) })), gels: melange([tire(0.24, 0.32), tire(0.46, 0.52), tire(0.62, 0.68)]).slice(0, nG).map(f => L * f),
    airs: Array.from({ length: LIEUX[lieu].airs }, (_, i) => ({ z: L * (0.15 + i * 0.145 + tire(0, 0.05)), x: tire(-150, 150), r: tire(230, 290), s: Math.random() < 0.5 ? 1 : -1 })), suite, balises: [], pris: 0,
    radio: 0, ...rad, huile: 0, vl: Math.random() < 0.5 ? 1 : -1, fosse: 0, panne: 0, nPanne: 0, sym: 0, kp: 0, k: 0, manuel: VOYANTS.map(() => melange([0, 1, 2, 3]).slice(0, parNiveau(DUR.moteur, niveau))), chocs: 0, foudres: 0, etoiles: 0,
    ep: '', nEp: 0, feux: melange([[-1, 0], [1, 0], [-1, 1], [1, 1], [-1, 2], [1, 2]]).slice(0, 3).map(([s, i]) => [s * (2 + i * 0.95), 0.35 + tire(-0.3, 0.3)]), codes, insigne, gestes: codes[insigne], train: 0, sens: Math.random() < 0.5 ? 1 : -1, ventre: 0
  };
}
/* l'ordre des gestes du moteur : celui du manuel, à l'envers si l'huile est dans le rouge */
const ordreMoteur = () => { const L = E.manuel[E.sym]; return E.huile ? L.slice().reverse() : L; };
/* rafales pendant l'épreuve de la porte : les deux appareils calculent les mêmes. Rend si ça souffle, et dans combien de temps ça change */
function vent(t, E) { let d = 0; for (let i = 0; i < 99; i++) { const c = Math.max(1.35, 2.35 - 0.16 * E.niveau) + hache(i, 5, E.graine) * 1.1; if (t < d + c) return { r: 0, dans: d + c - t }; d += c; const f = 1.2 + hache(i, 6, E.graine) * 0.7; if (t < d + f) return { r: 1, dans: d + f - t }; d += f; } return { r: 0, dans: 9 }; }

/* ---------- relief ---------- */
const hache = (x, z, g) => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(g | 0, 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function onde(x, z, g) { const i = Math.floor(x), j = Math.floor(z), a = doux(x - i), b = doux(z - j); return (hache(i, j, g) * (1 - a) + hache(i + 1, j, g) * a) * (1 - b) + (hache(i, j + 1, g) * (1 - a) + hache(i + 1, j + 1, g) * a) * b; }
/* milieu de la vallée */
function milieu(z, E) { const e = doux(z / 1500) * doux((R.L - 2500 - z) / 1700); return e * (E.va[3] * E.va[2] * Math.sin(z / E.va[4] * TAU + E.va[0]) + E.va[5] * Math.sin(z / 2900 * TAU + E.va[1])); }
function relief(x, z, E) {
  const g = E.graine, q = LIEUX[E.lieu], fin = doux((z - (R.L - 3300)) / 1100), d = Math.abs(x - milieu(z, E)), w = 500 * (q.large + (1 - q.large) * fin) + 700 * fin, m = doux((d - w * 0.72) / 430);
  let sol = R.sol + (1 - fin) * (35 + 70 * onde(x / 260, z / 260, g)); for (const [c, h] of E.cols) sol += h * Math.exp(-(((z - c) / 520) ** 2)) * (0.82 + 0.36 * onde(x / 170, z / 170, g + 5));
  if (m <= 0) return sol; let haut = 560 + 720 * onde(x / 640, z / 640, g + 1) + 210 * (1 - Math.abs(2 * onde(x / 190, z / 190, g + 2) - 1)) + 60 * onde(x / 75, z / 75, g + 3); haut = 560 + (haut - 560) * q.haut; if (q.strates) { const u = haut / 150, i = Math.floor(u); haut = (i + doux((u - i - 0.62) / 0.38)) * 150 + 40; } return sol + (Math.max(haut, sol + 100) - sol) * m;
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
/* trois projecteurs au sol, que seul le passager voit. La tour, qui tient les commandes, ne les a pas */
function poserBalises() { let c = Math.random() < 0.5 ? 1 : -1; return [0, 1, 2].map(i => { const z = P.z + 1150 + i * 820, o = E.orages.find(q => Math.abs(q.z - z) < 520); c = Math.random() < 0.75 ? -c : c; return [Math.round(milieu(z, E) + (o ? -Math.sign(o.s) * 170 : c * tire(90, 190))), Math.round(z)]; }); }
