/* RÈGLES de La Courte Échelle. Aucune dépendance à l'affichage.
   Un tour : on pioche (sauf main pleine, MAIN cartes), on joue une carte si on veut, on lance le dé (ou l'inverse pour les cartes APRES_DE, qui modifient le dé), on avance un nain d'exactement ce nombre, toujours vers la mine.
   Une seule punition partout : retour au dernier abri (glace, bousculade, trappe, boule de neige, avalanche).
   État e : t = nains par case ; glace, corde, roc, ronce = cases ; rocJ = qui a posé chaque rocher ; piege = [{k, j}] trappes secrètes ; ech, gal = raccourcis ouverts ;
   garde = nains sous lanterne ; m = mains ; p = pioches par clan ; d = défausse ; j = joueur ; de = résultat (0 = pas lancé) ; joue = carte jouée ; reste = nains à bouger ; mu = nains déjà bougés. */
const NB = 3, MAIN = 5, DEPART = 3;
// [nom, type, suite vers la mine]. Types : camp, sente, tronc, marais, palier, roche, mine. L'ordre compte : la première case qui mène à une autre sert de chemin de repli.
const PLAN = [
  ['camp', 'camp', 's1 s5 s7'], ['m1', 'sente', 'm2'], ['m2', 'sente', 'm3'], ['m3', 'sente', 'm4'], ['m4', 'sente', 'mj'], ['mj', 'sente', 'o1 u1'], ['u1', 'tronc', 'u2'], ['u2', 'tronc', 'u3'],
  ['u3', 'tronc', 'nc'], ['o1', 'sente', 'o2'], ['o2', 'sente', 'o3'], ['o3', 'sente', 'o4'], ['o4', 'sente', 'o5'], ['o5', 'sente', 'sb'], ['s1', 'sente', 's2'], ['s2', 'sente', 's3 m3'],
  ['s3', 'sente', 's4'], ['s4', 'sente', 'm1'], ['s5', 'sente', 's6'], ['s6', 'sente', 's12'], ['s12', 'sente', 's13'], ['s13', 'sente', 'mj'], ['s7', 'sente', 's9'], ['s9', 'sente', 's11 o3'],
  ['s11', 'sente', 'sb'], ['sb', 'sente', 't1'], ['t1', 'tronc', 't2'], ['t2', 'tronc', 'nd'], ['nd', 'sente', 'd1 x1'], ['x1', 'marais', 'x2'], ['x2', 'marais', 'x3'], ['x3', 'marais', 'x4'],
  ['x4', 'marais', 'x5'], ['x5', 'marais', 'v'], ['d1', 'sente', 'cab'], ['cab', 'palier', 'e1'], ['e1', 'sente', 'e2'], ['e2', 'sente', 'e3'], ['e3', 'sente', 'nc'], ['nc', 'sente', 'w1 g'],
  ['g', 'palier', 'h1 l1'], ['l1', 'sente', 'l2'], ['l2', 'sente', 'l3'], ['l3', 'sente', 'l4'], ['l4', 'sente', 'l5'], ['l5', 'sente', 'l6'], ['l6', 'sente', 'l7'], ['l7', 'sente', 'l8'],
  ['l8', 'sente', 'l9'], ['l9', 'sente', 'l10'], ['l10', 'sente', 'a3'], ['h1', 'marais', 'h2'], ['h2', 'marais', 'h3'], ['h3', 'sente', 'f'], ['w1', 'sente', 'w2'], ['w2', 'sente', 'w3'],
  ['w3', 'sente', 'w4'], ['w4', 'sente', 'w5'], ['w5', 'sente', 'w6'], ['w6', 'sente', 'w7'], ['w7', 'sente', 'f'], ['f', 'palier', 'a1'], ['a1', 'roche', 'a2'], ['a2', 'roche', 'a3'],
  ['a3', 'roche', 'a4'], ['a4', 'roche', 'a5'], ['a5', 'roche', 'a6'], ['a6', 'roche', 'a7'], ['a7', 'roche', 'a8'], ['a8', 'roche', 'v'], ['v', 'palier', 'b1'], ['b1', 'roche', 'b2'],
  ['b2', 'roche', 'b3'], ['b3', 'roche', 'b4'], ['b4', 'roche', 'b5'], ['b5', 'roche', 'b6'], ['b6', 'roche', 'b7'], ['b7', 'roche', 'b8'], ['b8', 'roche', 'b9'], ['b9', 'roche', 'b10'],
  ['b10', 'roche', 'k'], ['k', 'palier', 'q1'], ['q1', 'roche', 'q2'], ['q2', 'roche', 'q3'], ['q3', 'roche', 'q4'], ['q4', 'roche', 'q5'], ['q5', 'roche', 'q6'], ['q6', 'roche', 'q7'],
  ['q7', 'roche', 'q8'], ['q8', 'roche', 'q9'], ['q9', 'roche', 'q10'], ['q10', 'roche', 'p'], ['p', 'palier', 'r1'], ['r1', 'roche', 'r2'], ['r2', 'roche', 'r3'], ['r3', 'roche', 'r4'],
  ['r4', 'roche', 'r5'], ['r5', 'roche', 'r6'], ['r6', 'roche', 'r7'], ['r7', 'roche', 'r8'], ['r8', 'roche', 'r9'], ['r9', 'roche', 'mine'], ['mine', 'mine', '']];
