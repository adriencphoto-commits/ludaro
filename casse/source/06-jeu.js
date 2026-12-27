
/* ============================================================
   LE JEU : le casque décide de tout, le téléphone envoie ses ordres.
   Principe : le téléphone sait, le casque fait.
   ============================================================ */
let role = '', E = nouvelleManche('attente'), alarme = 0, T = 0, chrono = 0, tPartie = 0, tFin = 0, tenu = -1, tCouic = 0, tVu = 0, enJeu = false, xrOn = false;
let rid = RID.min, tireRideau = -1, cadreEn = -1, cadreOk = 0, calme = 0, expose = 0, nSonne = 0, tSonne = 0, noir = 0; // rideau tiré, main sur le rideau, main sur le cadre, portrait crédible, immobilité, ce que le garde voit, sonneries
/* instruments : angle du cadran et de la tourelle, manivelle, hauteur du crochet, tension, compte à rebours, aiguille, poids en main (0 rien), avancement d'une tenue */
const D = { cadran: 0, laser: 0, manche: 0, pic: 0, tension: 0, tAl: 0, aig: 0, poids: 0, prog: 0, bloque: 0, faux: 0, echange: 0 };
const G = { etat: 0, g: 0.5, but: 0.5, porte: 0, t: 0, dur: 1, proch: R.premiere, humeur: 1, revenu: 0, note: 0, sem: 0, appel: -1 }; // état : 0 ronde, 1 vient, 2 regarde, 3 répond au téléphone
const corps = { tete: V(0, 1.65, 0), avT: V(0, 1.65, 0), vitT: 0, q: B.Quaternion.Identity(), mains: [V(0, -5, 0), V(0, -5, 0)], mq: [B.Quaternion.Identity(), B.Quaternion.Identity()], av: [V(0, 0, 0), V(0, 0, 0)], vit: [0, 0] };
const net = new Net('ludaro-capy-', 'casse3');
const dire = () => { if (role === 'hote') net.tell({ k: 'etat', E }); };
const crier = (t, p) => { mot(t, p); net.tell({ k: 'mot', t, p: [p.x, p.y, p.z] }); };
const vibrer = (i, g, d) => { try { const s = manettes[i]; const h = s && s.inputSource.gamepad && s.inputSource.gamepad.hapticActuators; if (h && h[0]) h[0].pulse(g, d); } catch (e) { } };
const manettes = [null, null], action = () => E.etape === 2 ? E.actions[E.act] : '', mur = nom => E.niches.indexOf(nom);

/* --- déroulé --- */
function lancer() { E = nouvelleManche('jeu'); alarme = 0; chrono = tPartie = 0; tenu = cadreEn = tireRideau = -1; rid = RID.min; nSonne = tSonne = 0; for (const k in D) D[k] = 0; tient.fill(null); Object.assign(G, { etat: 0, g: 0.5, but: 0.3, proch: R.premiere, humeur: 1, revenu: 0, appel: -1 }); son.bravo(); dire(); }
function finir(ph, motif = '') { E.phase = ph; E.motif = motif; E.duree = Math.round(chrono); tFin = 0; tient.fill(null); ph === 'perdu' ? son.perdu() : son.bravo(); for (const i of [0, 1]) vibrer(i, 1, 400); if (ph === 'perdu') cage.position.set(corps.tete.x, 3, corps.tete.z); dire(); }
function monter(x) { alarme = clamp(alarme + x); if (alarme >= 1 && E.phase === 'jeu') finir('perdu', 'garde'); }
/* un bruit fait venir le garde par la porte la plus proche de lui */
function bruit() { if (G.etat === 2) monter(R.desordre); else if (G.etat !== 1) venir(Math.abs(G.g - PORTES[0].g) < Math.abs(G.g - PORTES[1].g) ? 0 : 1, R.alerteBruit); else G.dur = Math.min(G.dur, G.t + R.alerteBruit); }
function rater(p) { son.prout(); crier('RATÉ', p); for (const i of [0, 1]) vibrer(i, 0.8, 160); bruit(); }
function preparer() { E.k = 0; D.prog = D.bloque = D.faux = 0; const a = action(); if (a === 'coffre') D.cadran = 0; if (a === 'laser') { D.laser = 0; D.manche = 0; } }
function reussir(p) { son.bravo(); crier('CLAC !', p); for (const i of [0, 1]) vibrer(i, 0.7, 200); E.act++; tient.fill(null); if (E.act === 3) { E.etape = 3; son.porte(1); } else preparer(); dire(); }
function baisser(k) { if (E.leves[k]) return; E.leves[k] = 1; const p = surMur(TABLEAUX[mur('courant')], 0, 0.1, -0.2); if (k === E.levier) { E.etape = 1; E.al = 0; D.tAl = R.alarme + 6; son.coupure(); crier('CLAC !', p); } else rater(p); dire(); }
function debrancher(k) { E.deb[k] = 1; const p = ALARMES[k].p.scale(0.88); if (k === E.alarmes[E.al]) { son.clin(); crier('POP !', p); D.tAl = R.alarme; if (++E.al === 3) { E.etape = 2; preparer(); son.bravo(); } } else rater(p); dire(); }
function couper(i) { const p = surMur(TABLEAUX[mur('fils')], 0, 0.1, -0.2); if (E.coupes[i]) return; if (i === E.fils[E.k] && D.aig < R.vertAiguille) { E.coupes[i] = 1; son.clac(); crier('TCHAC', p); if (++E.k === 2) return reussir(p); } else rater(p); dire(); }
function essayer(i) { const p = POSTES.cles.p.scale(0.85); if (i === E.bonne) reussir(p); else rater(p); }
function ordre(m) { // reçu du téléphone
  if (m.k === 'go' && enJeu && E.phase !== 'jeu') lancer(); if (E.phase !== 'jeu') return;
  if (m.k === 'sonne' && [0, 1].includes(m.i) && tSonne <= 0 && G.etat !== 3) { tSonne = R.sonneRepos; nSonne++; son.dring(); crier('DRING', V(m.i ? 1.15 : -1.15, 1.9, -0.2)); if (G.etat === 2) { G.dur = Math.min(G.dur, G.t + 1.2); G.appel = m.i; } else repondre(m.i); }
}

