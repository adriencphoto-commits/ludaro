
/* ============================================================
   LE JEU : le casque décide de tout, le téléphone envoie ses ordres
   ============================================================ */
let role = '', E = nouvelleManche('attente'), alarme = 0, pile = R.pile, T = 0, tManche = 0, tFin = 0, tenu = -1, tCouic = 0, tVu = 0, enJeu = false, xrOn = false;
let rid = RID.min, tireRideau = -1, cadreEn = -1, cadreOk = 0, calme = 0, expose = 0, nSonne = 0; // rideau tiré, main sur le rideau, main sur le cadre, portrait crédible, immobilité, ce que le garde voit
const G = { etat: 0, g: 0.5, but: 0.5, porte: 0, t: 0, dur: 1, proch: R.premiere, humeur: 1, revenu: 0, note: 0, sem: 0 }; // état : 0 ronde, 1 vient, 2 regarde, 3 répond au téléphone
const corps = { tete: V(0, 1.65, 0), avT: V(0, 1.65, 0), vitT: 0, q: B.Quaternion.Identity(), mains: [V(0, -5, 0), V(0, -5, 0)], mq: [B.Quaternion.Identity(), B.Quaternion.Identity()], av: [V(0, 0, 0), V(0, 0, 0)], vit: [0, 0] };
const net = new Net('ludaro-capy-', 'casse2');
const dire = () => { if (role === 'hote') net.tell({ k: 'etat', E }); };
const crier = (t, p) => { mot(t, p); net.tell({ k: 'mot', t, p: [p.x, p.y, p.z] }); };
const vibrer = (i, g, d) => { try { const s = manettes[i]; const h = s && s.inputSource.gamepad && s.inputSource.gamepad.hapticActuators; if (h && h[0]) h[0].pulse(g, d); } catch (e) { } };
const manettes = [null, null], entre = ([a, b]) => a + Math.random() * (b - a);

