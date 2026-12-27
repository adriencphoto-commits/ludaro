
/* ============================================================
   LES ÉPREUVES DU VOL : feu, porte, patrouille, train.
   Toujours le même partage : la tour voit ce qui manque au pilote.
   Manche lâché, l'avion suit la vallée tout seul, donc les deux mains sont libres.
   ============================================================ */
Object.assign(D, { tEp: 0, porte: 0, arrose: 0, tenu: 0, train: 0, tTrain: 0, salue: 0, menace: 0, jet: 0, X: [0, 0, 0, 0, 0, 0, 0, 0], vise: [0, 0] });
const etoiles = n => '★'.repeat(n) + '☆'.repeat(3 - n), YAILE = 0.47;

/* --- déroulé : une épreuve à la fois, jamais dans un orage ni sans radio --- */
function epreuves(dt) {
  D.salue = Math.max(0, D.salue - dt); if (E.etape === 1 && !E.ep && !E.panne && E.radio && !D.orage && E.suite.length && P.z > E.suite[0].z) { const { t } = E.suite.shift(); if (t === 'panne') tomberEnPanne(); else if (t === 'radio') { son.bruit(0.5, 0.7, 2600); couperRadio(); } else commencer(t); }
  if (E.ep) { D.tEp += dt; if (E.ep === 'feu') feu(dt); else if (E.ep === 'porte') claquer(dt); else saluer(dt); }
  if (!E.train && (P.z > R.L - 3400 || P.z > R.L - 4500 && !E.ep && !E.panne)) { E.train = 1; D.train = D.tTrain = 0; son.alerte(); dire(); } if (E.train === 1) verrouiller(dt);
}
function commencer(t) { E.ep = t; E.nEp++; E.k = 0; D.tEp = D.arrose = D.tenu = D.menace = 0; D.porte = 1; if (t === 'feu') { son.bruit(0.8, 0.7, 500); son.alerte(); crier('POUET !'); } if (t === 'porte') { son.tole(); son.cris(); crier('VLAM !', V(-0.45, 1.15, 0.4)); D.secousse = 1; } if (t === 'patrouille') { son.bruit(2.2, 0.8, 900); son.alerte(); } secouer(0.8, 300); dire(); }
function reussir(mot, p) { E.ep = ''; E.k = 0; son.accroche(); crier(mot, p); secouer(0.6, 200); dire(); }

