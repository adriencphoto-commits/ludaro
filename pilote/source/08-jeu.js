
/* ============================================================
   LE JEU : le casque décide de tout. Le téléphone regarde, parle, et feuillette le manuel.
   Principe : la tour sait, le pilote fait. Quand le manche casse, c'est l'inverse : la tour pilote, le passager voit.
   ============================================================ */
/* niveau gardé sur le casque : il monte à chaque atterrissage réussi */
let niveau = 1; try { niveau = Math.max(1, Math.min(99, +localStorage.getItem('ludaro-pilote-niveau') || 1)); } catch (e) { }
let role = '', E = nouvelleManche('attente', niveau), degats = 0, T = 0, chrono = 0, tFin = 0, enJeu = false, xrOn = false;
const P = { x: 0, y: R.depart, z: 0, h: 0, roll: 0, pitch: 0, v: 60, vy: 0, gaz: 0.5, sx: 0, sy: 0, rebond: 0, regime: 1, pilote: 0 }; // l'avion
const D = { frein: [0, 0], chaud: [0, 0], fume: [0, 0], effet: 0, res: 1, faux: 0, tMorse: 0, posteN: null, freq: 0.5, signal: 0, prog: 0, pompe: 0, orage: 0, tFoudre: 0, tChoc: 0, tErreur: 0, gele: 0, tRadio: 0, tEssuie: 0, secousse: 0, posee: 0, vPose: 0, centre: 0, tDepart: 99 };
const corps = { tete: V(0, OEIL_Y, 0), q: B.Quaternion.Identity(), mains: [V(0, -5, 0), V(0, -5, 0)], mq: [B.Quaternion.Identity(), B.Quaternion.Identity()] };
const net = new Net('ludaro-pilote-', 'pilote1'), dire = () => { if (role === 'hote') net.tell({ k: 'etat', E }); };
const MOTS = { 'RATÉ': 1, 'CLAC !': 1, 'CLIC !': 1, 'POP !': 1, 'POUET !': 1, 'BRAOUM !': 1, 'SCRONTCH !': 1, 'TEUF TEUF': 1, 'VROUM !': 1, 'BOING !': 1, 'SALUT !': 1, 'SCRIIITCH': 1, 'PSCHIT !': 1, 'VLAM !': 1, 'BIEN VU !': 1, 'RATATATA': 1, 'ROGER !': 1, 'CLONK !': 1 };
const crier = t => net.tell({ k: 'mot', t }); // plus de bulles dans le cockpit : le son, les vibrations et les cadrans suffisent
const manettes = [null, null], vibrer = (i, g, d) => { try { const s = manettes[i], h = s && s.inputSource.gamepad && s.inputSource.gamepad.hapticActuators; if (h && h[0]) h[0].pulse(g, d); } catch (e) { } }, secouer = (g, d) => { vibrer(0, g, d); vibrer(1, g, d); }, jeu = () => E.phase === 'jeu', enVol = () => jeu() && E.etape < 3;

/* --- déroulé --- */
function lancer() { E = E.phase === 'attente' && E.niveau === niveau ? { ...E, phase: 'jeu' } : nouvelleManche('jeu', niveau); // l'affiche montrée avant le départ est celle du vol
  R.duree = essence(E.niveau); degats = chrono = tFin = 0; Object.assign(P, { x: 0, y: R.depart, z: 0, h: 0, roll: 0, pitch: 0, v: 60, vy: 0, gaz: 0.5, sx: 0, sy: 0, rebond: 0, regime: 1, pilote: 0 }); Object.assign(D, { signal: 0, prog: 0, pompe: 0, orage: 0, tFoudre: 0, tChoc: 0, tErreur: 0, gele: 0, tRadio: 0, secousse: 0, posee: 0, tDepart: 0, tEp: 0, porte: 0, arrose: 0, tenu: 0, train: 0, tTrain: 0, salue: 0, menace: 0, jet: 0, tx: 0, ty: 0, tCmd: -9, air: 0, frein: [0, 0], effet: 0, posteN: null, chaud: [0, 0], fume: [0, 0], res: 1, faux: 0, tMorse: 0 }); do D.freq = tire(0.05, 0.95); while (E.postes.some(p => Math.abs(p.f - D.freq) < 0.06)); tient.fill(null); givre.fill(0); givreSale = true; batirMonde(); son.jouer('voix', 1, 0.3); dire(); }