/* --- côté casque : règles --- */
function lancer() { E = nouvelleManche('jeu'); alarme = 0; pile = R.pile; tManche = 0; tenu = cadreEn = tireRideau = -1; rid = RID.min; nSonne = 0; Object.assign(G, { etat: 0, g: 0.5, but: 0.3, proch: R.premiere, humeur: 1, revenu: 0 }); son.bravo(); dire(); }
function finir(ph, motif = '') { E.phase = ph; E.motif = motif; E.duree = Math.round(tManche); tFin = 0; ph === 'perdu' ? son.perdu() : son.bravo(); for (const i of [0, 1]) vibrer(i, 1, 400); if (ph === 'perdu') cage.position.set(corps.tete.x, 3, corps.tete.z); dire(); }
function monter(x) { alarme = clamp(alarme + x); if (alarme >= 1 && E.phase === 'jeu') finir('perdu', 'garde'); }
/* un bruit fait venir le garde par la porte la plus proche de lui */
function bruit() { if (G.etat === 2) monter(R.desordre); else if (G.etat !== 1) venir(Math.abs(G.g - PORTES[0].g) < Math.abs(G.g - PORTES[1].g) ? 0 : 1, R.alerteBruit); else G.dur = Math.min(G.dur, G.t + R.alerteBruit); }
function ouvrir(i) { E.ouverts[i] = E.ouverts[i] ? 0 : 1; E.ouverts[i] ? son.bip(2) : son.clac(); dire(); }
function appuyer(i) { if (E.etape) return; if (E.teintes[E.syms[E.ordre[E.saisie]]] === i) { son.bip(E.saisie + 1); crier('CLIC', V(0, 1.2, 0.85)); if (++E.saisie === 3) { E.etape = 2; son.bravo(); } } else { E.saisie = 0; son.prout(); crier('RATÉ', V(0, 1.2, 0.85)); bruit(); } dire(); }
function saisir(m) { if (E.etape !== 2) return; tenu = m; E.etape = 3; son.couic(); dire(); }
function ordre(m) { // reçu du téléphone
  if (m.k === 'go' && enJeu && E.phase !== 'jeu') lancer(); if (E.phase !== 'jeu') return;
  if (m.k === 'tour' && m.a > 0) pile = Math.min(R.pile, pile + Math.min(+m.a, 0.7) * R.tour);
  if (m.k === 'sonne' && [0, 1].includes(m.i) && pile >= 1 && G.etat !== 3) { pile--; nSonne++; son.dring(); crier('DRING', V(m.i ? 1.15 : -1.15, 1.9, -0.2)); if (G.etat === 2) { G.dur = Math.min(G.dur, G.t + 1.2); G.appel = m.i; } else repondre(m.i); }
}
function venir(p, mini) { G.etat = 1; G.porte = p; G.t = 0; G.dur = Math.max(mini, Math.abs(G.g - PORTES[p].g) / (mini === R.alerte ? R.pas : R.pas * 2.4)); }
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
  if (G.etat === 0) { const d = G.but - G.g; G.g += Math.sign(d) * Math.min(Math.abs(d), R.pas * dt); if (Math.abs(d) < 0.01) G.but = 0.08 + Math.random() * 0.84; G.proch -= dt * (E.etape === 3 ? 1.5 : 1); if (G.proch <= 0) { G.humeur = Math.random() < 0.3 ? 0 : Math.random() < 0.6 ? 1 : 2; G.revenu = 0; venir(Math.random() < 0.5 ? 0 : 1, R.alerte); } }
  else if (G.etat === 1) { G.g += (p.g - G.g) * Math.min(1, dt / Math.max(G.dur - G.t, dt)); const r = G.dur - G.t; if (r < 3.2 && (G.sem -= dt) <= 0) { G.sem = 0.46; son.semelle(p.x * 0.9, 0.9 - r * 0.22); } if (r <= 0) { G.etat = 2; G.t = 0; G.dur = R.regard[G.humeur]; G.note = 0; son.porte(1); } }
  else if (G.etat === 2) {
    if (G.t > R.grace) {
      if (!G.note) { G.note = 1; if (E.ouverts.some(Boolean) || E.etape >= 2) { G.dur += 2.5; son.hein(); crier('HEIN ?', V(p.x * 0.85, 1.95, 0.7)); monter(R.desordre); if (E.phase !== 'jeu') return; } }
      expose = regarder(); if (expose) { monter(dt * ((expose & 1 ? R.tete : 0) + (expose & 2 ? R.buste : 0) + (expose & 4 ? R.main : 0) + (expose & 8 ? R.main : 0))); if (T - tVu > 0.35) { if (T - tVu > 1.6) crier('VU !', V(p.x * 0.85, 1.95, 0.7)); tVu = T; son.vu(); for (const i of [0, 1]) vibrer(i, 0.4, 90); } if (E.phase !== 'jeu') return; }
    }
    if (G.t >= G.dur) { son.porte(0); G.t = 0; if (G.appel >= 0) { repondre(G.appel); G.appel = -1; } else if (G.humeur === 2 && !G.revenu) { G.revenu = 1; venir(G.porte, 4.5); } else { G.etat = 0; G.proch = entre(R.ronde); } }
  } else { const d = G.but - G.g; if (Math.abs(d) > 0.01) { G.g += Math.sign(d) * Math.min(Math.abs(d), R.pas * 2.4 * dt); G.t = 0; } else if (G.t > G.dur) { G.etat = 0; G.but = 0.5; G.proch = Math.max(G.proch, 9); } }
  if (G.etat !== 2) alarme = Math.max(0, alarme - R.oubli * dt);
}
/* gestes des mains : saisir, appuyer, tirer le rideau, tenir le cadre */
const serre = [false, false], sur = [-1, -1], bord = () => V(RID.a.x + RID.d.x * rid * RID.l, 0, RID.a.z + RID.d.z * rid * RID.l);
function mains() {
  for (const i of [0, 1]) {
    const p = corps.mains[i], g = manettes[i] && manettes[i].inputSource.gamepad, s = !!g && g.buttons.slice(0, 2).some(b => b.pressed), front = s && !serre[i]; serre[i] = s;
    if (E.phase !== 'jeu') { if (front && tFin > 2 && E.phase !== 'attente') return lancer(); continue; }
    if (!s) { if (tireRideau === i) tireRideau = -1; if (cadreEn === i) { cadreEn = -1; son.clac(); } }
    if (cadreEn !== i) { let k = -1; BOUTONS.forEach((b, j) => { if (Math.hypot(p.x - b.x, p.z - b.z) < 0.066 && Math.abs(p.y - b.y) < 0.07) k = j; }); if (k >= 0 && k !== sur[i]) { appuyer(k); vibrer(i, 0.8, 60); } sur[i] = k; }
    if (!front) continue; const b = bord(); let fait = false;
    if (cadreEn < 0 && tenu !== i && B.Vector3.Distance(p, CROCHET) < 0.36) { cadreEn = i; son.bip(0); fait = true; }
    if (!fait && Math.hypot(p.x - b.x, p.z - b.z) < 0.24 && p.y > 0.3 && p.y < 2.1) { tireRideau = i; son.etoffe(); fait = true; }
    if (!fait) TABLEAUX.forEach((t, j) => { if (B.Vector3.Distance(p, t.p) < (E.ouverts[j] ? 0.45 : 0.33)) { ouvrir(j); fait = true; } });
    if (!fait && B.Vector3.Distance(p, BUTIN) < 0.2) { saisir(i); fait = true; } if (fait) vibrer(i, 0.6, 80);
  }
}
/* rideau et cadre suivent la main */
let tEtoffe = 0; function objets(dt) {
  const a = rid; if (tireRideau === 2) { } else if (tireRideau >= 0) { const m = corps.mains[tireRideau]; rid = clamp(((m.x - RID.a.x) * RID.d.x + (m.z - RID.a.z) * RID.d.z) / RID.l + 0.03, RID.min, 1); } else rid = Math.max(RID.min, rid - dt * 0.45); if (Math.abs(rid - a) > 0.004 && tireRideau >= 0 && T - tEtoffe > 0.16) { tEtoffe = T; son.etoffe(); }
  poserCadre(); const v = B.Vector3.Distance(corps.avT, corps.tete) / Math.max(dt, 0.005); corps.avT.copyFrom(corps.tete); corps.vitT += (Math.min(v, 5) - corps.vitT) * 0.25; calme = corps.vitT < 0.22 && (cadreEn < 0 || corps.vit[cadreEn] < 0.32) ? calme + dt : 0;
}
function poserCadre() { if (cadreEn < 0) { cadre.position.copyFrom(CROCHET); B.Quaternion.RotationYawPitchRollToRef(Math.PI / 2, 0, 0, cadre.rotationQuaternion); } else { cadre.rotationQuaternion.copyFrom(corps.mq[cadreEn]); cadre.position.copyFrom(corps.mains[cadreEn]).addInPlace(V(0, 0.27, 0).applyRotationQuaternion(corps.mq[cadreEn])); } }
let tTic = 0; function regles(dt) {
  T += dt; objets(dt); if (E.phase !== 'jeu') { tFin += dt; return; }
  tManche += dt; pile = Math.min(R.pile, pile + dt * R.recharge); const reste = R.duree - tManche; if (reste <= 0) return finir('perdu', 'temps'); if (reste < 30 && Math.ceil(reste) !== tTic) { tTic = Math.ceil(reste); son.tic(); }
  ronde(dt); if (E.phase !== 'jeu') return;
  if (E.etape === 3) {
    tCouic -= dt; if (corps.vit[Math.max(tenu, 0)] > R.vitesseCouic && tCouic <= 0) { tCouic = 1.2; son.couic(); crier('COUIC', corps.mains[Math.max(tenu, 0)].add(V(0, 0.28, 0))); vibrer(tenu, 1, 100); bruit(); if (E.phase !== 'jeu') return; }
    if (Math.hypot(corps.tete.x, corps.tete.z) < 0.36 && corps.tete.y < R.accroupi) return finir('gagne');
  }
  if (G.etat !== 2) son.musique(G.etat === 1 ? 0.8 : 0.1, E.etape === 3 || reste < 30); // silence quand il regarde
}
const resultat = () => E.phase === 'perdu' ? E.motif === 'temps' ? 'Trop tard, le musée ouvre !' : 'Pris la patte dans le sac !' : `Capybara volé en ${heure(E.duree)} !`;
function phrase() {
  if (net.cut) return 'Liaison coupée. On vous attend…'; if (E.phase === 'attente') return 'Prêt. Ton complice lance la partie.';
  if (E.phase !== 'jeu') return resultat() + ' Gâchette pour rejouer.'; if (G.etat === 2) return 'Chut…'; if (E.etape === 3) return 'Doucement, il couine ! Accroupis-toi sur la trappe.'; if (E.etape === 2) return 'La vitrine est ouverte. Prends le capybara !';
  return E.ouverts.some(Boolean) ? 'Décris le dessin, puis referme le portrait.' : 'Décris les portraits. Ton complice te dit lequel ouvrir.';
}

