/* RÈGLES de La Courte Échelle. Aucune dépendance à l'affichage.
   Un tour : on pioche une carte, on lance le dé, on avance un nain d'exactement ce nombre, toujours vers la mine. Une carte jouable, avant ou après le dé.
   Une seule punition partout : retour au dernier abri (glace, bousculade, trappe, boule de neige, avalanche).
   État e : t = nains par case ; glace, corde, roc, ronce = cases ; rocJ = qui a posé chaque rocher ; piege = [{k, j}] trappes secrètes ; ech, gal = raccourcis ouverts ;
   garde = nains sous lanterne ; m = mains ; p = pioche ; d = défausse ; j = joueur ; de = résultat (0 = pas lancé) ; joue = carte jouée ; reste = nains à bouger ; mu = nains déjà bougés. */
const NB = 3, MAIN = 5, DEPART = 3;
// [nom, type, suite vers la mine]. Types : camp, sente, tronc, marais, palier, roche, mine. L'ordre compte : la première case qui mène à une autre sert de chemin de repli.
const PLAN = [
  ['camp', 'camp', 's1 m1'], ['s1', 'sente', 's2'], ['s2', 'sente', 's3 m2'], ['s3', 'sente', 's4'], ['s4', 'sente', 's5'], ['s5', 'sente', 's6 m5'], ['s6', 'sente', 's7'], ['s7', 'sente', 's8'], ['s8', 'sente', 's9'], ['s9', 'sente', 'p1'],
  ['m1', 'sente', 'm2'], ['m2', 'sente', 'm3'], ['m3', 'sente', 'm4'], ['m4', 'sente', 't1 m5'], ['m5', 'sente', 'm6'], ['m6', 'sente', 'm7'], ['m7', 'sente', 's9'], ['p1', 'tronc', 'n8'], ['t1', 'tronc', 't2'], ['t2', 'tronc', 'n4'],
  ['n8', 'sente', 'n7 e1'], ['n7', 'palier', 'n6 e1'], ['n6', 'sente', 'n5'], ['n5', 'sente', 'n4'], ['n4', 'sente', 'g n3'], ['n3', 'sente', 'g n2'], ['n2', 'sente', 'n1 x1'], ['n1', 'sente', 'w1'], ['w1', 'sente', 'w2'], ['w2', 'sente', 'w3'], ['w3', 'sente', 'w4'], ['w4', 'sente', 'f'], ['x1', 'sente', 'x2'], ['x2', 'sente', 'x3'], ['x3', 'sente', 'f'], ['g', 'palier', 'h1 g1'], ['h1', 'marais', 'h2'], ['h2', 'marais', 'h3'], ['h3', 'sente', 'f'], ['g1', 'sente', 'g2'], ['g2', 'sente', 'g3'], ['g3', 'sente', 'g4'], ['g4', 'sente', 'q2'], ['e1', 'marais', 'e2'], ['e2', 'marais', 'e3'], ['e3', 'sente', 'e4'], ['e4', 'sente', 'q3'], ['f', 'palier', 'q1'],
  ['q1', 'sente', 'a1'], ['q2', 'sente', 'a3'], ['q3', 'sente', 'v'], ['a1', 'roche', 'a2'], ['a2', 'roche', 'a3'], ['a3', 'roche', 'a4'], ['a4', 'roche', 'a5'], ['a5', 'roche', 'a6'], ['a6', 'roche', 'a7'], ['a7', 'roche', 'v'], ['v', 'palier', 'r1'], ['r1', 'roche', 'b1'],
  ['b1', 'roche', 'b2'], ['b2', 'roche', 'b3'], ['b3', 'roche', 'b4'], ['b4', 'roche', 'b5'], ['b5', 'roche', 'b6'], ['b6', 'roche', 'b7'], ['b7', 'roche', 'b8'], ['b8', 'roche', 'k'], ['k', 'palier', 'r2'], ['r2', 'roche', 'c1'], ['c1', 'roche', 'c2'], ['c2', 'roche', 'c3'], ['c3', 'roche', 'c4'], ['c4', 'roche', 'c5'], ['c5', 'roche', 'c6'], ['c6', 'roche', 'c7'], ['c7', 'roche', 'c8'], ['c8', 'roche', 'mine'], ['mine', 'mine', '']];
