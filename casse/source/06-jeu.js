
/* ============================================================
   LE JEU : le casque décide de tout, le téléphone envoie ses ordres.
   Le téléphone sait et détourne le garde, le casque voit et fait. Chacun a une moitié de l'information.
   ============================================================ */
let role = '', E = nouvelleManche('attente'), alarme = 0, T = 0, chrono = 0, tPartie = 0, tFin = 0, tenu = -1, tCouic = 0, tVu = 0, enJeu = false, xrOn = false;
let rid = RID.min, tireRideau = -1, cadreEn = -1, cadreOk = 0, calme = 0, expose = 0, noir = 0, miroirEn = -1, change = 0; // rideau tiré, mains sur le rideau et le cadre, camouflage réussi (1 portrait, 2 statue), immobilité, ce que le garde voit, miroir en main, passage en cours
/* instruments : cadran, crochet, tension, compte de l'alarme, aiguille, tenue, blocage, manivelles, rayon allumé, chaleur, capteur touché */
const D = { cadran: 0, pic: 0, tension: 0, tAl: 0, aig: 0, prog: 0, bloque: 0, treuil: 0, manche: 0, feu: 0, chaud: 0, touche: -1, faux: 0, bouge: 0 };
/* garde : état 0 ronde, 1 vient, 2 regarde, 3 répond au téléphone, 4 secoue une porte verrouillée */
const G = { u: 6, sens: 1, etat: 0, but: 0, porte: 0, t: 0, dur: 1, auto: R.premiere, note: 0, sem: 0, force: 0, verrou: -1, repos: [0, 0, 0, 0], appel: -1, x: 9, z: ZP, cap: 0, plan: 0, pt: 0, pause: 0, route: [], fixe: 0, nb: 0, alerte: 0, but2: 0 };
const corps = { tete: V(0, 1.65, 0), avT: V(0, 1.65, 0), vitT: 0, q: B.Quaternion.Identity(), mains: [V(0, -5, 0), V(0, -5, 0)], mq: [B.Quaternion.Identity(), B.Quaternion.Identity()], av: [V(0, 0, 0), V(0, 0, 0)], vit: [0, 0] };
const net = new Net('ludaro-capy-', 'casse5');
const dire = () => { if (role === 'hote') net.tell({ k: 'etat', E }); };
const crier = (t, p) => { mot(t, p); net.tell({ k: 'mot', t, p: [p.x, p.y, p.z] }); };
const vibrer = (i, g, d) => { try { const s = manettes[i]; const h = s && s.inputSource.gamepad && s.inputSource.gamepad.hapticActuators; if (h && h[0]) h[0].pulse(g, d); } catch (e) { } };
/* état des manettes, partagé avec le menu du casque : il cache au jeu ce qui lui est destiné */
const pads = [0, 1].map(() => ({ ok: false, tr: false, sq: false, trDown: false, sqDown: false, bDown: false, b0: false, ro: V(0, 0, 0), rd: V(0, 0, 1) })), torZ = V(0, 0, 1);
function lireManettes() { pads.forEach((h, i) => { const m = manettes[i], g = m && m.inputSource.gamepad, L = g ? g.buttons : [], on = k => !!(L[k] && L[k].pressed), t = on(0), s = on(1), b = on(4) || on(5); h.ok = !!m; h.trDown = t && !h.tr; h.sqDown = s && !h.sq; h.bDown = b && !h.b0; h.b0 = b; h.tr = t; h.sq = s; if (m) { h.ro.copyFrom(m.pointer.getAbsolutePosition()); m.pointer.getDirectionToRef(torZ, h.rd); } }); }
const manettes = [null, null], jeu = () => E.phase === 'jeu', etape = n => jeu() && E.etape === n, fuite = () => E.etape === 7, serrure = k => etape(4) && E.salle === 1 && E.serrure === k;
/* étape faisable ici : le poste est dans cette salle */
const SALLE_DE = [0, 0, 1, 1, 1, 2, 2];

/* --- déroulé --- */
function lancer() { E = nouvelleManche('jeu'); alarme = 0; chrono = tPartie = 0; tenu = cadreEn = tireRideau = miroirEn = -1; rid = RID.min; change = 0; volet = 1; for (const k in D) D[k] = 0; D.touche = -1; tient.fill(null); Object.assign(G, { u: 6, sens: 1, etat: 0, t: 0, auto: R.premiere, force: 0, verrou: -1, repos: [0, 0, 0, 0], appel: -1, nb: 0, alerte: 0, x: 9 }); placer(0, 0); son.bravo(); dire(); }
function finir(ph, motif = '') { E.phase = ph; E.motif = motif; E.duree = Math.round(chrono); tFin = 0; tient.fill(null); ph === 'perdu' ? son.perdu() : son.bravo(); for (const i of [0, 1]) vibrer(i, 1, 400); if (ph === 'perdu') cage.position.set(corps.tete.x, 3, corps.tete.z); dire(); }
function monter(x) { alarme = clamp(alarme + x); if (alarme >= 1 && jeu()) finir('perdu', 'garde'); }
/* une erreur coûte du soupçon, de plus en plus cher tant qu'on s'entête sur la même étape */
function rater(p) { E.rates++; monter(R.faute[Math.min(E.fautes++, 2)]); if (!jeu()) return; son.prout(); crier('RATÉ', p); for (const i of [0, 1]) vibrer(i, 0.8, 160); bruit(); dire(); }
function avancer(p, t = 'CLAC !') { son.bravo(); crier(t, p); for (const i of [0, 1]) vibrer(i, 0.7, 200); for (const i of [0, 1]) if (tient[i] && !['rideau', 'cadre', 'miroir'].includes(tient[i].id)) tient[i] = null; E.etape++; E.k = E.fautes = 0; D.prog = D.bloque = D.cadran = D.touche = 0; D.touche = -1; if (E.etape === 2) D.tAl = 99; if (E.etape === 7) { G.repos.fill(0); E.leveesG = [0, 0]; E.relies = [0, 0]; D.treuil = 0; chrono = Math.min(chrono, R.duree - R.sursis); G.auto = 7; son.sirene(); } dire(); }
const devant = (k, y = 0.15) => surMur(POSTES[k], 0, y, -0.25);
function baisser(i) { if (E.leves[i]) return; E.leves[i] = 1; if (E.prises[E.leviers[i]] === 0) { son.coupure(); avancer(devant('courant')); } else rater(devant('courant')); }
function debrancher(k) { E.deb[k] = 1; const p = ALARMES[k].p.scale(0.88); if (k === E.alarmes[E.k]) { son.clin(); crier('POP !', p); D.tAl = R.alarme; if (++E.k === 3) return avancer(p); } else rater(p); dire(); }
function composer(n) { E.saisie.push(n); son.clonc(); if (E.saisie.length === 3) { if (E.saisie.every((v, i) => v === E.plaques[E.carnet[i]])) return avancer(devant('coffre')); E.saisie = []; rater(devant('coffre')); } dire(); }
function couper(i) { const p = devant('fils'); if (E.coupes[i]) return; if (i === E.fils[E.k] && D.aig < R.vertAiguille) { E.coupes[i] = 1; son.clac(); crier('TCHAC', p); if (++E.k === 2) return avancer(p); } else rater(p); dire(); }
function ordre(m) { // reçu du téléphone : rien n'est cru sur parole
  if (m.k === 'go' && enJeu && !jeu()) lancer(); if (!jeu() || E.pause) return;
  if (m.k === 'sonne' && [0, 1, 2, 3].includes(m.i) && !G.repos[m.i] && G.etat !== 3 && G.etat !== 4 && G.appel < 0 && Math.abs(ecart(G.u, SONNERIES[m.i])) <= R.ecoute) { G.repos[m.i] = 1; if (G.repos.filter(Boolean).length >= R.appels) G.repos.fill(1); son.dring(); if (G.etat === 2) { G.appel = m.i; ecourter(); } else appeler(m.i); }
  if (m.k === 'verrou' && Number.isInteger(m.i) && m.i >= -1 && m.i < 6 && G.etat !== 4) { G.verrou = m.i === G.verrou ? -1 : m.i; if (m.i >> 1 === E.salle) son.clac(); }
  if (m.k === 'feu') D.feu = etape(5) && m.v && D.chaud < 1 && !D.bloque ? 1 : 0;
  if (m.k === 'circuit' && fuite() && E.salle && !E.relies[E.salle - 1] && Array.isArray(m.t) && m.t.length === 9) { const C = E.circuits[E.salle - 1]; if (m.t.every((v, i) => [0, 1, 2, 3].some(n => { let q = C.t[i]; while (n--) q = tourne4(q); return q === v; })) && relie({ ...C, t: m.t })) { E.relies[E.salle - 1] = 1; son.clin(); dire(); } }
}

