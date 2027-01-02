/* ============================================================
   JEU : réglages, déroulé d'une manche, bots, jeu en ligne,
   visée au doigt ou à la souris, lancer à la manette ou à la main.
   ============================================================ */
const OPTIONS = [
  { k: 'level', label: 'Adversaire', v: [[0, 'Marcel', 'compte sur la chance'], [1, 'Gégé', 'vise le 20, trouve le 5'], [2, 'Mado', 'finit toujours ses doubles'], [3, 'Nino', 'plante des triples']], partie: true },
  { k: 'depart', label: 'On part de', v: [[301, '301'], [501, '501']], partie: true },
  { k: 'double', label: 'Pour finir', v: [[true, 'Sur un double'], [false, 'N’importe où']], partie: true },
  { k: 'nb', label: 'Joueurs', v: [[2, '2'], [3, '3'], [4, '4']], partie: true },
  { k: 'aide', label: 'Aide au lancer', v: [[2, 'Forte'], [1, 'Légère'], [0, 'Aucune']] },
  { k: 'force', label: 'Force du bras', v: [[1, 'Réelle'], [1.3, 'Aidée'], [1.7, 'Petit geste']], xr: true },
  { k: 'dist', label: 'Distance de la ligne', v: [[1.8, '1,80 m'], [2.1, '2,10 m'], [2.37, '2,37 m']], xr: true },
  { k: 'haut', label: 'Hauteur du centre', v: [[1.2, '1,20 m'], [1.5, '1,50 m'], [1.73, '1,73 m']], xr: true },
  { k: 'gfx', label: 'Affichage', v: [['auto', 'Auto'], ['fluide', 'Fluide'], ['beau', 'Beau']] },
  { k: 'sound', label: 'Son', v: [[true, 'Oui'], [false, 'Non']] },
];
const cfg = { level: 1, depart: 301, double: true, nb: 2, aide: 2, force: 1.3, dist: 2.37, haut: 1.73, gfx: 'auto', sound: true };
const garde = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }, relis = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
{ const s = relis('flechettes-reglages') || {}; for (const o of OPTIONS) if (o.v.some(v => v[0] === s[o.k])) cfg[o.k] = s[o.k]; }

const $ = id => document.getElementById(id), V3 = BABYLON.Vector3, Q4 = BABYLON.Quaternion, CALME = matchMedia('(prefers-reduced-motion:reduce)'), DOIGT = matchMedia('(pointer:coarse)').matches;
const canvas = $('vue'), DPR = window.devicePixelRatio || 1, BASE = 1 / Math.min(DOIGT ? 1.8 : 2, DPR), NUIT = new BABYLON.Color4(0.05, 0.035, 0.025, 1);
const engine = new BABYLON.Engine(canvas, true, { alpha: true, stencil: false, audioEngine: false, xrCompatible: true }); engine.setHardwareScalingLevel(BASE);
const scene = new BABYLON.Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = NUIT.clone(); scene.skipPointerMovePicking = true; makeEnv(scene);
const cam = new BABYLON.TargetCamera('cam', new V3(0.6, 1.8, 2.2), scene); cam.minZ = 0.03; cam.maxZ = 30; cam.fov = 0.8;
const D = batir(scene), snd = new Son(), net = new Net('ludaro-flechettes-v1-', 'flechettes-partie');
const gants = new Gants(scene, D), avatar = new Ami(scene, D, gants), mesMains = new MesMains(scene, D.pbr('coton-moi', '#f3f1ec', 0, 0.82), D.pbr('manche-moi', '#b3262e', 0, 0.85), D.mats.mLaiton);

let state = 'accueil', mode = 'solo', xrOn = false, xr = null, vue = 'accueil', avant = 'accueil', arOk = false, craieSale = true, hudSale = true, msg = null, nouvelleV = 0;
/* P : le déroulé. P.J est le journal des fléchettes ([x, y], ou 0 si perdue) : la manche se rejoue entièrement à partir de lui. */
let M = manche(301, true, 2, 0); const P = { phase: 'idle', t: 0, J: [], id: 0, ouvre: 0, vol: null, attente: 0, res: null, dernier: [], sieges: [], noms: {}, envois: [] };
const ami = () => mode === 'ligne', essai = () => mode === 'essai', duo = () => mode === 'duo', humain = e => essai() || duo() || e === 0, amiNom = () => net.autre.nom || 'ton ami', Maj = s => s[0].toUpperCase() + s.slice(1);
/* en ligne, chacun se voit en premier : e = 0 c'est toi, puis les autres dans l'ordre du tour. P.sieges donne leur place dans le salon. */
const siegeDe = e => P.sieges[e], nomSiege = s => net.place(s) ? net.nomDe(s) : P.noms[s] || 'Ton ami', liste2 = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1];
const nomDe = e => duo() ? EQUIPES[e].nom : e === 0 ? 'Toi' : ami() ? Maj(P.sieges.length ? nomSiege(siegeDe(e)) : amiNom()) : OPTIONS[0].v[cfg.level][1];
const enCours = () => P.phase !== 'idle' && P.phase !== 'fini';

/* ---------- réglages, messages ---------- */
function apply() { snd.on = cfg.sound; snd.ambiance(snd.fond); garde('flechettes-reglages', cfg); }
function poserCible() { D.cible.position.y = cfg.haut; D.ligne.position.z = FACE + cfg.dist; D.salle.setEnabled(!xrOn); D.salle.position.y = xrOn ? 0 : cfg.haut - 1.73; D.ligne.setEnabled(xrOn || state !== 'accueil'); D.eclairer(); avatar.repos.set(0.68, 1.62 - cfg.haut, FACE + cfg.dist + 0.1); }
function setOpt(k, v) { cfg[k] = v; if (k === 'gfx') { garde(KEY(), 0); startQuality(); } apply(); poserCible(); if (ami() && net.host && ['depart', 'double'].includes(k)) net.tell(reglage()); drawDom(); if (panel.kind) dessiner(); craieSale = true; }
const say = (t, sub = '', d = 1.6) => { msg = { t, sub, until: performance.now() + d * 1000 }; craieSale = true; const a = $('annonce'); a.textContent = t; if (sub) { const e = document.createElement('small'); e.textContent = sub; a.append(e); } a.classList.add('on'); clearTimeout(say.h); say.h = setTimeout(() => a.classList.remove('on'), d * 1000); };
const taire = () => { msg = null; $('annonce').classList.remove('on'); craieSale = true; };

/* ============================================================
   DÉROULÉ : trois fléchettes, on compte, on les retire
   ============================================================ */