function finir(ph, motif) { E.phase = ph; E.motif = motif; E.duree = Math.round(chrono); tFin = 0; tient.fill(null); E.ep = ''; if (ph === 'gagne') { E.etoiles = 1 + (degats < 0.5 ? 1 : 0) + (degats < 0.2 && !E.ventre && !E.fosse ? 1 : 0); album.gagner(E); niveau = E.niveau + 1; try { localStorage.setItem('ludaro-pilote-niveau', niveau); } catch (e) { } } ph === 'perdu' ? son.perdu() : (son.bravo(), son.dit('ouf', 1.2, true)); secouer(1, 400); dire(); }
function abimer(x, motif) { degats = clamp(degats + x * dureteDe(E.niveau)); if (degats >= 1 && jeu()) finir('perdu', motif); }
function couperRadio() { if (!E.radio || E.ep === 'guide') return; E.radio = 0; D.prog = 0; D.tRadio = 0; let q; do q = tirerPostes(E.niveau); while (Math.abs(q.freq - D.freq) < 0.12); Object.assign(E, q); dire(); }
function tomberEnPanne() { E.panne = 1; E.nPanne++; E.kp = 0; let s; do s = Math.floor(Math.random() * 12); while (s === E.sym && E.nPanne > 1); E.sym = s; E.huile = E.niveau > 1 && Math.random() < 0.5 ? 1 : 0; son.tousse(); crier('TEUF TEUF'); secouer(0.8, 300); dire(); }
/* une commande du moteur vient d'être actionnée */
function actionner(k, p) {
  if (k === 0) { son.clac(); } if (k === 1) son.bip(2); if (k === 2) son.bruit(0.2, 0.5, 700); if (k === 3) son.cran();
  if (!jeu() || !E.panne) return; const s = ordreMoteur(); if (k === s[E.kp]) { E.kp++; son.clonc(); crier('CLAC !', p); if (E.kp === s.length) { E.panne = 0; E.kp = 0; son.vroum(); crier('VROUM !'); secouer(1, 300); } } else if (T - D.tErreur > 0.8) { D.tErreur = T; E.kp = 0; son.rate(); crier('RATÉ', p); secouer(0.7, 160); abimer(R.erreur, 'choc'); } dire();
}
function frapper() { E.foudres++; son.tonnerre(); son.cris(); uMonde.eclair = 1; foudre.position.set(P.roll > 0 ? -45 : 45, 20, 150); D.tEclair = 0.35; crier('BRAOUM !'); secouer(1, 350); D.secousse = 1; abimer(R.foudre, 'foudre'); if (jeu()) couperRadio(); }
function racler() { E.chocs++; D.tChoc = T; son.tole(); son.cris(); crier('SCRONTCH !'); secouer(1, 400); P.rebond = 1; D.secousse = 1; abimer(R.choc, 'relief'); dire(); }