/* --- garde : il tourne, on l'attire, on l'enferme dehors --- */
const marcher = (but, v, dt) => { const e = ecart(G.u, but), p = v * dt; if (Math.abs(e) > 0.001) G.sens = Math.sign(e); if (Math.abs(e) <= p) { G.u = (but + 8) % 8; return true; } G.u = (G.u + Math.sign(e) * p + 8) % 8; return false; };
function bruit() { G.alerte = 1; if (G.etat === 2) { monter(R.desordre); G.fixe = 1.6; son.voix('hein'); } else if (G.etat === 3) G.rappel = 1; else if (G.etat === 0) venir(); }
function venir() { G.etat = 1; G.t = G.force = G.rappel = 0; G.porte = Math.abs(ecart(G.u, uPorte(E.salle, 0))) < Math.abs(ecart(G.u, uPorte(E.salle, 1))) ? 0 : 1; }
/* il ne se laisse prendre qu'une fois par téléphone et par salle, et s'il venait voir quelque chose, il revient vite */
function appeler(i) { if (G.etat === 1) G.auto = tire(...R.retour); G.etat = 3; G.but = i; G.t = 0; }
const vitesse = () => fuite() ? R.vFuite : R.vEnquete, arrivee = () => Math.max(R.mini - G.t, Math.abs(ecart(G.u, uPorte(E.salle, G.porte))) / vitesse());
const lacet = q => Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x ** 2 + q.y ** 2));
/* visite : un coup d'œil depuis la porte, ou le tour de la salle quand il a entendu quelque chose, et une fois sur deux sinon */
const oeilGarde = () => V(G.x, 1.6, G.z), seuil = p => [PORTES[p].x * (H - 0.5), ZP];
function visiter() { const p = PORTES[G.porte]; G.etat = 2; G.t = G.fixe = 0; G.plan = G.nb++ && !fuite() && (G.alerte || Math.random() < 0.5) ? 1 : 0; const [a, b] = TOURS[E.salle]; G.route = G.plan ? [seuil(G.porte), a, b, a, seuil(1 - G.porte)] : [seuil(G.porte)]; G.pt = 0; G.pause = G.plan ? 1 : tire(...R.coupOeil); G.x = p.x * (H + 0.35); G.z = p.z; G.cap = G.but2 = -p.x * Math.PI / 2; }
/* un téléphone sonne : il sort par la porte la plus proche */
function ecourter() { const a = TOURS[E.salle][0], q = G.x < 0 ? 0 : 1; if (!G.plan) { G.pause = Math.min(G.pause, 1); return; } G.route = Math.abs(G.x) < 1.6 && G.z < a[1] - 0.3 ? [a, seuil(q)] : [seuil(q)]; G.pt = 0; G.pause = 0; }
/* avance le long de sa route, s'arrête, balaie la salle du regard. Vrai quand il est sorti */
function tourner(dt) {
  const vers = (c, v) => { const e = plie(c - G.cap); G.cap = plie(G.cap + clamp(e, -v * dt, v * dt)); }; if (G.fixe > 0) { G.fixe -= dt; vers(Math.atan2(corps.tete.x - G.x, corps.tete.z - G.z), 2.6); return false; }
  const P = G.route[G.pt], fin = !P, c = fin ? [PORTES[G.x < 0 ? 0 : 1].x * (H + 0.35), ZP] : P, dx = c[0] - G.x, dz = c[1] - G.z, l = Math.hypot(dx, dz), v = R.pasGarde * dt;
  if (l > 0.04) { const cap = Math.atan2(dx, dz); vers(cap, 3.4); if (Math.abs(plie(cap - G.cap)) < 0.7) { const f = Math.min(1, v / l); G.x += dx * f; G.z += dz * f; if ((G.sem -= dt) <= 0) { G.sem = 0.5; const a = lacet(corps.q), X = G.x - corps.tete.x, Z = G.z - corps.tete.z, d = Math.hypot(X, Z) || 1; son.semelle(clamp((X * Math.cos(a) - Z * Math.sin(a)) / d, -1, 1) * 0.9, clamp(1.1 - d * 0.18, 0.2, 1)); } } return false; }
  if (fin) { G.porte = G.x < 0 ? 0 : 1; return true; }
  if (G.pause === undefined || G.pause <= 0) { G.pt++; G.pause = G.pt < G.route.length ? G.plan ? [0, R.arret, R.arret + 0.4, 0.2, 0.7][G.pt] ?? 0.7 : 0.7 : 0; G.bal = 0; G.but2 = undefined; return false; }
  G.pause -= dt; G.bal = (G.bal || 0) + dt; if (G.but2 === undefined || G.bal < dt * 1.5) G.but2 = Math.atan2(-G.x * 0.6 + (G.pt % 2 ? 0.4 : -0.4), -1.6 - G.z); vers(G.but2 + Math.sin(G.bal * 2.6) * 0.95, 2.4); return false;
}
/* ce que le garde voit de toi : 1 tête, 2 buste, 4 et 8 les mains */
function regarder() {
  const o = oeilGarde(), t = corps.tete, dans = p => { const x = p.x - o.x, z = p.z - o.z; return Math.hypot(x, z) < R.pres || Math.abs(plie(Math.atan2(x, z) - G.cap)) < R.cone; }, vu = p => dans(p) && !cache(o, p, rid); cadreOk = 0;
  if (cadreEn >= 0) { const c = cadre.position, d = t.subtract(o), l = d.length(); d.scaleInPlace(1 / l); const w = c.subtract(o), k = B.Vector3.Dot(w, d), n = V(0, 0, 1).applyRotationQuaternion(cadre.rotationQuaternion); if (k < l && l - k < 0.6 && w.subtract(d.scale(k)).length() < 0.15 && Math.abs(B.Vector3.Dot(n, d)) > 0.6 && calme > 0.35) { cadreOk = 1; return 0; } }
  if (E.salle === 2 && Math.hypot(t.x - SOCLE.x, t.z - SOCLE.z) < SOCLE.r && corps.mains.every(m => m.y > t.y - 0.08) && calme > 0.35) { cadreOk = 2; return 0; }
  const y = lacet(corps.q), ep = s => t.add(V(Math.cos(y) * 0.17 * s, -0.27, -Math.sin(y) * 0.17 * s)); let v = (vu(t) ? 1 : 0) + ([-1, 0, 1].some(s => vu(ep(s))) ? 2 : 0); // buste et épaules sont déduits de la tête, les jambes ne comptent pas
  for (const i of [0, 1]) if (corps.mains[i].y > -1 && vu(corps.mains[i])) v += 4 << i; return v;
}
function ronde(dt) {
  G.t += dt; const p = PORTES[G.porte]; expose = 0; cadreOk = 0;
  if (G.etat === 0) { G.u = (G.u + G.sens * R.vRonde * dt + 8) % 8; G.auto -= dt; if (G.auto <= 0) venir(); }
  else if (G.etat === 1) { const r = arrivee(), la = marcher(uPorte(E.salle, G.porte), vitesse(), dt); if (r < 3.4 && (G.sem -= dt) <= 0) { G.sem = 0.42; son.semelle(p.x * 0.9, 0.9 - r * 0.2); } if (la && G.t >= R.mini) { G.t = 0; if (G.verrou === E.salle * 2 + G.porte && !G.force) { G.etat = 4; son.clonc(); crier('CLONC', V(p.x * (H - 0.2), 1.5, ZP)); } else { visiter(); if (G.verrou === E.salle * 2 + G.porte) G.verrou = -1; son.porte(1); } } }
  else if (G.etat === 4) { if (G.t > R.secoue) { G.etat = 1; G.t = 1; G.force = 1; G.porte = 1 - G.porte; } }
  else if (G.etat === 2) {
    if (G.t > R.grace) { expose = regarder(); if (expose) { G.fixe = 0.7; monter(dt * ((expose & 1 ? R.tete : 0) + (expose & 2 ? R.buste : 0) + (expose & 4 ? R.main : 0) + (expose & 8 ? R.main : 0))); if (T - tVu > 0.35) { if (T - tVu > 1.6) { E.vus++; crier('VU !', V(G.x, 2.15, G.z)); son.voix('qui'); } tVu = T; son.vu(); for (const i of [0, 1]) vibrer(i, 0.4, 90); } if (!jeu()) return; } }
    if (tourner(dt)) { son.porte(0); G.t = 0; if (!expose) son.voix(cadreOk ? 'portrait' : 'rien'); G.x = 9; G.u = uPorte(E.salle, G.porte); G.alerte = 0; G.auto = tire(...fuite() ? R.rondeFuite : R.ronde); if (G.appel >= 0) { appeler(G.appel); G.appel = -1; } else G.etat = 0; }
  } else if (!marcher(SONNERIES[G.but], R.vAppel, dt)) G.t = 0; else if (G.t > R.allo) { G.auto = Math.max(G.auto, fuite() ? 6 : 12); if (G.rappel) venir(); else { G.etat = 0; G.sens = -G.sens; } }
  if (G.etat !== 2) alarme = Math.max(0, alarme - R.oubli * dt);
}

