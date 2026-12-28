/* RÈGLES de La Courte Échelle, version « grande forêt ». Aucune dépendance à l'affichage.
   Un tour : on pioche une carte, on lance le dé, on avance un nain. On peut jouer une carte de sa main, avant ou après le dé.
   État e : t = nains par case ; glace, corde, roc, ronce = cases ; piege = [{k, j}] trappes secrètes ; ech, pont, gal = chantiers équipés ;
   garde = nains sous lanterne ; m = mains ; p = pioche ; d = défausse ; j = joueur ; de = résultat (0 = pas lancé) ; joue = carte jouée ; reste = nains à bouger ; mu = nains déjà bougés. */
const NB = 3, MAIN = 5, DEPART = 3;
// [nom, type, suite vers la mine]. Types : camp, sente, mousse, marais, palier, roche, mine. L'ordre compte : la première case qui mène à une autre sert de chemin de repli.
const PLAN = [
  ['camp', 'camp', 's1 m1'], ['s1', 'sente', 's2'], ['s2', 'sente', 's3 m2'], ['s3', 'sente', 's4 m4'], ['s4', 'sente', 's5'], ['s5', 'sente', 's6'], ['s6', 'sente', 's7'], ['s7', 'sente', 'n7'],
  ['m1', 'sente', 'm2'], ['m2', 'sente', 'm3'], ['m3', 'sente', 't1 m4'], ['m4', 'sente', 'm5'], ['m5', 'sente', 's7'],
  ['t1', 'mousse', 't2'], ['t2', 'mousse', 'n3'],
  ['n7', 'sente', 'n6 e1'], ['n6', 'palier', 'n5 e1'], ['n5', 'sente', 'n4'], ['n4', 'sente', 'g'], ['n3', 'sente', 'g n2 n4'], ['n2', 'sente', 'n1 w1'], ['n1', 'sente', 'w0'],
  ['g', 'palier', 'h1 g1'], ['w0', 'sente', 'w2'], ['w1', 'sente', 'w2'], ['w2', 'sente', 'f'], ['h1', 'marais', 'h2'], ['h2', 'marais', 'f'], ['g1', 'sente', 'g2'], ['g2', 'sente', 'g3'], ['g3', 'sente', 'a1'],
  ['e1', 'marais', 'e2'], ['e2', 'marais', 'e3'], ['e3', 'sente', 'v'], ['f', 'palier', 'a1'],
  ['a1', 'roche', 'a2'], ['a2', 'roche', 'a3'], ['a3', 'roche', 'a4'], ['a4', 'roche', 'a5'], ['a5', 'roche', 'v'], ['v', 'roche', 'b5'],
  ['b5', 'roche', 'b4'], ['b4', 'roche', 'b3'], ['b3', 'roche', 'b2'], ['b2', 'roche', 'b1'], ['b1', 'roche', 'k'], ['k', 'palier', 'c1'],
  ['c1', 'roche', 'c2'], ['c2', 'roche', 'c3'], ['c3', 'roche', 'c4'], ['c4', 'roche', 'c5'], ['c5', 'roche', 'c6'], ['c6', 'roche', 'mine'], ['mine', 'mine', '']];