const aLancer = () => state === 'jeu' && P.phase === 'attente';
const mondeV = (x, y, z) => V3.TransformCoordinates(new V3(x, y, z), D.cible.getWorldMatrix());
const ranger = () => { for (const f of D.flechettes) { f.n.setEnabled(false); f.tombe = null; f.plante = null; } };
function nouvelle(r) { // r : { depart, double, n, ouvre }
  FINALE.arreter(); Verdict.raz(); M = manche(r.depart, r.double, r.n, r.ouvre); P.J = []; P.vol = null; P.dernier = []; P.sieges = []; recu.clear(); ranger(); donner();
}
function donner() { // à la fléchette suivante
  P.t = 0; const e = M.tour; if (ami()) net.vu = siegeDe(e || 1); P.phase = humain(e) ? 'attente' : 'autre'; P.vise = null; viseeAR.raz(); if (!flat.touche) flat.id = null; bot.plan = null; P.c = conseil(M, !xrOn); // au casque, le gros 20 est plus sage que le triple
   if (!humain(e) && !ami()) P.c = conseil(M, FORCE[cfg.level].fort);
  const f = D.flechettes[M.f]; f.peindre(essai() ? 0 : e); f.tombe = f.plante = null; f.t = 0; main.p = null; hudSale = craieSale = true; conseiller(); if (ami()) verifierPresent();
}
const deterre = (x, y) => { // une pointe ne peut pas occuper le trou d'une autre
  for (let k = 0; k < 4; k++) for (const f of D.flechettes) if (f.plante) { const dx = x - f.plante[0], dy = y - f.plante[1], d = Math.hypot(dx, dy); if (d < 0.0034) { const a = d > 1e-5 ? Math.atan2(dy, dx) : 0.7 + k; x = f.plante[0] + Math.cos(a) * 0.0036; y = f.plante[1] + Math.sin(a) * 0.0036; } } return [x, y];
};
/* p et v dans le repère de la cible ; c n'est donné que pour la fléchette d'un autre appareil */
function lancer(p, v, c, decal) {
  const a = arrivee(p, v); let bute = null;
  if (c === undefined) { c = 0; if (a && a.y > -cfg.haut + 0.05) { if (Math.abs(a.x) < LARGE && Math.abs(a.y) < HAUTE) { c = Math.hypot(a.x, a.y) < RAYON.bord + 0.004 ? deterre(a.x, a.y) : [a.x, a.y]; v = tirVers(p, c[0], c[1], -v[2]); } } if (ami()) { const m = { k: 'lancer', id: P.id, n: P.J.length, p, v, c }; P.envois.push(m); if (P.envois.length > 6) P.envois.shift(); net.tell(m); } }
  else if (c && v[2] < -1) v = tirVers(p, c[0], c[1], -v[2]);
  if (!c && a && a.y > -cfg.haut + 0.05) bute = a.t; P.J.push(c); P.vol = { p, v, c, T: c ? (FACE - p[2]) / v[2] : bute || 9, bute: !!bute, decal: decal || null, f: M.f, d0: main.d.clone() }; P.phase = 'vol'; P.t = 0; const f = D.flechettes[M.f]; f.t = 0; f.dir = V3.FromArray(v).normalize(); f.n.setEnabled(true); snd.souffle(mondeV(...p)); hudSale = craieSale = true; $('conseil').hidden = true;
}
function impact() {
  const V = P.vol, f = D.flechettes[V.f], z = V.c ? zone(...V.c) : zone(9, 9), e = M.tour, moi = humain(e); P.vol = null; P.t = 0;
  if (V.c) { f.plante = V.c; f.t = 0; f.dir = new V3(V.v[0], V.v[1] - G * V.T, V.v[2]).normalize(); const r = Math.hypot(...V.c), fil = [RAYON.triple0, RAYON.triple1, RAYON.double0, RAYON.double1].some(q => Math.abs(q - r) < 0.0012); snd.plante(mondeV(V.c[0], V.c[1], FACE), fil); pulseAll(0.35, 22); vibre(14); } else pulseAll(0.15, 12);
  const r = P.res = compterFlechette(M, z); hudSale = craieSale = true; P.phase = 'plante'; P.attente = r.fin ? 0.55 : moi ? 0.32 : 0.5;
  if (r.gagne) { P.attente = 0.9; say(M.double ? long(z) + ' !' : 'Zéro pile !', '', 1.6); snd.bon(4); } else if (r.creve) { snd.rate(); } else if (z.m === 3 && z.n > 14 || z.v === 50) { say(long(z), z.v + ' points', 1); snd.bon(2); }
}
function compter() { // la volée est finie : on annonce le total
  const r = P.res; if (r.gagne) return finir(); if (!r.fin) return donner();
  P.phase = 'fin'; P.t = 0; const e = r.e, reste = M.s[e], moi = humain(e); let t = r.creve ? 'Dépassé' : '' + r.total, s = r.creve ? `retour à ${reste}` : M.depart ? `reste ${reste}` : `moyenne ${moyenne(0)}`;
  if (r.creve && M.double && !moi) s = `${nomDe(e)} revient à ${reste}`; if (!r.creve && r.total === 180) { t = '180 !'; s = 'le maximum'; } if (!r.creve && !r.total) s = 'rien pour cette fois';
  say(t, s, 1.55); P.attente = 1.45; snd.craie(); if (!r.creve && r.total >= 100 && snd.ok) snd.jouer(r.total >= 140 ? 'salle-explose' : 'salle-bravo', snd.out, 0.6); if (M.n === 2 && M.depart) Verdict.suivre(M.depart - M.s[0], M.depart - M.s[1]);
}
const moyenne = e => { const q = M.st[e]; return q.volees ? (q.pts / q.volees).toFixed(1).replace('.', ',') : '0'; };
function finir() {
  P.phase = 'fini'; const g = M.gagnant, gagne = duo() || g === 0; P.ouvreSuite = (M.ouvre + 1) % M.n; const pt = e => M.depart - M.s[e], tous = duo(), rival = M.s.map((s, e) => e).filter(e => e).sort((a, b) => (b === g) - (a === g) || pt(b) - pt(a))[0];
  Verdict.rendre({ d: gagne ? 0 : 1, moi: pt(0), lui: pt(rival), genre: tous || M.n > 2 ? 'normal' : M.depart - Math.min(pt(0), pt(rival)) <= 40 ? 'serre' : '', style: ['neutre', 'gege', 'mado', 'nino'][cfg.level], sansDit: mode !== 'solo', nom: mode === 'solo' ? nomDe(1) : '' });
  snd.final(gagne); if (snd.ok) setTimeout(() => Verdict.salle(Verdict.par(snd, () => snd.out, 0.8)), 600); if (ami()) net.preparer(false); eveil(false); setTimeout(() => { if (P.phase === 'fini') FINALE.jouer(gagne, () => { state = 'menu'; vue = 'pause'; taire(); drawDom(); if (xrOn) showPanel('menu'); }); }, 900);
}