/* --- déplacement : au stick, à pied, et d'une salle à l'autre --- */
const libre = (x, z) => { const a = Math.abs(x) < PASSAGE - 0.1; if (Math.abs(x) > H - 0.22) return false; if (z > H - 0.22 && !(a && ouvertNord(E.salle)) || z < -H + 0.22 && !(a && ouvertSud(E.salle)) || Math.abs(z) > H + 0.1) return false; return !CACHES[E.salle].some(q => Math.abs(x - q[0]) < q[2] + 0.14 && Math.abs(z - q[1]) < q[3] + 0.14); };
/* décale le joueur, en repère de la salle */
function bouger(dx, dz) { if (!xrOn) { oeil.position.x += dx; oeil.position.z += dz; } else { const a = rig.rotation.y, c = Math.cos(a), s = Math.sin(a); rig.position.x -= c * dx + s * dz; rig.position.z -= -s * dx + c * dz; } corps.tete.x += dx; corps.tete.z += dz; corps.avT.copyFrom(corps.tete); }
const placer = (x, z) => bouger(x - corps.tete.x, z - corps.tete.z);
function glisser(x, z) { const p = corps.tete; if (libre(p.x + x, p.z)) bouger(x, 0); if (libre(p.x, p.z + z)) bouger(0, z); }
function passages(dt) {
  if (change) { change -= dt; volet = clamp(Math.abs(change - 0.4) / 0.4 - 0.1); if (change <= 0) { change = 0; volet = 1; } else if (change <= 0.4 && change + dt > 0.4) { const n = versNord; E.salle += n ? 1 : -1; placer(clamp(corps.tete.x, -0.3, 0.3), n ? -H + 0.5 : H - 0.5); G.verrou = -1; if (fuite()) G.repos.fill(0); if (E.salle > E.loin) { G.repos.fill(0); E.loin = E.salle; chrono = Math.max(0, chrono - R.bonus); crier('+45 S', V(corps.tete.x, 1.9, corps.tete.z + 1)); } if (E.etape === 2 && D.tAl > 90) { D.tAl = R.alarme; son.sirene(); } if (fuite()) { D.treuil = 0; } if (tireRideau >= 0) tireRideau = -1; dire(); } return; }
  const z = corps.tete.z, a = Math.abs(corps.tete.x) < PASSAGE; if (a && z > H - 0.2 && ouvertNord(E.salle)) { change = 0.8; versNord = true; son.etoffe(); } else if (a && z < -H + 0.2 && ouvertSud(E.salle)) { change = 0.8; versNord = false; son.etoffe(); }
} let versNord = true;