const ID = Object.fromEntries(PLAN.map((c, i) => [c[0], i])), ids = s => s ? s.split(' ').map(n => ID[n]) : [];
const CASES = PLAN.map(([nom, type, suite], i) => ({ i, nom, type, suite: ids(suite), sur: ['camp', 'palier', 'mine'].includes(type), mont: i >= ID.a1 }));
const NC = CASES.length, MINE = ID.mine;
// Chantiers avec une place à mi-chemin (échelles puis ponts), et galeries qu'on traverse d'un pas.
const SITES = ['a1 b1', 'a2 b2', 'a3 b3', 'a4 b4', 'b1 c3', 'b2 c4', 'b3 c5', 'b4 c6', 'm1 n1', 'm2 n2', 'm5 n5', 'n6 e3'].map(ids), NE = 8, GAL = ['w0 a2', 'g1 b4'].map(ids);
const TOT = NC + SITES.length, estEch = s => s < NE;
const PEUT_GELER = 'a2 a3 a4 a5 v b5 b4 b3 b2 b1 c1 c2 c3 c4 c5 c6'.split(' ').map(n => ID[n]);
const TERRASSES = [ids('a1 a2 a3 a4 a5 v'), ids('b5 b4 b3 b2 b1'), ids('c1 c2 c3 c4 c5 c6')];
const VOIS = Array.from({ length: TOT }, () => []); CASES.forEach(c => c.suite.forEach(s => { VOIS[c.i].push(s); VOIS[s].push(c.i); })); SITES.forEach(([a, b], n) => { VOIS[NC + n].push(a, b); VOIS[a].push(NC + n); VOIS[b].push(NC + n); });
const AVANT = Array(TOT).fill(-1); CASES.forEach(c => c.suite.forEach(s => { if (AVANT[s] < 0) AVANT[s] = c.i; })); SITES.forEach(([a], n) => { AVANT[NC + n] = a; }); // les cases sont rangées pour que le repli recule toujours
const estSur = k => k < NC && CASES[k].sur, REPLI = k => { do k = AVANT[k]; while (!estSur(k)); return k; }, enMontagne = k => k < NC ? CASES[k].mont : k - NC < NE;
const CARTES = {
  echelle: ['Échelle', 'Relie deux terrasses, sur un fanion jaune.', 6, 'pas', 'Montée sans notice. Il reste trois vis.'], pont: ['Pont', 'Franchit la rivière ou le marais, sur un fanion bleu.', 4, 'pas', 'Poids maximal, deux nains à jeun.'],
  corde: ['Corde', 'On peut s\'arrêter sur cette case gelée sans glisser.', 3, 'pas', 'Pour grimper. Pour le linge aussi.'], galerie: ['Galerie', 'Ouvre un tunnel entre deux grottes. On le traverse en un pas.', 2, 'pas', 'Creusée par erreur, en cherchant la cave.'],
  rocher: ['Rocher', 'Bouche une case vide. Pour l\'escalader, il faut 5 pas.', 5, 'coup', 'Il était là avant toi. Enfin, presque.'], ronces: ['Ronces', 'Le nain qui entre sur cette case s\'arrête net.', 3, 'coup', 'Épilation gratuite.'],
  trappe: ['Trappe', 'Posée en secret. Le premier qui s\'y arrête recule de 3 cases.', 3, 'coup', 'Attention à la marche.'],
  neige: ['Boule de neige', 'Un nain adverse hors d\'un abri recule d\'une case.', 4, 'coup', 'Avec un caillou dedans, c\'est de la triche. Il y en a un.'], pied: ['Pied-de-biche', 'Démonte une pièce. Le nain resté dessus tombe.', 5, 'coup', 'Aucun pied ni aucune biche maltraités.'],
  passe: ['Passe-passe', 'Échange un de tes nains avec un adverse de la même zone.', 2, 'coup', 'Rien dans les mains, tout dans la barbe.'], avalanche: ['Avalanche', 'Tous les nains d\'une terrasse dévalent, les tiens aussi.', 1, 'coup', 'Qui a éternué ?!'],
  elan: ['Élan', 'Ajoute 2 au dé.', 4, 'aide', 'Il a cru voir une taverne.'], relance: ['Relance', 'Lance le dé une deuxième fois.', 3, 'aide', 'Le premier ne comptait pas.'], pipe: ['Dé pipé', 'Choisis toi-même le chiffre du dé.', 2, 'aide', 'Un dé parfaitement honnête, juré.'],
  deux: ['Deux par deux', 'Avance deux nains du même résultat.', 2, 'aide', 'Le premier sait où il va. L\'autre suit la bière.'], lanterne: ['Lanterne', 'Un de tes nains est intouchable jusqu\'à ton prochain tour.', 3, 'aide', 'Lumière allumée, bagarre interdite.'],
};
const clanDe = i => i < NB ? 0 : 1, autre = j => 1 - j, lanceDe = () => 1 + (Math.random() * 6 | 0);
const melanger = (a, h = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const k = h() * (i + 1) | 0;[a[i], a[k]] = [a[k], a[i]]; } return a; };
function nouvellePartie(premier) {
  const p = melanger(Object.entries(CARTES).flatMap(([k, c]) => Array(c[2]).fill(k))); let glace; do glace = melanger(PEUT_GELER.slice()).slice(0, 5).sort((a, b) => a - b); while (glace.some((g, i) => glace[i + 1] - g === 1) || TERRASSES.some(T => !T.some(k => glace.includes(k))));
  const e = { t: Array.from({ length: TOT }, (_, i) => i ? [] : [0, 3, 1, 4, 2, 5]), glace, corde: [], roc: [], ronce: [], piege: [], ech: [], gal: [], garde: [], m: [p.splice(0, DEPART), p.splice(0, DEPART)], p, d: [], j: premier, de: 0, joue: 0, reste: 1, mu: [], fier: -1, pousseur: -1, pioche: null };
  return piocher(e);
}
function piocher(e) { e.pioche = null; if (e.m[e.j].length >= MAIN) return e; if (!e.p.length) { e.p = melanger(e.d.slice()); e.d = []; } if (e.p.length) { e.pioche = e.p[e.p.length - 1]; e.p = e.p.slice(0, -1); e.m[e.j] = [...e.m[e.j], e.pioche]; } return e; }
const copier = e => ({ ...e, t: e.t.map(x => x.slice()), corde: e.corde.slice(), roc: e.roc.slice(), ronce: e.ronce.slice(), piege: e.piege.slice(), ech: e.ech.slice(), gal: e.gal.slice(), garde: e.garde.slice(), m: [e.m[0].slice(), e.m[1].slice()], mu: e.mu.slice() });
const caseDe = (e, id) => { for (let k = 0; k < TOT; k++) if (e.t[k].includes(id)) return k; };
const chez = (e, k, j) => { let n = 0; for (const i of e.t[k]) if (clanDe(i) === j) n++; return n; };
const glisse = (e, k) => k < NC && (CASES[k].type === 'mousse' || (e.glace.includes(k) && !e.corde.includes(k)));
const freine = (e, k) => k < NC && (CASES[k].type === 'marais' || e.ronce.includes(k));
const arrivees = (e, j) => chez(e, MINE, j), gagnant = e => arrivees(e, e.j) === NB ? e.j : arrivees(e, autre(e.j)) === NB ? autre(e.j) : -1;
const voisins = (e, k) => { const L = VOIS[k].filter(v => v < NC || e.ech.includes(v - NC)); for (const s of e.gal) { const [a, b] = GAL[s]; if (a === k) L.push(b); else if (b === k) L.push(a); } return L; };