/* --- garde --- */
function venir(p, mini) { G.etat = 1; G.porte = p; G.t = 0; G.dur = Math.max(mini, Math.abs(G.g - PORTES[p].g) / (mini === R.alerte ? R.pas : R.pas * 2)); }
function repondre(i) { G.etat = 3; G.but = i; G.t = 0; G.dur = Math.max(1.5, R.sonne - nSonne * 0.4); } // il s'habitue
const lacet = q => Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x ** 2 + q.y ** 2));
/* ce que le garde voit de toi : 1 tête, 2 buste, 4 et 8 les mains */
function regarder() {
  const o = PORTES[G.porte].oeil, t = corps.tete, vu = p => !cache(o, p, rid); cadreOk = 0;
  if (cadreEn >= 0) { const c = cadre.position, d = t.subtract(o), l = d.length(); d.scaleInPlace(1 / l); const w = c.subtract(o), k = B.Vector3.Dot(w, d), n = V(0, 0, 1).applyRotationQuaternion(cadre.rotationQuaternion); if (k < l && l - k < 0.6 && w.subtract(d.scale(k)).length() < 0.15 && Math.abs(B.Vector3.Dot(n, d)) > 0.6) { if (calme > 0.35) { cadreOk = 1; return 0; } } }
  const y = lacet(corps.q), ep = s => t.add(V(Math.cos(y) * 0.17 * s, -0.27, -Math.sin(y) * 0.17 * s)); let v = (vu(t) ? 1 : 0) + ([-1, 0, 1].some(s => vu(ep(s))) ? 2 : 0); // buste et épaules sont déduits de la tête, les jambes ne comptent pas
  for (const i of [0, 1]) if (corps.mains[i].y > -1 && vu(corps.mains[i])) v += 4 << i; return v;
}
function ronde(dt) {
  G.t += dt; const p = PORTES[G.porte]; expose = 0; cadreOk = 0;
  if (G.etat === 0) { const d = G.but - G.g; G.g += Math.sign(d) * Math.min(Math.abs(d), R.pas * dt); if (Math.abs(d) < 0.01) G.but = 0.08 + Math.random() * 0.84; G.proch -= dt; if (G.proch <= 0) { G.humeur = Math.random() < 0.35 ? 0 : Math.random() < 0.65 ? 1 : 2; G.revenu = 0; venir(Math.random() < 0.5 ? 0 : 1, R.alerte); } }
  else if (G.etat === 1) { G.g += (p.g - G.g) * Math.min(1, dt / Math.max(G.dur - G.t, dt)); const r = G.dur - G.t; if (r < 3.2 && (G.sem -= dt) <= 0) { G.sem = 0.46; son.semelle(p.x * 0.9, 0.9 - r * 0.22); } if (r <= 0) { G.etat = 2; G.t = 0; G.dur = R.regard[G.humeur]; G.note = 0; son.porte(1); } }
  else if (G.etat === 2) {
    if (G.t > R.grace) {
      if (!G.note) { G.note = 1; if (E.ouverts.some(Boolean)) { G.dur += 2.5; son.hein(); son.voix('hein'); crier('HEIN ?', V(p.x * 0.85, 1.95, 0.7)); monter(R.desordre); if (E.phase !== 'jeu') return; } }
      expose = regarder(); if (expose) { monter(dt * ((expose & 1 ? R.tete : 0) + (expose & 2 ? R.buste : 0) + (expose & 4 ? R.main : 0) + (expose & 8 ? R.main : 0))); if (T - tVu > 0.35) { if (T - tVu > 1.6) { crier('VU !', V(p.x * 0.85, 1.95, 0.7)); son.voix('qui'); } tVu = T; son.vu(); for (const i of [0, 1]) vibrer(i, 0.4, 90); } if (E.phase !== 'jeu') return; }
    }
    if (G.t >= G.dur) { son.porte(0); G.t = 0; if (G.appel >= 0) { repondre(G.appel); G.appel = -1; } else if (G.humeur === 2 && !G.revenu) { G.revenu = 1; venir(G.porte, 5); } else { if (!expose) son.voix(cadreOk ? 'portrait' : 'rien'); G.etat = 0; G.proch = tire(...R.ronde); } }
  } else { const d = G.but - G.g; if (Math.abs(d) > 0.01) { G.g += Math.sign(d) * Math.min(Math.abs(d), R.pas * 2.4 * dt); G.t = 0; } else if (G.t > G.dur) { G.etat = 0; G.but = 0.5; G.proch = Math.max(G.proch, 12); } }
  if (G.etat !== 2) alarme = Math.max(0, alarme - R.oubli * dt);
}