/* --- prises : tout ce qu'une main peut attraper. p : où, r : portée, si : quand, prendre, tenir, lacher, porte : on se déplace avec --- */
const tient = [null, null], depart = [V(0, 0, 0), V(0, 0, 0)], angleM = [0, 0], prises = [], prise = o => { prises.push(o); return o; };
const bord = () => V(RID.a.x + RID.d.x * rid * RID.l, 1.2, RID.a.z + RID.d.z * rid * RID.l);
/* angle du poignet, et angle de la main autour d'un centre, vus face au mur, sens horaire positif */
const roulis = (i, a) => { const u = V(0, 1, 0).applyRotationQuaternion(corps.mq[i]); return Math.atan2(B.Vector3.Dot(u, droite(a)), u.y); }, orbite = (i, c, a) => { const d = corps.mains[i].subtract(c); return Math.atan2(B.Vector3.Dot(d, droite(a)), d.y); };
serie(4).forEach(k => prise({ id: 'levier', k, r: 0.075, si: () => (etape(0) || E.phase === 'attente') && !E.leves[k], p: () => surMur(POSTES.courant, -0.225 + k * 0.15, 0.02, -0.12), tenir: i => { if (corps.mains[i].y < depart[i].y - 0.06) { if (jeu()) baisser(k); else son.prout(); return false; } } }));
const cleEn = [-1, -1], objetEn = [-1, -1];
CLES.forEach(([x, y], k) => prise({ id: 'cle', k, r: 0.085, porte: true, si: () => etape(1) && !cleEn.includes(k), p: () => surMur(POSTES.cles, x, y - 0.03, -0.04), prendre: i => { cleEn[i] = k; son.bip(1); }, tenir: i => { if (Math.min(B.Vector3.Distance(corps.mains[i], surMur(POSTES.cles, 0, 0, -0.08)), B.Vector3.Distance(pointe(i), surMur(POSTES.cles, 0, 0, -0.05))) < 0.14) { cleEn[i] = -1; k === E.bonne ? avancer(devant('cles')) : rater(devant('cles')); return false; } }, lacher: i => { cleEn[i] = -1; } }));
ALARMES.forEach((a, k) => prise({ id: 'alarme', k, r: 0.13, si: () => etape(2) && E.salle === 1 && !E.deb[k], p: () => surMur(a, 0, -0.05, -0.07), tenir: i => { if (B.Vector3.Distance(corps.mains[i], depart[i]) > R.tire) { debrancher(k); return false; } } }));
prise({ id: 'cadran', r: 0.19, si: () => etape(3) && E.salle === 1, p: () => surMur(POSTES.coffre, 0, 0, -0.07), prendre: i => { angleM[i] = roulis(i, EST); D.bouge = 0; }, tenir: i => { const a = roulis(i, EST), d = plie(a - angleM[i]) * 1.7, av = chiffre(); angleM[i] = a; D.cadran = plie(D.cadran + d); D.bouge += Math.abs(d); if (chiffre() !== av) { son.cran(); vibrer(i, 0.35, 16); } }, lacher: () => { if (D.bouge > 0.3 && etape(3)) composer(chiffre()); } });
const chiffre = () => (Math.round(-D.cadran / TAU * 10) % 10 + 10) % 10;
serie(5).forEach(k => prise({ id: 'fil', k, r: 0.12, si: () => serrure('fils') && !E.coupes[k], p: () => surMur(POSTES.fils, 0, yFil(k), -0.05), d: p => { const c = surMur(POSTES.fils, 0, yFil(k), -0.05), y = Math.abs(p.y - c.y); return y < R.ecartFil * 0.62 && Math.abs(p.x - c.x) < 0.3 && Math.abs(p.z - c.z) < 0.2 ? y + 0.02 : 9; }, tenir: i => { if (corps.mains[i].z < depart[i].z - R.arrache) { couper(k); return false; } } })); // tirer d'un coup, ou couper de l'autre main
[-1, 1].forEach((s, k) => prise({ id: 'outil', k, r: 0.13, si: () => serrure('crochet'), p: () => surMur(POSTES.crochet, s * 0.15, 0, -0.2), tenir: i => { if (k) D.pic = clamp((corps.mains[i].y - depart[i].y) / R.pic); else D.tension = 1; }, lacher: () => { if (k) D.pic = 0; else { D.tension = 0; if (serrure('crochet') && E.k) { E.k = 0; son.clac(); dire(); } } } }));
[1, 2].forEach(s => { const P = POSTES['treuil' + s]; prise({ id: 'treuil', k: s, r: 0.14, si: () => fuite() && jeu() && E.salle === s && E.relies[s - 1] && !E.leveesG[s - 1], p: () => surMur(P, Math.sin(D.manche) * 0.115, Math.cos(D.manche) * 0.115, -0.1), prendre: i => { angleM[i] = orbite(i, P.p, P.a); }, tenir: i => { const a = orbite(i, P.p, P.a), d = plie(a - angleM[i]), av = Math.floor(D.manche / 0.4); angleM[i] = a; D.manche += d; D.treuil = clamp(D.treuil + Math.abs(d) / TAU / R.tours); if (Math.floor(D.manche / 0.4) !== av) { son.cran(); vibrer(i, 0.3, 16); } if (D.treuil >= 1) { E.leveesG[s - 1] = 1; son.clonc(); crier('CLAC !', devant('treuil' + s)); dire(); return false; } } }); });
const ceinture = () => { const a = lacet(corps.q); return V(corps.tete.x + Math.sin(a) * 0.2 + Math.cos(a) * 0.2, corps.tete.y - 0.62, corps.tete.z + Math.cos(a) * 0.2 - Math.sin(a) * 0.2); };
prise({ id: 'miroir', r: 0.17, porte: true, si: () => etape(5) && miroirEn < 0, p: () => ceinture(), prendre: i => { miroirEn = i; son.bip(2); }, tenir: () => { }, lacher: () => { miroirEn = -1; } });
const surPlateau = k => PLATEAU.add(V(((k * 2) % 5 - 2) * 0.045, 0, ((k * 3) % 5 - 2) * 0.03));
OBJETS.forEach((o, k) => prise({ id: 'objet', k, r: 0.12, porte: true, si: () => etape(6) && E.salle === 2 && !objetEn.includes(k), p: () => (E.plateau[k] ? surPlateau(k) : o).add(V(0, 0.08, 0)), prendre: i => { objetEn[i] = k; if (E.plateau[k]) { E.plateau[k] = 0; dire(); } son.bip(1); }, tenir: () => { }, lacher: i => { objetEn[i] = -1; const m = corps.mains[i]; if (Math.hypot(m.x - PLATEAU.x, m.z - PLATEAU.z) < 0.34) { E.plateau[k] = 1; son.clonc(); if (total() === E.cible) { son.clin(); crier('CLIC', BUTIN.add(V(0, 0.4, -0.2))); } dire(); } } }));
const total = () => E.kg.reduce((s, v, i) => s + (E.plateau[i] ? v : 0), 0);
prise({ id: 'butin', r: 0.18, porte: true, si: () => etape(6) && E.salle === 2 && tenu < 0 && total() === E.cible, p: () => BUTIN.add(V(0, 0.08, 0)), prendre: i => { tenu = i; son.couic(); avancer(BUTIN.add(V(0, 0.35, -0.2)), 'CHUT…'); }, tenir: () => { } });
prise({ id: 'cadre', r: 0.3, porte: true, si: () => jeu() && cadreEn < 0 && E.salle === 1, p: () => CROCHET, prendre: i => { cadreEn = i; son.bip(0); }, tenir: () => { }, lacher: () => { cadreEn = -1; son.clac(); } });
prise({ id: 'rideau', r: 0.24, si: () => jeu() && E.salle === 1 && tireRideau < 0, p: () => bord(), d: p => { const b = bord(); return p.y > 0.3 && p.y < 2.1 ? Math.hypot(p.x - b.x, p.z - b.z) : 9; }, prendre: i => { tireRideau = i; son.etoffe(); }, tenir: () => { }, lacher: () => { tireRideau = -1; } });
/* on attrape avec le bout des doigts du gant, pas avec la paume */
const DOIGTS = V(0, -0.005, 0.075), pointe = i => corps.mains[i].add((xrOn ? DOIGTS : B.Vector3.ZeroReadOnly).applyRotationQuaternion(corps.mq[i]));
const proche = p => { let m = null, md = 1; for (const q of prises) if (q.si()) { const d = (q.d ? q.d(p) : B.Vector3.Distance(p, q.p())) / q.r; if (d < md) { md = d; m = q; } } return m; };
const serre = [false, false], vise = [null, null];
function attraper(i, q) { depart[i].copyFrom(corps.mains[i]); vibrer(i, 0.6, 60); tient[i] = q; if (q.prendre && q.prendre(i) === false) tient[i] = null; if (q.id === 'butin') tient[i] = q; }
function lacher(i) { const q = tient[i]; tient[i] = null; if (q && q.lacher) q.lacher(i); }
function mains() {
  for (const i of [0, 1]) {
    const s = pads[i].ok && (pads[i].tr || pads[i].sq), pt = pointe(i), front = s && !serre[i]; serre[i] = s;
    if (!jeu() && front && tFin > 2 && E.phase !== 'attente') return lancer();
    if (!s && tient[i] && tient[i].id !== 'butin') lacher(i);
    const autre = tient[1 - i], q = tient[i] || change ? null : autre && autre.id === 'fil' && corps.mains[i].y > -1 && Math.abs(pt.y - autre.p().y) < 0.1 && B.Vector3.Distance(pt, autre.p()) < 0.32 ? autre : proche(pt); if (q !== vise[i]) { vise[i] = q; if (q) vibrer(i, 0.2, 18); }
    if (front && q) q === autre ? couper(q.k) : attraper(i, q);
  }
}
/* rideau, cadre, miroir et immobilité */
let tEtoffe = 0; function objetsLibres(dt) {
  const a = rid; if (tireRideau === 2) rid = Math.min(1, rid + dt * 1.6); else if (tireRideau >= 0) { const m = corps.mains[tireRideau]; rid = clamp(((m.x - RID.a.x) * RID.d.x + (m.z - RID.a.z) * RID.d.z) / RID.l + 0.03, RID.min, 1); } else rid = Math.max(RID.min, rid - dt * 0.4); if (Math.abs(rid - a) > 0.004 && tireRideau >= 0 && T - tEtoffe > 0.16) { tEtoffe = T; son.etoffe(); }
  poserCadre(); const v = B.Vector3.Distance(corps.avT, corps.tete) / Math.max(dt, 0.005); corps.avT.copyFrom(corps.tete); corps.vitT += (Math.min(v, 5) - corps.vitT) * 0.25; calme = corps.vitT < 0.22 && (cadreEn < 0 || corps.vit[cadreEn] < 0.32) ? calme + dt : 0;
}
function poserCadre() {
  if (cadreEn < 0) { cadre.position.copyFrom(CROCHET); B.Quaternion.RotationYawPitchRollToRef(EST, 0, 0, cadre.rotationQuaternion); } else { cadre.rotationQuaternion.copyFrom(corps.mq[cadreEn]); cadre.position.copyFrom(corps.mains[cadreEn]).addInPlace(V(0, 0.27, 0).applyRotationQuaternion(corps.mq[cadreEn])); }
  if (miroirEn < 0) { miroir.position.copyFrom(ceinture()); B.Quaternion.RotationYawPitchRollToRef(lacet(corps.q), 0, 0, miroir.rotationQuaternion); miroir.position.y -= 0.1; } else { miroir.position.copyFrom(corps.mains[miroirEn]); miroir.rotationQuaternion.copyFrom(corps.mq[miroirEn]); }
}
const lumiere = () => miroirEn < 0 ? trajet() : trajet(corps.mains[miroirEn].add(V(0, 0.2, 0).applyRotationQuaternion(corps.mq[miroirEn])), V(0, 0, 1).applyRotationQuaternion(corps.mq[miroirEn]));