const ID = Object.fromEntries(PLAN.map((c, i) => [c[0], i])), ids = s => s ? s.split(' ').map(n => ID[n]) : [];
const CASES = PLAN.map(([nom, type, suite], i) => ({ i, nom, type, suite: ids(suite), sur: ['camp', 'palier', 'mine'].includes(type), mont: i >= ID.a1 }));
const NC = CASES.length, MINE = ID.mine;
// Raccourcis : échelles puis ponts, et galeries. Chacun compte un seul pas.
const SITES = ['a3 b6', 'a4 b5', 'a5 b4', 'a7 b2', 'b5 c6', 'b6 c5', 'b7 c4', 'b8 c3', 'm1 n1', 'm2 n2', 'm6 n6', 'n7 e3'].map(ids), NE = 8, GAL = ['w2 a2', 'g2 b4'].map(ids);
const TOT = NC + SITES.length, estEch = s => s < NE;
const PEUT_GELER = 'a2 a3 a4 a5 a6 a7 b1 b2 b3 b4 b5 b6 b7 b8 c1 c2 c3 c4 c5 c6 c7 c8'.split(' ').map(n => ID[n]);
const TERRASSES = ['a1 a2 a3 a4 a5 a6 a7', 'b1 b2 b3 b4 b5 b6 b7 b8', 'c1 c2 c3 c4 c5 c6 c7 c8'].map(ids);
const AVANT = Array(TOT).fill(-1); CASES.forEach(c => c.suite.forEach(s => { if (AVANT[s] < 0) AVANT[s] = c.i; })); SITES.forEach(([a], n) => { AVANT[NC + n] = a; }); // les cases sont rangées pour que le repli recule toujours
const estSur = k => k < NC && CASES[k].sur, REPLI = k => { do k = AVANT[k]; while (!estSur(k)); return k; }, enMontagne = k => k < NC ? CASES[k].mont : k - NC < NE;
const CARTES = {
  echelle: ['Échelle', 'Raccourci d\'un pas entre deux terrasses, sur un fanion jaune.', 6, 'pas', 'Montée sans notice. Il reste trois vis.'], pont: ['Pont', 'Raccourci d\'un pas au-dessus de l\'eau ou du marais, sur un fanion bleu.', 4, 'pas', 'Poids maximal, deux nains à jeun.'],
  corde: ['Corde', 'Cette case gelée ne glisse plus.', 3, 'pas', 'Pour grimper. Pour le linge aussi.'], galerie: ['Galerie', 'Raccourci d\'un pas entre deux grottes.', 2, 'pas', 'Creusée par erreur, en cherchant la cave.'],
  rocher: ['Rocher', 'Bouche une case vide jusqu\'à ton prochain tour.', 5, 'coup', 'Il était là avant toi. Enfin, presque.'], ronces: ['Ronces', 'Le prochain nain qui passe sur cette case s\'arrête net.', 3, 'coup', 'Épilation gratuite.'],
  trappe: ['Trappe', 'Posée en secret. Le prochain nain qui s\'y arrête retourne au dernier abri.', 3, 'coup', 'Attention à la marche.'],
  neige: ['Boule de neige', 'Renvoie un nain adverse au dernier abri.', 3, 'coup', 'Avec un caillou dedans, c\'est de la triche. Il y en a un.'], pied: ['Pied-de-biche', 'Démonte un raccourci ou un obstacle.', 4, 'coup', 'Aucun pied ni aucune biche maltraités.'],
  passe: ['Passe-passe', 'Échange un de tes nains avec un adverse, tous deux en forêt ou tous deux en montagne.', 2, 'coup', 'Rien dans les mains, tout dans la barbe.'], avalanche: ['Avalanche', 'Les nains d\'une terrasse retournent au dernier abri, les tiens aussi.', 1, 'coup', 'Qui a éternué ?!'],
  elan: ['Élan', 'Ajoute 2 à ton dé.', 5, 'aide', 'Il a cru voir une taverne.'], relance: ['Relance', 'Lance le dé une deuxième fois.', 3, 'aide', 'Le premier ne comptait pas.'], pipe: ['Dé pipé', 'Choisis toi-même le chiffre du dé.', 2, 'aide', 'Un dé parfaitement honnête, juré.'],
  deux: ['Deux par deux', 'Avance deux nains du même résultat.', 2, 'aide', 'Le premier sait où il va. L\'autre suit la bière.'], lanterne: ['Lanterne', 'Un de tes nains est intouchable jusqu\'à ton prochain tour.', 3, 'aide', 'Lumière allumée, bagarre interdite.'],
};
const clanDe = i => i < NB ? 0 : 1, autre = j => 1 - j, lanceDe = () => 1 + (Math.random() * 6 | 0);
const melanger = (a, h = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const k = h() * (i + 1) | 0;[a[i], a[k]] = [a[k], a[i]]; } return a; };
function nouvellePartie(premier) {
  const p = melanger(Object.entries(CARTES).flatMap(([k, c]) => Array(c[2]).fill(k))); let glace; do glace = melanger(PEUT_GELER.slice()).slice(0, 6).sort((a, b) => a - b); while (glace.some((g, i) => glace[i + 1] - g === 1) || TERRASSES.some(T => !T.some(k => glace.includes(k))));
  const e = { t: Array.from({ length: TOT }, (_, i) => i ? [] : [0, 3, 1, 4, 2, 5]), glace, corde: [], roc: [], rocJ: {}, ronce: [], piege: [], ech: [], gal: [], garde: [], m: [p.splice(0, DEPART), p.splice(0, DEPART)], p, d: [], j: premier, de: 0, joue: 0, reste: 1, mu: [], pioche: null };
  return piocher(e);
}
function piocher(e) { e.pioche = null; if (e.m[e.j].length >= MAIN) return e; if (!e.p.length) { e.p = melanger(e.d.slice()); e.d = []; } if (e.p.length) { e.pioche = e.p[e.p.length - 1]; e.p = e.p.slice(0, -1); e.m[e.j] = [...e.m[e.j], e.pioche]; } return e; }
const copier = e => ({ ...e, t: e.t.map(x => x.slice()), corde: e.corde.slice(), roc: e.roc.slice(), rocJ: { ...e.rocJ }, ronce: e.ronce.slice(), piege: e.piege.slice(), ech: e.ech.slice(), gal: e.gal.slice(), garde: e.garde.slice(), m: [e.m[0].slice(), e.m[1].slice()], mu: e.mu.slice() });
const caseDe = (e, id) => { for (let k = 0; k < TOT; k++) if (e.t[k].includes(id)) return k; };
const chez = (e, k, j) => { let n = 0; for (const i of e.t[k]) if (clanDe(i) === j) n++; return n; };
const glisse = (e, k) => k < NC && e.glace.includes(k) && !e.corde.includes(k);
const freine = (e, k) => k < NC && (CASES[k].type === 'marais' || e.ronce.includes(k));
const arrivees = (e, j) => chez(e, MINE, j), gagnant = e => arrivees(e, e.j) === NB ? e.j : arrivees(e, autre(e.j)) === NB ? autre(e.j) : -1;
/* Où mène une case, en un pas : [case, passage emprunté, courte échelle]. Un copain au pied d'un fanion jaune vaut une échelle. */
function suivantes(e, k, copain) { const L = CASES[k].suite.map(v => [v, -1, 0]); SITES.forEach(([a, b], s) => { if (a !== k) return; if (e.ech.includes(s)) L.push([b, NC + s, 0]); else if (copain && estEch(s)) L.push([b, NC + s, 1]); }); for (const s of e.gal) if (GAL[s][0] === k) L.push([GAL[s][1], -1, 0]); return L; }
/* Cases où un nain arrive en n pas exactement. Marais et ronces l'arrêtent avant, la mine aussi : pas besoin du compte juste. */
function trajets(e, id, n = e.de) {
  const j = clanDe(id), k0 = caseDe(e, id); if (k0 === MINE || !n || e.mu.includes(id)) return []; let L = { [k0]: { c: [k0], hisse: false } }; const R = {};
  for (let s = 1; s <= n; s++) { const N = {}; for (const q in L) { const k = +q, o = L[q]; for (const [v, via, h] of suivantes(e, k, e.t[k].some(i => i !== id && clanDe(i) === j))) { if (e.roc.includes(v)) continue; const x = { c: via < 0 ? [...o.c, v] : [...o.c, via, v], hisse: o.hisse || !!h, pas: s }, D = s === n || v === MINE || freine(e, v) ? R : N; if (!D[v] || (D[v].hisse && !x.hisse)) D[v] = x; } } L = N; }
  const S = []; for (const q in R) { const k = +q, A = estSur(k) ? [] : e.t[k].filter(i => clanDe(i) !== j); if (A.length < 2 && !(A.length && e.garde.includes(A[0]))) S.push({ type: 'bouge', id, ...R[q], a: k, pousse: A.length ? A[0] : -1, glisse: glisse(e, k) }); }
  return S;
}
const posable = (e, k) => !estSur(k) && !CASES[k].type !== 'marais' && !e.roc.includes(k) && !e.ronce.includes(k) && !e.t[k].length;
const touchable = (e, i) => { const k = caseDe(e, i); return !estSur(k) && !e.garde.includes(i); };
function actions(e, kinds) { // ce qu'on peut faire des cartes en main
  const L = [], vu = {}, j = e.j; if (e.joue) return L; const tous = [0, 1, 2, 3, 4, 5], bouge = e.mu.length > 0;
  e.m[j].forEach((carte, n) => { if (vu[carte] || (kinds && !kinds.includes(carte))) return; vu[carte] = 1; const plus = (a, o) => L.push({ type: 'carte', carte, n, a, id: -1, ...o });
    if (carte === 'echelle' || carte === 'pont') SITES.forEach((_, s) => { if (estEch(s) === (carte === 'echelle') && !e.ech.includes(s)) plus(NC + s); });
    else if (carte === 'galerie') GAL.forEach(([a, b], s) => { if (!e.gal.includes(s)) plus(a, { b, s }); });
    else if (carte === 'corde') { for (const k of e.glace) if (!e.corde.includes(k)) plus(k); }
    else if (carte === 'rocher' || carte === 'ronces' || carte === 'trappe') { for (let k = 1; k < MINE; k++) if (posable(e, k) && !(carte === 'trappe' && e.piege.some(q => q.k === k && q.j === j))) plus(k); }
    else if (carte === 'neige') { for (const i of tous) if (clanDe(i) !== j && touchable(e, i)) plus(caseDe(e, i), { id: i }); }
    else if (carte === 'pied') { for (const s of e.ech) plus(NC + s, { quoi: estEch(s) ? 'echelle' : 'pont' }); for (const k of e.roc) plus(k, { quoi: 'rocher' }); for (const k of e.ronce) plus(k, { quoi: 'ronces' }); for (const s of e.gal) plus(GAL[s][0], { quoi: 'galerie', s, b: GAL[s][1] }); }
    else if (carte === 'passe') { for (const i of tous) if (clanDe(i) === j && touchable(e, i)) for (const q of tous) if (clanDe(q) !== j && touchable(e, q) && enMontagne(caseDe(e, i)) === enMontagne(caseDe(e, q))) plus(caseDe(e, q), { id: q, moi: i }); }
    else if (carte === 'avalanche') TERRASSES.forEach((T, s) => { if (T.some(k => !estSur(k) && e.t[k].some(i => !e.garde.includes(i)))) plus(T[2], { s }); });
    else if (carte === 'elan' || carte === 'deux') { if (!bouge) plus(-1); }
    else if (carte === 'relance') { if (e.de && !bouge) plus(-1); }
    else if (carte === 'pipe') { if (!bouge) for (let v = 1; v <= 6; v++) plus(-1, { v }); }
    else if (carte === 'lanterne') { for (const i of tous) if (clanDe(i) === j && caseDe(e, i) !== MINE && !estSur(caseDe(e, i))) plus(caseDe(e, i), { id: i }); } });
  return L;
}
function mettre(e, id, a) { const k = caseDe(e, id); e.t[k].splice(e.t[k].indexOf(id), 1); e.t[a].push(id); }
function tomber(e, id, E, raison) { const k = caseDe(e, id), r = REPLI(k); mettre(e, id, r); E.push({ id, c: [k, r], raison }); }
function arriver(e, id, E) {
  const k = caseDe(e, id), q = e.piege.findIndex(p => p.k === k); if (k < NC && e.ronce.includes(k)) { e.ronce = e.ronce.filter(x => x !== k); e.d = [...e.d, 'ronces']; E.push({ nettoie: k }); }
  if (q >= 0 && !e.garde.includes(id)) { e.piege.splice(q, 1); e.d = [...e.d, 'trappe']; E.push({ piege: k }); return tomber(e, id, E, 'trappe'); } if (glisse(e, k)) tomber(e, id, E, 'glace');
}
/* Joue un coup : { type: 'de', v }, un déplacement ou une carte. Rend l'état et les étapes à montrer. */
function jouerCoup(e0, c) {
  const e = copier(e0), E = [], j = e.j;
  if (c.type === 'de') { e.de = c.v + (e.elan || 0); E.push({ de: c.v }); return { e, E }; }
  if (c.type === 'bouge') { e.reste--; e.mu.push(c.id); mettre(e, c.id, c.a); E.push({ id: c.id, c: c.c, raison: 'marche', hisse: c.hisse }); if (c.pousse >= 0) tomber(e, c.pousse, E, 'pousse'); arriver(e, c.id, E); return { e, E }; }
  e.joue = 1; e.m[j].splice(c.n, 1); const k = c.a, sort = ['echelle', 'pont', 'corde', 'galerie', 'rocher', 'ronces', 'trappe'].includes(c.carte); if (!sort) e.d = [...e.d, c.carte]; // une pièce posée quitte la pioche tant qu'elle est sur le plateau
  switch (c.carte) {
    case 'echelle': case 'pont': e.ech.push(k - NC); E.push({ pose: k, quoi: 'echelle' }); break;
    case 'galerie': e.gal.push(c.s); E.push({ pose: k, quoi: 'galerie', s: c.s }); break; case 'corde': e.corde.push(k); E.push({ pose: k, quoi: 'corde' }); break;
    case 'rocher': e.roc.push(k); e.rocJ[k] = j; E.push({ pose: k, quoi: 'rocher' }); break; case 'ronces': e.ronce.push(k); E.push({ pose: k, quoi: 'ronces' }); break;
    case 'trappe': e.piege.push({ k, j }); E.push({ pose: k, quoi: 'trappe', j }); break;
    case 'neige': E.push({ boule: c.id }); tomber(e, c.id, E, 'pousse'); break;
    case 'pied': E.push({ retire: k, quoi: c.quoi, s: c.s }); if (c.quoi === 'rocher') e.roc = e.roc.filter(x => x !== k); else if (c.quoi === 'ronces') e.ronce = e.ronce.filter(x => x !== k); else if (c.quoi === 'galerie') e.gal = e.gal.filter(x => x !== c.s); else { e.ech = e.ech.filter(x => x !== k - NC); for (const i of e.t[k].slice()) tomber(e, i, E, 'chute'); } e.d = [...e.d, c.quoi]; break;
    case 'passe': { const a = caseDe(e, c.moi), b = caseDe(e, c.id); mettre(e, c.moi, b); mettre(e, c.id, a); E.push({ echange: [c.moi, c.id], de: undefined }); break; }
    case 'avalanche': E.push({ avalanche: c.s }); for (const q of TERRASSES[c.s]) if (!estSur(q)) for (const i of e.t[q].slice()) if (!e.garde.includes(i)) tomber(e, i, E, 'avalanche'); break;
    case 'elan': e.elan = 2; if (e.de) e.de += 2; break; case 'relance': e.de = c.v + (e.elan || 0); E.push({ de: c.v }); break; case 'pipe': e.de = c.v; E.push({ de: c.v, pose: undefined, pipe: 1 }); break;
    case 'deux': e.reste = 2; break; case 'lanterne': e.garde.push(c.id); E.push({ garde: c.id }); break;
  }
  return { e, E };
}
function finTour(e0) { const e = copier(e0); e.j = autre(e.j); e.garde = e.garde.filter(i => clanDe(i) !== e.j); e.de = e.joue = e.elan = 0; e.reste = 1; e.mu = []; for (const k of e.roc) if (e.rocJ[k] === e.j) e.d = [...e.d, 'rocher']; e.roc = e.roc.filter(k => e.rocJ[k] !== e.j); return piocher(e); }