/* --- prises : tout ce qu'une main peut attraper. p : où, r : portée, si : quand, prendre, tenir, lacher, porte : on se déplace avec --- */
const tient = [null, null], depart = [V(0, 0, 0), V(0, 0, 0)], angleM = [0, 0], prises = [], prise = o => { prises.push(o); return o; }, jeu = () => E.phase === 'jeu';
const bord = () => V(RID.a.x + RID.d.x * rid * RID.l, 1.2, RID.a.z + RID.d.z * rid * RID.l);
/* angle du poignet, et angle de la main autour d'un centre, vus face au mur, sens horaire positif */
const roulis = (i, a) => { const u = V(0, 1, 0).applyRotationQuaternion(corps.mq[i]); return Math.atan2(B.Vector3.Dot(u, droite(a)), u.y); }, orbite = (i, c, a) => { const d = corps.mains[i].subtract(c); return Math.atan2(B.Vector3.Dot(d, droite(a)), d.y); };
TABLEAUX.forEach((t, j) => prise({ id: 'portrait', r: 0.27, si: () => jeu() || E.phase === 'attente', p: () => E.ouverts[j] ? surMur(t, -0.3, 0, -0.22) : surMur(t, 0, 0, -0.03), prendre: () => { E.ouverts[j] = E.ouverts[j] ? 0 : 1; E.ouverts[j] ? son.bip(2) : son.clac(); dire(); return false; } }));
[0.13, 0, -0.13].forEach((y, k) => prise({ id: 'levier', r: 0.075, si: () => jeu() && E.etape === 0 && E.ouverts[mur('courant')] && !E.leves[k], p: () => surMur(TABLEAUX[mur('courant')], 0, y, -0.09), tenir: i => { if (corps.mains[i].y < depart[i].y - 0.045) { baisser(k); return false; } } }));
ALARMES.forEach((a, k) => prise({ id: 'alarme', r: 0.13, si: () => jeu() && E.etape === 1 && !E.deb[k] && (k !== 6 || rid > 0.5 || B.Vector3.Distance(corps.tete, a.p) < 0.7 || rid <= RID.min + 0.02), p: () => surMur(a, 0, -0.05, -0.07), tenir: i => { if (B.Vector3.Distance(corps.mains[i], depart[i]) > R.tire) { debrancher(k); return false; } } }));
prise({ id: 'cadran', r: 0.17, si: () => jeu() && action() === 'coffre' && E.ouverts[mur('coffre')], p: () => surMur(TABLEAUX[mur('coffre')], 0, 0, -0.07), prendre: i => { angleM[i] = roulis(i, TABLEAUX[mur('coffre')].a); }, tenir: i => { const a = roulis(i, TABLEAUX[mur('coffre')].a), d = plie(a - angleM[i]) * 1.6, av = Math.round(D.cadran / R.cran); angleM[i] = a; D.cadran = plie(D.cadran + d); if (Math.round(D.cadran / R.cran) !== av) { son.cran(); vibrer(i, 0.25, 12); } } });
[0, 1, 2, 3, 4].forEach(k => prise({ id: 'fil', k, r: 0.12, si: () => jeu() && action() === 'fils' && E.ouverts[mur('fils')] && !E.coupes[k], p: () => surMur(TABLEAUX[mur('fils')], 0, 0.15 - k * 0.075, -0.05), d: p => { const c = surMur(TABLEAUX[mur('fils')], 0, 0.15 - k * 0.075, -0.05), e = p.subtract(c), x = Math.abs(B.Vector3.Dot(e, droite(TABLEAUX[mur('fils')].a))), h = Math.hypot(e.x, e.z); return Math.abs(e.y) < 0.038 && x < 0.16 && h < 0.17 ? Math.abs(e.y) + 0.02 : 9; }, tenir: () => { } }));
prise({ id: 'manivelle', r: 0.13, si: () => jeu() && action() === 'laser', p: () => surMur(POSTES.laser, Math.sin(D.manche) * 0.115, Math.cos(D.manche) * 0.115, -0.1), prendre: i => { angleM[i] = orbite(i, POSTES.laser.p, 0); }, tenir: i => { const a = orbite(i, POSTES.laser.p, 0), d = plie(a - angleM[i]), av = Math.floor(D.manche / 0.4); angleM[i] = a; D.manche += d; D.laser = plie(D.laser + d / TAU * R.tourRayon); if (Math.floor(D.manche / 0.4) !== av) { son.cran(); vibrer(i, 0.2, 14); } } });
[-1, 1].forEach((s, k) => prise({ id: 'outil', k, r: 0.13, si: () => jeu() && action() === 'crochet', p: () => surMur(POSTES.crochet, s * 0.15, 0, -0.2), tenir: i => { if (k) D.pic = clamp((corps.mains[i].y - depart[i].y) / R.pic); else D.tension = 1; }, lacher: () => { if (k) D.pic = 0; else { D.tension = 0; if (action() === 'crochet' && E.k) { E.k = 0; son.clac(); dire(); } } } }));
const cleEn = [-1, -1], objetEn = [-1, -1];
CLES.forEach(([x, y], k) => prise({ id: 'cle', k, r: 0.085, porte: true, si: () => jeu() && action() === 'cles' && !cleEn.includes(k), p: () => surMur(POSTES.cles, x, y - 0.03, -0.04), prendre: i => { cleEn[i] = k; son.bip(1); }, tenir: i => { if (B.Vector3.Distance(corps.mains[i], surMur(POSTES.cles, 0, 0, -0.08)) < 0.13) { cleEn[i] = -1; essayer(k); return false; } }, lacher: i => { cleEn[i] = -1; } }));
OBJETS.forEach((o, k) => prise({ id: 'objet', k, r: 0.13, porte: true, si: () => jeu() && E.etape === 3 && !objetEn.includes(k) && E.pose !== k, p: () => o.add(V(0, 0.08, 0)), prendre: i => { objetEn[i] = k; son.bip(1); }, tenir: i => { D.poids = E.poids[k]; if (tenu >= 0 && B.Vector3.Distance(corps.mains[i], BUTIN) < 0.2) { objetEn[i] = -1; deposer(k); return false; } }, lacher: i => { objetEn[i] = -1; } }));
prise({ id: 'butin', r: 0.18, porte: true, si: () => jeu() && E.etape === 3 && tenu < 0, p: () => BUTIN.add(V(0, 0.08, 0)), prendre: i => { tenu = i; D.echange = R.echange; son.couic(); dire(); }, tenir: () => { } });
prise({ id: 'cadre', r: 0.32, porte: true, si: () => jeu() && cadreEn < 0, p: () => CROCHET, prendre: i => { cadreEn = i; son.bip(0); }, tenir: () => { }, lacher: () => { cadreEn = -1; son.clac(); } });
prise({ id: 'rideau', r: 0.24, si: () => jeu() && tireRideau < 0, p: () => bord(), d: p => { const b = bord(); return p.y > 0.3 && p.y < 2.1 ? Math.hypot(p.x - b.x, p.z - b.z) : 9; }, prendre: i => { tireRideau = i; son.etoffe(); }, tenir: () => { }, lacher: () => { tireRideau = -1; } });
function deposer(k) { E.pose = k; const p = BUTIN.add(V(0, 0.32, -0.1)); E.etape = 4; if (k === E.cible) { son.bravo(); crier('CHUT…', p); } else rater(p); dire(); }
const proche = p => { let m = null, md = 1; for (const q of prises) if (q.si()) { const d = (q.d ? q.d(p) : B.Vector3.Distance(p, q.p())) / q.r; if (d < md) { md = d; m = q; } } return m; };
const serre = [false, false], vise = [null, null];
function attraper(i, q) { depart[i].copyFrom(corps.mains[i]); vibrer(i, 0.6, 60); if (q.prendre && q.prendre(i) === false) return; tient[i] = q.tenir ? q : null; }
function lacher(i) { const q = tient[i]; tient[i] = null; if (q && q.lacher) q.lacher(i); }
function mains() {
  for (const i of [0, 1]) {
    const g = manettes[i] && manettes[i].inputSource.gamepad, s = !!g && g.buttons.slice(0, 2).some(b => b.pressed), front = s && !serre[i]; serre[i] = s;
    if (!jeu()) { if (front && tFin > 2 && E.phase !== 'attente') return lancer(); }
    if (!s && tient[i] && tient[i].id !== 'butin') lacher(i);
    const autre = tient[1 - i], q = tient[i] ? null : autre && autre.id === 'fil' && corps.mains[i].y > -1 && B.Vector3.Distance(corps.mains[i], autre.p()) < 0.2 ? autre : proche(corps.mains[i]); if (q !== vise[i]) { vise[i] = q; if (q) vibrer(i, 0.2, 18); }
    if (front && q) q === autre ? couper(q.k) : attraper(i, q);
  }
}
/* rideau, cadre et immobilité */
let tEtoffe = 0; function objetsLibres(dt) {
  const a = rid; if (tireRideau === 2) rid = Math.min(1, rid + dt * 1.6); else if (tireRideau >= 0) { const m = corps.mains[tireRideau]; rid = clamp(((m.x - RID.a.x) * RID.d.x + (m.z - RID.a.z) * RID.d.z) / RID.l + 0.03, RID.min, 1); } else rid = Math.max(RID.min, rid - dt * 0.45); if (Math.abs(rid - a) > 0.004 && tireRideau >= 0 && T - tEtoffe > 0.16) { tEtoffe = T; son.etoffe(); }
  poserCadre(); const v = B.Vector3.Distance(corps.avT, corps.tete) / Math.max(dt, 0.005); corps.avT.copyFrom(corps.tete); corps.vitT += (Math.min(v, 5) - corps.vitT) * 0.25; calme = corps.vitT < 0.22 && (cadreEn < 0 || corps.vit[cadreEn] < 0.32) ? calme + dt : 0;
}
function poserCadre() { if (cadreEn < 0) { cadre.position.copyFrom(CROCHET); B.Quaternion.RotationYawPitchRollToRef(Math.PI / 2, 0, 0, cadre.rotationQuaternion); } else { cadre.rotationQuaternion.copyFrom(corps.mq[cadreEn]); cadre.position.copyFrom(corps.mains[cadreEn]).addInPlace(V(0, 0.27, 0).applyRotationQuaternion(corps.mq[cadreEn])); } }