/* --- image commune aux deux --- */
const vert = B.Color3.FromHexString('#49d6a4'), rouge = B.Color3.FromHexString('#ff3b55'), qT = new B.Quaternion(); let entreeG = 0;
function image(dt, t) {
  const op = role === 'client'; peindre(E, op); B.Color3.LerpToRef(vert, rouge, clamp(alarme * 1.3), corniche.emissiveColor); if (alarme > 0.7 && E.phase === 'jeu') corniche.emissiveColor.scaleInPlace(0.65 + 0.35 * Math.sin(t * 12)); eclairage(E.phase === 'perdu' ? 1 : alarme * 0.9, t); afficherHeure(E.phase === 'attente' ? R.duree : R.duree - tManche);
  const k = 1 - Math.exp(-dt * 9), la = E.phase === 'jeu' && G.etat === 2 && G.t < G.dur - 0.35; tableaux.forEach((x, i) => { x.a += ((E.ouverts[i] ? 1.95 : 0) - x.a) * k; x.gond.rotation.y = x.a; });
  portes.forEach((p, i) => { const pris = E.phase === 'perdu' && E.motif === 'garde'; p.o += (((la || pris) && i === G.porte ? 1 : 0) - p.o) * k; p.l.scaling.x = 1 - 0.95 * p.o; });
  entreeG += ((la || E.phase === 'perdu' && E.motif === 'garde' ? 1 : 0) - entreeG) * k * 0.7; garde.setEnabled(!op && entreeG > 0.02); { const p = PORTES[G.porte]; garde.position.set(p.x * (1.62 - 0.42 * entreeG), 0, p.z); garde.rotation.y = p.x * -Math.PI / 2; tGarde.position.z = 0.1; tGarde.rotation.set(0.12, expose ? regardVers(p) : -p.x * 0.35 + Math.sin(t * 0.9) * 0.55, 0); }
  verre.position.y += ((E.etape >= 2 ? 1.6 : 0) - verre.position.y) * k * 0.4; boutons.forEach((b, i) => { b.position.y = BOUTONS[i].y - (sur.includes(i) ? 0.02 : 0); }); rideau.scaling.x = rid; poserCadre();
  if (E.etape === 3 && E.phase !== 'attente') { const m = corps.mains[Math.max(tenu, 0)]; butin.position.set(m.x, m.y + 0.035, m.z); } else butin.position.copyFrom(BUTIN); butin.rotation.y = E.etape === 3 ? 0 : 2.5 + Math.sin(t * 0.4) * 0.5;
  for (const k in mots) { const m = mots[k]; if (m.t > 0) m.t -= dt; m.setEnabled(m.t > 0); const u = 0.8 - m.t; m.scaling.setAll(u < 0.12 ? 0.4 + u * 6 : 1.12 - Math.min(u - 0.12, 0.1)); }
  trappe.material.emissiveColor = E.etape === 3 ? vert.scale(0.6 + 0.3 * Math.sin(t * 5)) : hex(ENCRE);
  gants.forEach((g, i) => { g.position.copyFrom(corps.mains[i]); g.rotationQuaternion = corps.mq[i]; });
  const portraitVivant = op && cadreOk && G.etat === 2; const invisible = op && E.phase === 'jeu' && G.etat === 2 && G.t > R.grace && !expose; /* l'image du guet dit la même chose que la règle */ voleur.setEnabled(op && !invisible); gants.forEach(g => g.setEnabled(!invisible)); tete.setEnabled(op && (!invisible || portraitVivant)); if (op) { tete.position.copyFrom(corps.tete); tete.rotationQuaternion.copyFrom(corps.q); const h = Math.max(0.25, corps.tete.y - 0.17); voleur.corps.scaling.set(1, h, 1); voleur.position.set(corps.tete.x, 0, corps.tete.z); const a = lacet(corps.q); voleur.corps.rotation.y = a; bras.forEach((n, i) => { const m = corps.mains[i]; n.setEnabled(m.y > -1); n.position.set(Math.cos(a) * n.cote * 0.2, h * 0.86, -Math.sin(a) * n.cote * 0.2); const d = m.subtract(voleur.position).subtractInPlace(n.position), l = d.length(); n.rotation.set(-Math.asin(clamp(d.y / l, -1, 1)), Math.atan2(d.x, d.z), 0); n.scaling.z = Math.max(0.05, l - 0.03); }); }
  cage.setEnabled(E.phase === 'perdu'); if (E.phase === 'perdu') cage.position.y = Math.max(0, cage.position.y - dt * 7);
  confettis.forEach(c => { if (E.phase === 'gagne') { c.position.set(c.d[0], 2.5 - ((t * 0.5 + c.d[1]) % 2.5), c.d[2]); c.rotation.set(t * 3 + c.d[3], t * 2, 0); } else c.position.y = -5; });
}