const ID = Object.fromEntries(PLAN.map((c, i) => [c[0], i])), ids = s => s ? s.split(' ').map(n => ID[n]) : [];
const CASES = PLAN.map(([nom, type, suite], i) => ({ i, nom, type, suite: ids(suite), sur: ['camp', 'palier', 'mine'].includes(type), mont: /^([abqr]\d|[vkp]$|mine)/.test(nom) }));
const NC = CASES.length, MINE = ID.mine;
// Raccourcis : échelles puis ponts, et galeries. Chacun compte un seul pas. Pas d'échelle au-dessus d'une sortie de tunnel (a6, b7) : la grotte y débouche de plain-pied.
const SITES = ['a4 b6', 'a5 b5', 'a7 b3', 'b6 q7', 'b8 q5', 'b9 q4', 'b10 q3', 'q6 r7', 'q7 r6', 'q8 r5', 'q9 r4', 'q10 r3', 'm1 w5', 'm3 w2'].map(ids), NE = 12, GAL = ['l3 a6', 'a2 b7'].map(ids);
const TUNNELS = [['A', '#f0701a'], ['B', '#9447e0']]; // lettre et couleur de chaque paire de grottes
const TOT = NC + SITES.length, estEch = s => s < NE;
const PEUT_GELER = 'a2 a3 a4 a5 a6 a7 b2 b3 b4 b5 b6 b7 b8 b9 q2 q3 q4 q5 q6 q7 q8 q9 r2 r3 r4 r5 r6 r7 r8'.split(' ').map(n => ID[n]);
const TERRASSES = ['a1 a2 a3 a4 a5 a6 a7 a8', 'b1 b2 b3 b4 b5 b6 b7 b8 b9 b10', 'q1 q2 q3 q4 q5 q6 q7 q8 q9 q10', 'r1 r2 r3 r4 r5 r6 r7 r8 r9'].map(ids);
// Un étage va d'un bouclier au suivant, son numéro est peint sur celui du bas. 0 = forêt.
const etage = k => 1 + TERRASSES.findIndex(T => T.includes(k)), PIEDS = ['f', 'v', 'k', 'p'].map(n => ID[n]);
const AVANT = Array(TOT).fill(-1); CASES.forEach(c => c.suite.forEach(s => { if (AVANT[s] < 0) AVANT[s] = c.i; })); SITES.forEach(([a], n) => { AVANT[NC + n] = a; }); // les cases sont rangées pour que le repli recule toujours
AVANT[ID.a3] = ID.a2; // le sentier des grottes rejoint a3 : sans ça, on tomberait du premier étage jusqu'à la clairière
const estSur = k => k < NC && CASES[k].sur, REPLI = k => { do k = AVANT[k]; while (!estSur(k)); return k; }, enMontagne = k => k < NC ? CASES[k].mont : k - NC < NE;
const CARTES = {
  echelle: ['Échelle', 'Monte à l\'étage du dessus en un seul pas.', 4, 'pas', 'Montée sans notice. Il reste trois vis.'], pont: ['Pont', 'Passe au-dessus de la rivière en un seul pas.', 2, 'pas', 'Poids maximal, deux nains à jeun.'],
  corde: ['Corde', 'Cette case gelée ne glisse plus.', 1, 'pas', 'Pour grimper. Pour le linge aussi.'], galerie: ['Tunnel', 'Ouvre le tunnel A ou B. On entre en bas, on ressort plus haut, en un seul pas.', 1, 'pas', 'Creusée par erreur, en cherchant la cave.'],
  rocher: ['Rocher', 'Bouche une case vide jusqu\'à ton prochain tour.', 3, 'coup', 'Il était là avant toi. Enfin, presque.'], ronces: ['Ronces', 'Le prochain nain qui passe sur cette case s\'arrête net.', 2, 'coup', 'Épilation gratuite.'],
  trappe: ['Trappe', 'Posée en secret. Le prochain nain qui s\'y arrête retourne au dernier abri.', 3, 'coup', 'Attention à la marche.'],
  neige: ['Boule de neige', 'Renvoie un nain adverse au dernier abri.', 2, 'coup', 'Avec un caillou dedans, c\'est de la triche. Il y en a un.'], pied: ['Pied-de-biche', 'Démonte un raccourci ou un obstacle.', 2, 'coup', 'Aucun pied ni aucune biche maltraités.'],
  passe: ['Passe-passe', 'Échange un de tes nains avec un adverse du même étage, ou tous deux en forêt.', 2, 'coup', 'Rien dans les mains, tout dans la barbe.'], avalanche: ['Avalanche', 'Les nains d\'un étage retournent au dernier abri, les tiens aussi.', 1, 'coup', 'Qui a éternué ?!'],
  elan: ['Élan', 'Ajoute 2 à ton dé.', 5, 'bonus', 'Il a cru voir une taverne.'], relance: ['Relance', 'Après ton lancer, tu peux relancer une fois avant de bouger.', 3, 'bonus', 'Le premier ne comptait pas.'], pipe: ['Dé pipé', 'Choisis toi-même le chiffre du dé.', 2, 'aide', 'Un dé parfaitement honnête, juré.'],
  deux: ['Deux par deux', 'Avance deux nains du même nombre.', 4, 'aide', 'Le premier sait où il va. L\'autre suit la bière.'], lanterne: ['Lanterne', 'Un de tes nains est intouchable jusqu\'à ton prochain tour.', 2, 'aide', 'Lumière allumée, bagarre interdite.'],
  vol: ['Main leste', 'Vole une carte au hasard à un clan adverse.', 2, 'coup', 'Il cherche encore sa carte. Et sa montre.'], sieste: ['Ronflette', 'Un nain adverse dort pendant son prochain tour.', 2, 'coup', 'On l\'entend jusqu\'à la vallée.'],
  charge: ['Charge !', 'Ton nain bouscule tous les adversaires sur son passage.', 2, 'coup', 'Poussez-vous, il ne sait pas freiner.'], flair: ['Flair', 'Un de tes nains file au prochain abri, mais pas à la mine.', 4, 'pas', 'Il a senti le ragoût.'],
  cafe: ['Café serré', 'Rejoue un tour complet après celui-ci.', 3, 'aide', 'Il n\'a pas cligné des yeux depuis mardi.'], casque: ['Casque solide', 'Garde-la en main. Elle annule toute seule ton prochain retour à l\'abri.', 4, 'aide', 'Même pas mal. Bon, un peu.'],
  menage: ['Grand ménage', 'Jette toute ta main et repioche autant de cartes.', 2, 'aide', 'Il y avait un fromage derrière.'], double: ['Quitte ou double', 'Une chance sur deux de doubler ton dé. Sinon, personne ne bouge.', 3, 'bonus', 'Sa femme lui avait dit d\'arrêter.'],
};
// Les cartes dé sont à part : une par tour, après le lancer, en plus de la carte normale jouée avant.
const APRES_DE = ['elan', 'relance', 'double'];
const deDispo = e => !e.joueDe && e.m[e.j].some(k => APRES_DE.includes(k));
const clanDe = i => Math.floor(i / NB), autre = j => 1 - j, unDe = () => 1 + (Math.random() * 6 | 0), lanceDes = () => { const v = unDe(); return { v, des: [v] }; };
const melanger = (a, h = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const k = h() * (i + 1) | 0;[a[i], a[k]] = [a[k], a[i]]; } return a; };
// Même composition pour tous, ordre indépendant. Les quantités de CARTES
// restent les limites du matériel disponible simultanément sur le plateau.
const exemplaires = k => ['echelle', 'elan', 'deux', 'relance', 'rocher', 'cafe'].includes(k) ? 2 : 1;
const paquet = () => melanger(Object.keys(CARTES).flatMap(k => Array(exemplaires(k)).fill(k)));
function nouvellePartie(premier, nombre = 2) {
  const p = Array.from({ length: nombre }, paquet); let glace; do glace = melanger(PEUT_GELER.slice()).slice(0, 8).sort((a, b) => a - b); while (glace.some((g, i) => glace[i + 1] - g === 1) || TERRASSES.some(T => !T.some(k => glace.includes(k))));
  const e = { t: Array.from({ length: TOT }, (_, i) => i ? [] : Array.from({ length: nombre * NB }, (_, n) => n % nombre * NB + Math.floor(n / nombre))), glace, corde: [], roc: [], rocJ: {}, dodo: [], ronce: [], piege: [], ech: [], gal: [], garde: [], m: p.map(pile => pile.splice(0, DEPART)), p, d: [], j: premier, de: 0, joue: 0, reste: 1, mu: [], pioche: null };
  return piocher(e);
}
// peut-on encore aller de k à a ?
const APRES = (() => { const M = Array(NC); const f = k => { if (M[k]) return M[k]; const S = new Set([k]); for (const v of CASES[k].suite) for (const x of f(v)) S.add(x); return M[k] = S; }; CASES.forEach(c => f(c.i)); return M; })();
/* Une carte de construction ne sert plus quand aucun nain du clan n'a d'emplacement libre devant lui. */
function perimee(e, carte, j) {
  // La corde ne peut pas être démontée. Échanger ses doublons.
  if (carte === 'corde' && e.corde.length >= CARTES.corde[2]) return true;
  const L = carte === 'echelle' || carte === 'pont' ? SITES.filter((_, s) => estEch(s) === (carte === 'echelle') && !e.ech.includes(s)).map(p => p[0]) : carte === 'galerie' ? GAL.filter((_, s) => !e.gal.includes(s)).map(p => p[0]) : carte === 'corde' ? e.glace.filter(k => !e.corde.includes(k)) : null; return !!L && !e.t.some((T, k) => k < NC && T.some(i => clanDe(i) === j) && L.some(a => APRES[k].has(a))); }