/* --- vol --- */
function voler(dt) {
  const k = r => 1 - Math.exp(-dt * r), sec = chrono >= R.duree, m = !E.panne && !sec, libre = !clavier && !tient.some(q => q && q.id === 'manche'), guide = E.ep === 'guide', aide = libre && (!E.radio || E.ep || E.train === 1), auto = !guide && (!P.pilote || libre && E.panne || aide), q = P.pilote ? aideVol(E.niveau) : 1; let sx = P.sx, sy = P.sy; if (guide) { const u = T - D.tCmd < 1.5 ? 1 : 0; sx = D.tx * u; sy = D.ty * u; } if (auto && P.z < R.L - R.finale) { sx = clamp(viseVallee() * 1.4 * q, -0.7, 0.7); if (!P.pilote) sy = 0; else if (!E.panne) { const m = Math.max(hauteur(P.x + Math.sin(P.h) * 450, P.z + 450), hauteur(P.x + Math.sin(P.h) * 850, P.z + 850), hauteur(P.x, P.z)) + 170; sy = clamp((Math.max(m, 400) - P.y) / 90 - P.vy * 0.04, -0.7, 0.35 + 0.65 * q); } } // manche lâché : l'avion suit la vallée, de moins en moins bien selon le niveau
  if (E.etape === 2 && Math.abs(P.x) < 260 && P.z > R.L - 1500) sx = clamp(sx + 0.8 * clamp(plie(Math.atan2(-P.x, 650) - P.h), -0.4, 0.4), -1, 1); // petite aide pour rester dans l'axe
  // hors de la carte, le vent ramène vers la vallée
  const ex = P.x - milieu(P.z, E); if (Math.abs(ex) > 1350 || P.z > R.L + R.piste + 900 || P.z < -500) { const zc = P.z > R.L ? R.L - 1500 : P.z + 600; sx = clamp(plie(Math.atan2(milieu(zc, E) - P.x, zc - P.z) - P.h) * 1.6, -1, 1); }
  P.regime += ((m ? 1 : 0) - P.regime) * k(m ? 2 : 1.2); const lourd = Math.max(0, givreM - 0.35) * 5;
  P.roll += (sx * R.roulis - P.roll) * k(2.4); P.pitch += (sy * R.tangage - P.pitch) * k(2); P.v += ((m ? R.vMin + (R.vMax - R.vMin) * P.gaz : 46) - P.vy * 0.25 - P.v) * k(0.45); P.h = plie(P.h + Math.tan(P.roll) * R.virage / P.v * dt);
  let vy = P.v * Math.sin(P.pitch) * (P.pitch < 0 ? 1.9 : 1.5) - (m ? 0 : R.plane) - lourd; D.air = 0; for (const a of E.airs) { const u = 1 - Math.hypot(P.x - milieu(a.z, E) - a.x, P.z - a.z) / a.r; if (u > 0) D.air = a.s * doux(u * 1.6); } vy += D.air * 19; if (D.air) D.secousse = Math.max(D.secousse, Math.abs(D.air) * 0.32); const sol = hauteur(P.x, P.z), h = P.y - sol, piste = P.z > R.L - 60 && P.z < R.L + R.piste && Math.abs(P.x) < 170; // l'herbe autour de la piste compte aussi, mais elle abîme
  if (P.rebond > 0) { P.rebond -= dt / 1.6; vy = Math.max(vy, 16 * P.rebond + 4); } else if (P.z > R.L - 350 && Math.abs(P.x) < 130) vy = Math.max(vy, -(2.5 + Math.max(0, h) * 0.3)); // effet de sol : l'arrondi est aidé
  P.vy += (vy - P.vy) * k(P.rebond > 0 ? 6 : 3); P.y = Math.min(1500, P.y + P.vy * dt); P.x += Math.sin(P.h) * P.v * dt; P.z += Math.cos(P.h) * P.v * dt;
  const s2 = hauteur(P.x, P.z); if (P.y < s2 + 5) {
    const droit = Math.abs(P.h) < 0.55 && Math.abs(P.roll) < 0.4; if (piste && droit) { if (P.v > R.vPose && m) { P.y = s2 + 6; P.rebond = 0.55; D.secousse = 1; E.chocs++; son.crisse(); crier('BOING !'); secouer(1, 250); abimer(R.rebond, 'relief'); dire(); } else { E.etape = 3; P.y = s2 + 3.2; D.posee = 0; D.vPose = P.v; D.centre = Math.abs(P.x); son.crisse(); crier('SCRIIITCH'); secouer(1, 500); if (E.train === 2) son.dit('freins', 0.5, true); if (E.train !== 2) { E.ventre = 1; son.tole(); D.secousse = 1; abimer(0.3, 'relief'); } if (jeu() && D.centre > R.large + 8) { D.secousse = 1; abimer(0.15, 'relief'); } dire(); } }
    else if (sec) { P.y = s2 + 5; finir('perdu', 'essence'); } else { if (T - D.tChoc > 2.4) racler(); P.y = Math.max(P.y, s2 + 5); P.vy = Math.max(P.vy, 8); }
  }
}
/* sur la piste : deux freins à tirer, qui chauffent, et un vent de travers. La tour voit l'axe, la distance et la chaleur */
function rouler(dt) {
  const k = 1 - Math.exp(-dt * 3); D.posee += dt; P.roll += (0 - P.roll) * k; P.pitch += (0 - P.pitch) * k; P.y = R.sol + 3.2; P.regime += (0.15 - P.regime) * k * 0.3; D.secousse = Math.max(D.secousse, P.v / 160); let a = dur('roule'); // vol 1 : tirer. Vol 2 : les freins chauffent. Vol 3 et après : le vent pousse de travers
  if (E.ventre) { a = 15; P.h += (0 - P.h) * k; } else {
    const e = [0, 1].map(i => { const f = D.frein[i]; D.chaud[i] = clamp(D.chaud[i] + dt * (f * dur('chauffe') - (1 - f) * 0.24)); if (D.chaud[i] >= 1 && !D.fume[i]) { D.fume[i] = 1; son.jouer('gresille', 0.8) || son.rate(); son.dit('brule', 0.15, true); vibrer(i, 1, 400); crier('RATÉ'); } if (D.chaud[i] < 0.55 && D.fume[i]) { D.fume[i] = 0; if (P.v > 14) son.dit('encore'); } if (f > 0.15 && P.v > 4 && Math.random() < dt * 8) vibrer(i, 0.3 + 0.5 * f, 50); return D.fume[i] ? 0.08 : f; }); a += (e[0] + e[1]) * 1.75; D.effet = (e[0] + e[1]) / 2;
    if (P.v > 5) { const w = E.vl * dur('travers') * (0.55 + 0.45 * Math.sin(D.posee * 0.8 + E.va[0])); P.h = clamp(P.h + (w + (e[1] - e[0]) * 0.085 - P.h * 0.22) * dt, -0.3, 0.3); }
    if (Math.abs(P.x) > R.large + 5) { a += 2.2; D.secousse = Math.max(D.secousse, 0.7); if (Math.random() < dt * 5) { son.bruit(0.2, 0.5, 300); secouer(0.6, 60); } abimer(dt * 0.045, 'piste'); if (!jeu()) return; }
    if (P.z > R.L + R.piste && !E.fosse) { E.fosse = 1; son.tole(); son.cris(); D.secousse = 1; secouer(1, 500); abimer(clamp(P.v / 75, 0.1, 0.8), 'piste'); if (!jeu()) return; dire(); } if (E.fosse) a = 22;
  }
  P.v = Math.max(0, P.v - dt * a); P.x += Math.sin(P.h) * P.v * dt; P.z += Math.cos(P.h) * P.v * dt; if (P.v <= 0.4) finir('gagne', '');
}

