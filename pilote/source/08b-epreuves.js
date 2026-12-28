
/* ============================================================
   LES ÉPREUVES DU VOL : feu, porte, patrouille, train.
   Chacun a une moitié de la réponse. À partir du troisième vol, une panne peut tomber pendant une épreuve.
   Manche lâché, l'avion suit la vallée, de moins en moins bien selon le niveau.
   ============================================================ */
Object.assign(D, { tEp: 0, porte: 0, arrose: 0, tenu: 0, train: 0, tTrain: 0, salue: 0, menace: 0, jet: 0, X: [0, 0, 0, 0, 0, 0, 0, 0], vise: [0, 0], f: [0, 0, 0], tx: 0, ty: 0, tCmd: -9, air: 0, tDbl: 0 });
const etoiles = n => '★'.repeat(n) + '☆'.repeat(3 - n), YAILE = 0.47;

/* --- déroulé : une épreuve à la fois, jamais dans un orage ni sans radio --- */
function epreuves(dt) {
  D.salue = Math.max(0, D.salue - dt); if (E.etape === 1 && !E.ep && !E.panne && E.radio && !D.orage && E.suite.length && P.z > E.suite[0].z) { const { t, d } = E.suite.shift(); D.tDbl = d ? tire(5, 8) : 0; if (t === 'panne') tomberEnPanne(); else if (t === 'radio') { son.bruit(0.5, 0.7, 2600); couperRadio(); } else if (t !== 'guide' || P.z < R.L - 5700) commencer(t); }
  if (D.tDbl > 0 && (D.tDbl -= dt) <= 0 && !E.panne && E.etape === 1) tomberEnPanne();
  if (E.ep) { D.tEp += dt; if (E.ep === 'feu') feu(dt); else if (E.ep === 'porte') claquer(dt); else if (E.ep === 'guide') radioguider(); else saluer(dt); }
  if (!E.train && (P.z > R.L - 3400 && E.ep !== 'guide' || P.z > R.L - 2900 || P.z > R.L - 4500 && !E.ep && !E.panne)) { E.train = 1; D.train = D.tTrain = 0; son.alerte(); dire(); } if (E.train === 1) verrouiller(dt);
}
function commencer(t) { if (t === 'guide') { E.balises = poserBalises(); E.pris = 0; D.tx = D.ty = 0; D.tCmd = -9; P.sx = P.sy = 0; tient.forEach((q, k) => { if (q && q.id === 'manche') tient[k] = null; }); son.tole(); son.alerte(); } E.ep = t; E.nEp++; E.k = 0; D.halte = D.tEp = D.arrose = D.tenu = D.menace = 0; D.porte = 1; if (t === 'feu') { D.f = melange([0.45, 0.6, 0.78]); D.res = 1; D.vide = 0; son.bruit(0.8, 0.7, 500); son.alerte(); crier('POUET !'); } if (t === 'porte') { son.tole(); son.cris(); crier('VLAM !', V(-0.45, 1.15, 0.4)); D.secousse = 1; } if (t === 'patrouille') { son.bruit(2.2, 0.8, 900); son.alerte(); } secouer(0.8, 300); dire(); }
function reussir(mot, p) { E.ep = ''; E.k = 0; son.accroche(); crier(mot, p); secouer(0.6, 200); dire(); }