/* --- étape en cours --- */
function epreuve(dt) {
  if (E.etape === 2 && E.salle === 1) { if (G.etat !== 2) D.tAl -= dt; if (D.tAl < 5 && Math.ceil(D.tAl) !== Math.ceil(D.tAl + dt)) son.tic(); if (D.tAl <= 0) { son.sirene(); crier('DRIIING', ALARMES[E.alarmes[E.k]].p.scale(0.88)); D.tAl = R.alarme; bruit(); } }
  if (serrure('fils')) D.aig = 0.5 + 0.5 * Math.cos(T * TAU / R.aiguille);
  if (serrure('crochet')) { const z = E.pins[E.k], h = D.pic; if (D.bloque) { D.prog = 0; if (h < 0.12) D.bloque = 0; } else if (D.tension && h > z + 0.17) { D.bloque = 1; son.clac(); vibrer(0, 0.6, 50); vibrer(1, 0.6, 50); } else if (D.tension && Math.abs(h - z) < R.zone) { D.prog += dt / R.tenuePic; if (D.prog >= 1) { D.prog = 0; D.bloque = 1; son.bip(E.k); crier('CLIC', devant('crochet', 0.28)); for (const i of [0, 1]) vibrer(i, 1, 60); if (++E.k === 4) return avancer(devant('crochet', 0.3)); dire(); } } else D.prog = 0; }
  if (E.etape === 5) {
    if (D.feu) { D.chaud += dt * R.chauffe; if (D.chaud >= 1) { D.feu = 0; D.bloque = 1; son.clac(); } } else { D.chaud = Math.max(0, D.chaud - dt * R.refroidit); if (D.chaud < 0.35) D.bloque = 0; }
    D.touche = D.feu ? lumiere().v : -1; const bon = D.touche >= 0 && D.touche === E.capteurs[E.k], pris = E.capteurs.slice(0, E.k).includes(D.touche); D.prog = bon ? D.prog + dt / R.tenue : 0; D.faux = D.touche >= 0 && !bon && !pris ? D.faux + dt : 0; if (D.faux > 0.9) { D.faux = -4; rater(CAPTEURS[D.touche].scale(0.85)); }
    if (D.prog >= 1) { D.prog = 0; son.clonc(); const p = CAPTEURS[D.touche].scale(0.85); if (++E.k === 3) { D.feu = 0; return avancer(p); } crier('CLIC', p); dire(); }
  }
  for (const i of [0, 1]) { const q = tient[i]; if (q && q.tenir(i, dt) === false && tient[i] === q) tient[i] = null; }
  if (fuite()) { tCouic -= dt; const m = Math.max(tenu, 0); if (corps.vit[m] > R.vitesseCouic && tCouic <= 0) { tCouic = 1.5; son.couic(); crier('COUIC', corps.mains[m].add(V(0, 0.28, 0))); vibrer(tenu, 1, 100); bruit(); } if (jeu() && !E.salle && Math.hypot(corps.tete.x, corps.tete.z) < 0.42 && corps.tete.y < R.accroupi) finir('gagne'); }
}
let tTic = 0; function regles(dt) {
  T += dt; objetsLibres(dt); if (!jeu()) { tFin += dt; for (const i of [0, 1]) { const q = tient[i]; if (q && q.tenir(i, dt) === false) tient[i] = null; } return; }
  tPartie += dt; if (E.etape) chrono += dt; const reste = R.duree - chrono; if (reste <= 0) return finir('perdu', 'temps'); if (reste < 30 && Math.ceil(reste) !== tTic) { tTic = Math.ceil(reste); son.tic(); }
  passages(dt); ronde(dt); if (!jeu()) return; epreuve(dt); if (!jeu()) return;
  if (G.etat !== 2) son.musique(G.etat === 1 ? 0.8 : 0.1, fuite() || reste < 30); // silence quand il regarde
}

