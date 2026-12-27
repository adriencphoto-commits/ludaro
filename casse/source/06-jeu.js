
/* ============================================================
   LE JEU : le casque décide de tout, le téléphone envoie ses ordres
   ============================================================ */
let role = '', E = nouvelleManche('attente'), alarme = 0, pile = R.pile, T = 0, tManche = 0, tGramo = 0, tFin = 0, vuPar = [0, 0, 0], clins = [0, 0, 0], tenu = -1, tCouic = 0, tVu = 0, enJeu = false, xrOn = false;
const corps = { tete: V(0, 1.65, 0), q: B.Quaternion.Identity(), mains: [V(0, -5, 0), V(0, -5, 0)], mq: [B.Quaternion.Identity(), B.Quaternion.Identity()], av: [V(0, 0, 0), V(0, 0, 0)], vit: [0, 0] };
const net = new Net('ludaro-capy-', 'casse');
const dire = () => { if (role === 'hote') net.tell({ k: 'etat', E }); };
const crier = (t, p) => { mot(t, p); net.tell({ k: 'mot', t, p: [p.x, p.y, p.z] }); };
const vibrer = (i, g, d) => { try { const s = manettes[i]; const h = s && s.inputSource.gamepad && s.inputSource.gamepad.hapticActuators; if (h && h[0]) h[0].pulse(g, d); } catch (e) { } };
const manettes = [null, null];

/* --- côté casque : règles --- */
function lancer() { E = nouvelleManche('jeu'); alarme = 0; pile = R.pile; tManche = 0; tGramo = 0; tenu = -1; clins = [0, 0, 0]; son.bravo(); dire(); }
function finir(ph) { E.phase = ph; E.duree = Math.round(tManche); tFin = 0; ph === 'perdu' ? son.perdu() : son.bravo(); for (const i of [0, 1]) vibrer(i, 1, 400); if (ph === 'perdu') cage.position.set(corps.tete.x, 3, corps.tete.z); dire(); }
function monter(x) { alarme = clamp(alarme + x); if (alarme >= 1 && E.phase === 'jeu') finir('perdu'); }
function ouvrir(i) { if (E.ouverts[i]) return; E.ouverts[i] = 1; if (i === E.bon) { if (E.etape === 0) E.etape = 1; son.bip(3); } else { son.prout(); crier('RATÉ', TABLEAUX[i].p.scale(0.85)); monter(R.faux); } dire(); }
function appuyer(i) { if (E.etape > 1) return; const c = E.codes[E.sym]; if (c[E.saisie] === i) { son.bip(E.saisie + 1); crier('CLIC', V(0, 1.2, 0.85)); if (++E.saisie === 3) { E.etape = 2; son.bravo(); } } else { E.saisie = 0; son.prout(); crier('RATÉ', V(0, 1.2, 0.85)); monter(R.faux); } dire(); }
function saisir(m) { if (E.etape !== 2) return; tenu = m; E.etape = 3; son.couic(); dire(); }
function ordre(m) { // reçu du téléphone
  if (m.k === 'go' && enJeu && E.phase !== 'jeu') lancer();
  if (E.phase !== 'jeu') return;
  if (m.k === 'cam' && [0, 1, 2].includes(m.i) && m.i !== E.cam && pile >= 1) { pile--; E.cam = m.i; dire(); }
  if (m.k === 'tour' && m.a > 0) pile = Math.min(R.pile, pile + Math.min(+m.a, 0.7) * R.tour);
  if (m.k === 'clin' && [0, 1, 2].includes(m.i) && m.i !== E.cam && pile >= 1 && clins[m.i] <= 0) { pile--; clins[m.i] = R.clin; son.clin(); }
  if (m.k === 'gramo' && E.gramos > 0 && tGramo <= 0) { E.gramos--; tGramo = R.gramo; son.gramo(); dire(); }
}
/* gestes des mains : saisir, appuyer */
const serre = [false, false], sur = [-1, -1];
function mains() {
  for (const i of [0, 1]) {
    const p = corps.mains[i], g = manettes[i] && manettes[i].inputSource.gamepad, s = !!g && g.buttons.slice(0, 2).some(b => b.pressed), front = s && !serre[i]; serre[i] = s;
    if (E.phase !== 'jeu') { if (front && tFin > 2 && E.phase !== 'attente') return lancer(); continue; }
    let k = -1; BOUTONS.forEach((b, j) => { if (Math.hypot(p.x - b.x, p.z - b.z) < 0.066 && Math.abs(p.y - b.y) < 0.07) k = j; }); if (k >= 0 && k !== sur[i]) { appuyer(k); vibrer(i, 0.8, 60); } sur[i] = k;
    if (front) { TABLEAUX.forEach((t, j) => { if (B.Vector3.Distance(p, t.p) < 0.33) { ouvrir(j); vibrer(i, 0.6, 80); } }); if (B.Vector3.Distance(p, BUTIN) < 0.2) saisir(i); }
  }
}
function regles(dt) {
  T += dt * (E.etape === 3 ? R.vitesseFuite / R.vitesse : 1); if (tGramo > 0) tGramo -= dt;
  yeux.forEach((y, i) => { const c = CAMS[i], but = tGramo > 0 ? GRAMO : V(0, R.vise, 0).add(c.t.scale(R.balaye * Math.sin(T * R.vitesse * (1 + i * 0.13) + i * 2.1))); B.Vector3.LerpToRef(y.vise, but, 1 - Math.exp(-dt * 6), y.vise); });
  if (E.phase !== 'jeu') { tFin += dt; return; }
  tManche += dt; pile = Math.min(R.pile, pile + dt * R.recharge); for (const i of [0, 1, 2]) clins[i] = Math.max(0, clins[i] - dt); const buste = corps.tete.add(V(0, -0.3, 0)); let n = 0;
  vuPar = yeux.map((y, i) => { const v = tManche > R.repit && i !== E.cam && !clins[i] && (voit(i, y.vise, corps.tete) || voit(i, y.vise, buste)) ? 1 : 0; n += v; return v; });
  if (n) { if (T - tVu > 0.35) { if (T - tVu > 1.6) crier('VU !', V(CAMS[vuPar.indexOf(1)].p.x * 0.8, 2, CAMS[vuPar.indexOf(1)].p.z * 0.8)); tVu = T; son.vu(); for (const i of [0, 1]) vibrer(i, 0.35, 90); } monter(R.vu * dt); } else alarme = Math.max(0, alarme - R.oubli * dt);
  if (E.phase !== 'jeu') return;
  if (E.etape === 3) {
    tCouic -= dt; if (corps.vit[Math.max(tenu, 0)] > R.vitesseCouic && tCouic <= 0) { tCouic = 0.7; son.couic(); crier('COUIC', corps.mains[Math.max(tenu, 0)].add(V(0, 0.28, 0))); vibrer(tenu, 1, 100); monter(R.couic); if (E.phase !== 'jeu') return; }
    if (Math.hypot(corps.tete.x, corps.tete.z) < 0.36 && corps.tete.y < R.accroupi) return finir('gagne');
  }
  son.musique(alarme, E.etape === 3);
}
const CONSIGNES = ['Décris les portraits à ton pirate, puis ouvre le bon.', 'Décris le dessin caché. Ton pirate a le code des couleurs.', 'La vitrine est ouverte. Prends le capybara !', 'Doucement, il couine ! Accroupis-toi sur la trappe.'];
const resultat = () => E.phase === 'perdu' ? 'Pris la patte dans le sac !' : `Capybara volé en ${E.duree} secondes !`;
function phrase() {
  if (net.cut) return 'Liaison coupée. On vous attend…'; if (E.phase === 'attente') return 'Prêt. Ton pirate lance la partie.';
  if (E.phase !== 'jeu') return resultat() + ' Gâchette pour rejouer.';
  return tManche < R.repit ? 'Les caméras se réveillent dans ' + Math.ceil(R.repit - tManche) + '…' : CONSIGNES[E.etape];
}