/* --- feu : trois foyers qui grossissent, cachés par la fumée. La tour choisit lequel éteindre d'abord --- */
function feu(dt) {
  let fort = 0; const pousse = 0.026 * (1 + 0.1 * (E.niveau - 1)); D.f.forEach((f, i) => { if (f > 0) { D.f[i] = Math.min(1, f + pousse * dt); fort += f > 0.97 ? 1.9 : 0.3 + 0.5 * f; } }); abimer(dt * 0.0042 * fort, 'feu'); if (!jeu()) return;
  const i = tient.findIndex(q => q && q.id === 'extincteur'); if (i < 0) { D.jet = 0; D.res = Math.min(1, D.res + dt / 9); return; } if (D.vide && (D.res += dt / 9) > 0.3) D.vide = 0; if (!D.vide && (D.res -= dt / 7) <= 0) { D.res = 0; D.vide = 1; son.rate(); } D.jet = D.vide ? 0 : 1; if (!D.jet) return; const o = corps.mains[i], d = V(0, 0, 1).applyRotationQuaternion(corps.mq[i]), k = d.y < -0.02 ? Math.min((YAILE - o.y) / d.y, 7) : 7; D.vise = [o.x + d.x * k, o.z + d.z * k];
  if (T - (D.tMousse || 0) > 0.09) { D.tMousse = T; son.bruit(0.16, 0.34, 3400); vibrer(i, 0.25, 60); }
  E.feux.forEach(([x, z], j) => { if (D.f[j] <= 0) return; if (Math.hypot(D.vise[0] - x, (D.vise[1] - z) * 0.8) > 0.42 + 0.1 * Math.abs(x)) return; vibrer(i, 0.8, 60); if ((D.f[j] -= dt * 0.55) > 0) return; D.f[j] = 0; son.bruit(1.1, 0.8, 4200); crier('PSCHIT !'); if (++E.k < 3) dire(); }); if (E.k === 3) reussir('PSCHIT !');
}
/* --- radioguidage : le manche est cassé. La tour pilote sans rien voir, le passager la guide vers trois faisceaux --- */
function radioguider() {
  const b = E.balises[E.k]; if (!b || P.z < b[1]) return; const bon = Math.abs(P.x - b[0]) < dur('faisceau'); if (bon) { E.pris++; son.accroche(); secouer(0.7, 200); crier('BIEN VU !'); } else { chrono += 9; son.rate(); secouer(0.5, 300); crier('RATÉ'); }
  if (++E.k === 3) { son.clonc(); reussir('ROGER !'); } else dire();
}
/* --- porte : on tire entre deux rafales, sinon le vent l'arrache des mains --- */
const poigneePorte = () => { const a = D.porte * 0.48, c = Math.cos(a), s = Math.sin(a); return V(porte.position.x + POIGNEE.x * c + POIGNEE.z * s, POIGNEE.y, porte.position.z - POIGNEE.x * s + POIGNEE.z * c); };
function claquer(dt) {
  const i = tient.findIndex(q => q && q.id === 'porte'), v = vent(D.tEp, E); D.secousse = Math.max(D.secousse, v.r ? 0.45 : 0.16); D.tire = 0; if (Math.random() < dt * (v.r ? 9 : 3)) son.bruit(0.4, v.r ? 0.5 : 0.18, 600);
  if (i >= 0) { const u = clamp((corps.mains[i].x - depart[i].x) / 0.16); D.tire = u; if (v.r && D.tEp - (D.tArrache || -9) > 0.5) { D.retenue = (D.retenue || 0) + dt; vibrer(i, 1, 60); if (D.retenue > 0.32) { D.retenue = 0; tient[i] = null; D.tArrache = D.tEp; D.porte = clamp(D.porte + 0.34); son.tole(); crier('VLAM !', V(-0.45, 1.15, 0.4)); secouer(1, 250); abimer(0.03, 'relief'); } } else if (!v.r) { D.retenue = 0; D.porte = Math.max(0, D.porte - dt * dur('porte') * u); if (u > 0.2) vibrer(i, 0.2 + 0.4 * u, 60); } } else { D.retenue = 0; D.porte = clamp(D.porte + dt * (v.r ? 0.1 : 0.015)); }
  if (D.porte <= 0.02) { D.porte = 0; tient.forEach((q, k) => { if (q && q.id === 'porte') tient[k] = null; }); son.clonc(); reussir('CLAC !', V(-0.45, 1.15, 0.4)); }
}
/* --- patrouille : la tour a le code, le pilote mime --- */
/* les gestes se lisent par rapport au buste, pas à l'avion : le passager est souvent tourné vers la patrouille.
   On ne connaît pas l'angle du buste, donc on essaie ceux qui sont possibles : entre l'avion et le regard, et celui que donnent deux bras écartés */