/* --- textes du casque : ce que lui seul voit, jamais la réponse --- */
const resultat = () => E.phase === 'perdu' ? E.motif === 'temps' ? 'Trop tard, le musée ouvre !' : 'Pris la patte dans le sac !' : 'Capybara volé !';
const rang = () => { const n = E.rates + E.vus * 2; return n === 0 ? 'Fantômes parfaits' : n < 3 ? 'Gentlemen cambrioleurs' : n < 7 ? 'Voleurs du dimanche' : 'Éléphants dans la porcelaine'; };
function phrase() {
  if (net.cut) return ['Liaison coupée', 'On attend ton complice…']; if (E.phase === 'attente') return ['Prêt ?', 'Stick gauche pour marcher, droit pour tourner. Attrape avec la gâchette. B ou Y pour le menu.'];
  if (!jeu()) return [resultat(), E.phase === 'gagne' ? `${rang()}, en ${heure(E.duree)}. Gâchette pour rejouer.` : 'Gâchette pour rejouer.'];
  if (G.etat === 2) return ['Chut…', E.salle === 2 ? 'Derrière une colonne, ou les bras en l’air sur le socle vide.' : G.plan ? 'Il fait le tour. Garde un meuble entre vous deux.' : 'Il jette un œil. Ne bouge plus.'];
  if (fuite()) return E.salle === 0 ? ['La trappe !', 'Au milieu de la réserve. Accroupis-toi dessus.'] : E.leveesG[E.salle - 1] ? ['File !', 'La grille est ouverte.'] : E.relies[E.salle - 1] ? ['Tourne !', 'La manivelle, à côté de la grille.'] : ['Sortez de là !', 'La grille du sud est coupée. Ton complice répare le circuit. Cache-toi en attendant.'];
  if (SALLE_DE[E.etape] !== E.salle) return ['La voie est libre', SALLE_DE[E.etape] > E.salle ? 'Passe la grille, au nord.' : 'Retourne au sud.'];
  return [['Coupe le courant', 'Quatre leviers de couleur, un seul bon. Ton complice a le plan des fils.'], ['Le trousseau', 'Huit clés. Ton complice a l’empreinte de la bonne. Décris leurs dents, puis essaie.'], [`Alarmes, ${E.k} sur 3`, 'Elles s’arment l’une après l’autre. Ton complice les voit. Tire la fiche jaune.'], ['Le coffre', 'Trois chiffres. Ton complice a un carnet d’énigmes, les réponses sont sur les plaques. Tourne et lâche.'], E.serrure === 'fils' ? ['Les fils', 'Attrape le bon symbole, puis tire d’un coup sec au signal. Ton complice sait lequel, et quand.'] : ['La serrure', 'Garde le rouge en main, lève le bleu doucement. Ton complice voit les goupilles.'], ['Le miroir', `Il pend à ta ceinture. Renvoie le rayon sur le bon capteur, ${E.k} sur 3. Ton complice l’allume.`], total() === E.cible ? ['C’est ouvert !', 'Prends le capybara. Après, il faudra courir.'] : ['La balance', 'Pose juste le poids du capybara. Ton complice a le registre, toi les étiquettes.']][E.etape];
}