/* ---------- les fléchettes à l'écran ---------- */
const HAUT_Y = V3.Up(), _a = new V3(), _b = new V3(), _q = new Q4(), main = { p: null, d: new V3(0, 0, -1) };
const orienter = (f, dir) => { _a.copyFrom(dir).scaleInPlace(-1).normalize(); Q4.FromUnitVectorsToRef(HAUT_Y, _a, f.n.rotationQuaternion); };
function montrer(dt) {
  for (const [i, f] of D.flechettes.entries()) {
    if (P.vol && P.vol.f === i) { // en vol : la pointe suit la trajectoire, l'empennage ondule puis s'aligne
      const V = P.vol, t = Math.min(P.t, V.T), k = V.decal ? Math.max(0, 1 - t / 0.16) : 0, d = V.decal || [0, 0, 0]; f.n.position.set(V.p[0] + V.v[0] * t + d[0] * k, V.p[1] + V.v[1] * t - G / 2 * t * t + d[1] * k, V.p[2] + V.v[2] * t + d[2] * k); const u = lisse(0, Math.min(0.16, V.T * 0.6), t), o = 0.05 * u * Math.exp(-t * 8); _b.set(V.v[0], V.v[1] - G * t, V.v[2]).normalize(); V3.LerpToRef(V.d0, _b, u, _b); _b.x += Math.sin(t * 40) * o; _b.y += Math.cos(t * 40) * o * 0.7; // elle part dans l'angle de la main, puis s'aligne sur sa course
      orienter(f, _b); Q4.RotationAxisToRef(HAUT_Y, t * 9, _q); f.n.rotationQuaternion.multiplyInPlace(_q); f.tour = t * 9;
    } else if (f.plante) { f.t += dt; const o = 0.075 * Math.exp(-f.t * 9) * Math.sin(f.t * 120), s = f.sort || 0; f.n.setEnabled(true); _b.copyFrom(f.dir); _b.y += o - 0.03; f.n.position.set(f.plante[0], f.plante[1] - s * s * 0.1, FACE - 0.007 + s * 0.35); orienter(f, _b); Q4.RotationAxisToRef(HAUT_Y, f.tour || 0, _q); f.n.rotationQuaternion.multiplyInPlace(_q); if (s >= 1) f.n.setEnabled(false); }
    else if (f.tombe) { const c = f.tombe, sol = -cfg.haut + 0.006; if (!c.calme) { c.v[1] -= G * dt; for (const k of [0, 1, 2]) c.p[k] += c.v[k] * dt; c.a += c.w * dt; if (c.p[2] < 0.03) { c.p[2] = 0.03; c.v[2] = Math.abs(c.v[2]) * 0.3; } if (c.p[1] < sol) { c.p[1] = sol; if (Math.abs(c.v[1]) > 0.6) { snd.sol(mondeV(...c.p), Math.min(1, Math.abs(c.v[1]) / 5)); c.v[1] *= -0.28; c.v[0] *= 0.6; c.v[2] *= 0.6; c.w *= 0.5; } else c.calme = true; } } f.n.position.set(...c.p); const couche = c.calme || c.p[1] <= sol + 0.01; _b.set(Math.cos(c.a) * c.x, couche ? 0.02 : Math.sin(c.a), Math.cos(c.a) * c.z); if (_b.lengthSquared() < 1e-4) _b.x = 1; orienter(f, _b.normalize()); if (f.sort >= 1) f.n.setEnabled(false); }
    else if (i === M.f && main.p && (P.phase === 'attente' || P.phase === 'autre')) { f.n.setEnabled(true); f.n.position.set(...main.p); orienter(f, main.d); f.tour = 0; }
    else if (state !== 'accueil') f.n.setEnabled(false);
  }
}
const heurter = V => { // le mur ou l'ardoise la renvoie, elle tombe par terre
  const f = D.flechettes[V.f], t = V.T, v = [V.v[0], V.v[1] - G * t, V.v[2]], l = Math.hypot(v[0], v[2]) || 1; f.plante = null; f.tombe = { p: [V.p[0] + v[0] * t, V.p[1] + V.v[1] * t - G / 2 * t * t, V.p[2] + V.v[2] * t], v: V.bute ? [v[0] * 0.4 + (Math.random() - 0.5) * 0.6, v[1] * 0.3 + 0.4, -v[2] * 0.16] : [v[0] * 0.4, -v[1] * 0.25, v[2] * 0.4], x: v[0] / l, z: v[2] / l, a: 0, w: 9 + Math.random() * 8 }; if (V.bute) snd.mur(mondeV(...f.tombe.p)); else snd.sol(mondeV(...f.tombe.p));
};

/* ============================================================
   L'ADVERSAIRE : un gant blanc, celui du bot ou de l'ami à l'écran
   ============================================================ */
// le poing qui tient la fléchette : le bras monte du bas, le dos de la main sur le côté, le poignet casse au lâcher
const poing = (q, u) => { const A = new V3(0.30, -0.80 - Math.max(0, u) * 2.2, 0.52 + u * 1.6).normalize(), Bk = new V3(0.92, 0.34, 0.12), X = V3.Cross(Bk, A).normalize(), Y = V3.Cross(A, X); Q4.RotationQuaternionFromAxisToRef(X, Y, A, q); };
const recu = new Map(), bot = {
  plan: null, base: () => xrOn ? [0.62, -0.10, FACE + cfg.dist - 0.15] : [portrait() ? 0.055 : 0.11, 0.02 - Math.tan(cam.fov / 2) * 0.66 * 0.72, 0.76],
  jouer() { // P.t compte depuis le début du geste
    if (ami() && !this.plan && recu.has(P.J.length + ':x')) return partir();
    const g = gants.mains[0], direct = ami() && avatarVif(), B = this.base();
    if (direct) { g.setEnabled(false); const t = Math.round(net.geste[24]), n = t ? gants.mains[t] : null; if (n && n.isEnabled()) { const o = 13 + (t - 1) * 8, G0 = net.geste; _b.set(0, 0, -1).rotateByQuaternionToRef(_q.set(G0[o], G0[o + 1], G0[o + 2], G0[o + 3]), main.d); main.p = [n.position.x + main.d.x * 0.045, n.position.y + main.d.y * 0.045, n.position.z + main.d.z * 0.045]; } else main.p = null; const r = suite(); if (r) { const q = main.p; lancer(r.p, r.v, r.c, q && q.map((x, i) => x - r.p[i])); } return; }
    if (!this.plan) { if (ami()) { const r = suite(); if (r) { this.plan = r; this.t0 = P.t + 0.1; } } else if (P.t > (M.f ? 0.15 : 0.5)) { const F = FORCE[cfg.level], [x, y] = lieuDe(P.c.n, P.c.m), p = [B[0], B[1] + 0.06, B[2] - 0.14]; this.plan = { p, v: tirVers(p, x + gauss() * F.s, y + gauss() * F.s, 6.2 + Math.random() * 0.6) }; this.t0 = P.t; } }
    let u = 0; if (this.plan) { const t = P.t - this.t0; if (t < 0.45) u = -lisse(0, 0.45, t) * 0.09; else if (t < 0.58) u = -0.09 + 0.23 * ((t - 0.45) / 0.13) ** 1.5; else { const r = this.plan; this.plan = null; const q = main.p; g.setEnabled(false); return lancer(r.p, r.v, r.c, q && q.map((x, i) => x - r.p[i])); } }
    const k = lisse(0, 0.35, P.t), y = B[1] + (1 - k) * -0.12 + Math.max(0, u) * 0.4 + Math.abs(Math.min(0, u)) * 0.25 + (CALME.matches ? 0 : Math.sin(performance.now() / 400) * 0.002); g.setEnabled(true); g.position.set(B[0], y, B[2] - u); poing(g.rotationQuaternion, u); main.d.set(-B[0] * 0.35, 0.16 - u * 1.6, -1).normalize(); main.p = [B[0] + main.d.x * 0.045, y + main.d.y * 0.045, B[2] - u + main.d.z * 0.045];
  },
};