let anglesB = [0], angleB = 0; const tourneB = (m, a) => { const x = m.x - corps.tete.x, z = m.z - corps.tete.z, c = Math.cos(a), s = Math.sin(a); return V(x * c - z * s, m.y - corps.tete.y, x * s + z * c); };
function lireBuste() { const f = torF.copyFrom(torZ); f.rotateByQuaternionToRef(corps.q, f); const r = Math.hypot(f.x, f.z) > 0.25 ? clamp(Math.atan2(f.x, f.z), -1.9, 1.9) : 0, [g, d] = corps.mains, L = [0.5, 0.75, 0.25, 1, 0].map(k => r * k), dx = d.x - g.x, dz = d.z - g.z; if (Math.hypot(dx, dz) > 0.35) { const a = Math.atan2(-dz, dx); if (Math.abs(a - r / 2) < 1.1) L.unshift(a); } anglesB = L; }
const torF = V(0, 0, 0), geste = (i, large) => { const q = GESTES[i], [g, d] = corps.mains; for (const a of large ? anglesB : [angleB]) if (q.ok(tourneB(g, a), tourneB(d, a))) { if (large) angleB = a; return true; } return false; }, mainsTete = () => corps.mains.map(m => tourneB(m, angleB));
function saluer(dt) {
  if (D.tEp < 3) return; if (!D.halte) { D.halte = 1; son.dit('halte', 0, true); } lireBuste(); const libre = !tient[0] && !tient[1], bon = libre && geste(E.gestes[E.k], true); if (!bon) angleB += (anglesB[0] - angleB) * Math.min(1, dt * 5); D.tenu = bon ? D.tenu + dt / 0.7 : Math.max(0, D.tenu - dt * 0.8); if (bon) secouer(0.3, 50); else D.menace += dt;
  // un autre geste du carnet tenu trop longtemps : la patrouille s'impatiente, mais ce qui est réussi reste réussi
  const av = E.k ? E.gestes[E.k - 1] : -1, faux = libre && !bon && D.tEp > 9 ? GESTES.findIndex((q, i) => i !== av && i !== E.gestes[E.k] && geste(i)) : -1; D.faux = faux >= 0 || D.faux < 0 ? D.faux + dt : 0; if (D.faux > 2.4) { D.faux = -1.5; D.menace += 5; son.rate(); son.dit('negatif', 0.2); secouer(0.6, 250); crier('RATÉ'); }
  if (D.tenu >= 1) { D.tenu = D.menace = 0; D.salue = 1; son.bip(E.k % 4); if (++E.k === E.gestes.length) { son.dit('passez', 0.5, true); return reussir('ROGER !', V(-0.4, 1.25, 0.5)); } son.dit('suivant', 0.2, true); crier('BIEN VU !', V(-0.4, 1.25, 0.5)); dire(); }
  if (D.menace > 40) { D.menace = 10; for (let k = 0; k < 7; k++) son.bruit(0.07, 0.8, 1400, k * 0.08); crier('RATATATA', V(-0.4, 1.25, 0.5)); secouer(1, 500); D.secousse = 1; abimer(0.08, 'relief'); }
}
/* --- train : quatre tours, dans un sens que seule la tour connaît, et s'arrêter au bon moment --- */
let angleM = 0; const TOURS = 4, poigneeMan = () => MAN.add(V(-0.045, Math.cos(angleM) * RMAN, Math.sin(angleM) * RMAN));
function tourner(da) { const n = Math.floor(angleM / 0.52); angleM += da; if (Math.floor(angleM / 0.52) !== n) { son.cran(); for (const i of [0, 1]) if (tient[i] && tient[i].id === 'manivelle') vibrer(i, 0.35, 18); } if (E.train !== 1 || !jeu()) return; { const s = E.sens * (E.niveau > 2 && D.train > 0.5 ? -1 : 1), a0 = D.train; D.train = Math.max(0, D.train + da * s / (TAU * TOURS)); if (E.niveau > 2 && a0 <= 0.5 && D.train > 0.5) { son.clonc(); secouer(0.7, 120); } } D.bouge = 0.25; if (D.train > 1.14) { D.train = 0.45; D.tTrain = 0; son.clonc(); son.prout(); crier('CLONK !', V(0.42, 1.1, 0.35)); secouer(0.8, 200); } }
function verrouiller(dt) { D.bouge = Math.max(0, (D.bouge || 0) - dt); D.tTrain = Math.abs(D.train - 1) < dur('train') && !D.bouge ? D.tTrain + dt / 0.6 : 0; if (D.tTrain >= 1) { E.train = 2; son.clonc(); son.accroche(); crier('CLAC !', V(0.42, 1.1, 0.35)); secouer(0.8, 200); dire(); } }

/* --- prises --- */
prise({ id: 'extincteur', r: 0.16, p: () => { const i = tient.findIndex(q => q && q.id === 'extincteur'); return i >= 0 ? corps.mains[i] : EXT; }, prendre: () => { son.clac(); }, tenir: () => { } });
prise({ id: 'porte', r: 0.24, p: poigneePorte, si: () => E.ep === 'porte', prendre: () => { D.retenue = 0; }, tenir: () => { } });
prise({ id: 'manivelle', tenue: 'barre', r: 0.11, p: poigneeMan, prendre: i => { base[i] = { a: Math.atan2(corps.mains[i].z - MAN.z, corps.mains[i].y - MAN.y) }; }, tenir: i => { const y = corps.mains[i].y - MAN.y, z = corps.mains[i].z - MAN.z; if (Math.hypot(y, z) < 0.025) return; const a = Math.atan2(z, y), d = plie(a - base[i].a); base[i].a = a; if (Math.abs(d) < 1.4) tourner(d); } });