/* --- image commune aux deux --- */
const vert = B.Color3.FromHexString('#49d6a4'), rouge = B.Color3.FromHexString('#ff3b55'), ambre = B.Color3.FromHexString('#e6ae35'), eteint = B.Color3.FromHexString('#3a2a24'), qT = new B.Quaternion(); const pasG = [0, 0, 0, 0];
const tendre = (n, a, b) => { const d = b.subtract(a), l = d.length() || 1e-3; n.position.copyFrom(a); B.Quaternion.FromUnitVectorsToRef(V(0, 0, 1), d.scale(1 / l), n.rotationQuaternion); n.scaling.z = l; };
function image(dt, t) {
  const op = role === 'client', s = E.salle; peindre(E, op); B.Color3.LerpToRef(vert, rouge, clamp(alarme * 1.3 + (fuite() ? 0.5 + 0.5 * Math.sin(t * 7) : 0)), corniche.emissiveColor); afficherHeure(E.phase === 'attente' ? R.duree : R.duree - chrono);
  const k = 1 - Math.exp(-dt * 9), la = jeu() && G.etat === 2, nuit = jeu() && E.etape > 0 ? op ? 0.35 : la || fuite() ? 0.7 : 1 : 0; noir += (nuit - noir) * Math.min(1, dt * 5); eclairage(E.phase === 'perdu' ? 1 : Math.max(alarme * 0.9, jeu() && fuite() ? 0.7 : 0), t, noir);
  grilles.forEach((g, i) => { const o = [jeu() && ouvertNord(i) ? 1 : 0, jeu() && (E.etape < 7 ? 1 : E.leveesG[i - 1] ? 1 : i === s ? D.treuil * 0.8 : 0)]; g.forEach((n, j) => { if (n) n.scaling.y += (1 - 0.94 * o[j] - n.scaling.y) * k; }); });
  if (s === 0) { leviers.forEach((l, i) => { l.rotation.x += ((E.leves[i] ? -0.7 : 0.7) - l.rotation.x) * k; }); cles.forEach((n, i) => { const m = cleEn.indexOf(i); if (m >= 0) { n.position.copyFrom(corps.mains[m]).addInPlace(V(0, 0.03, 0.09).applyRotationQuaternion(corps.mq[m])); n.rotationQuaternion.copyFrom(corps.mq[m]); } else { const [x, y] = CLES[i]; n.position.copyFrom(surMur(POSTES.cles, x, y, -0.035)); B.Quaternion.RotationYawPitchRollToRef(0, 0, 0, n.rotationQuaternion); } }); trappe.material.emissiveColor = fuite() && jeu() ? vert.scale(0.6 + 0.3 * Math.sin(t * 5)) : hex(ENCRE); }
  if (s === 1) { cadran.rotation.z = -D.cadran; cables.forEach(([g, d], i) => { const c = E.coupes[i] ? 1.1 : 0, p = tient.some(q => q && q.id === 'fil' && q.k === i) ? -0.016 : 0; g.rotation.z += (c - g.rotation.z) * k; d.rotation.z += (-c - d.rotation.z) * k; g.position.z = d.position.z = -0.03 + p; }); outilsN.forEach((o, i) => { o.rotation.x = i ? D.pic * 0.45 : 0; o.rotation.z = i ? 0 : D.tension * 0.35; }); fiches.forEach((f, i) => { f.position.z += ((E.deb[i] ? -0.1 : -0.03) - f.position.z) * k; f.rotation.x += ((E.deb[i] ? -1.2 : 0) - f.rotation.x) * k; f.position.y += ((E.deb[i] ? -0.13 : -0.05) - f.position.y) * k; }); rideau.scaling.x = rid; if (E.serrure === 'fils') { const q = [...tient, ...vise].find(q => q && q.id === 'fil'); montrerFils(E, q ? q.k : -1); } }
  if (s === 2) { const feu = D.feu && E.etape === 5 && jeu(), L = feu ? lumiere().L : []; rayons.forEach((r, i) => { r.setEnabled(L.length > i + 1); if (L.length > i + 1) tendre(r, L[i], L[i + 1]); }); capteursM.forEach((m, i) => m.emissiveColor.copyFrom(E.etape > 5 || E.etape === 5 && E.capteurs.slice(0, E.k).includes(i) ? vert : feu && D.touche === i ? ambre : eteint)); objets.forEach((n, i) => { const m = objetEn.indexOf(i); if (m >= 0) n.position.copyFrom(corps.mains[m]).addInPlace(V(0, -0.02, 0.05).applyRotationQuaternion(corps.mq[m])); else n.position.copyFrom(E.plateau[i] ? surPlateau(i) : OBJETS[i]); }); verre.position.y += (((E.etape === 6 && total() === E.cible) || E.etape > 6 ? 1.6 : 0) - verre.position.y) * k * 0.4; }
  treuils.forEach((m, i) => { if (i + 1 !== s) return; m.rotation.z = -D.manche; m.lampe.emissiveColor.copyFrom(fuite() ? E.relies[i] ? vert : rouge : eteint); });
  anneaux.forEach((a, i) => { const q = !op && vise[i]; a.setEnabled(!!q); if (q) { a.position.copyFrom(q.p()); a.scaling.setAll(Math.min(1.5, q.r * 7) * (0.92 + 0.08 * Math.sin(t * 8))); } });
  portes[s].forEach((p, i) => { const pris = E.phase === 'perdu' && E.motif === 'garde'; const x = PORTES[i].x * H; p.o += ((pris && i === G.porte || la && Math.hypot(G.x - x, G.z - ZP) < 1.25 ? 1 : 0) - p.o) * k; p.l.scaling.x = 1 - 0.95 * p.o; });
  { const pris = E.phase === 'perdu' && E.motif === 'garde', vu = !op && (la || pris); if (pris && G.x > 5) { const p = PORTES[G.porte]; G.x = p.x * (H - 0.5); G.z = ZP; G.cap = -p.x * Math.PI / 2; } garde.setEnabled(vu); if (vu) { const m = Math.hypot(G.x - pasG[0], G.z - pasG[1]); pasG[0] = G.x; pasG[1] = G.z; if (m < 0.5) pasG[2] += m; const a = m > 0.0005 ? Math.sin(pasG[2] * 6.2) : 0; pasG[3] += (a - pasG[3]) * k; jambes.forEach((n, i) => { n.rotation.x = pasG[3] * 0.55 * (i ? 1 : -1); }); garde.position.set(G.x, Math.abs(pasG[3]) * 0.025, G.z); garde.rotation.y = G.cap; tGarde.rotation.set(0.12, expose ? clamp(plie(Math.atan2(corps.tete.x - G.x, corps.tete.z - G.z) - G.cap), -1, 1) : Math.sin(t * 1.7) * 0.18, 0); mFaisceau.emissiveColor.copyFrom(hex(expose ? '#ff6a4a' : '#ffe08a')); } }
  poserCadre(); cadre.setEnabled(cadreEn >= 0 || s === 1); miroir.setEnabled(jeu() && E.etape === 5); if (jeu() && fuite()) { const m = corps.mains[Math.max(tenu, 0)]; butin.setEnabled(true); butin.position.set(m.x, m.y + 0.035, m.z); butin.rotation.y = lacet(corps.mq[Math.max(tenu, 0)]); } else { butin.setEnabled(s === 2 || E.phase === 'gagne'); if (E.phase !== 'gagne') { butin.position.copyFrom(BUTIN); butin.rotation.y = 2.5 + Math.sin(t * 0.4) * 0.5; } }
  for (const k in mots) { const m = mots[k]; if (m.t > 0) m.t -= dt; m.setEnabled(m.t > 0); const u = 0.8 - m.t; m.scaling.setAll(u < 0.12 ? 0.4 + u * 6 : 1.12 - Math.min(u - 0.12, 0.1)); }
  gants.forEach((g, i) => { g.position.copyFrom(corps.mains[i]); g.rotationQuaternion = corps.mq[i]; });
  const portraitVivant = op && cadreOk && G.etat === 2; const invisible = op && E.phase === 'jeu' && G.etat === 2 && G.t > R.grace && !expose; /* l'image du guet dit la même chose que la règle */ voleur.setEnabled(op && !invisible); gants.forEach(g => g.setEnabled(!invisible)); tete.setEnabled(op && (!invisible || portraitVivant)); if (op) { tete.position.copyFrom(corps.tete); tete.rotationQuaternion.copyFrom(corps.q); const h = Math.max(0.25, corps.tete.y - 0.17); voleur.corps.scaling.set(1, h, 1); voleur.position.set(corps.tete.x, 0, corps.tete.z); const a = lacet(corps.q); voleur.corps.rotation.y = a; bras.forEach((n, i) => { const m = corps.mains[i]; n.setEnabled(m.y > -1); n.position.set(Math.cos(a) * n.cote * 0.2, h * 0.86, -Math.sin(a) * n.cote * 0.2); const d = m.subtract(voleur.position).subtractInPlace(n.position), l = d.length(); n.rotation.set(-Math.asin(clamp(d.y / l, -1, 1)), Math.atan2(d.x, d.z), 0); n.scaling.z = Math.max(0.05, l - 0.03); }); }
  cage.setEnabled(E.phase === 'perdu'); if (E.phase === 'perdu') cage.position.y = Math.max(0, cage.position.y - dt * 7);
  confettis.forEach(c => { if (E.phase === 'gagne') { c.position.set(c.d[0], 2.5 - ((t * 0.5 + c.d[1]) % 2.5), c.d[2]); c.rotation.set(t * 3 + c.d[3], t * 2, 0); } else c.position.y = -5; });
}