/* ============================================================
   EN LIGNE, de deux à quatre : chacun envoie ses fléchettes, le journal de l'hôte fait foi
   ============================================================ */
net.ici = false; const nb = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : 0, trois = (L, a, b) => Array.isArray(L) && L.length === 3 && L.every(Number.isFinite) ? L.map(v => clamp(v, a, b)) : null, bonC = c => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) && Math.abs(c[0]) < 0.4 && Math.abs(c[1]) < 0.4 ? [c[0], c[1]] : 0;
net.occupe = () => ami() && enCours(); const plusieurs = () => net.autres().length > 1, retard = () => liste2(net.retardataires().map(p => net.nomDe(p.s)));
/* une fléchette n'est lue que si elle vient du joueur dont c'est le tour */
const suite = () => { const k = P.J.length + ':' + siegeDe(M.tour), r = recu.get(k); recu.delete(k); return r; };
// L : les sièges dans l'ordre du tour ; ouvre : le rang de celui qui commence ; dans J, 'x' veut dire que le joueur du tour est parti
const journal = () => { const n = M.n, i = P.sieges.indexOf(P.L[0]); return { id: P.id, depart: M.depart, double: M.double, L: P.L, ouvre: (M.ouvre - i + n) % n, J: P.J }; };
function rejouer(j) { // repartir d'un journal reçu ou gardé
  const L = j && Array.isArray(j.L) ? j.L : [], n = L.length, i = L.indexOf(net.moi); if (!j || !Array.isArray(j.J) || j.J.length > 1800 || ![301, 501].includes(j.depart) || i < 0 || n < 2 || n > 4 || new Set(L).size !== n || !L.every(s => [0, 1, 2, 3].includes(s))) return false;
  FINALE.arreter(); if (j.id !== P.id) { P.noms = {}; P.envois = []; } P.id = nb(j.id, 0, 1e9); P.L = L.slice(); P.sieges = L.map((_, e) => L[(i + e) % n]); for (const s of L) if (net.place(s)) P.noms[s] = net.nomDe(s); M = manche(j.depart, j.double !== false, n, ((nb(j.ouvre, 0, n - 1) | 0) - i + n) % n); P.J = []; P.vol = null; bot.plan = null; ranger(); recu.clear(); Verdict.raz(); let r = null;
  for (const c0 of j.J) { if (M.gagnant >= 0) break; if (c0 === 'x') { P.J.push('x'); forfait(M); ranger(); continue; } const c = bonC(c0), f = D.flechettes[M.f]; r = compterFlechette(M, c ? zone(...c) : zone(9, 9)); P.J.push(c); f.peindre(r.e); f.plante = c || null; f.dir = new V3(0, -0.1, -1); f.t = 9; if (r.fin && !r.gagne) { suivant(M); ranger(); } } if (M.gagnant >= 0) { P.phase = 'fini'; return true; } donner(); return true;
}
/* quelqu'un a quitté la partie : l'hôte le dit quand son tour arrive, à un rang précis du journal, et tout le monde passe */
function verifierPresent() { if (net.host && P.phase === 'autre' && !net.place(siegeDe(M.tour)) && !bot.plan && !recu.has(P.J.length + ':' + siegeDe(M.tour))) { net.tell({ k: 'forfait', id: P.id, n: P.J.length }); recu.set(P.J.length + ':x', 1); } }
function partir() { const nom = nomDe(M.tour); recu.delete(P.J.length + ':x'); P.J.push('x'); forfait(M); ranger(); if (M.gagnant >= 0) return finir(); donner(); say(`${nom} est parti`, 'la partie continue', 1.6); }
function pretLigne() { net.preparer(true); departLigne(); }
function departLigne() { if (!net.host || !net.on || !net.ici || !net.tousPrets || state !== 'jeu' || enCours()) return; const L = [0, ...net.autres().map(p => p.s)], o = P.phase === 'fini' ? P.ouvreSuite % L.length : 0, j = { id: 1 + Math.floor(Math.random() * 1e9), depart: cfg.depart, double: cfg.double, L, ouvre: o, J: [] }; net.tell({ k: 'partie', j }); debutLigne(j); }
function debutLigne(j) { taire(); if (!rejouer(j)) return; say(M.tour ? `${nomDe(M.tour)} commence` : 'À toi de commencer', `${M.depart}, ${M.double ? 'fin sur un double' : 'fin libre'}`, 1.8); drawDom(); }
const reglage = () => ({ k: 'reglage', depart: cfg.depart, double: cfg.double });
net.sauve = () => enCours() && ami() ? journal() : null;
net.dit = m => {
  const hote = m.d === 0 && !net.host, redire = () => { hudSale = craieSale = true; drawDom(); if (panel.kind) dessiner(); };
  if (m.k === '_connecte') { mode = 'ligne'; net.ici = false; P.phase = 'idle'; P.sieges = []; snd.tick(true); if (state === 'accueil') vue = 'ligne'; if (net.host) net.telA(m.d, reglage()); redire(); }
  else if (m.k === '_arrive') { snd.tick(true); if (net.host) net.telA(m.d, reglage()); redire(); }
  else if (m.k === '_identite') { redire(); departLigne(); }
  else if (m.k === '_demande') { if (net.demandes.length) { snd.tick(true); vibre(20); } redire(); }
  else if (m.k === '_coupe') { if (state === 'jeu') m.d === 0 && !net.host ? say('Liaison coupée', 'on garde la partie, elle revient toute seule', 3) : say(`${net.nomDe(m.d)} est coupé`, 'sa place est gardée trois minutes', 2.4); redire(); }
  else if (m.k === '_retour') { net.preparer(net.ici); if (net.host) { net.telA(m.d, reglage()); if (enCours()) net.telA(m.d, { k: 'journal', j: journal() }); } else if (enCours()) for (const e of P.envois) net.tell(e); if (state === 'jeu') say(net.host ? `${net.nomDe(m.d)} est revenu` : 'Liaison revenue', '', 1.2); redire(); }
  else if (m.k === '_revenu') { if (state === 'jeu') say(`${net.nomDe(m.d)} est revenu`, '', 1.2); redire(); }
  else if (m.k === '_sorti') { if (enCours()) verifierPresent(); if (state === 'jeu') say(`${m.nom} est parti`, '', 1.8); redire(); departLigne(); }
  else if (m.k === '_parti') { if (ami() && (state !== 'accueil' || vue === 'ligne')) { P.phase = 'idle'; P.sieges = []; if (xrOn) { mode = 'solo'; ranger(); state = 'menu'; say('Il n’y a plus personne', '', 3); showPanel('menu'); } else home('ligne'); } drawDom(); }
  else if (m.k === 'pret') { if (!m.v && state === 'jeu' && enCours()) say(`${net.nomDe(m.d)} est en pause`, '', 1.8); departLigne(); redire(); }
  else if (m.k === 'reglage' && hote) { P.annonce = { depart: m.depart === 501 ? 501 : 301, double: m.double !== false }; drawDom(); }
  else if (m.k === 'partie' && hote) { if (state === 'jeu') debutLigne(m.j); }
  else if (m.k === 'lancer') { const p = trois(m.p, -6, 6), v = trois(m.v, -25, 25), n = nb(m.n, 0, 1e4) | 0; if (p && v && m.id === P.id && n >= P.J.length && n < P.J.length + 40 && P.sieges.includes(m.d)) { recu.set(n + ':' + m.d, { p, v, c: bonC(m.c) }); if (n > P.J.length + 3) net.telA(0, { k: 'voir' }); } }
  else if (m.k === 'forfait' && hote) { if (m.id === P.id) recu.set((nb(m.n, 0, 1e4) | 0) + ':x', 1); }
  else if (m.k === 'voir' && net.host) { if (enCours()) net.telA(m.d, { k: 'journal', j: journal() }); }
  else if (m.k === 'journal' && hote) { const j = m.j || {}, L = Array.isArray(j.J) ? j.J.length : 0; if (P.phase === 'fini' || P.phase === 'idle' ? j.id !== P.id || L > P.J.length : j.id === P.id && L > P.J.length + (P.vol ? 1 : 0)) { mode = 'ligne'; rejouer(j); drawDom(); } }
};
net.change = () => { drawDom(); if (panel.kind) dessiner(); };
/* ce que l'ami voit de moi en AR : [mode, tête 7, (main visible, pose 7) x 2, main qui tient] */
const avatarVif = () => net.frais && net.geste.length === 26 && net.geste[1] === 2; let tGeste = 0;
function envoyerGeste(now) {
  if (!net.on || net.cut || now - tGeste < 30) return; tGeste = now; const L = new Array(25).fill(0); L[0] = 1; if (xrOn && state !== 'placement' && !needPlace) { const y = -D.root.rotation.y / 2, tour = new Q4(0, Math.sin(y), 0, Math.cos(y)), pose = (p, q, o) => { versJeu(p, _o); tour.multiplyToRef(q, _q); [_o.x, _o.y, _o.z, _q.x, _q.y, _q.z, _q.w].forEach((x, i) => { L[o + i] = x; }); }, c = xr.baseExperience.camera; L[0] = 2; pose(c.position, c.rotationQuaternion, 1); hands.forEach((h, i) => { if (h.ok) { L[8 + i * 8] = 1; pose(h.bout, h.rq, 9 + i * 8); } }); if (aLancer()) L[23] = 1 + (hands[mainForte].ok ? mainForte : mainForte ^ 1); } net.montrer(L);
}
function vivreAmi(dt) { const on = net.on && ami() && xrOn && state !== 'placement'; let p = null; if (on && avatarVif()) { const g = Array.from(net.geste); p = { h: g.slice(2, 9), m: [0, 1].map(i => g[9 + i * 8] ? g.slice(10 + i * 8, 17 + i * 8) : null) }; const t = Math.round(g[24]) - 1, m = p.m[t]; if (m) { poing(_q, 0); const k = t ? 1 : -1; new Q4(m[3], m[4], m[5], m[6]).multiplyToRef(new Q4(_q.x, _q.y * k, _q.z * k, _q.w), _q); m.splice(3, 4, _q.x, _q.y, _q.z, _q.w); } } avatar.update(on, p, dt, xrOn, false, on ? versJeu(xr.baseExperience.camera.position, _o) : null); if (net.on) avatar.habit.vivre(net.autre, net.voix.niveau(), dt, xrOn); }

