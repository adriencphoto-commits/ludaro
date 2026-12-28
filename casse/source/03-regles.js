
/* ============================================================
   RÈGLES : tous les réglages du jeu sont ici. Mètres et secondes.
   Trois salles de 6 m en enfilade : 0 réserve, 1 galerie, 2 rotonde. On monte, on vole, on redescend.
   Chaque salle a son repère : x à droite, z vers le nord (salle suivante), centre au milieu.
   Le garde tourne dans le couloir qui fait le tour. « u » est sa place, de 0 (sud) à 8 :
   portes ouest 1, 2, 3, nord 4, portes est 5, 6, 7. La porte est de la salle i est à 7 - i.
   ============================================================ */
const R = {
  duree: 300, bonus: 45, sursis: 80, accroupi: 1.05, vitesseCouic: 1.4, pasStick: 1.55,
  premiere: 55, ronde: [52, 78], rondeFuite: [17, 24], vRonde: 0.2, vEnquete: 0.36, vFuite: 0.5, vAppel: 0.5, mini: 5, secoue: 2.6, ecoute: 3.2, allo: 3, coupOeil: [3.2, 4.6], arret: 1.4, pasGarde: 1.1, cone: 0.68, pres: 0.8, grace: 1.4,
  tete: 0.3, buste: 0.18, main: 0.08, desordre: 0.2, oubli: 0.004, faute: [0.12, 0.2, 0.28], appels: 3, retour: [12, 18],
  alarme: 24, tire: 0.08,
  tenue: 0.8, aiguille: 4.4, vertAiguille: 0.36, ecartFil: 0.12, arrache: 0.13,
  pic: 0.18, zone: 0.08, tenuePic: 0.5,
  aimant: 0.13, chauffe: 0.2, refroidit: 0.28, tours: 3
};
const V = (x, y, z) => new BABYLON.Vector3(x, y, z), TAU = Math.PI * 2, plie = a => Math.atan2(Math.sin(a), Math.cos(a));
const H = 3, HT = 3.1, ZP = 1.3, PASSAGE = 0.44, BORD = H - 0.1; // demi-largeur, hauteur, place des portes du garde, demi-largeur des passages, au-delà c'est un mur
const SALLES = ['La réserve', 'La galerie', 'La rotonde'];
const PORTES = [{ n: 'A', x: -1, z: ZP }, { n: 'B', x: 1, z: ZP }].map(p => ({ ...p, oeil: V(p.x * (H - 0.2), 1.6, p.z) })), uPorte = (s, p) => p ? 7 - s : 1 + s;
const SONNERIES = [0, 2.5, 4, 5.5], ecart = (a, b) => ((b - a) % 8 + 12) % 8 - 4; // téléphones du couloir, et chemin le plus court de a vers b
/* ce qui cache et ce qu'on contourne : [centre x, z, demi-largeur x, z, hauteur] */
const CACHES = [
  [[1.5, -0.95, 0.4, 0.4, 1.2], [-1.75, -1.6, 0.42, 0.32, 1.25], [-0.15, -1.95, 0.5, 0.3, 1.1]],
  [[1.4, -1.3, 0.36, 0.36, 1.25], [-1.0, 0.55, 0.3, 0.42, 1.15]],
  [[-1.6, -0.65, 0.2, 0.2, HT], [1.6, -0.65, 0.2, 0.2, HT], [0, 2.35, 0.34, 0.26, 0.95], [2.45, -1.9, 0.28, 0.42, 0.9], [-0.85, 2.4, 0.19, 0.19, 0.86]]
];
/* tour du garde dans chaque salle : deux arrêts, reliés aux portes par des lignes dégagées */
const TOURS = [[[0, 0.9], [0.1, -0.6]], [[0.1, 1.35], [0.2, -0.4]], [[0, 0.95], [0, -0.9]]], yFil = k => 0.24 - k * R.ecartFil;
/* le rideau de la galerie, en travers du coin */
const RID = { a: V(-2.96, 2.15, -1.6), b: V(-1.7, 2.15, -2.96), min: 0.12 }; RID.l = Math.hypot(RID.b.x - RID.a.x, RID.b.z - RID.a.z); RID.d = V((RID.b.x - RID.a.x) / RID.l, 0, (RID.b.z - RID.a.z) / RID.l);
const CROCHET = V(H - 0.04, 1.42, -2.15), SOCLE = { x: -2, z: -2.1, r: 0.36 }; // cadre vide de la galerie, socle vide de la rotonde
/* postes fixes : p sur le mur, a son orientation. surMur donne un point en repère du mur (x à droite, z vers le mur) */
const N0 = H - 0.01, OUEST = -Math.PI / 2, EST = Math.PI / 2, SUD = Math.PI;
const POSTES = { courant: { s: 0, p: V(-N0, 1.35, -0.2), a: OUEST }, cles: { s: 0, p: V(1.65, 1.28, N0), a: 0 }, coffre: { s: 1, p: V(1.03, 0.98, -1.3), a: EST }, crochet: { s: 1, p: V(0.72, 1.3, N0), a: 0 }, fils: { s: 1, p: V(0.88, 1.32, N0), a: 0 }, treuil1: { s: 1, p: V(-0.72, 1.2, -N0), a: SUD }, treuil2: { s: 2, p: V(-0.72, 1.2, -N0), a: SUD } };
const surMur = ({ p, a }, x, y, z) => V(p.x + x * Math.cos(a) + z * Math.sin(a), p.y + y, p.z - x * Math.sin(a) + z * Math.cos(a)), droite = a => V(Math.cos(a), 0, -Math.sin(a));
const TABLEAUX = [{ p: V(-N0, 1.5, -0.35), a: OUEST }, { p: V(-1.6, 1.5, N0), a: 0 }, { p: V(1.9, 1.5, N0), a: 0 }, { p: V(N0, 1.5, -0.6), a: EST }, { p: V(1.55, 1.5, -N0), a: SUD }];
/* boîtiers d'alarme, tous pareils : seul le téléphone sait lesquels sont armés */
const N1 = H - 0.02, ALARMES = [{ p: V(-N1, 0.6, 0.35), a: OUEST, h: 0 }, { p: V(N1, 0.6, -1.4), a: EST, h: 0 }, { p: V(-2.45, 1.85, N1), a: 0, h: 2 }, { p: V(2.6, 1.85, N1), a: 0, h: 2 }, { p: V(0.92, 1.85, -N1), a: SUD, h: 2 }, { p: V(2.4, 0.6, -N1), a: SUD, h: 0 }, { p: V(N1, 1.25, 0.35), a: EST, h: 1 }];
const CLES = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [-0.595 + (i % 4) * 0.085, i < 4 ? 0.13 : -0.08]); // place sur leur tableau, en repère du poste
/* le rayon de la rotonde et ses capteurs */
const N2 = H - 0.03, EMETTEUR = V(-H + 0.08, 1.35, 0.3), CAPTEURS = [V(-1.9, 1.9, N2), V(1.9, 1.9, N2), V(2.2, 2.1, -N2), V(1.2, 1.1, -N2), V(-N2, 1.05, -0.95), V(-1.9, 2.3, -N2)];
const OBJETS = [V(2.35, 0.9, -2.23), V(2.55, 0.9, -2.07), V(2.35, 0.9, -1.91), V(2.55, 0.9, -1.75), V(2.35, 0.9, -1.59)], PLATEAU = V(-0.85, 0.9, 2.38), BUTIN = V(0, 0.966, 2.395);
const COULEURS = ['rouge', 'jaune', 'bleu', 'vert'], TEINTES = ['#c8402f', '#e6ae35', '#2f74a8', '#3f9a5c'], SIGNES = ['rond', 'triangle', 'carré', 'croix', 'étoile'];
const ENIGMES = [
  ['Il garde la soupe pour plus tard.', 'Son nez a une balayette.'], ['Ses cheveux dorment sur une tête en bois.', 'Il a plus de boucles qu’un mouton.'], ['Il ne lit que d’un œil, et il paie moitié prix.', 'Sa lunette a perdu sa jumelle.'],
  ['On ne voit que lui au bal, et rien derrière lui.', 'Un lapin habite sur sa tête.'], ['Il ne pleure que d’un côté.', 'Il joue mal à cache-cache, il ne ferme qu’un œil.'], ['Il a l’air servi dans une assiette.', 'Il ne peut pas voir ses chaussures.']];