/* --- prises : p où, r portée, prendre, tenir, lacher --- */
const tient = [null, null], depart = [V(0, 0, 0), V(0, 0, 0)], base = [{}, {}], prises = [], prise = o => { prises.push(o); return o; }, vise = [null, null], serre = [false, false];
const poignee = () => MANCHE.add(V(P.sx * 0.11, 0, -P.sy * 0.1)), roulis = i => { const u = V(0, 1, 0).applyRotationQuaternion(corps.mq[i]); return Math.atan2(u.x, u.y); };
prise({ id: 'manche', r: R.portee, p: poignee, si: () => E.ep !== 'guide', prendre: i => { base[i] = { x: P.sx, y: P.sy }; if (jeu()) P.pilote = 1; }, tenir: i => { const d = corps.mains[i].subtract(depart[i]); P.sx = clamp(base[i].x + d.x / 0.13, -1, 1); P.sy = clamp(base[i].y - d.z / 0.12, -1, 1); } });
prise({ id: 'gaz', tenue: 'barre', r: R.portee, p: () => GAZ.add(V(0, 0, (P.gaz - 0.5) * 0.24)), prendre: i => { base[i] = { g: P.gaz }; }, tenir: i => { const a = Math.round(P.gaz * 12); P.gaz = clamp(base[i].g + (corps.mains[i].z - depart[i].z) / 0.24); if (Math.round(P.gaz * 12) !== a) { son.cran(); vibrer(i, 0.2, 14); } } });
for (const c of [0, 1]) prise({ id: c ? 'freinD' : 'freinG', r: 0.16, si: () => E.etape >= 2 || !jeu(), p: () => FREINS[c].add(V(0, 0, -D.frein[c] * 0.17)), prendre: i => { base[i] = { f: D.frein[c] }; son.cran(); }, tenir: i => { D.frein[c] = clamp(base[i].f + (depart[i].z - corps.mains[i].z) / 0.17); } });
const P_RADIO = surTab(BOUTON[0] + 0.045, BOUTON[1], -0.06); prise({ id: 'radio', tenue: 'pince', r: 0.12, p: () => P_RADIO, prendre: i => { base[i] = { a: roulis(i) }; }, tenir: i => { const a = roulis(i), d = plie(a - base[i].a), n = Math.round(D.freq * 50); base[i].a = a; if (Math.abs(d) < 1) D.freq = clamp(D.freq + d * 0.2); if (Math.round(D.freq * 50) !== n) { son.cran(); vibrer(i, 0.2, 12); } } });
/* moteur : position de chaque commande, et retour du ressort */
const C = { levier: 0, tirette: 0, bouton: 0, pompe: 0, haut: 1 }, P_LEV = surTab(-0.555, 0.06, -0.08), P_TIR = surTab(0.272, -0.1, -0.07), P_BOU = surTab(-0.375, -0.092, -0.035);
prise({ id: 'levier', r: 0.1, tenue: 'barre', p: () => surTab(-0.555, 0.06 - C.levier * 0.13, -0.084), prendre: i => { base[i] = { f: 0 }; }, tenir: i => { C.levier = clamp((depart[i].y - corps.mains[i].y) / 0.12); if (C.levier > 0.7 && !base[i].f) { base[i].f = 1; vibrer(i, 0.8, 60); actionner(0, P_LEV.add(V(0.12, 0.16, -0.06))); } } });
prise({ id: 'tirette', tenue: 'barre', r: 0.1, p: () => P_TIR.add(V(0, 0, -C.tirette * 0.09)), prendre: i => { base[i] = { f: 0 }; }, tenir: i => { C.tirette = clamp((depart[i].z - corps.mains[i].z) / 0.09); if (C.tirette > 0.7 && !base[i].f) { base[i].f = 1; vibrer(i, 0.8, 60); actionner(1, P_TIR.add(V(0, 0.2, -0.04))); } } });
prise({ id: 'pompe', tenue: 'barre', r: 0.12, p: () => POMPE.add(V(0, -C.pompe * 0.09, 0)), prendre: i => { base[i] = { c: C.pompe }; D.pompe = 0; C.haut = 1; }, tenir: i => { C.pompe = clamp(base[i].c + (depart[i].y - corps.mains[i].y) / 0.09); if (C.haut && C.pompe > 0.72) { C.haut = 0; son.bruit(0.14, 0.5, 500 + D.pompe * 200); vibrer(i, 0.6, 50); if (++D.pompe === 3) { D.pompe = 0; actionner(2, POMPE.add(V(-0.08, 0.2, 0))); } } else if (!C.haut && C.pompe < 0.32) C.haut = 1; } });
prise({ id: 'bouton', r: 0.09, p: () => P_BOU, prendre: i => { C.bouton = 1; vibrer(i, 0.8, 60); actionner(3, P_BOU.add(V(0, 0.2, -0.04))); return false; } });
const proche = p => { let m = null, md = 1; for (const q of prises) if (!tient.includes(q) && (!q.si || q.si())) { const d = B.Vector3.Distance(p, q.p()) / q.r; if (d < md) { md = d; m = q; } } return m; };
function attraper(i, q) { depart[i].copyFrom(corps.mains[i]); vibrer(i, 0.5, 40); if (q.prendre && q.prendre(i) === false) return; tient[i] = q; }
const lacher = i => { tient[i] = null; };
/* état des manettes, partagé avec le menu du casque : il cache au jeu ce qui lui est destiné */
const pads = [0, 1].map(() => ({ ok: false, ro: V(0, 0, 0), rd: V(0, 0, 1), sq: false, tr: false, trDown: false, sqDown: false, bDown: false, aDown: false, b0: false }));
function lireManettes() { pads.forEach((h, i) => { const m = manettes[i], g = m && m.inputSource.gamepad, B4 = g ? g.buttons : [], on = k => !!(B4[k] && B4[k].pressed), t = on(0), s = on(1), b = on(4) || on(5); h.ok = !!m; h.trDown = t && !h.tr; h.sqDown = s && !h.sq; h.bDown = b && !h.b0; h.b0 = b; h.tr = t; h.sq = s; if (m) { h.ro.copyFrom(m.pointer.getAbsolutePosition()); m.pointer.getDirectionToRef(torZ, h.rd); } }); }
function mains() {
  for (const i of [0, 1]) {
    const s = pads[i].sq || pads[i].tr, front = s && !serre[i]; serre[i] = s;
    if (front && !jeu() && E.phase !== 'attente' && tFin > 2.5) { lancer(); return; } if (!s && tient[i]) lacher(i); const q = tient[i] || corps.mains[i].y < -1 ? null : proche(corps.mains[i]); if (q !== vise[i]) { vise[i] = q; if (q) vibrer(i, 0.2, 18); } if (front && q) attraper(i, q);
    if (!tient[i] && essuyer(corps.mains[i]) > 0.25) { vibrer(i, 0.35, 30); if (T - D.tEssuie > 0.16) { D.tEssuie = T; son.essuie(); } }
  }
}
function ressorts(dt) {
  const k = 1 - Math.exp(-dt * 7), a = id => tient.some(q => q && q.id === id); if (!a('manche') && !clavier) { P.sx -= P.sx * k; P.sy -= P.sy * k; } if (!a('levier')) C.levier -= C.levier * k; if (!a('tirette')) C.tirette -= C.tirette * k; if (!a('pompe')) C.pompe -= C.pompe * k * 0.6; C.bouton -= C.bouton * k; if (xrOn) [0, 1].forEach(c => { if (!a(c ? 'freinD' : 'freinG')) D.frein[c] -= D.frein[c] * k; });
}
let clavier = false;