function tirer(e) {
  const j = e.j;
  for (;;) {
    // Une nouvelle série identique prend le relais quand le paquet est épuisé.
    const pile = e.p[j].length ? e.p[j] : paquet(), c = pile[pile.length - 1];
    e.p[j] = pile.slice(0, -1);
    if (perimee(e, c, j)) { e.d = [...e.d, c]; continue; }
    e.m[j] = [...e.m[j], c];
    return c;
  }
}
function piocher(e) { const V = e.m[e.j].filter(c => perimee(e, c, e.j)); e.perimees = V; if (V.length) { e.m[e.j] = e.m[e.j].filter(c => !V.includes(c)); e.d = [...e.d, ...V]; V.forEach(() => tirer(e)); } e.pioche = e.m[e.j].length < MAIN ? tirer(e) : null; return e; }
const copier = e => ({ ...e, p: e.p.slice(), t: e.t.map(x => x.slice()), corde: e.corde.slice(), roc: e.roc.slice(), rocJ: { ...e.rocJ }, ronce: e.ronce.slice(), piege: e.piege.slice(), ech: e.ech.slice(), gal: e.gal.slice(), garde: e.garde.slice(), dodo: e.dodo.slice(), m: e.m.map(main => main.slice()), mu: e.mu.slice() });
const caseDe = (e, id) => { for (let k = 0; k < TOT; k++) if (e.t[k].includes(id)) return k; };
const chez = (e, k, j) => { let n = 0; for (const i of e.t[k]) if (clanDe(i) === j) n++; return n; };
const glisse = (e, k) => k < NC && e.glace.includes(k) && !e.corde.includes(k);
const freine = (e, k) => k < NC && (CASES[k].type === 'marais' || e.ronce.includes(k));
const arrivees = (e, j) => chez(e, MINE, j), gagnant = e => e.m.findIndex((_, j) => arrivees(e, j) === NB);
/* Où mène une case, en un pas : [case, passage emprunté, courte échelle]. Un copain sur la case, au pied d'une paroi, vaut une échelle. */
function suivantes(e, k, copain) { const L = CASES[k].suite.map(v => [v, -1, 0]); SITES.forEach(([a, b], s) => { if (a !== k) return; if (e.ech.includes(s)) L.push([b, NC + s, 0]); else if (copain && estEch(s)) L.push([b, NC + s, 1]); }); for (const s of e.gal) if (GAL[s][0] === k) L.push([GAL[s][1], -1, 0]); return L; }
/* Cases où un nain arrive en n pas exactement. Marais et ronces l'arrêtent avant, la mine aussi : pas besoin du compte juste. */
function trajets(e, id, n = e.de) {
  const j = clanDe(id), k0 = caseDe(e, id); if (k0 === MINE || !n || !e.reste || e.mu.includes(id) || e.dodo.includes(id)) return []; let L = { [k0]: { c: [k0], hisse: false } }; const R = {};
  for (let s = 1; s <= n; s++) { const N = {}; for (const q in L) { const k = +q, o = L[q]; for (const [v, via, h] of suivantes(e, k, k === k0 && e.t[k].some(i => i !== id && clanDe(i) === j))) { if (e.roc.includes(v)) continue; const x = { c: via < 0 ? [...o.c, v] : [...o.c, via, v], hisse: o.hisse || !!h, pas: s }, D = s === n || v === MINE || freine(e, v) ? R : N; if (!D[v] || (D[v].hisse && !x.hisse)) D[v] = x; } } L = N; }
  const S = []; for (const q in R) { const k = +q, A = estSur(k) ? [] : e.t[k].filter(i => clanDe(i) !== j); if ((A.length < 2 || e.charge) && !A.some(i => e.garde.includes(i))) S.push({ type: 'bouge', id, ...R[q], a: k, pousse: A.length ? A[0] : -1, glisse: glisse(e, k) }); }
  return S;
}
// chemin le plus court vers le prochain abri, mine exclue
function versAbri(e, id) { const k0 = caseDe(e, id), D = { [k0]: [k0] }, Q = [k0]; for (const k of Q) for (const v of CASES[k].suite) { if (D[v] || v === MINE || e.roc.includes(v)) continue; D[v] = [...D[k], v]; if (estSur(v)) return D[v]; Q.push(v); } return null; }
const posable = (e, k) => !estSur(k) && CASES[k].type !== 'marais' && !e.roc.includes(k) && !e.ronce.includes(k) && !e.t[k].length;
const touchable = (e, i) => { const k = caseDe(e, i); return !estSur(k) && !e.garde.includes(i); };
// Au camp et aux abris les figurines sont côte à côte, jamais empilées.
function pileDe(e, id) {
  const k = caseDe(e, id);
  return estSur(k) ? [id] : e.t[k].filter(i => clanDe(i) === clanDe(id));
}
function ciblesCarte(e, id, carte) {
  return pileDe(e, id).filter(i => {
    if (carte === 'neige' || carte === 'passe') return touchable(e, i);
    if (carte === 'sieste' || carte === 'flair') return !e.dodo.includes(i);
    return !e.garde.includes(i);
  });
}
function actions(e, kinds) { // ce qu'on peut faire des cartes en main
  const L = [], vu = {}, j = e.j; const tous = Array.from({ length: NB * e.m.length }, (_, i) => i), bouge = e.mu.length > 0;
  const stock = { echelle: e.ech.filter(estEch).length, pont: e.ech.filter(s => !estEch(s)).length,
      galerie: e.gal.length, corde: e.corde.length, rocher: e.roc.length, ronces: e.ronce.length };
  e.m[j].forEach((carte, n) => { const d = APRES_DE.includes(carte); if (vu[carte] || (kinds && !kinds.includes(carte)) || d !== !!e.de || (d ? e.joueDe : e.joue)) return; vu[carte] = 1;
    if (stock[carte] >= CARTES[carte][2]) return;
    const plus = (a, o) => L.push({ type: 'carte', carte, n, a, id: -1, ...o });
    if (carte === 'echelle' || carte === 'pont') SITES.forEach((_, s) => { if (estEch(s) === (carte === 'echelle') && !e.ech.includes(s)) plus(NC + s); });
    else if (carte === 'galerie') GAL.forEach(([a, b], s) => { if (!e.gal.includes(s)) plus(a, { b, s }); });
    else if (carte === 'corde') { for (const k of e.glace) if (!e.corde.includes(k)) plus(k); }
    else if (carte === 'rocher' || carte === 'ronces' || carte === 'trappe') { for (let k = 1; k < MINE; k++) if (posable(e, k) && !(carte === 'trappe' && e.piege.some(q => q.k === k && q.j === j))) plus(k); }
    else if (carte === 'neige') { for (const i of tous) if (clanDe(i) !== j && touchable(e, i)) plus(caseDe(e, i), { id: i }); }
    else if (carte === 'pied') { for (const s of e.ech) plus(NC + s, { quoi: estEch(s) ? 'echelle' : 'pont' }); for (const k of e.roc) plus(k, { quoi: 'rocher' }); for (const k of e.ronce) plus(k, { quoi: 'ronces' }); for (const s of e.gal) plus(GAL[s][0], { quoi: 'galerie', s, b: GAL[s][1] }); }
    else if (carte === 'passe') { for (const i of tous) if (clanDe(i) === j && touchable(e, i)) for (const q of tous) if (clanDe(q) !== j && touchable(e, q) && etage(caseDe(e, i)) === etage(caseDe(e, q))) plus(caseDe(e, q), { id: q, moi: i }); }
    else if (carte === 'avalanche') TERRASSES.forEach((T, s) => { if (T.some(k => !estSur(k) && e.t[k].some(i => !e.garde.includes(i)))) plus(T[2], { s }); });
    else if (carte === 'elan' || carte === 'deux') { if (!bouge) plus(-1); }
    else if (carte === 'relance') { if (!bouge) plus(-1); }
    else if (carte === 'pipe') { if (!bouge) for (let v = 1; v <= 6; v++) plus(-1, { v }); }
    else if (carte === 'sieste') { for (const i of tous) if (clanDe(i) !== j && caseDe(e, i) !== MINE && !e.dodo.includes(i)) plus(caseDe(e, i), { id: i }); }
    else if (carte === 'flair') { for (const i of tous) if (clanDe(i) === j && caseDe(e, i) !== MINE && !e.dodo.includes(i)) { const c = versAbri(e, i); if (c) plus(caseDe(e, i), { id: i, b: c[c.length - 1] }); } }
    else if (carte === 'vol') { if (e.m.some((m, i) => i !== j && m.length)) plus(-1); } else if (carte === 'menage') { if (e.m[j].length > 1) plus(-1); } else if (carte === 'cafe') plus(-1);
    else if (carte === 'charge') { if (!bouge) plus(-1); } else if (carte === 'double') { if (!bouge) plus(-1); }
    else if (carte === 'lanterne') { for (const i of tous) if (clanDe(i) === j && caseDe(e, i) !== MINE && !estSur(caseDe(e, i))) plus(caseDe(e, i), { id: i }); } });
  return L;
}
function mettre(e, id, a) { const k = caseDe(e, id); e.t[k].splice(e.t[k].indexOf(id), 1); e.t[a].push(id); }
function tomber(e, id, E, raison) { const cl = clanDe(id), q = e.m[cl].indexOf('casque'); if (q >= 0) { e.m[cl].splice(q, 1); e.d = [...e.d, 'casque']; E.push({ casque: id }); return; } const k = caseDe(e, id), r = REPLI(k); mettre(e, id, r); E.push({ id, c: [k, r], raison }); }
function arriver(e, id, E) {
  const k = caseDe(e, id), q = e.piege.findIndex(p => p.k === k); if (k < NC && e.ronce.includes(k)) { e.ronce = e.ronce.filter(x => x !== k); e.d = [...e.d, 'ronces']; E.push({ nettoie: k }); }
  if (q >= 0 && !e.garde.includes(id)) { e.piege.splice(q, 1); e.d = [...e.d, 'trappe']; E.push({ piege: k }); return tomber(e, id, E, 'trappe'); } if (glisse(e, k)) tomber(e, id, E, 'glace');
}
/* Joue un coup : { type: 'de', v }, un déplacement ou une carte. Rend l'état et les étapes à montrer. */
// Le trajet de référence est recalculé après tout effet imprévu (piège,
// casque, déplacement d'un allié). Ne jamais exécuter un tracé périmé.
function trajetValide(e, c) {
  if (!Number.isInteger(c.id) || clanDe(c.id) !== e.j) return;
  return trajets(e, c.id).find(x => x.a === c.a);
}
function peutLancer(e) {
  return !e.de || (!!e.relance && !e.mu.length);
}
function jouerCoup(e0, c) {
  const e = copier(e0), E = [], j = e.j;
  if (c.type === 'de') {
    if (!peutLancer(e)) return { e, E };
    if (e.de) e.relance = 0;
    e.de = c.v; e.des = c.des; E.push({ de: c.v, des: c.des });
    return { e, E };
  }
  const deCarte = APRES_DE.includes(c.carte);
  if (c.type === 'carte' && ((deCarte ? e.joueDe : e.joue) || deCarte !== !!e.de || (e.de && e.mu.length))) return { e, E };
  if (c.type === 'bouge') { c = trajetValide(e, c); if (!c) return { e, E }; e.reste--; e.mu.push(c.id); mettre(e, c.id, c.a); E.push({ id: c.id, c: c.c, raison: 'marche', hisse: c.hisse }); for (const k of e.charge ? c.c.slice(1) : c.pousse >= 0 ? [c.a] : []) if (!estSur(k)) for (const i of e.t[k].slice()) if (clanDe(i) !== j && !e.garde.includes(i)) tomber(e, i, E, 'pousse'); arriver(e, c.id, E); return { e, E }; }
  if (deCarte) e.joueDe = 1; else e.joue = 1; e.m[j].splice(c.n, 1); const k = c.a, sort = ['echelle', 'pont', 'corde', 'galerie', 'rocher', 'ronces', 'trappe'].includes(c.carte); if (!sort) e.d = [...e.d, c.carte]; // une pièce posée quitte la pioche tant qu'elle est sur le plateau
  switch (c.carte) {
    case 'echelle': case 'pont': e.ech.push(k - NC); E.push({ pose: k, quoi: 'echelle' }); break;
    case 'galerie': e.gal.push(c.s); E.push({ pose: k, quoi: 'galerie', s: c.s }); break; case 'corde': e.corde.push(k); E.push({ pose: k, quoi: 'corde' }); break;
    case 'rocher': e.roc.push(k); e.rocJ[k] = j; E.push({ pose: k, quoi: 'rocher' }); break; case 'ronces': e.ronce.push(k); E.push({ pose: k, quoi: 'ronces' }); break;
    case 'trappe': e.piege.push({ k, j }); E.push({ pose: k, quoi: 'trappe', j }); break;
    case 'neige': E.push({ boule: c.id }); for (const id of ciblesCarte(e, c.id, 'neige')) tomber(e, id, E, 'pousse'); break;
    case 'pied': E.push({ retire: k, quoi: c.quoi, s: c.s }); if (c.quoi === 'rocher') e.roc = e.roc.filter(x => x !== k); else if (c.quoi === 'ronces') e.ronce = e.ronce.filter(x => x !== k); else if (c.quoi === 'galerie') e.gal = e.gal.filter(x => x !== c.s); else { e.ech = e.ech.filter(x => x !== k - NC); for (const i of e.t[k].slice()) tomber(e, i, E, 'chute'); } e.d = [...e.d, c.quoi]; break;
    case 'passe': { const a = caseDe(e, c.moi), b = caseDe(e, c.id);
      const aller = ciblesCarte(e, c.moi, 'passe'), retour = ciblesCarte(e, c.id, 'passe');
      for (const id of aller) mettre(e, id, b);
      for (const id of retour) mettre(e, id, a);
      E.push({ echange: [c.moi, c.id], aller, retour }); break; }
    case 'avalanche': E.push({ avalanche: c.s }); for (const q of TERRASSES[c.s]) if (!estSur(q)) for (const i of e.t[q].slice()) if (!e.garde.includes(i)) tomber(e, i, E, 'avalanche'); break;
    case 'elan': e.elan = 2; e.de += 2; break; case 'relance': e.relance = 1; break; case 'pipe': e.de = c.v; e.des = null; E.push({ choisi: c.v }); break;
    case 'vol': { const victimes = e.m.map((_, i) => i).filter(i => i !== j && e.m[i].length), victime = victimes.length === 1 ? victimes[0] : victimes[Math.floor(Math.random() * victimes.length)], M = e.m[victime], q = Math.random() * M.length | 0, v = M[q]; M.splice(q, 1); e.m[j].push(v); E.push({ vol: v, victime }); break; }
    case 'sieste': for (const id of ciblesCarte(e, c.id, 'sieste')) { e.dodo.push(id); E.push({ dodo: id }); } break; case 'charge': e.charge = 1; break; case 'cafe': e.rejoue = 1; break;
    case 'flair': { const P = versAbri(e, c.id), a = P[P.length - 1]; for (const id of ciblesCarte(e, c.id, 'flair')) { mettre(e, id, a); E.push({ id, c: P, raison: 'marche', flair: 1 }); } break; }
    case 'menage': { const M = e.m[j]; e.d = [...e.d, ...M]; e.m[j] = []; M.forEach(() => tirer(e)); e.menage = 1; break; }
    case 'double': { const ok = c.ok ?? Math.random() < .5; if (ok) e.de *= 2; else e.reste = 0; e.des = null; e.perdu = ok ? 0 : 1; E.push({ double: ok, total: e.de }); break; }
    case 'deux': e.reste = 2; break; case 'lanterne': for (const id of ciblesCarte(e, c.id, 'lanterne')) { e.garde.push(id); E.push({ garde: id }); } break;
  }
  return { e, E };
}
function finTour(e0) { const e = copier(e0), encore = e.rejoue; e.dodo = e.dodo.filter(i => clanDe(i) !== e.j); if (!encore) { e.j = (e.j + 1) % e.m.length; e.garde = e.garde.filter(i => clanDe(i) !== e.j); for (const k of e.roc) if (e.rocJ[k] === e.j) e.d = [...e.d, 'rocher']; e.roc = e.roc.filter(k => e.rocJ[k] !== e.j); } e.relance = e.de = e.joueDe = e.joue = e.elan = e.charge = e.rejoue = e.perdu = e.menage = 0; e.encore = encore ? 1 : 0; e.des = null; e.reste = 1; e.mu = []; return piocher(e); }