/* Cases où un nain peut s'arrêter avec n pas au plus. Un rocher compte 4 pas pour y monter, et on ne s'y arrête pas. */
function trajets(e, id, n = e.de) {
  const j = clanDe(id), k0 = caseDe(e, id); if (k0 === MINE || !n || e.mu.includes(id)) return []; const C = { [k0]: 0 }, D = { [k0]: [k0] }, F = [[], [], [], [], [], [], [], [], []]; F[0].push(k0); const R = [];
  for (let s = 0; s <= n; s++) for (const k of F[s]) { if (C[k] !== s || k === MINE || (k !== k0 && freine(e, k))) continue; for (const v of voisins(e, k)) { const c = s + (v < NC && e.roc.includes(v) ? 4 : 1); if (c > n || (C[v] !== undefined && C[v] <= c)) continue; C[v] = c; D[v] = [...D[k], v]; F[c].push(v); } }
  SITES.forEach(([a, b], s) => { if (estEch(s) && k0 === a && !e.ech.includes(s) && chez(e, a, j) >= 2 && !e.roc.includes(b) && !D[b]) { D[b] = [a, b]; D[b].hisse = true; } }); // la courte échelle
  for (const q in D) { const k = +q; if (k === k0 || (k < NC && e.roc.includes(k))) continue; const A = estSur(k) ? [] : e.t[k].filter(i => clanDe(i) !== j); if (A.length < 2 && !(A.length && (A[0] === e.fier || e.garde.includes(A[0])))) R.push({ type: 'bouge', id, c: D[q], a: k, pas: D[q].hisse ? 0 : C[k], pousse: A.length ? A[0] : -1, hisse: !!D[q].hisse, glisse: glisse(e, k) }); }
  return R;
}
const posable = (e, k) => !estSur(k) && !['mousse', 'marais'].includes(CASES[k].type) && !e.roc.includes(k) && !e.ronce.includes(k) && !e.t[k].length;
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
    else if (carte === 'avalanche') TERRASSES.forEach((T, s) => { if (T.some(k => e.t[k].some(i => !e.garde.includes(i)))) plus(T[2], { s }); });
    else if (carte === 'elan' || carte === 'deux') { if (!bouge) plus(-1); }
    else if (carte === 'relance') { if (e.de && !bouge) plus(-1); }
    else if (carte === 'pipe') { if (!bouge) for (let v = 1; v <= 6; v++) plus(-1, { v }); }
    else if (carte === 'lanterne') { for (const i of tous) if (clanDe(i) === j && caseDe(e, i) !== MINE && !estSur(caseDe(e, i))) plus(caseDe(e, i), { id: i }); } });
  return L;
}
function mettre(e, id, a) { const k = caseDe(e, id); e.t[k].splice(e.t[k].indexOf(id), 1); e.t[a].push(id); }
function tomber(e, id, E, raison) { const k = caseDe(e, id), r = REPLI(k); mettre(e, id, r); E.push({ id, c: [k, r], raison }); }
function reculer(e, id, E, n = 1, raison = 'pousse') { const j = clanDe(id), k = caseDe(e, id); let a = k; for (let i = 0; i < n && !estSur(a); i++) a = AVANT[a]; while (!estSur(a) && (e.roc.includes(a) || chez(e, a, autre(j)))) a = AVANT[a]; mettre(e, id, a); E.push({ id, c: [k, a], raison }); arriver(e, id, E); }
function arriver(e, id, E) { const k = caseDe(e, id), q = e.piege.findIndex(p => p.k === k); if (q >= 0 && !e.garde.includes(id)) { e.piege.splice(q, 1); e.d = [...e.d, 'trappe']; E.push({ piege: k }); return reculer(e, id, E, 3, 'trappe'); } if (glisse(e, k)) tomber(e, id, E, 'glace'); }
/* Joue un coup : { type: 'de', v }, un déplacement ou une carte. Rend l'état et les étapes à montrer. */
function jouerCoup(e0, c) {
  const e = copier(e0), E = [], j = e.j;
  if (c.type === 'de') { e.de = c.v + (e.elan || 0); E.push({ de: c.v }); return { e, E }; }
  if (c.type === 'bouge') { e.reste--; e.mu.push(c.id); mettre(e, c.id, c.a); E.push({ id: c.id, c: c.c, raison: c.hisse ? 'hisse' : 'marche' }); if (c.pousse >= 0) { reculer(e, c.pousse, E); e.pousseur = c.id; } arriver(e, c.id, E); return { e, E }; }
  e.joue = 1; e.m[j].splice(c.n, 1); const k = c.a, sort = ['echelle', 'pont', 'corde', 'galerie', 'rocher', 'ronces', 'trappe'].includes(c.carte); if (!sort) e.d = [...e.d, c.carte]; // une pièce posée quitte la pioche tant qu'elle est sur le plateau
  switch (c.carte) {
    case 'echelle': case 'pont': e.ech.push(k - NC); E.push({ pose: k, quoi: 'echelle' }); break;
    case 'galerie': e.gal.push(c.s); E.push({ pose: k, quoi: 'galerie', s: c.s }); break; case 'corde': e.corde.push(k); E.push({ pose: k, quoi: 'corde' }); break;
    case 'rocher': e.roc.push(k); E.push({ pose: k, quoi: 'rocher' }); break; case 'ronces': e.ronce.push(k); E.push({ pose: k, quoi: 'ronces' }); break;
    case 'trappe': e.piege.push({ k, j }); E.push({ pose: k, quoi: 'trappe', j }); break;
    case 'neige': E.push({ boule: c.id }); reculer(e, c.id, E); break;
    case 'pied': E.push({ retire: k, quoi: c.quoi, s: c.s }); if (c.quoi === 'rocher') e.roc = e.roc.filter(x => x !== k); else if (c.quoi === 'ronces') e.ronce = e.ronce.filter(x => x !== k); else if (c.quoi === 'galerie') e.gal = e.gal.filter(x => x !== c.s); else { e.ech = e.ech.filter(x => x !== k - NC); for (const i of e.t[k].slice()) tomber(e, i, E, 'chute'); } e.d = [...e.d, c.quoi]; break;
    case 'passe': { const a = caseDe(e, c.moi), b = caseDe(e, c.id); mettre(e, c.moi, b); mettre(e, c.id, a); E.push({ echange: [c.moi, c.id], de: undefined }); break; }
    case 'avalanche': E.push({ avalanche: c.s }); for (const q of TERRASSES[c.s]) for (const i of e.t[q].slice()) if (!e.garde.includes(i)) tomber(e, i, E, 'avalanche'); break;
    case 'elan': e.elan = 2; if (e.de) e.de += 2; break; case 'relance': e.de = c.v + (e.elan || 0); E.push({ de: c.v }); break; case 'pipe': e.de = c.v; E.push({ de: c.v, pose: undefined, pipe: 1 }); break;
    case 'deux': e.reste = 2; break; case 'lanterne': e.garde.push(c.id); E.push({ garde: c.id }); break;
  }
  return { e, E };
}
function finTour(e0) { const e = copier(e0); e.j = autre(e.j); e.garde = e.garde.filter(i => clanDe(i) !== e.j); e.de = e.joue = e.elan = 0; e.reste = 1; e.mu = []; e.fier = e.pousseur; e.pousseur = -1; return piocher(e); }

/* ---------- bots ---------- */
function reste(e) { const D = new Float64Array(TOT).fill(99); D[MINE] = 0; const Q = [MINE]; for (let i = 0; i < Q.length; i++) { const k = Q[i], c = D[k] + 1 + (k < NC ? (e.roc.includes(k) ? 4 : freine(e, k) ? 1.8 : 0) : 0); for (const v of voisins(e, k)) if (c < D[v] - 1e-9) { D[v] = c; Q.push(v); } } return D; }
function note(e, j) {
  const g = gagnant(e); if (g >= 0) return g === j ? 500 : -500; const D = reste(e); let v = 0;
  for (let k = 0; k < TOT; k++) for (const id of e.t[k]) { let p = -D[k] - (k === MINE ? 0 : 2.5); if (!estSur(k) && !e.garde.includes(id)) { if (chez(e, k, clanDe(id)) < 2) p -= glisse(e, AVANT[k]) ? 2 : 0.6; if (k >= NC) p -= 1.2; } v += clanDe(id) === j ? p : -p; }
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