/* --- feu : trois foyers cachés par la fumée, la tour voit où tombe la mousse --- */
function feu(dt) {
  abimer(dt * 0.0055, 'feu'); if (!jeu()) return; const i = tient.findIndex(q => q && q.id === 'extincteur'); D.jet = i >= 0 ? 1 : 0; if (i < 0) return; const o = corps.mains[i], d = V(0, 0, 1).applyRotationQuaternion(corps.mq[i]), k = d.y < -0.02 ? Math.min((YAILE - o.y) / d.y, 7) : 7; D.vise = [o.x + d.x * k, o.z + d.z * k];
  if (T - (D.tMousse || 0) > 0.09) { D.tMousse = T; son.bruit(0.16, 0.34, 3400); vibrer(i, 0.25, 60); } const [x, z] = E.feux[E.k], e = Math.hypot(D.vise[0] - x, (D.vise[1] - z) * 0.8), bon = e < 0.42 + 0.1 * Math.abs(x); D.arrose = clamp(D.arrose + dt * (bon ? 0.75 : -0.3)); if (bon) vibrer(i, 0.8, 60);
  if (D.arrose >= 1) { D.arrose = 0; son.bruit(1.1, 0.8, 4200); if (++E.k === 3) return reussir('PSCHIT !', V(Math.sign(x) * 0.4, 1.2, 0.45)); crier('PSCHIT !', V(Math.sign(x) * 0.4, 1.2, 0.45)); dire(); }
}
/* --- porte : on tire entre deux rafales, sinon le vent l'arrache des mains --- */
const poigneePorte = () => { const a = D.porte * 0.48, c = Math.cos(a), s = Math.sin(a); return V(porte.position.x + POIGNEE.x * c + POIGNEE.z * s, POIGNEE.y, porte.position.z - POIGNEE.x * s + POIGNEE.z * c); };
function claquer(dt) {
  const i = tient.findIndex(q => q && q.id === 'porte'), v = vent(D.tEp, E); D.secousse = Math.max(D.secousse, v.r ? 0.45 : 0.16); D.tire = 0; if (Math.random() < dt * (v.r ? 9 : 3)) son.bruit(0.4, v.r ? 0.5 : 0.18, 600);
  if (i >= 0) { const u = clamp((corps.mains[i].x - depart[i].x) / 0.16); D.tire = u; if (v.r && D.tEp - (D.tArrache || -9) > 0.5) { D.retenue = (D.retenue || 0) + dt; vibrer(i, 1, 60); if (D.retenue > 0.32) { D.retenue = 0; tient[i] = null; D.tArrache = D.tEp; D.porte = clamp(D.porte + 0.34); son.tole(); crier('VLAM !', V(-0.45, 1.15, 0.4)); secouer(1, 250); abimer(0.03, 'relief'); } } else if (!v.r) { D.retenue = 0; D.porte = Math.max(0, D.porte - dt * 0.36 * u); if (u > 0.2) vibrer(i, 0.2 + 0.4 * u, 60); } } else { D.retenue = 0; D.porte = clamp(D.porte + dt * (v.r ? 0.1 : 0.015)); }
  if (D.porte <= 0.02) { D.porte = 0; tient.forEach((q, k) => { if (q && q.id === 'porte') tient[k] = null; }); son.clonc(); reussir('CLAC !', V(-0.45, 1.15, 0.4)); }
}
/* --- patrouille : la tour a le code, le pilote mime --- */
const mainsTete = () => corps.mains.map(m => m.subtract(corps.tete));
function saluer(dt) {
  if (D.tEp < 3) return; const [g, d] = mainsTete(), libre = !tient[0] && !tient[1], bon = libre && GESTES[E.gestes[E.k]].ok(g, d); D.tenu = bon ? D.tenu + dt / 0.9 : Math.max(0, D.tenu - dt * 1.5); if (bon) secouer(0.3, 50); else D.menace += dt;
  if (D.tenu >= 1) { D.tenu = D.menace = 0; D.salue = 1; son.bip(E.k % 4); if (++E.k === E.gestes.length) return reussir('ROGER !', V(-0.4, 1.25, 0.5)); crier('BIEN VU !', V(-0.4, 1.25, 0.5)); dire(); }
  if (D.menace > 16) { D.menace = 4; for (let k = 0; k < 7; k++) son.bruit(0.07, 0.8, 1400, k * 0.08); crier('RATATATA', V(-0.4, 1.25, 0.5)); secouer(1, 500); D.secousse = 1; abimer(0.08, 'relief'); }
}
/* --- train : quatre tours, dans un sens que seule la tour connaît, et s'arrêter au bon moment --- */
let angleM = 0; const TOURS = 4, poigneeMan = () => MAN.add(V(-0.045, Math.cos(angleM) * RMAN, Math.sin(angleM) * RMAN));
function tourner(da) { const n = Math.floor(angleM / 0.52); angleM += da; if (Math.floor(angleM / 0.52) !== n) { son.cran(); for (const i of [0, 1]) if (tient[i] && tient[i].id === 'manivelle') vibrer(i, 0.35, 18); } if (E.train !== 1 || !jeu()) return; D.train = Math.max(0, D.train + da * E.sens / (TAU * TOURS)); D.bouge = 0.25; if (D.train > 1.14) { D.train = 0.45; D.tTrain = 0; son.clonc(); son.prout(); crier('CLONK !', V(0.42, 1.1, 0.35)); secouer(0.8, 200); } }
function verrouiller(dt) { D.bouge = Math.max(0, (D.bouge || 0) - dt); D.tTrain = D.train > 0.93 && D.train < 1.07 && !D.bouge ? D.tTrain + dt / 0.6 : 0; if (D.tTrain >= 1) { E.train = 2; son.clonc(); son.accroche(); crier('CLAC !', V(0.42, 1.1, 0.35)); secouer(0.8, 200); dire(); } }