/* --- gestes transmis : une liste de nombres, vingt fois par seconde --- */
const ETAT = [[() => alarme, v => alarme = v], [() => chrono, v => chrono = v], [() => tenu, v => tenu = v > 1 ? -1 : v], [() => cadreEn, v => cadreEn = v], [() => cadreOk, v => cadreOk = v], [() => miroirEn, v => miroirEn = v], [() => rid, v => rid = v], [() => expose, v => expose = v],
  ...['u', 'sens', 'etat', 'but', 'porte', 't', 'dur', 'force', 'verrou', 'x', 'z', 'cap', 'plan'].map(k => [() => G[k], v => G[k] = v]), ...serie(4).map(i => [() => G.repos[i], v => G.repos[i] = v]), ...['cadran', 'pic', 'tension', 'tAl', 'aig', 'prog', 'bloque', 'treuil', 'feu', 'chaud', 'touche'].map(k => [() => D[k], v => D[k] = v]), [() => D.manche % TAU, v => D.manche = v]], NE = ETAT.length;
function envoyer() { const L = ETAT.map(e => e[0]()); for (const [p, q] of [[corps.tete, corps.q], [corps.mains[0], corps.mq[0]], [corps.mains[1], corps.mq[1]]]) L.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w); net.montrer(L); }
function recevoir(dt) {
  const p = net.geste; if (!p || p.length !== NE + 22) return; const k = 1 - Math.exp(-dt * 16), av = G.etat, u = G.u; ETAT.forEach((e, i) => e[1](p[i + 1])); if (!PORTES[G.porte] || G.etat > 4) G.porte = G.etat = 0; G.u = (u + ecart(u, G.u) * k + 8) % 8;
  if (av !== G.etat && G.etat === 2) son.porte(1); if (av !== G.etat && G.etat === 1 && av !== 4) { son.alerte(); if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } if (av !== G.etat && G.etat === 4) son.clonc(); let o = NE + 1;
  for (const [a, q] of [[corps.tete, corps.q], [corps.mains[0], corps.mq[0]], [corps.mains[1], corps.mq[1]]]) { B.Vector3.LerpToRef(a, V(p[o], p[o + 1], p[o + 2]), k, a); qT.set(p[o + 3], p[o + 4], p[o + 5], p[o + 6]); B.Quaternion.SlerpToRef(q, qT, k, q); o += 7; }
}