/* --- règles, une fois par image --- */
let tTic = 0; const dansGel = () => P.y > LIEUX[E.lieu].gel || E.gels.some(z => Math.abs(P.z - z) < R.zoneGel * 0.5);
function regles(dt) {
  T += dt; D.tDepart += dt; for (const i of [0, 1]) if (tient[i]) tient[i].tenir(i, dt); ressorts(dt); uMonde.eclair = Math.max(0, uMonde.eclair - dt * 2.2); D.tEclair = Math.max(0, (D.tEclair || 0) - dt); D.secousse = Math.max(0, D.secousse - dt * 1.4);
  const err = Math.abs(D.freq - E.freq); D.signal += ((E.radio ? 1 : clamp(1 - err / 0.34) * 0.8) - D.signal) * Math.min(1, dt * 9);
  if (!jeu()) { tFin += dt; if (E.phase === 'attente') { uMonde.glisse += 60 * dt; P.roll += (P.sx * 0.12 - P.roll) * Math.min(1, dt * 2); P.pitch += (P.sy * 0.05 - P.pitch) * Math.min(1, dt * 2); } givrer(dt, 0); return; }
  if (E.etape === 3) { rouler(dt); givrer(dt, 0); return; }
  // radio : à l'oreille, chaque poste répète son indicatif
  if (!E.radio) { const p = E.postes.find(q => Math.abs(q.f - D.freq) < 0.055); if (p !== D.posteN) { D.posteN = p; D.tMorse = 0.15; } if (p && (D.tMorse -= dt) <= 0) D.tMorse = son.indicatif(p.c, 1 - Math.abs(p.f - D.freq) / 0.09); } else D.posteN = null;
  if (!E.radio) { D.tRadio += dt; D.prog = err < R.justeRadio ? D.prog + dt / R.tenueRadio : 0; if (D.prog >= 1) { E.radio = 1; D.prog = 0; son.accroche(); crier('CLIC !', P_RADIO.add(V(-0.1, 0.2, -0.05))); secouer(0.5, 120); if (E.etape === 0) E.etape = 1; dire(); } }
  if (E.etape === 0) { uMonde.glisse += 60 * dt; P.y = R.depart; const k = 1 - Math.exp(-dt * 2); P.roll += (P.sx * 0.12 - P.roll) * k; P.pitch += (P.sy * 0.05 - P.pitch) * k; givrer(dt, 0); return; }
  chrono += dt; const reste = R.duree - chrono; if (reste < 30 && reste > 0 && Math.ceil(reste) !== tTic) { tTic = Math.ceil(reste); son.tic(); }
  voler(dt); if (!enVol()) return;
  if (E.etape === 1 && P.z > R.L - R.finale) { E.etape = 2; dire(); }
  // pannes, coupure, orages, givre
  epreuves(dt); if (!enVol()) return;
  let o = 0; for (const q of E.orages) { const p = placeOrage(q, chrono), d = Math.hypot(P.x - p.x, P.z - p.z); if (d < p.r) o = 1; else if (d < p.r * 1.35) o = Math.max(o, 0.4); } D.orage = o; if (o === 1) { D.tFoudre += dt; D.secousse = Math.max(D.secousse, 0.4); if (D.tFoudre > 1.4) { D.tFoudre = -3.2; frapper(); if (!jeu()) return; } } else D.tFoudre = Math.min(1, D.tFoudre + dt * 0.5);
  D.gele = dansGel() ? 1 : 0; givrer(dt, D.gele ? R.gelVite : 0); if (D.secousse > 0.3 && Math.random() < dt * 9) secouer(D.secousse * 0.6, 50);
}