/* --- prises --- */
prise({ id: 'extincteur', r: 0.16, p: () => { const i = tient.findIndex(q => q && q.id === 'extincteur'); return i >= 0 ? corps.mains[i] : EXT; }, prendre: () => { son.clac(); }, tenir: () => { } });
prise({ id: 'porte', r: 0.24, p: poigneePorte, si: () => E.ep === 'porte', prendre: () => { D.retenue = 0; }, tenir: () => { } });
prise({ id: 'manivelle', r: 0.11, p: poigneeMan, prendre: i => { base[i] = { a: Math.atan2(corps.mains[i].z - MAN.z, corps.mains[i].y - MAN.y) }; }, tenir: i => { const y = corps.mains[i].y - MAN.y, z = corps.mains[i].z - MAN.z; if (Math.hypot(y, z) < 0.025) return; const a = Math.atan2(z, y), d = plie(a - base[i].a); base[i].a = a; if (Math.abs(d) < 1.4) tourner(d); } });

/* --- ce que lit le pilote --- */
function phraseEpreuve() {
  if (E.ep === 'feu') return ['Au feu !', tient.some(q => q && q.id === 'extincteur') ? `Vise l’aile par la fenêtre. La tour voit les flammes. Encore ${3 - E.k}.` : 'Prends l’extincteur rouge, à ta gauche.'];
  if (E.ep === 'porte') return ['La porte est ouverte !', 'Tire la poignée jaune vers toi. La tour voit venir les rafales, lâche quand elle le dit.'];
  if (E.ep === 'patrouille') return ['Chasseur à gauche !', D.tEp < 3 ? 'Il veut vérifier qui pilote…' : 'Lâche tout et fais les gestes que dit la tour.'];
  if (E.train === 1 && !E.panne) return ['Sors le train', 'Tourne la manivelle à ta droite. La tour voit les roues.'];
  return null;
}
/* --- huit nombres pour l'écran de la tour --- */
function mesuresEpreuve() { if (E.ep === 'feu') return [D.vise[0], D.vise[1], D.jet, D.arrose, 0, 0, 0, 0]; if (E.ep === 'porte') return [D.porte, D.tire || 0, tient.some(q => q && q.id === 'porte') ? 1 : 0, 0, 0, 0, 0, 0]; if (E.ep === 'patrouille') { const [g, d] = mainsTete(); return [g.x, g.y, g.z, d.x, d.y, d.z, D.tenu, D.menace]; } return [0, 0, 0, 0, 0, 0, 0, 0]; }

/* --- image --- */
const qRepos = B.Quaternion.Identity();
function imageEpreuves(dt, t) {
  porte.rotation.y = (E.ep === 'porte' && jeu() ? D.porte : 0) * 0.48 + (E.ep === 'porte' ? Math.sin(t * 31) * 0.012 * D.porte : 0); manivelle.rotation.x = angleM;
  const i = tient.findIndex(q => q && q.id === 'extincteur'); if (i >= 0) { ext.position.copyFrom(corps.mains[i]); ext.rotationQuaternion.copyFrom(corps.mq[i]); } else { ext.position.copyFrom(EXT); ext.rotationQuaternion.copyFrom(qRepos); } const j = i >= 0 && jeu(); jet.setEnabled(j); if (j) { jet.scaling.set(0.9 + Math.sin(t * 43) * 0.12, 0.9 + Math.sin(t * 37) * 0.12, 0.96 + Math.sin(t * 29) * 0.05); jet.rotation.z = t * 5; }
  const f = jeu() && E.ep === 'feu'; for (const q of fumees) { q.setEnabled(f); if (!f) continue; const reste = E.feux.slice(E.k).filter(([x]) => Math.sign(x) === q.s).length; q.u = (q.u + dt * 0.55) % 1; const u = q.u, e = (0.7 + u * 1.5) * (reste ? 1 : 0.35); q.scaling.set(e, e, 1); q.position.set(q.s * (1.7 + q.k * 2.3), 0.5 + u * 1.1 + q.k * 0.2, 1.1 - u * 2.2); q.rotation.set(0, Math.atan2(q.position.x, q.position.z), q.k * 6 + u); }
}