/* --- image commune aux deux --- */
const vert = B.Color3.FromHexString('#49d6a4'), rouge = B.Color3.FromHexString('#ff3b55'), qT = new B.Quaternion();
function image(dt, t) {
  const op = role === 'client'; peindre(E, op); B.Color3.LerpToRef(vert, rouge, clamp(alarme * 1.3), corniche.emissiveColor); if (alarme > 0.7 && E.phase === 'jeu') corniche.emissiveColor.scaleInPlace(0.65 + 0.35 * Math.sin(t * 12)); eclairage(E.phase === 'perdu' ? 1 : alarme, t);
  const k = 1 - Math.exp(-dt * 9); tableaux.forEach((x, i) => { x.a += ((E.ouverts[i] ? 1.95 : 0) - x.a) * k; x.gond.rotation.y = x.a; });
  yeux.forEach((y, i) => { y.n.lookAt(rig.getWorldMatrix() && y.vise, 0, 0, 0, B.Space.LOCAL); const dort = E.phase === 'jeu' && (i === E.cam || clins[i] > 0) || E.phase === 'attente'; y.lid += ((dort ? 1 : 0) - y.lid) * k; y.haut.rotation.x = -0.55 + 1.85 * y.lid; y.pup.scaling.x = y.pup.scaling.y = vuPar[i] ? 1.6 : 1; y.pup.setEnabled(y.lid < 0.5); y.l.setEnabled(y.lid < 0.3); y.n.setEnabled(!(op && i === E.cam)); y.cone.setEnabled(op && E.phase === 'jeu' && !dort); y.cone.material.alpha = vuPar[i] ? 0.34 : 0.13; });
  verre.position.y += ((E.etape >= 2 ? 1.6 : 0) - verre.position.y) * k * 0.4; boutons.forEach((b, i) => { b.position.y = BOUTONS[i].y - (sur.includes(i) ? 0.02 : 0); });
  if (E.etape === 3 && E.phase !== 'attente') { const m = corps.mains[Math.max(tenu, 0)]; butin.position.set(m.x, m.y + 0.035, m.z); } else butin.position.copyFrom(BUTIN); butin.rotation.y = E.etape === 3 ? 0 : 2.5 + Math.sin(t * 0.4) * 0.5;
  gramo.rotation.z = tGramo > 0 ? Math.sin(t * 26) * 0.05 : 0; gramo.scaling.setAll(tGramo > 0 ? 1.04 + 0.05 * Math.sin(t * 13) : 1); if (tGramo > 0 && Math.floor(t * 1.4) !== Math.floor((t - dt) * 1.4)) mot('LA LA LA', GRAMO.add(V(0.34, 0.02, 0.34)));
  for (const k in mots) { const m = mots[k]; if (m.t > 0) m.t -= dt; m.setEnabled(m.t > 0); const u = 0.8 - m.t; m.scaling.setAll(u < 0.12 ? 0.4 + u * 6 : 1.12 - Math.min(u - 0.12, 0.1)); }
  trappe.material.emissiveColor = E.etape === 3 ? vert.scale(0.6 + 0.3 * Math.sin(t * 5)) : hex(ENCRE);
  gants.forEach((g, i) => { g.position.copyFrom(corps.mains[i]); g.rotationQuaternion = corps.mq[i]; });
  voleur.setEnabled(op); tete.setEnabled(op); if (op) { tete.position.copyFrom(corps.tete); tete.rotationQuaternion.copyFrom(corps.q); const h = Math.max(0.25, corps.tete.y - 0.17); voleur.corps.scaling.set(1, h, 1); voleur.position.set(corps.tete.x, 0, corps.tete.z); const a = Math.atan2(2 * (corps.q.x * corps.q.z + corps.q.w * corps.q.y), 1 - 2 * (corps.q.x ** 2 + corps.q.y ** 2)); voleur.corps.rotation.y = a; bras.forEach((n, i) => { const m = corps.mains[i]; n.setEnabled(m.y > -1); n.position.set(Math.cos(a) * n.cote * 0.2, h * 0.86, -Math.sin(a) * n.cote * 0.2); const d = m.subtract(voleur.position).subtractInPlace(n.position), l = d.length(); n.rotation.set(-Math.asin(clamp(d.y / l, -1, 1)), Math.atan2(d.x, d.z), 0); n.scaling.z = Math.max(0.05, l - 0.03); }); }
  cage.setEnabled(E.phase === 'perdu'); if (E.phase === 'perdu') cage.position.y = Math.max(0, cage.position.y - dt * 7);
  confettis.forEach(c => { if (E.phase === 'gagne') { c.position.set(c.d[0], 2.5 - ((t * 0.5 + c.d[1]) % 2.5), c.d[2]); c.rotation.set(t * 3 + c.d[3], t * 2, 0); } else c.position.y = -5; });
}