/* --- textes du casque : un titre, une phrase --- */
function verdict() {
  const n = E.n, r = R.duree - E.duree; if (E.phase === 'gagne') return E.ventre ? auHasard(['Posé sur le ventre !', 'Et les roues, alors ?', 'Atterrissage façon luge !'], n) : E.fosse ? auHasard(['Arrêté par la barrière !', 'Garé dans le champ de café !'], n) : E.chocs + E.foudres === 0 ? auHasard(['Pas une égratignure !', 'Atterrissage de velours !', 'Un vrai duo d’as !'], n) : degats > 0.7 ? auHasard(['Posé, en petits morceaux !', 'L’avion tient par la peinture !', 'Il manque des boulons…'], n) : r < 25 ? auHasard(['Posé sur les vapeurs !', 'Il restait un dé à coudre d’essence !'], n) : D.centre > R.large + 8 ? auHasard(['Posé dans les pâquerettes !', 'La pelouse s’en souviendra !'], n) : auHasard(['Tout le monde applaudit !', 'Posé !', 'Bienvenue à destination !'], n);
  return { essence: auHasard(['Panne sèche dans un champ !', 'Plus une goutte !'], n), foudre: auHasard(['Avion grillé à point !', 'Foudroyé !'], n), piste: auHasard(['La piste était trop courte !', 'Le poulailler a tout pris !'], n) }[E.motif] || auHasard(['Avion en confettis !', 'La montagne n’a pas bougé !', 'Tout le monde en parachute !'], n);
}
function phrase() {
  if (net.cut) return ['Liaison coupée', 'On attend la tour de contrôle…']; if (E.phase === 'attente') return ['Le pilote a disparu', 'Attrape avec la gâchette. Essaie le manche et les gaz. Bouton B ou Y pour le menu.'];
  if (!jeu()) return [verdict(), E.phase === 'gagne' ? `${etoiles(E.etoiles)} ${HISTOIRES[E.hist][2]} Gâchette pour le vol ${E.niveau + 1}.` : `Vol ${E.niveau} raté. Gâchette pour réessayer, le trajet change.`]; if (E.etape === 3) return E.ventre ? ['Sur le ventre !', 'Accroche-toi…'] : E.fosse ? ['Trop loin !', 'La piste est finie.'] : ['Freine !', ['Attrape les deux leviers, à gauche et à droite de tes genoux, et tire-les vers toi.', 'Tire les deux leviers vers toi. S’ils rougissent, relâche un instant, puis tire encore.', 'Tire les deux leviers. Rouge, relâche. Pour tourner, tire seulement le côté que dit la tour.'][Math.min(2, E.niveau - 1)]];
  if (E.etape === 0) return [`Vol ${E.niveau} : ${E.ville}`, 'Tourne le bouton de la radio. Plusieurs postes émettent : écoute leur signal, la tour connaît le bon.'];
  { const q = E.radio && phraseEpreuve(); if (q) return E.panne ? ['Et le moteur cale !', `${q[0]} Le voyant est rouge aussi. Choisissez l’ordre avec la tour.`] : q; }
  if (E.panne) return ['Moteur en panne !', E.kp ? `Encore ${E.manuel[0].length - E.kp}. Une erreur, et on recommence.` : 'Décris le voyant rouge à la tour. Elle peut te demander de lire un cadran.']; if (!E.radio) return ['Radio perdue !', 'La tour ne te voit plus. Retrouve son signal parmi les postes.']; if (givreM > 0.3) return ['Du givre !', 'Frotte la vitre avec ta main.']; if (chrono >= R.duree) return ['Plus d’essence !', 'Plane jusqu’à la piste.'];
  if (!P.pilote) return ['Prends le manche', 'Tire vers toi pour monter, pousse pour descendre.']; if (E.etape === 2) return ['L’approche', 'Baisse les gaz, vitesse dans le vert. Suis les lumières.']; return [LIEUX[E.lieu].court, LIEUX[E.lieu].regle];
}