/* ============================================================
   À L'ÉCRAN. Au doigt : la mire reste sur la cible. On la déplace en
   glissant ou en touchant une case, et un balayage vers le haut, d'où
   qu'il parte, lance dessus. La force donne la hauteur, la direction le côté. À la souris :
   le cercle se resserre, on lâche quand il est petit.
   ============================================================ */
const flat = { id: null, x: 0, y: 0, t: 0, dedans: false, mire: [0, 0.134], L: [] }, CERCLE = [[0.060, 0.0085, 0.0095], [0.044, 0.0060, 0.0060], [0.032, 0.0038, 0.0030]], portrait = () => innerWidth < innerHeight;
const vibre = ms => { if (!xrOn && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } };
function versCible(x, y) { const r = scene.createPickingRay(x, y, BABYLON.Matrix.IdentityReadOnly, cam), o = V3.TransformCoordinates(r.origin, inverseCible()), d = V3.TransformNormal(r.direction, inverseCible()), t = (FACE - o.z) / d.z; return t > 0 ? [o.x + d.x * t, o.y + d.y * t] : null; }
const inverseCible = () => D.cible.computeWorldMatrix(true).clone().invert();
/* le geste : MIN et BON en pixels par seconde ; à BON la fléchette arrive pile à la hauteur visée */
const DOIGTE = { min: 420, bon: 1450, haut: 0.13, cote: 0.24 };
const allure = (a, b) => Math.hypot(b.x - a.x, b.y - a.y) / Math.max(8, b.t - a.t) * 1000;
function balayage(L, fin) { // l'élan le plus vif des derniers instants, et l'endroit d'où il est parti
  let m = null; for (let j = L.length - 1; j > 0 && fin - L[j].t < 210; j--) { let i = j - 1; while (i > 0 && L[j].t - L[i].t < 28) i--; const v = allure(L[i], L[j]); if (L[i].y > L[j].y && (!m || v > m.v)) m = { v, i, j }; }
  if (!m || m.v < DOIGTE.min) return null; let k = m.j; const lent = Math.max(200, m.v * 0.35); while (k > 0 && L[k - 1].y >= L[k].y && allure(L[k - 1], L[k]) > lent) k--; if (k) k--; return { v: m.v, a: Math.atan2(L[m.j].x - L[m.i].x, L[m.i].y - L[m.j].y), de: L[k], vers: L[L.length - 1] };
}
// la mire suit le doigt de façon relative : on peut viser le pouce en bas, sans cacher la cible
function mireDoigt(q) { const k = 2 * Math.tan(cam.fov / 2) * (cam.position.z - FACE) / innerHeight, a = flat.L0; let x = flat.mire[0] + (q.x - a.x) * k, y = flat.mire[1] - (q.y - a.y) * k; const r = Math.hypot(x, y), m = 0.185; if (r > m) { x *= m / r; y *= m / r; } return [x, y]; }
function lancerDoigt(fin) {
  const g = balayage(flat.L, fin), a = flat.L0, z = flat.L[flat.L.length - 1]; if (!g || Math.abs(g.a) > 1.1) { // pas un lancer : on a visé
    const t = Math.hypot(z.x - a.x, z.y - a.y) < 10 && fin - a.t < 400 && versCible(a.x, a.y); flat.mire = t && Math.hypot(...t) < 0.2 ? t : mireDoigt(z); return conseiller('Balaie vers le haut pour lancer.'); }
  const c = flat.mire = mireDoigt(g.de);
  const ex = clamp(Math.tan(g.a) * DOIGTE.cote, -0.35, 0.35), ey = clamp(Math.log(g.v / DOIGTE.bon) * DOIGTE.haut, -0.35, 0.35), p = main.p || [0, -0.2, 1]; lancer(p, corriger(p, tirVers(p, c[0] + ex, c[1] + ey, 6.2), c, cfg.aide)); vibre(10);
  const t = Math.abs(ey) > Math.abs(ex) ? ey > 0.085 ? 'Un peu trop fort' : ey < -0.085 ? 'Un peu trop doux' : '' : Math.abs(ex) > 0.085 ? 'Balaie plus droit' : ''; if (t) { $('conseil').textContent = t; $('conseil').hidden = false; }
}
canvas.addEventListener('pointerdown', e => {
  if (FINALE.on && !xrOn) return FINALE.passer();
  if (xrOn || state !== 'jeu') return; if (P.phase === 'fin') { P.t = Math.max(P.t, P.attente - 0.05); return; } const doigt = e.pointerType !== 'mouse'; if (flat.id !== null || !aLancer() && !(doigt && humain(M.tour) && ['vol', 'plante'].includes(P.phase))) return; flat.id = e.pointerId; flat.touche = doigt; // un geste commencé pendant que la précédente vole compte aussi
  flat.t = 0; flat.x = e.clientX; flat.y = e.clientY; flat.m = null; flat.L0 = { t: e.timeStamp, x: e.clientX, y: e.clientY }; flat.L = [flat.L0]; try { canvas.setPointerCapture(e.pointerId); } catch (_) { } vibre(6);
});
canvas.addEventListener('pointermove', e => { if (flat.id === null || e.pointerId === flat.id) { flat.x = e.clientX; flat.y = e.clientY; if (flat.id === null) flat.touche = e.pointerType !== 'mouse'; flat.survol = !flat.touche; if (flat.id !== null && flat.touche) { flat.L.push({ t: e.timeStamp, x: e.clientX, y: e.clientY }); if (flat.L.length > 90) flat.L.shift(); } } });
canvas.addEventListener('pointerleave', () => { flat.survol = false; });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => {
  if (e.pointerId !== flat.id) return; const m = flat.m, t = flat.t; flat.id = null; if (!aLancer() || n !== 'pointerup') return; if (flat.touche) return lancerDoigt(e.timeStamp); if (t < 0.18 || !m) return conseiller('Reste appuyé, le cercle se resserre, puis lâche.');
  const r = m.r * Math.sqrt(Math.random()), a = Math.random() * 6.2832, x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r, p = main.p || [0, -0.2, 1]; lancer(p, tirVers(p, x, y, 5.6)); vibre(10);
});
function cercle(t) { const [gros, petit] = CERCLE[cfg.aide], u = 0.5 + 0.5 * Math.cos(Math.max(0, t) * Math.PI / 0.85); return petit + (gros - petit) * u ** 1.5; }
function flatUpdate(dt) {
  if (xrOn) return; const on = aLancer(), tient = on && flat.id !== null, now = performance.now() / 1000; D.mire.setEnabled(false); D.point.setEnabled(false);
  if (on) {
    if (tient) { flat.t += dt; if (flat.t > 0.2) $('conseil').hidden = true; } const elan = tient && flat.touche ? balayage(flat.L, performance.now()) : null, tactile = flat.touche || flat.touche === undefined && DOIGT, c = tactile ? tient ? mireDoigt(elan ? elan.de : flat) : flat.mire : tient || flat.survol ? versCible(flat.x, flat.y) : null;
    if (tactile) { flat.m = { x: c[0], y: c[1] }; D.mire.setEnabled(true); D.mire.position.set(c[0], c[1], FACE + 0.003); D.mire.scaling.setAll(0.011); D.point.setEnabled(true); D.point.position.set(c[0], c[1], FACE + 0.0035); }
    else if (c && tient) { const b = CERCLE[cfg.aide][2] * Math.min(1.6, 0.4 + flat.t * 0.4), x = c[0] + (Math.sin(now * 2.3) + 0.5 * Math.sin(now * 5.1)) * b * 0.66, y = c[1] + (Math.cos(now * 1.9) + 0.5 * Math.sin(now * 4.3)) * b * 0.66; flat.m = { x, y, r: cercle(flat.t) }; D.mire.setEnabled(true); D.mire.position.set(x, y, FACE + 0.003); D.mire.scaling.setAll(flat.m.r); D.point.setEnabled(true); D.point.position.set(x, y, FACE + 0.0035); }
    // la fléchette tenue au bas de l'écran, tournée vers la mire
    const h = Math.tan(cam.fov / 2) * 0.46, z = cam.position.z, cx = cam.position.x, cy = cam.position.y - cfg.haut, r = tient ? Math.min(1, flat.t * 3) : 0, but = tactile ? c : flat.m && tient ? [flat.m.x, flat.m.y] : c || [0, 0], cible = [cx + (portrait() ? 0.025 : 0.055), cy - h * (portrait() ? 0.50 : 0.62) + (tient || CALME.matches ? 0 : Math.sin(now * 2) * 0.0015), z - 0.50 + r * 0.055]; if (elan) { const f = Math.min(1, (elan.de.y - elan.vers.y) / 130); cible[1] += f * 0.035; cible[2] -= f * 0.13; } const k = main.p ? 1 - Math.exp(-dt * 16) : 1, q = main.p || [cible[0], cible[1] - 0.10, cible[2]]; main.p = q.map((v, i) => v + (cible[i] - v) * k); main.d.set(but[0] - main.p[0], but[1] - main.p[1] + 0.16, FACE - main.p[2]).normalize();
  }
}
function conseiller(t) {
  const f = $('conseil'); if (xrOn || P.phase !== 'attente') { f.hidden = P.phase !== 'autre' || !ami() || xrOn; if (!f.hidden) f.textContent = `À ${nomDe(M.tour)} de lancer`; return; } const c = P.c, e = M.tour, vise = c.n === 25 ? (c.m === 2 ? 'le centre' : 'le 25') : `le ${long({ ...c, v: c.n * c.m }).toLowerCase()}`, debut = M.st.every(q => q.f < 2);
  f.textContent = t || (debut ? (DOIGT ? 'Glisse pour viser, balaie vers le haut pour lancer.' : 'Reste appuyé sur la case visée, lâche quand le cercle est petit.') : (duo() ? nomDe(e) + '. ' : '') + (M.depart ? c.finit ? `${Maj(vise)} pour finir` : c.suite ? `Pour finir : ${c.suite.map(court).join(', ')}` : `Vise ${vise}` : 'Lance où tu veux')); f.hidden = false;
}