/* --- étape en cours --- */
function epreuve(dt) {
  if (E.etape === 1) { if (G.etat !== 2) D.tAl -= dt; if (D.tAl < 5 && Math.ceil(D.tAl) !== Math.ceil(D.tAl + dt)) son.tic(); if (D.tAl <= 0) { const p = ALARMES[E.alarmes[E.al]].p.scale(0.88); son.sirene(); crier('DRIIING', p); D.tAl = R.alarme; bruit(); } }
  const a = action(); D.poids = 0;
  if (a === 'coffre') { const m = tient.some(q => q && q.id === 'cadran'), d = plie(E.crans[E.k] - D.cadran); D.prog = m && Math.abs(d) < R.cran * 1.3 ? D.prog + dt / R.tenue : 0; if (D.prog >= 1) { D.prog = 0; son.clonc(); crier('CLONC', surMur(TABLEAUX[mur('coffre')], 0, 0.25, -0.2)); for (const i of [0, 1]) vibrer(i, 1, 120); if (++E.k === 3) return reussir(surMur(TABLEAUX[mur('coffre')], 0, 0.25, -0.2)); dire(); } }
  if (a === 'fils') D.aig = 0.5 + 0.5 * Math.cos(T * TAU / R.aiguille);
  if (a === 'laser') { let v = -1; for (let i = 0; i < R.recepteurs; i++) if (Math.abs(plie(angleRec(i) - D.laser)) < R.demiRayon) v = i; const bon = v === E.rayons[E.k]; D.prog = bon ? D.prog + dt / R.tenueRayon : 0; D.faux = v > 0 && !bon && !(E.k && v === E.rayons[0]) && !tient.some(q => q && q.id === 'manivelle') ? D.faux + dt : 0; if (D.faux > 2) { D.faux = -6; rater(bout(angleRec(v)).scale(0.85)); } if (D.prog >= 1) { D.prog = 0; son.clonc(); if (++E.k === 2) return reussir(POSTES.laser.p.scale(0.85)); crier('CLIC', bout(angleRec(v)).scale(0.85)); dire(); } }
  if (a === 'crochet') { const z = E.pins[E.k], h = D.pic; if (D.bloque) { D.prog = 0; if (h < 0.12) D.bloque = 0; } else if (D.tension && h > z + 0.17) { D.bloque = 1; son.clac(); vibrer(0, 0.6, 50); vibrer(1, 0.6, 50); } else if (D.tension && Math.abs(h - z) < R.zone) { D.prog += dt / R.tenuePic; if (D.prog >= 1) { D.prog = 0; D.bloque = 1; son.bip(E.k); crier('CLIC', POSTES.crochet.p.add(V(0, 0.28, -0.2))); for (const i of [0, 1]) vibrer(i, 1, 60); if (++E.k === 4) return reussir(POSTES.crochet.p.add(V(0, 0.3, -0.2))); dire(); } } else D.prog = 0; }
  for (const i of [0, 1]) { const q = tient[i]; if (q && q.tenir(i, dt) === false) tient[i] = null; }
  if (E.etape === 3 && tenu >= 0) { D.echange -= dt; if (D.echange <= 0) { E.etape = 4; rater(BUTIN.add(V(0, 0.32, -0.1))); dire(); } }
  if (E.etape === 4) { tCouic -= dt; if (corps.vit[Math.max(tenu, 0)] > R.vitesseCouic && tCouic <= 0) { tCouic = 1.2; son.couic(); crier('COUIC', corps.mains[Math.max(tenu, 0)].add(V(0, 0.28, 0))); vibrer(tenu, 1, 100); bruit(); } if (jeu() && Math.hypot(corps.tete.x, corps.tete.z) < 0.36 && corps.tete.y < R.accroupi) finir('gagne'); }
}
let tTic = 0; function regles(dt) {
  T += dt; objetsLibres(dt); if (!jeu()) { tFin += dt; for (const i of [0, 1]) { const q = tient[i]; if (q && q.tenir(i, dt) === false) tient[i] = null; } return; }
  tPartie += dt; tSonne = Math.max(0, tSonne - dt); if (E.etape) chrono += dt; const reste = R.duree - chrono; if (reste <= 0) return finir('perdu', 'temps'); if (reste < 30 && Math.ceil(reste) !== tTic) { tTic = Math.ceil(reste); son.tic(); }
  ronde(dt); if (!jeu()) return; epreuve(dt); if (!jeu()) return;
  if (G.etat !== 2) son.musique(G.etat === 1 ? 0.8 : 0.1, E.etape === 4 || reste < 30); // silence quand il regarde
}