/* --- image du casque --- */
const vertL = hex('#49d6a4'), rougeL = hex('#ff3b30'), secousseP = V(0, 0, 0);
function image(dt, t) {
  if (role === 'client') return; batirMonde(); heureDuVol(dt, t); croiser(dt, t); placerMonde();
  const W = rig.getWorldMatrix(), s = D.secousse; { // la lumière du soleil tourne dans la cabine quand l'avion tourne, et suit l'heure
    const u = uMonde, d = vS.copyFrom(u.soleil); d.rotateByQuaternionToRef(voute.rotationQuaternion, d); vLa.copyFrom(LAMPE).addInPlaceFromFloats(d.x * 0.62 * (1 - u.nuit), 0, 0); mEncre.setVector3('lampe', B.Vector3.TransformCoordinates(vLa, W)); } mEncre.setVector3('lune', B.Vector3.TransformNormal(LUNEV, W)); const r = degats > 0.65 && jeu() ? 0.12 * (1 + Math.sin(t * 5)) : 0; { const u = uMonde, o = 1 - 0.34 * u.noir, c = u.cab; teinte.set(c.x * o + r, c.y * o - r, c.z * o - r); } mEncre.setColor3('teinte', teinte); for (const m of peints) if (!m.lumi) m.setColor3('teinte', teinte); for (const m of [mSoleil]) { vLa.copyFrom(uMonde.soleil).rotateByQuaternionToRef(voute.rotationQuaternion, vLa); m.setVector3('lampe', B.Vector3.TransformNormal(vLa, W).scaleInPlace(9000)); m.setVector3('lune', torZ); m.setColor3('teinte', dehorsT.set(...[0, 1, 2].map(i => (i === 0 ? uMonde.lum.x : i === 1 ? uMonde.lum.y : uMonde.lum.z) * (1 - uMonde.noir * 0.3)))); m.setFloat('noir', 0); m.setVector3('torP', torZ); m.setVector3('torD', torZ); } mEncre.setFloat('noir', 0); mEncre.setVector3('torP', torZ); mEncre.setVector3('torD', torZ);
  manche.rotation.z = -P.sx * 0.26; manche.rotation.x = -P.sy * 0.24; manette.position.z = GAZ.z + (P.gaz - 0.5) * 0.24; levier.position.y = 0.06 - C.levier * 0.13; tirette.position.z = -0.01 - C.tirette * 0.07; freins.forEach((n, i) => { n.rotation.x = -D.frein[i] * 0.31; const c = D.chaud[i], au = jeu() && E.etape === 3 && !E.ventre && !E.fosse && P.v > 5, lache = c > 0.8 || D.fume[i], q = FREINP[i]; braises[i].emissiveColor.copyFromFloats(0.12 + 0.88 * doux(c * 1.6), 0.12 + 0.42 * doux(c * 2) * (1 - doux(c * 1.6 - 0.6)), 0.12 * (1 - c)); // le levier rougit en chauffant, et une pancarte dit quoi faire
    const v = au && (E.niveau < 3 || D.posee < 5 || lache) && (lache ? D.frein[i] > 0.15 : D.frein[i] < 0.35); q.setEnabled(v); if (v) { if (q.dit !== lache) { q.dit = lache; q.ecrire(lache); } q.position.y = 0.92 - (lache ? 0 : 0.02 * (0.5 + 0.5 * Math.sin(t * 6))); } }); poussoir.position.z = -0.012 + C.bouton * 0.014; pompe.position.y = POMPE.y - C.pompe * 0.09; molette.rotation.z = -D.freq * 5; aRadio.position.x = 0.388 + D.freq * 0.124;
  { const u = P.regime, vite = E.phase !== 'perdu' && u > 0.45; helice.rotation.z -= dt * (vite ? 7 : 14 * u); helice.setEnabled(!vite); flou.setEnabled(vite); flou.rotation.z -= dt * 2.2; }
  aAlt.rotation.z = -ANG(clamp(P.y / 1200)); aVit.rotation.z = -ANG(clamp(P.v * 3 / 320)); aFuel.rotation.z = -ANG(clamp(1 - chrono / R.duree)); { const k = Math.min(1, dt * 3), pn = jeu() && E.panne, f = jeu() && E.ep === 'feu' ? 1 : 0, q = D.cad = D.cad || { t: 0, h: 0, c: 0.4 }; q.t += (P.regime * (0.3 + 0.5 * P.gaz) - q.t) * k; q.h += ((pn ? E.huile ? 0.08 : 0.58 : P.regime * 0.58) - q.h) * k; q.c += ((f ? 0.95 : 0.35 + 0.25 * P.gaz * P.regime) - q.c) * k * 0.2; const tr = Math.sin(t * 47) * 0.012 * P.regime; aTours.rotation.z = -ANG(clamp(q.t + tr)); aHuile.rotation.z = -ANG(clamp(q.h - tr * 0.5)); aTemp.rotation.z = -ANG(clamp(q.c)); aCap.rotation.z = P.h; aVario.rotation.z = Math.PI / 2 - clamp(P.vy / 12, -1, 1) * 2.2; aVirage.rotation.z = -clamp(P.roll * 1.25, -0.75, 0.75); const b = clamp(P.sx * 0.5 - P.roll * 0.35 + Math.sin(t * 2.3) * 0.05, -1, 1) * 0.022; bille.position.set(HX - EC + b, H2 - 0.033 + b * b * 9, -0.0185); } mBoule.setFloat('roulis', -P.roll); mBoule.setFloat('tangage', -P.pitch); peindreVoyant(jeu() && E.panne ? E.sym : -1); if (jeu() && E.panne) voyant.material.setColor3('teinte', Math.sin(t * 7) > -0.4 ? blanc : gris); else voyant.material.setColor3('teinte', blanc);
  lampeR.material.emissiveColor.copyFrom(jeu() && !E.radio ? Math.sin(t * 6) > 0 ? rougeL : grisR : vertL); mascotte.t.rotation.set(Math.sin(t * 5.1) * (0.06 + s * 0.3) - P.pitch, 0, P.roll * 0.9 + Math.sin(t * 6.3) * (0.05 + s * 0.35));
  anneaux.forEach((a, i) => { const q = vise[i]; a.setEnabled(!!q); if (q) { a.position.copyFrom(q.p()); a.scaling.setAll(0.62 * (0.92 + 0.08 * Math.sin(t * 8))); } });
  gants.forEach((g, i) => { // libre : la main suit la manette. Tenue : elle épouse la commande
    const m = tient[i], v = xrOn ? corps.mains[i].y > -1 : !!m; g.setEnabled(v); if (!v) return; const casse = i === 1 && E.ep === 'guide' && jeu(), pose = m ? m.tenue === 'pince' ? 'pince' : 'poing' : casse || serre[i] ? 'poing' : vise[i] && vise[i].id === 'bouton' ? 'pince' : 'repos';
    if (m && m.id === 'manche') { B.Quaternion.RotationYawPitchRollToRef(i ? -0.1 : 0.1, -P.sy * 0.24, -P.sx * 0.26, qManche[i]); gantVers(i, m.p(), qManche[i], pose); } else if (m && m.tenue) gantVers(i, m.p(), m.tenue === 'pince' ? corps.mq[i] : qFixe, pose, m.tenue); else gantVers(i, m && m.id === 'porte' ? m.p() : corps.mains[i], corps.mq[i], pose); });
  imageEpreuves(dt, t);
  foudre.setEnabled(D.tEclair > 0.05); { const f = D.orage === 1 ? 1 : D.orage ? 0.45 : 0; pluie.f += (f - pluie.f) * Math.min(1, dt * 1.2); pluie.setEnabled(pluie.f > 0.03); mPluie.setFloat('force', pluie.f); mPluie.setFloat('temps', t); }
  if (panneau.t < 90) panneau.t += dt; { const fixe = !jeu() || E.etape === 0, v = fixe || panneau.t < 8 || panneau.t % 26 < 5; panneau.k = (panneau.k || 0) + ((v ? 1 : 0) - (panneau.k || 0)) * Math.min(1, dt * 6); panneau.setEnabled(panneau.k > 0.02 && !E.pause); panneau.position.y = 1.385 + (1 - panneau.k) * 0.16; }
  confettis.forEach((c, i) => { if (jeu() && E.ep === 'porte') { const u = (t * (0.5 + c.d[1] * 0.5) + c.d[3]) % 1; c.position.set(0.55 - u * 1.35 + Math.sin(t * 5 + i) * 0.05, 0.75 + c.d[1] * 0.7 + Math.sin(t * 7 + i * 2) * 0.08, 0.05 + c.d[2] * 0.6 + Math.sin(u * 3 + i) * 0.2); c.rotation.set(t * 6 + i, t * 5, i); } else if (E.phase === 'gagne') { c.position.set(c.d[0], 1.6 - (t * 0.3 + c.d[1]) % 0.8, c.d[2]); c.rotation.set(t * 3 + c.d[3], t * 2, 0); } else c.position.y = -5; });
  son.fond(jeu() || E.phase === 'attente' ? P.regime * (0.35 + 0.65 * P.gaz) : 0.02, enJeu ? clamp((P.v - 20) / 60) * (0.6 + s + (E.ep === 'porte' ? 1.1 : 0) + (D.vitre || 0) * 0.5) : 0, jeu() && !E.radio ? D.posteN ? 0.22 : 0.55 : 0); son.ambiance(dt, jeu() ? { feu: E.ep === 'feu' ? 0.6 + 0.4 * D.f.reduce((a, f) => a + f, 0) / 3 : 0, pluie: pluie.f, roule: E.etape === 3 ? clamp(P.v / 60) : 0, frein: E.etape === 3 && P.v > 3 ? D.effet : 0, mousse: D.jet && E.ep === 'feu' ? 1 : 0 } : {});
}
const dehorsT = new B.Color3(1, 1, 1), qFixe = B.Quaternion.Identity(), qManche = [new B.Quaternion(), new B.Quaternion()], vS = V(0, 0, 0), vLa = V(0, 0, 0), torZ = V(0, 0, 1), blanc = new B.Color3(1, 1, 1), gris = new B.Color3(0.5, 0.45, 0.45), grisR = hex('#40201c');

/* --- mesures envoyées vingt fois par seconde --- */
const ETAT = () => [degats, chrono, P.x, P.y, P.z, P.h, P.roll, P.pitch, P.v, P.vy, P.gaz, P.pilote, D.freq, D.signal, D.prog, D.orage, D.gele, givreM, D.pompe, D.centre, D.tEp, D.train, D.tTrain, D.air, ...mesuresEpreuve()];
const envoyer = () => net.montrer(ETAT());
function recevoir(dt) {
  const p = net.geste; if (!p || p.length !== 33) return; const k = 1 - Math.exp(-dt * 12); let x, y, z, h, f; [, degats, chrono, x, y, z, h, P.roll, P.pitch, P.v, P.vy, P.gaz, P.pilote, f, D.signal, D.prog, D.orage, D.gele, givreM, D.pompe, D.centre, D.tEp, D.train, D.tTrain, D.air, ...D.X] = p;
  if (Math.hypot(x - P.x, z - P.z) > 400) { P.x = x; P.y = y; P.z = z; P.h = h; } P.x += (x - P.x) * k; P.y += (y - P.y) * k; P.z += (z - P.z) * k; P.h = plie(P.h + plie(h - P.h) * k); D.freq += (f - D.freq) * k;
}