function melange(L) { L = L.slice(); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }
const tire = (a, b) => a + Math.random() * (b - a), des = n => Math.floor(Math.random() * n), serie = n => Array.from({ length: n }, (_, i) => i);
/* huit clés à quatre dents (0 absente, 1 courte, 2 longue), toutes différentes, dont des presque pareilles */
function trousseau() { const bon = [0, 0, 0, 0].map(() => des(3)), L = [bon]; let garde = 0; while (L.length < 8 && garde++ < 500) { const c = bon.slice(); for (let k = 0; k < (L.length < 5 ? 1 : 2); k++) c[des(4)] = des(3); if (!L.some(d => d.join() === c.join())) L.push(c); } const M = melange(L); return { cles: M, bonne: M.indexOf(bon) }; }
/* circuit de 3 sur 3 à remettre dans l'ordre : ouvertures nord 1, est 2, sud 4, ouest 8 */
const tourne4 = m => (m << 1 | m >> 3) & 15;
function circuit() { const a = des(3), T = Array(9).fill(0); let r = a; for (let c = 0; c < 3; c++) { let e = 8; const but = des(3); while (r !== but) { const d = Math.sign(but - r); T[r * 3 + c] = e | (d > 0 ? 4 : 1); e = d > 0 ? 1 : 4; r += d; } T[r * 3 + c] = e | 2; } const C = { a, b: r, t: T.map(m => { m = m || [3, 5][des(2)]; for (let k = des(4); k > 0; k--) m = tourne4(m); return m; }) }; return relie(C) ? circuit() : C; }
function relie(C) { let r = C.a, c = 0, e = 8; for (let n = 0; n < 10; n++) { const m = C.t[r * 3 + c]; if (!(m & e)) return false; const s = m & ~e; if (s === 2) { if (c === 2) return r === C.b; c++; e = 8; } else if (s === 1) { if (!r) return false; r--; e = 4; } else if (s === 4) { if (r === 2) return false; r++; e = 1; } else { if (!c) return false; c--; e = 2; } } return false; }
/* étapes : 0 courant, 1 trousseau, 2 alarmes, 3 coffre, 4 serrure, 5 miroir, 6 échange, 7 fuite */
const ETAPES = ['Le courant', 'Le trousseau', 'Les alarmes', 'Le coffre', 'La serrure', 'Le miroir', 'L’échange', 'La fuite'];
function nouvelleManche(phase) {
  const tab = melange([0, 1, 2, 3, 4, 5]).slice(0, 5), kg = melange([2, 3, 5, 7, 11, 13]).slice(0, 5), duo = melange(serie(5)), rec = melange(serie(6)).slice(0, 3);
  return { phase, etape: 0, salle: 0, k: 0, leviers: melange([0, 1, 2, 3]), prises: melange([0, 1, 2, 3]), detours: [0, 1, 2, 3].map(() => [Math.random(), Math.random()]), leves: [0, 0, 0, 0], ...trousseau(),
    alarmes: melange(serie(7)).slice(0, 3), deb: serie(7).map(() => 0), tab, plaques: melange([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 5), carnet: melange(serie(5)).slice(0, 3), mots: [des(2), des(2), des(2)], saisie: [],
    serrure: des(2) ? 'crochet' : 'fils', pins: serie(4).map(() => tire(0.4, 0.8)), signes: melange(serie(5)), fils: melange(serie(5)).slice(0, 2), coupes: [0, 0, 0, 0, 0],
    capteurs: rec, kg, cible: kg[duo[0]] + kg[duo[1]], plateau: [0, 0, 0, 0, 0], circuits: [circuit(), circuit()], relies: [0, 0], leveesG: [0, 0], rates: 0, fautes: 0, vus: 0, loin: 0, duree: 0, motif: '', n: Math.random() };
}
/* passages entre salles : vers le nord depuis la salle s, ou vers le sud */
const ouvertNord = s => s < 2 && (E.etape < 7 ? E.etape > (s ? 4 : 1) : false), ouvertSud = s => s > 0 && (E.etape < 7 || !!E.leveesG[s - 1]);
/* premier obstacle sur un trajet, en part de la longueur (9 : rien) */
function obstacle(a, b, s) {
  let m = 9; for (const [x, z, dx, dz, h] of CACHES[s]) {
    let t0 = 0, t1 = 1, ok = true;
    for (const [o, d, lo, hi] of [[a.x, b.x - a.x, x - dx, x + dx], [a.y, b.y - a.y, 0, h], [a.z, b.z - a.z, z - dz, z + dz]]) {
      if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) ok = false; continue; }
      let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    }
    if (ok && t0 < t1 && t1 < 0.999) m = Math.min(m, t0); // la tête dans le meuble ne compte pas
  }
  return m;
}
/* le regard de a vers b est-il arrêté par un meuble, ou par le rideau tiré à « r » ? */
function cache(a, b, r = 0, s = E.salle) {
  if (obstacle(a, b, s) < 9) return true; if (!r || s !== 1) return false;
  const dx = b.x - a.x, dz = b.z - a.z, D = dx * RID.d.z - dz * RID.d.x; if (Math.abs(D) < 1e-6) return false;
  const ex = RID.a.x - a.x, ez = RID.a.z - a.z, t = (ex * RID.d.z - ez * RID.d.x) / D, u = (ex * dz - ez * dx) / D; return t > 0 && t < 1 && u >= -0.05 && u <= r * RID.l && a.y + (b.y - a.y) * t < RID.a.y;
}
/* trajet du rayon : points, et capteur touché. Le miroir est un disque tenu en main */
function trajet(centre, normale) {
  const L = [EMETTEUR], jusque = (o, d) => { let t = 9; for (const [p, q, m] of [[o.x, d.x, H], [o.z, d.z, H]]) if (Math.abs(q) > 1e-6) t = Math.min(t, (Math.sign(q) * m - p) / q); if (d.y > 1e-6) t = Math.min(t, (HT - o.y) / d.y); if (d.y < -1e-6) t = Math.min(t, -o.y / d.y); const f = o.add(d.scale(t)), k = obstacle(o, f, 2); return k < 9 && k > 0 ? t * k : t; };
  const d = V(1, 0, 0), t = jusque(EMETTEUR, d); if (centre) { const c = B.Vector3.Dot(normale, d), k = c < -0.08 ? B.Vector3.Dot(centre.subtract(EMETTEUR), normale) / c : -1, p = EMETTEUR.add(d.scale(k)); if (k > 0.1 && k < t && B.Vector3.Distance(p, centre) < 0.17) {
    let r = d.subtract(normale.scale(2 * c)).normalize(), v = -1, m = R.aimant; CAPTEURS.forEach((q, i) => { const e = q.subtract(p).normalize(), a = Math.acos(clamp(B.Vector3.Dot(e, r), -1, 1)); if (a < m && obstacle(p, q, 2) === 9) { m = a; v = i; } }); L.push(p); L.push(v >= 0 ? CAPTEURS[v] : p.add(r.scale(jusque(p, r)))); return { L, v }; } }
  L.push(EMETTEUR.add(d.scale(t))); return { L, v: -1 };
}