/* --- textes du casque : un titre, une phrase --- */
const resultat = () => E.phase === 'perdu' ? E.motif === 'temps' ? 'Trop tard, le musée ouvre !' : 'Pris la patte dans le sac !' : 'Capybara volé !';
const GESTES = { coffre: 'Attrape la molette et tourne le poignet. Ton complice te dit quand t’arrêter.', fils: 'Tiens un fil d’une main, coupe de l’autre. Attends le signal.', laser: 'Tourne la manivelle au mur. Ton complice voit où viser.', crochet: 'Garde l’outil rouge dans une main. De l’autre, lève doucement le bleu.', cles: 'Décris les dents des clés, puis essaie la bonne dans la serrure.' };
function phrase() {
  if (net.cut) return ['Liaison coupée', 'On attend ton complice…']; if (E.phase === 'attente') return ['Prêt ?', 'Attrape avec la gâchette ou la poignée. Essaie sur un portrait.'];
  if (!jeu()) return [resultat(), E.phase === 'gagne' ? `En ${heure(E.duree)}. Gâchette pour rejouer.` : E.motif === 'garde' ? 'Écoute ton complice et cache-toi plus tôt. Gâchette pour rejouer.' : 'Gâchette pour rejouer.'];
  if (G.etat === 2) return ['Chut…', 'Ne bouge plus.'];
  if (E.etape === 0) return ['Coupe le courant', 'Le tableau électrique est derrière un portrait. Ton complice sait lequel.'];
  if (E.etape === 1) return [`Alarmes : ${E.al} sur 3`, 'Ton complice voit laquelle est armée. Attrape sa fiche jaune et tire.'];
  if (E.etape === 2) return [`${ACTIONS[action()]} (${E.act + 1} sur 3)`, ['coffre', 'fils'].includes(action()) && !E.ouverts[mur(action())] ? 'C’est derrière un portrait. Demande lequel.' : GESTES[action()]];
  if (E.etape === 3) return tenu >= 0 ? ['Vite !', 'Pose l’objet à sa place.'] : ['L’échange', 'Sur la caisse, trouve un objet aussi lourd que lui.'];
  return ['Fuis !', 'Doucement, il couine. Accroupis-toi sur la trappe.'];
}