/* ============================================================
   EN AR : on pince, on vise, on lance. La vitesse de la main
   au lâcher fait tout, l'aide ne fait que tasser l'erreur.
   ============================================================ */
const mkHand = side => ({ side, src: null, ok: false, main: false, p: new V3(), ro: new V3(), rd: new V3(0, 0, -1), rq: new Q4(), bout: new V3(), sq: false, tr: false, b4: false, b5: false, ax: 0, ay: 0, ray: null, hot: null, drag: null, H: [], tient: false, leve: [true, true], prise: 0, pic: 1 });
const hands = [mkHand('left'), mkHand('right')], mRay = D.lum('rayon', '#efb94d', 0.6); let mainForte = 1;
for (const h of hands) { h.ray = BABYLON.MeshBuilder.CreateCylinder('rayon', { height: 1, diameterTop: 0.0012, diameterBottom: 0.004, tessellation: 8 }, scene); h.ray.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, 0.5, 0)); h.ray.material = mRay; h.ray.isVisible = false; h.ray.isPickable = false; h.ray.rotationQuaternion = new Q4(); }
function pulse(h, a, ms) { const g = h.src && h.src.gamepad, act = g && g.hapticActuators && g.hapticActuators[0]; if (act && act.pulse) try { act.pulse(clamp(a, 0, 1), ms); } catch (e) { } }
function pulseAll(a, ms) { if (xrOn) for (const h of hands) pulse(h, a, ms); }
const doigt = (f, src, n, ref) => { const j = src.hand && src.hand.get(n), p = j && f.getJointPose && f.getJointPose(j, ref); return p ? p.transform.position : null; };
/* on lâche avec le bouton qui a pris la fléchette, dès qu'il se relâche nettement. La gâchette passe devant le bouton latéral,
   que beaucoup gardent serré pour tenir la manette. */