/* --- gestes transmis --- */
function envoyer() { const L = [alarme, pile, tGramo, tManche, vuPar[0] + 2 * vuPar[1] + 4 * vuPar[2] + 8 * (clins[0] > 0) + 16 * (clins[1] > 0) + 32 * (clins[2] > 0), tenu]; for (const [p, q] of [[corps.tete, corps.q], [corps.mains[0], corps.mq[0]], [corps.mains[1], corps.mq[1]]]) L.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w); for (const y of yeux) L.push(y.vise.x, y.vise.y, y.vise.z); net.montrer(L); }
function recevoir(dt) {
  const p = net.geste; if (!p || p.length !== 37) return; const k = 1 - Math.exp(-dt * 16); alarme = p[1]; pile = p[2]; if (p[3] > 0 && tGramo <= 0) son.gramo(); tGramo = p[3]; tManche = p[4]; vuPar = [p[5] & 1, p[5] >> 1 & 1, p[5] >> 2 & 1]; clins = [p[5] >> 3 & 1, p[5] >> 4 & 1, p[5] >> 5 & 1]; tenu = p[6]; let o = 7;
  for (const [a, q] of [[corps.tete, corps.q], [corps.mains[0], corps.mq[0]], [corps.mains[1], corps.mq[1]]]) { B.Vector3.LerpToRef(a, V(p[o], p[o + 1], p[o + 2]), k, a); qT.set(p[o + 3], p[o + 4], p[o + 5], p[o + 6]); B.Quaternion.SlerpToRef(q, qT, k, q); o += 7; }
  for (const y of yeux) { B.Vector3.LerpToRef(y.vise, V(p[o], p[o + 1], p[o + 2]), k, y.vise); o += 3; }
}