/* --- image commune aux deux --- */
const vert = B.Color3.FromHexString('#49d6a4'), rouge = B.Color3.FromHexString('#ff3b55'), ambre = B.Color3.FromHexString('#e6ae35'), eteint = B.Color3.FromHexString('#3a2a24'), qT = new B.Quaternion(), qP = B.Quaternion.Identity(); let entreeG = 0;
function image(dt, t) {
  const op = role === 'client'; peindre(E, op); B.Color3.LerpToRef(vert, rouge, clamp(alarme * 1.3), corniche.emissiveColor); if (alarme > 0.7 && jeu()) corniche.emissiveColor.scaleInPlace(0.65 + 0.35 * Math.sin(t * 12)); afficherHeure(E.phase === 'attente' ? R.duree : R.duree - chrono);
  const k = 1 - Math.exp(-dt * 9), la = jeu() && G.etat === 2 && G.t < G.dur - 0.35, nuit = jeu() && E.etape > 0 ? op ? 0.35 : la ? 0.6 : 1 : 0; noir += (nuit - noir) * Math.min(1, dt * 5); eclairage(E.phase === 'perdu' ? 1 : alarme * 0.9, t, noir);
  tableaux.forEach((x, i) => { x.a += ((E.ouverts[i] ? 1.95 : 0) - x.a) * k; x.gond.rotation.y = x.a; niches[E.niches[i]].scaling.z = Math.max(0.06, Math.min(1, x.a / 1.2)); });
  leviers.forEach((l, i) => { l.rotation.x += ((E.leves[i] ? -0.7 : 0.7) - l.rotation.x) * k; }); cadran.rotation.z = -D.cadran; cables.forEach(([g, d], i) => { const c = E.coupes[i] ? 1.1 : 0, p = tient.some(q => q && q.id === 'fil' && q.k === i) ? -0.014 : 0; g.rotation.z += (c - g.rotation.z) * k; d.rotation.z += (-c - d.rotation.z) * k; g.position.z = d.position.z = -0.03 + p; });
  manivelle.rotation.z = -D.manche; const lz = action() === 'laser'; tourelle.rotation.y = D.laser; rayon.setEnabled(lz); if (lz) { const b = bout(D.laser), l = Math.hypot(b.x - TOURELLE.x, b.z - TOURELLE.z) - 0.13; rayon.scaling.y = l; rayon.position.z = l / 2; } recepteurs.forEach((m, i) => { const pris = lz && E.rayons.indexOf(i) >= 0 && E.rayons.indexOf(i) < E.k, vu = lz && Math.abs(plie(angleRec(i) - D.laser)) < R.demiRayon; m.emissiveColor.copyFrom(pris ? vert : vu ? ambre : eteint); });
  outils.forEach((o, i) => { o.rotation.x = i ? D.pic * 0.45 : 0; o.rotation.z = i ? 0 : D.tension * 0.35; }); fiches.forEach((f, i) => { f.position.z += ((E.deb[i] ? -0.1 : -0.03) - f.position.z) * k; f.rotation.x += ((E.deb[i] ? -1.2 : 0) - f.rotation.x) * k; f.position.y += ((E.deb[i] ? -0.13 : -0.05) - f.position.y) * k; });
  cles.forEach((n, i) => { const m = cleEn.indexOf(i); if (m >= 0) { n.position.copyFrom(corps.mains[m]).addInPlace(V(0, 0.03, 0.09).applyRotationQuaternion(corps.mq[m])); n.rotationQuaternion.copyFrom(corps.mq[m]); } else { const [x, y] = CLES[i]; n.position.copyFrom(surMur(POSTES.cles, x, y, -0.035)); B.Quaternion.RotationYawPitchRollToRef(POSTES.cles.a, 0, 0, n.rotationQuaternion); } });
  objets.forEach((n, i) => { const m = objetEn.indexOf(i); if (m >= 0) n.position.copyFrom(corps.mains[m]).addInPlace(V(0, -0.02, 0.05).applyRotationQuaternion(corps.mq[m])); else n.position.copyFrom(E.pose === i ? BUTIN : OBJETS[i]); });
  temoins.forEach((m, i) => { m.emissiveColor.copyFrom(E.etape > 2 || E.etape === 2 && i < E.act ? vert : rouge); if (E.etape < 2) m.emissiveColor.scaleInPlace(0.45); });
  anneaux.forEach((a, i) => { const q = !op && vise[i]; a.setEnabled(!!q); if (q) { a.position.copyFrom(q.p()); a.scaling.setAll(Math.min(1.5, q.r * 7) * (0.92 + 0.08 * Math.sin(t * 8))); } });
  portes.forEach((p, i) => { const pris = E.phase === 'perdu' && E.motif === 'garde'; p.o += (((la || pris) && i === G.porte ? 1 : 0) - p.o) * k; p.l.scaling.x = 1 - 0.95 * p.o; });
  entreeG += ((la || E.phase === 'perdu' && E.motif === 'garde' ? 1 : 0) - entreeG) * k * 0.7; garde.setEnabled(!op && entreeG > 0.02); { const p = PORTES[G.porte]; garde.position.set(p.x * (1.62 - 0.42 * entreeG), 0, p.z); garde.rotation.y = p.x * -Math.PI / 2; tGarde.position.z = 0.1; tGarde.rotation.set(0.12, expose ? regardVers(p) : -p.x * 0.35 + Math.sin(t * 0.9) * 0.55, 0); }
  verre.position.y += ((E.etape >= 3 ? 1.6 : 0) - verre.position.y) * k * 0.4; rideau.scaling.x = rid; poserCadre();
  if (tenu >= 0 && E.phase !== 'attente') { const m = corps.mains[tenu]; butin.position.set(m.x, m.y + 0.035, m.z); butin.rotation.y = lacet(corps.mq[tenu]); } else { butin.position.copyFrom(BUTIN); butin.rotation.y = 2.5 + Math.sin(t * 0.4) * 0.5; }
  for (const k in mots) { const m = mots[k]; if (m.t > 0) m.t -= dt; m.setEnabled(m.t > 0); const u = 0.8 - m.t; m.scaling.setAll(u < 0.12 ? 0.4 + u * 6 : 1.12 - Math.min(u - 0.12, 0.1)); }
  trappe.material.emissiveColor = E.etape === 4 && jeu() ? vert.scale(0.6 + 0.3 * Math.sin(t * 5)) : hex(ENCRE);
  gants.forEach((g, i) => { g.position.copyFrom(corps.mains[i]); g.rotationQuaternion = corps.mq[i]; });
  const portraitVivant = op && cadreOk && G.etat === 2; const invisible = op && E.phase === 'jeu' && G.etat === 2 && G.t > R.grace && !expose; /* l'image du guet dit la même chose que la règle */ voleur.setEnabled(op && !invisible); gants.forEach(g => g.setEnabled(!invisible)); tete.setEnabled(op && (!invisible || portraitVivant)); if (op) { tete.position.copyFrom(corps.tete); tete.rotationQuaternion.copyFrom(corps.q); const h = Math.max(0.25, corps.tete.y - 0.17); voleur.corps.scaling.set(1, h, 1); voleur.position.set(corps.tete.x, 0, corps.tete.z); const a = lacet(corps.q); voleur.corps.rotation.y = a; bras.forEach((n, i) => { const m = corps.mains[i]; n.setEnabled(m.y > -1); n.position.set(Math.cos(a) * n.cote * 0.2, h * 0.86, -Math.sin(a) * n.cote * 0.2); const d = m.subtract(voleur.position).subtractInPlace(n.position), l = d.length(); n.rotation.set(-Math.asin(clamp(d.y / l, -1, 1)), Math.atan2(d.x, d.z), 0); n.scaling.z = Math.max(0.05, l - 0.03); }); }
  cage.setEnabled(E.phase === 'perdu'); if (E.phase === 'perdu') cage.position.y = Math.max(0, cage.position.y - dt * 7);
  confettis.forEach(c => { if (E.phase === 'gagne') { c.position.set(c.d[0], 2.5 - ((t * 0.5 + c.d[1]) % 2.5), c.d[2]); c.rotation.set(t * 3 + c.d[3], t * 2, 0); } else c.position.y = -5; });
}