/* ---------- bots ---------- */
function reste(e) { const D = Array(NC).fill(-1); D[MINE] = 0; const f = k => { if (D[k] >= 0) return D[k]; let m = 99; for (const [v] of suivantes(e, k, false)) m = Math.min(m, f(v) + 1 + (e.roc.includes(v) ? 2 : freine(e, v) ? 1.6 : 0)); return D[k] = m; }; for (let k = 0; k < NC; k++) f(k); return D; }
function note(e, j) {
  const g = gagnant(e); if (g >= 0) return g === j ? 500 : -500; const D = reste(e); let v = 0;
  for (let k = 0; k < NC; k++) for (const id of e.t[k]) { const c = clanDe(id); let p = -D[k] - (k === MINE ? 0 : 3); if (!estSur(k) && !e.garde.includes(id)) p -= (D[REPLI(k)] - D[k]) * (chez(e, k, c) > 1 ? 0.06 : 0.20); if (chez(e, k, c) > 1 && SITES.some(([a], s) => a === k && estEch(s) && !e.ech.includes(s))) p += 0.8; v += c === j ? p : -p; }
  for (const q of e.piege) v += (q.j === j ? 1 : -1) * 1.1; return v + e.m[j].length * 0.9;
}
const sansSecret = (e, j) => { const x = copier(e); x.piege = x.piege.filter(q => q.j === j); return x; };
function choisirBot(e0, niveau) { // appelé après le dé ; rend la suite de coups
  const j = e0.j, e = sansSecret(e0, j), flou = [9, 3.6, 0.05][niveau], L = [], ajoute = (s, x) => L.push({ s, e: x, v: note(x, j) + Math.random() * flou });
  const bouges = x => { const R = []; for (let i = j * NB; i < (j + 1) * NB; i++) for (const c of trajets(x, i)) R.push(c); return R; }, AV = ['echelle', 'pont', 'galerie', 'corde', 'neige', 'pied', 'passe', 'avalanche', 'elan', 'pipe', 'deux'], AP = Object.keys(CARTES).filter(k => !['elan', 'pipe', 'deux', 'relance'].includes(k));
  const B = bouges(e).map(b => { const x = jouerCoup(e, b).e; return { b, x, v: note(x, j) }; }).sort((a, b) => b.v - a.v); for (const o of B) ajoute([o.b], o.x); if (!B.length) ajoute([], e);
  if (niveau || Math.random() < 0.6) { for (const o of (B.length ? B.slice(0, 5) : [{ x: e }])) if (gagnant(o.x) < 0) for (const a of actions(o.x, AP)) ajoute(o.b ? [o.b, a] : [a], jouerCoup(o.x, a).e);
    for (const a of actions(e, AV)) { const x = jouerCoup(e, a).e; if (a.carte === 'deux') { for (const o of bouges(x)) { const y = jouerCoup(x, o).e; let b = null; for (const q of bouges(y)) { const z = jouerCoup(y, q).e, v = note(z, j); if (!b || v > b.v) b = { q, z, v }; } if (b) ajoute([a, o, b.q], b.z); } } else for (const b of bouges(x)) ajoute([a, b], jouerCoup(x, b).e); }
    const rel = actions(e, ['relance'])[0]; if (rel && B.length) { let s = 0; for (let v = 1; v <= 6; v++) { const x = jouerCoup(e, { ...rel, v }).e; s += Math.max(...bouges(x).map(b => note(jouerCoup(x, b).e, j)), -99); } L.push({ s: [rel], e, v: s / 6 + Math.random() * flou, rel: 1 }); } }
  L.sort((a, b) => b.v - a.v); if (niveau < 2) return L[0].s;
  let b = null; for (const o of L.slice(0, 8)) { if (gagnant(o.e) >= 0 || o.rel) o.w = o.v; else { let s = 0; const y = finTour(o.e); for (let v = 1; v <= 6; v++) { y.de = v; let q = note(y, j); for (let i = y.j * NB; i < (y.j + 1) * NB; i++) for (const c of trajets(y, i)) q = Math.min(q, note(jouerCoup(y, c).e, j)); s += q; } o.w = s / 6 * 0.7 + o.v * 0.3 + 1; } if (!b || o.w > b.w) b = o; } return b.s;
}