function serrer(h, L, neuf) { const i = neuf[0] ? 0 : neuf[1] && !h.sq ? 1 : -1; if (i >= 0) { h.sq = true; h.prise = i; h.pic = L[i]; } else if (h.sq) { const v = L[h.prise]; h.pic = Math.max(h.pic, v); h.sq = v > Math.max(0.2, h.pic * 0.68); } }
function readPads(frame, ref) {
  for (const h of hands) { h.ok = false; h.src = null; h.aDown = h.bDown = false; }
  for (const src of frame.session.inputSources) {
    if (src.handedness === 'none') continue; const h = hands[src.handedness === 'left' ? 0 : 1], sq0 = h.sq, tr0 = h.tr; h.src = src; h.main = !!src.hand; h.ax = h.ay = 0;
    const a = frame.getPose(src.targetRaySpace, ref); if (a) { const p = a.transform.position, m = a.transform.matrix, o = a.transform.orientation; h.ro.set(p.x, p.y, p.z); h.rd.set(-m[8], -m[9], -m[10]); h.rq.set(o.x, o.y, o.z, o.w); }
    if (h.main) { const p = doigt(frame, src, 'thumb-tip', ref), i = doigt(frame, src, 'index-finger-tip', ref); if (!p || !i) continue; const d = Math.hypot(p.x - i.x, p.y - i.y, p.z - i.z); h.bout.set((p.x + i.x) / 2, (p.y + i.y) / 2, (p.z + i.z) / 2); h.p.copyFrom(h.bout); h.sq = h.tr = sq0 ? d < 0.034 : d < 0.020; h.ok = true; mesMains.lire(+(h.side === 'right'), frame, src.hand, ref); }
    else {
      const g = src.gripSpace && frame.getPose(src.gripSpace, ref); if (!g || !a) continue; const p = g.transform.position; h.p.set(p.x, p.y, p.z); h.bout.copyFrom(h.ro).addInPlaceFromFloats(h.rd.x * 0.03, h.rd.y * 0.03, h.rd.z * 0.03); h.ok = true;
      const b = src.gamepad ? src.gamepad.buttons : [], val = i => b[i] ? b[i].value || +b[i].pressed : 0, dn = i => !!(b[i] && b[i].pressed), L = [val(0), val(1)], neuf = L.map((v, i) => { if (v < 0.35) h.leve[i] = true; const n = h.leve[i] && v > 0.55; if (n) h.leve[i] = false; return n; }); serrer(h, L, neuf); h.tr = val(0) > 0.5; h.aDown = dn(4) && !h.b4; h.b4 = dn(4); h.bDown = dn(5) && !h.b5; h.b5 = dn(5); const x = src.gamepad ? src.gamepad.axes : []; h.ax = Math.abs(x[2] || 0) > 0.15 ? x[2] : 0; h.ay = Math.abs(x[3] || 0) > 0.15 ? x[3] : 0;
    }
    h.sqDown = h.sq && !sq0; h.trDown = h.tr && !tr0;
  }
  for (const h of hands) if (!h.ok) h.sq = h.tr = h.sqDown = h.trDown = false;
}
const _o = new V3(), _d = new V3();
function versJeu(p, o, dir) { const r = D.root, a = r.rotation.y, c = Math.cos(a), s = Math.sin(a), dx = dir ? p.x : p.x - r.position.x, dz = dir ? p.z : p.z - r.position.z; o.set(c * dx - s * dz, dir ? p.y : p.y - r.position.y - cfg.haut, s * dx + c * dz); return o; }
// droite des moindres carrés sur les positions récentes ; au lâcher le doigt traîne, on prend le meilleur élan des derniers instants
function pente(H, a, b) { let L = H.filter(q => q.t >= a && q.t <= b); if (L.length < 3) L = H.filter(q => q.t >= a - 0.16 && q.t <= b).slice(-3); if (L.length < 3) return null; let t = 0; const m = [0, 0, 0]; for (const q of L) { t += q.t; for (const i of [0, 1, 2]) m[i] += q.p[i]; } t /= L.length; let d = 0; const v = [0, 0, 0]; for (const q of L) { const k = q.t - t; d += k * k; for (const i of [0, 1, 2]) v[i] += k * (q.p[i] - m[i] / L.length); } return d > 1e-9 ? v.map(x => x / d) : null; }
function vitesseMain(H) { const t = H[H.length - 1].t; let v = null, n = 0; for (const r of [0, 0.02, 0.04, 0.06]) { const q = pente(H, t - r - 0.055, t - r + 0.001); if (!q) continue; const l = -q[2] * (1 - r * 2.2); // l'élan vers la cible, pas la main qui retombe
    if (l > n) { n = l; v = q; } } return v || [0, 0, 0]; }