/* le garde tourne la tête vers ce qu'il a repéré */
function regardVers(p) { const d = corps.tete.subtract(p.oeil); let a = Math.atan2(d.x, d.z) + p.x * Math.PI / 2; a = Math.atan2(Math.sin(a), Math.cos(a)); return clamp(a, -1.2, 1.2); }


/* --- gestes transmis --- */
const ETAT = () => [alarme, chrono, G.g, G.etat, G.porte, G.t, G.dur, G.humeur, tenu, cadreEn, cadreOk, rid, expose, tSonne, D.cadran, D.laser, D.pic, D.tension, D.tAl, D.aig, D.poids, D.prog, D.bloque, D.manche % TAU];
function envoyer() { const L = ETAT(); for (const [p, q] of [[corps.tete, corps.q], [corps.mains[0], corps.mq[0]], [corps.mains[1], corps.mq[1]]]) L.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w); net.montrer(L); }
function recevoir(dt) {
  const p = net.geste; if (!p || p.length !== 46) return; const k = 1 - Math.exp(-dt * 16), av = G.etat; let g; [, alarme, chrono, g, G.etat, G.porte, G.t, G.dur, G.humeur, tenu, cadreEn, cadreOk, rid, expose, tSonne, D.cadran, D.laser, D.pic, D.tension, D.tAl, D.aig, D.poids, D.prog, D.bloque, D.manche] = p; if (G.etat > 3 || !PORTES[G.porte]) { G.etat = 0; G.porte = 0; } if (tenu > 1) tenu = -1; G.sens = Math.abs(g - G.g) > 0.0005 ? Math.sign(g - G.g) : G.sens || 1; G.g += (g - G.g) * k; if (av !== G.etat && G.etat === 2) son.porte(1); if (av !== G.etat && G.etat === 1) { son.alerte(); if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } let o = 25;
  for (const [a, q] of [[corps.tete, corps.q], [corps.mains[0], corps.mq[0]], [corps.mains[1], corps.mq[1]]]) { B.Vector3.LerpToRef(a, V(p[o], p[o + 1], p[o + 2]), k, a); qT.set(p[o + 3], p[o + 4], p[o + 5], p[o + 6]); B.Quaternion.SlerpToRef(q, qT, k, q); o += 7; }
}