/* ---------- bots ---------- */
function reste(e) { const D = Array(NC).fill(-1); D[MINE] = 0; const f = k => { if (D[k] >= 0) return D[k]; let m = 99; for (const [v] of suivantes(e, k, false)) m = Math.min(m, f(v) + 1 + (e.roc.includes(v) ? 2 : freine(e, v) ? 1.6 : 0)); return D[k] = m; }; for (let k = 0; k < NC; k++) f(k); return D; }
// Chaque adversaire pèse moins quand ils sont plusieurs. Sinon les bots ne font que se gêner et la partie ne finit pas.
function note(e, j) {
  const g = gagnant(e); if (g >= 0) return g === j ? 500 : -500; const D = reste(e), part = 1 / (e.m.length - 1); let v = 0;
  for (let k = 0; k < NC; k++) for (const id of e.t[k]) { const c = clanDe(id); let p = -D[k] - (k === MINE ? 0 : 3); if (!estSur(k) && !e.garde.includes(id)) p -= (D[REPLI(k)] - D[k]) * (chez(e, k, c) > 1 ? 0.06 : 0.20); if (chez(e, k, c) > 1 && SITES.some(([a], s) => a === k && estEch(s) && !e.ech.includes(s))) p += 0.8; v += c === j ? p : -p * part; }
  for (const q of e.piege) v += (q.j === j ? 1 : -1) * 1.1; for (const i of e.dodo) v += clanDe(i) === j ? -2 : 2; return v + e.m[j].length * 0.9 - e.m.reduce((n, m, i) => i === j ? n : n + m.length, 0) * 0.6 * part + (e.rejoue ? 4.5 : 0) + (e.menage ? 0.95 : 0);
}
const sansSecret = (e, j) => { const x = copier(e); x.piege = x.piege.filter(q => q.j === j); x.m = x.m.map((m, i) => i === j ? m : m.map(c => c === 'casque' ? 'elan' : c)); return x; };
// Le bot choisit sans connaître le futur résultat du dé. Mado et Nino gardent une carte qui les desservirait, Marcel joue toujours.
// Main pleine, garder coûte la pioche suivante (0.9, le prix d'une carte dans note).
function carteBot(e0, niveau) {
  const e = sansSecret(e0, e0.j), flou = [9,3.6,.05][niveau];
  const garder = niveau ? note(e,e.j) - (e.m[e.j].length >= MAIN ? .9 : 0) : -Infinity;
  let meilleur = -Infinity, choix;
  for (const c of actions(e)) {
    const bonus = { deux:3, pipe:c.v, charge:1 }[c.carte] || 0;
    const sur = note(jouerCoup(e,c).e,e.j) + bonus, v = sur + Math.random()*flou;
    if (sur < garder) continue;
    if (v > meilleur) { meilleur = v; choix = c; }
  }
  return choix;
}
// Après le lancer : Élan, Relance ou Quitte ou double, si le gain attendu en vaut la peine.
function carteBotApres(e0, niveau) {
  const e = sansSecret(e0, e0.j), j = e.j, flou = [9, 3.6, 0.05][niveau];
  const mieux = x => { let m; for (let i = j * NB; i < (j + 1) * NB; i++) for (const c of trajets(x, i)) { const v = note(jouerCoup(x, c).e, j); if (m === undefined || v > m) m = v; } return m ?? note(x, j); };
  const actuel = mieux(e); let meilleur = 1, choix;
  for (const c of actions(e)) {
    let v;
    if (c.carte === 'elan') v = mieux({ ...e, de: e.de + 2 });
    else if (c.carte === 'double') v = (mieux({ ...e, de: e.de * 2 }) + note({ ...e, reste: 0 }, j)) / 2;
    else { v = 0; for (let d = 1; d <= 6; d++) v += mieux({ ...e, de: d }) / 6; }
    const gain = v - actuel + (Math.random() - 0.5) * flou;
    if (gain > meilleur) { meilleur = gain; choix = c; }
  }
  return choix;
}
function choisirBot(e0, niveau) {
  const j = e0.j, e = sansSecret(e0, j), flou = [9, 3.6, 0.05][niveau], L = [];
  for (let i = j * NB; i < (j + 1) * NB; i++) for (const c of trajets(e,i)) {
    const x = jouerCoup(e,c).e;
    L.push({ s:[c], e:x, v:note(x,j)+Math.random()*flou });
  }
  if (!L.length) return [];
  L.sort((a, b) => b.v - a.v); if (niveau < 2) return L[0].s;
  let b = null; for (const o of L.slice(0, 8)) { if (gagnant(o.e) >= 0 || o.e.rejoue) o.w = o.v; else { let s = 0; const y = finTour(o.e); for (const v of [1, 2, 3, 4, 5, 6]) { y.de = v; let q = note(y, j); for (let i = y.j * NB; i < (y.j + 1) * NB; i++) for (const c of trajets(y, i)) q = Math.min(q, note(jouerCoup(y, c).e, j)); s += q; } o.w = s / 6 * 0.7 + o.v * 0.3 + 1; } if (!b || o.w > b.w) b = o; } return b.s;
}