/* --- ce que lit le pilote --- */
function phraseEpreuve() {
  if (E.ep === 'feu') return ['L’aile brûle !', tient.some(q => q && q.id === 'extincteur') ? `Vise par la fenêtre ouverte. Seule la tour voit les flammes. Encore ${3 - E.k}.` : 'Prends l’extincteur rouge, à ta gauche.'];
  if (E.ep === 'porte') return ['La porte est ouverte !', 'Tire la poignée jaune, lâche pendant les rafales. La tour les voit venir.'];
  if (E.ep === 'patrouille') return ['Une patrouille, à gauche', D.tEp < 3 ? 'Elle vient voir qui pilote.' : D.tenu > 0.05 ? 'Oui, tiens la pose…' : `${E.k ? `${E.k} sur ${E.gestes.length}. ` : 'Décris son insigne à la tour. '}Lâche tout et fais ses gestes en grand.`];
  if (E.ep === 'guide') return ['Le manche est cassé !', `La tour pilote à ta place, à l’aveugle. Guide-la au-dessus des faisceaux. ${E.k + 1} sur 3.`];
  if (E.train === 1 && !E.panne) return ['Sors le train', 'Tourne la manivelle à ta droite. La tour voit les roues, et le sens peut changer.'];
  return null;
}
/* --- huit nombres pour l'écran de la tour --- */
function mesuresEpreuve() { if (E.ep === 'feu') return [D.vise[0], D.vise[1], D.jet, ...D.f, D.res, D.vide || 0]; if (E.ep === 'porte') return [D.porte, D.tire || 0, tient.some(q => q && q.id === 'porte') ? 1 : 0, 0, 0, 0, 0, 0]; if (E.ep === 'patrouille') { const [g, d] = mainsTete(); return [g.x, g.y, g.z, d.x, d.y, d.z, D.tenu, D.menace]; } if (E.etape === 3) return [...D.frein, ...D.chaud, ...D.fume, 0, 0]; return [0, 0, 0, 0, 0, 0, 0, 0]; }

/* --- image --- */
const qRepos = B.Quaternion.Identity();
function imageEpreuves(dt, t) {
  porte.rotation.y = (E.ep === 'porte' && jeu() ? D.porte : 0) * 0.48 + (E.ep === 'porte' ? Math.sin(t * 31) * 0.012 * D.porte : 0); manivelle.rotation.x = angleM;
  const i = tient.findIndex(q => q && q.id === 'extincteur'); if (i >= 0) { ext.position.copyFrom(corps.mains[i]); ext.rotationQuaternion.copyFrom(corps.mq[i]); } else { ext.position.copyFrom(EXT); ext.rotationQuaternion.copyFrom(qRepos); } const j = i >= 0 && jeu(); jet.setEnabled(j); if (j) { jet.scaling.set(0.9 + Math.sin(t * 43) * 0.12, 0.9 + Math.sin(t * 37) * 0.12, 0.96 + Math.sin(t * 29) * 0.05); jet.rotation.z = t * 5; }
  const f = jeu() && E.ep === 'feu'; for (const q of fumees) { q.setEnabled(f); if (!f) continue; const reste = E.feux.filter(([x], j) => Math.sign(x) === q.s && D.f[j] > 0).length; q.u = (q.u + dt * 0.55) % 1; const u = q.u, e = (0.7 + u * 1.5) * (reste ? 1 : 0.35); q.scaling.set(e, e, 1); q.position.set(q.s * (1.7 + q.k * 2.3), 0.5 + u * 1.1 + q.k * 0.2, 1.1 - u * 2.2); q.rotation.set(0, Math.atan2(q.position.x, q.position.z), q.k * 6 + u); }
  D.vitre = (D.vitre || 0) + ((f ? 1 : 0) - (D.vitre || 0)) * Math.min(1, dt * 3); vitresAv.forEach((v, k) => { v.position.y = (k ? 1.195 : 1.19) - D.vitre * 0.56; v.setEnabled(D.vitre < 0.97); }); // les vitres descendent pour arroser l'aile
  // faisceaux des projecteurs, et manche cassé qui reste dans la main
  const gd = jeu() && E.ep === 'guide'; faisceaux.forEach((n, i) => { const b = gd && i >= E.k && E.balises[i]; n.setEnabled(!!b); if (b) { n.position.set(b[0], hauteur(b[0], b[1]), b[1]); n.scaling.x = n.scaling.z = i === E.k ? 1 + 0.12 * Math.sin(t * 4) : 0.55; } });
  if (gd) { manche.rotationQuaternion = corps.mq[1]; const p = corps.mains[1].y < -1 ? V(0.24, 0.62, 0.34) : corps.mains[1]; V(0, -0.42, 0).rotateByQuaternionToRef(corps.mq[1], manche.position).addInPlace(p); } else if (manche.rotationQuaternion) { manche.rotationQuaternion = null; manche.position.set(MANCHE.x, 0.3, MANCHE.z); }
}