/* viser : on pointe la case un instant, l'anneau doré s'y pose et y reste pendant qu'on arme le bras */
const viseeAR = {
  L: [], pose: null, vif: null, raz() { this.L = []; this.pose = this.vif = null; },
  suivre(p, d, t, h) { let a = null; if (d[2] < -0.2) { const k = (FACE - p[2]) / d[2], x = p[0] + d[0] * k, y = p[1] + d[1] * k; if (Math.hypot(x, y) < 0.42) a = [x, y]; } if (!a) { this.L = []; this.vif = null; return; } this.vif = this.vif ? this.vif.map((v, i) => v + (a[i] - v) * 0.35) : a; this.L.push([t, ...this.vif]); this.L = this.L.filter(q => t - q[0] < 0.26); if (this.L.length < 6 || t - this.L[0][0] < 0.18 || Math.hypot(...this.vif) > 0.21) return; const mx = this.L.reduce((s, q) => s + q[1], 0) / this.L.length, my = this.L.reduce((s, q) => s + q[2], 0) / this.L.length; if (this.L.every(q => Math.hypot(q[1] - mx, q[2] - my) < 0.024)) { if (!this.pose || Math.hypot(this.pose[0] - mx, this.pose[1] - my) > 0.03) pulse(h, 0.22, 10); this.pose = [mx, my]; } },
};
function tenirAR() {
  D.mire.setEnabled(false); D.point.setEnabled(false); if (!aLancer()) return; for (const [i, h] of hands.entries()) if (h.ok && h.sqDown && !hands.some(o => o.tient)) { h.tient = true; mainForte = i; h.H = []; viseeAR.raz(); pulse(h, 0.3, 14); snd.tick(false); }
  const h = hands[mainForte].ok ? hands[mainForte] : hands[mainForte ^ 1]; if (!h.ok) { main.p = main.p || [0, -0.3, FACE + cfg.dist - 0.4]; return; } versJeu(h.bout, _o); versJeu(h.rd, _d, true); main.d.copyFrom(_d); main.p = [_o.x + _d.x * 0.045, _o.y + _d.y * 0.045, _o.z + _d.z * 0.045]; const now = performance.now() / 1000;
  if (!h.tient) return; h.H.push({ t: now, p: [_o.x, _o.y, _o.z] }); if (h.H.length > 40) h.H.shift(); if (cfg.aide && h.sq) { viseeAR.suivre(main.p, [_d.x, _d.y, _d.z], now, h); const a = viseeAR.pose, v = viseeAR.vif; if (a) { D.mire.setEnabled(true); D.mire.position.set(a[0], a[1], FACE + 0.003); D.mire.scaling.setAll(0.013); } if (v) { D.point.setEnabled(true); D.point.position.set(v[0], v[1], FACE + 0.0035); D.point.scaling.setAll(1.8); } }
  if (h.sq) return; h.tient = false; D.point.scaling.setAll(1); let v = vitesseMain(h.H).map(x => x * cfg.force); const l = Math.hypot(...v); if (l < 1.3 || v[2] > -0.8) { if (l > 0.8) say('Lance vers la cible', 'et lâche dans le mouvement', 1.6); return; }
  versJeu(xr.baseExperience.camera.position, _o); if (_o.z < FACE + cfg.dist - 0.45) return say('Recule derrière la ligne', '', 1.6); const p = main.p.slice(), vise = viseeAR.pose || viseeAR.vif || (cfg.aide ? lieuDe(P.c.n, P.c.m) : null); D.mire.setEnabled(false); D.point.setEnabled(false); v = bras(p, v, vise, cfg.aide); pulse(h, clamp(l / 7, 0.3, 0.9), 30); lancer(p, v);
}

/* ---------- accrocher la cible : viser un vrai mur, ou la placer à la main ---------- */
let needPlace = 0, attenteAR = null, sondes = [], sondeEn = false;
function placeFront() { const c = xr.baseExperience.camera, f = c.getForwardRay().direction, l = Math.hypot(f.x, f.z) || 1, d = FACE + cfg.dist; D.root.position.set(c.position.x + f.x / l * d, 0, c.position.z + f.z / l * d); D.root.rotation.y = Math.atan2(-f.x, -f.z); D.eclairer(); }
async function sonder() { // un rayon par main, qui cherche les murs connus du casque
  const s = xr.baseExperience.sessionManager.session; if (sondeEn || !s.requestHitTestSource) return; sondeEn = true; for (const src of s.inputSources) { const i = src.handedness === 'left' ? 0 : 1; if (sondes[i] && sondes[i].src === src || src.handedness === 'none') continue; try { sondes[i] = { src, h: await s.requestHitTestSource({ space: src.targetRaySpace }) }; } catch (e) { break; } } sondeEn = false;
}
function murVise(frame, ref, i) { const s = sondes[i]; if (!s || !s.h) return null; let R = []; try { R = frame.getHitTestResults(s.h); } catch (e) { return null; } for (const r of R) { const p = r.getPose(ref); if (!p) continue; const m = p.transform.matrix; if (Math.abs(m[5]) < 0.35) { let x = m[4], z = m[6]; const q = p.transform.position, c = xr.baseExperience.camera.position; if (x * (c.x - q.x) + z * (c.z - q.z) < 0) { x = -x; z = -z; } return { x: q.x, z: q.z, a: Math.atan2(x, z) }; } } return null; }
let murVu = 0;
function place(dt, frame, ref) {
  const R = D.root; sonder(); for (const [i, h] of hands.entries()) {
    if (!h.ok) { h.drag = null; continue; } const yaw = Math.atan2(-h.rd.x, -h.rd.z), mur = murVise(frame, ref, i); if (mur) { if (!murVu) { murVu = 1; dessiner(); } }
    if (h.sq && !h.hot && !hands.some(o => o !== h && o.drag)) { if (mur) { h.drag = null; const k = 1 - Math.exp(-dt * 18), e = Math.atan2(Math.sin(mur.a - R.rotation.y), Math.cos(mur.a - R.rotation.y)); R.position.x += (mur.x - R.position.x) * k; R.position.z += (mur.z - R.position.z) * k; R.rotation.y += e * k; break; } if (!h.drag) h.drag = { x: h.p.x, z: h.p.z, yaw, rx: R.position.x, rz: R.position.z, a: R.rotation.y }; const d = h.drag; let a = yaw - d.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const ox = d.rx - d.x, oz = d.rz - d.z, c = Math.cos(a), s = Math.sin(a); R.position.x = h.p.x + c * ox + s * oz; R.position.z = h.p.z - s * ox + c * oz; R.rotation.y = d.a + a; break; }
    h.drag = null; const a = R.rotation.y, fx = -Math.sin(a), fz = -Math.cos(a); if (h.side === 'left' && (h.ax || h.ay)) { R.position.x += (-fz * h.ax - fx * h.ay) * dt * 0.5; R.position.z += (fx * h.ax - fz * h.ay) * dt * 0.5; } if (h.side === 'right' && h.ax) R.rotation.y -= h.ax * dt * 0.6;
  } D.eclairer();
}
function placed() { pulseAll(0.4, 30); D.eclairer(); if (attenteAR) { const f = attenteAR; attenteAR = null; f(); } else { state = 'menu'; showPanel('menu'); } }