/* le garde tourne la tête vers ce qu'il a repéré */
function regardVers(p) { const d = corps.tete.subtract(p.oeil); let a = Math.atan2(d.x, d.z) + p.x * Math.PI / 2; a = Math.atan2(Math.sin(a), Math.cos(a)); return clamp(a, -1.2, 1.2); }

/* --- gestes transmis --- */
function envoyer() { const L = [alarme, pile, tManche, G.g, G.etat, G.porte, G.t, G.dur, G.humeur, tenu, cadreEn, cadreOk, rid, expose]; for (const [p, q] of [[corps.tete, corps.q], [corps.mains[0], corps.mq[0]], [corps.mains[1], corps.mq[1]]]) L.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w); net.montrer(L); }
function recevoir(dt) {
  const p = net.geste; if (!p || p.length !== 36) return; const k = 1 - Math.exp(-dt * 16), av = G.etat; let g; [, alarme, pile, tManche, g, G.etat, G.porte, G.t, G.dur, G.humeur, tenu, cadreEn, cadreOk, rid, expose] = p; if (G.etat > 3 || !PORTES[G.porte]) { G.etat = 0; G.porte = 0; } G.sens = Math.abs(g - G.g) > 0.0005 ? Math.sign(g - G.g) : G.sens || 1; G.g += (g - G.g) * k; if (av !== G.etat && G.etat === 2) son.porte(1); let o = 15;
  for (const [a, q] of [[corps.tete, corps.q], [corps.mains[0], corps.mq[0]], [corps.mains[1], corps.mq[1]]]) { B.Vector3.LerpToRef(a, V(p[o], p[o + 1], p[o + 2]), k, a); qT.set(p[o + 3], p[o + 4], p[o + 5], p[o + 6]); B.Quaternion.SlerpToRef(q, qT, k, q); o += 7; }
}
