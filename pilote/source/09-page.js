
/* ============================================================
   PAGE : accueil, écran de la tour, entrée en VR, boucle
   ============================================================ */
/* page gardée en mémoire par le navigateur : on prend la dernière version avant de commencer */
const majour = async () => { try { const q = await fetch('version.json?' + Date.now(), { cache: 'no-store' }), v = +(await q.json()).v; if (!role && v > VERSION && !location.search.includes('v=' + v)) location.replace('?v=' + v); } catch (e) { } };
majour(); document.addEventListener('visibilitychange', () => { if (!document.hidden && !role) majour(); });
const erreur = t => { $('erreur').textContent = t || ''; };
let veille = null; const eveil = async () => { try { veille = await navigator.wakeLock.request('screen'); } catch (e) { } };
$('b-casque').onclick = async () => { son.init(); son.charger(); role = 'hote'; $('p-role').hidden = true; $('p-hote').hidden = false; net.create(); let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch (e) { } $('b-vr').hidden = !ok; $('b-ecran').hidden = false; $('b-ecran').className = ok ? '' : 'fort'; };
$('b-tel').onclick = () => { son.init(); role = 'client'; $('p-role').hidden = true; $('p-client').hidden = false; $('saisie').focus(); };
const rejoindre = () => { const c = $('saisie').value.replace(/\D/g, ''); if (c.length !== 6) return erreur('Il faut six chiffres.'); son.init(); erreur('Connexion…'); eveil(); net.join(c); };
$('b-join').onclick = rejoindre; $('saisie').onkeydown = e => { if (e.key === 'Enter') rejoindre(); };
/* certains Wi-Fi ne relaient pas l'adresse locale masquée par le navigateur. Avec le micro autorisé, il donne la vraie. */
let flux = null; const couperMicro = () => { if (flux) flux.getTracks().forEach(p => p.stop()); flux = null; };
$('b-secours').onclick = async () => { const code = $('saisie').value; couperMicro(); try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { $('detail').textContent = 'Micro refusé. Autorise-le dans les réglages du navigateur, puis réessaie.'; return; } $('saisie').value = code; rejoindre(); };
net.change = () => {
  const rate = net.status === 'erreur' && !net.on; if (net.on || rate) couperMicro(); $('p-secours').hidden = !(role === 'client' && rate && net.raison === 'direct' && !/Firefox/.test(navigator.userAgent)); $('detail').textContent = rate ? 'Détail : ' + net.raison + (net.detail ? ' · ' + net.detail : '') : '';
  if (net.err) erreur(net.err); else if (net.status === 'connecte') erreur('');
  if (role === 'hote') { $('code').textContent = net.code || '······'; $('etat-hote').textContent = net.on ? 'La tour est connectée.' : net.status === 'attente' ? 'En attente du téléphone…' : net.status === 'parti' ? 'La tour est partie. Recharge la page.' : 'Connexion…'; }
  if (role === 'client' && net.status === 'connecte') { $('accueil').hidden = true; $('jeu').classList.add('op'); $('barre').hidden = false; $('c').hidden = true; }
};
let pageM = -1;
net.dit = m => {
  if (role === 'hote') { if (m.k === '_connecte' || m.k === '_retour') { dire(); net.tell({ k: 'pret', v: enJeu }); } else if (m.k === 'go' && enJeu && !jeu()) lancer(); return; }
  if (m.k === 'pret') { enJeu = !!m.v; pupitre(); }
  if (m.k === 'etat' && m.E && Array.isArray(m.E.orages) && Array.isArray(m.E.manuel)) { const a = E; E = m.E; if (a.n !== E.n || a.nPanne !== E.nPanne) pageM = -1; if (a.phase !== E.phase && E.phase !== 'attente') E.phase === 'perdu' ? son.perdu() : son.bravo(); if (E.radio && !a.radio && a.n === E.n) son.accroche(); if (E.panne && !a.panne) { son.alerte(); if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } if (E.k > a.k) son.clonc(); terrain(E); pupitre(); }
  if (m.k === 'mot' && MOTS[m.t]) { if (m.t === 'BRAOUM !') { son.tonnerre(0.5); tCrac = 0.5; } if (m.t === 'SCRONTCH !' || m.t === 'BOING !') { son.tole(); tCrac = 0.5; } if (m.t === 'RATÉ') { son.prout(); tCrac = 0.25; } }
  if (m.k === '_parti') $('msg').innerHTML = '<span>Le pilote est parti. Recharge la page.</span>';
};
$('b-go').onclick = () => { son.init(); net.tell({ k: 'go' }); };
/* manuel : six voyants à toucher, puis trois gestes à lire */
const COULEUR = ['#c8402f', '#e6ae35', '#3f8f63', '#ffffff'];
VOYANTS.forEach((v, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); b.setAttribute('aria-label', nomVoyant(i)); c.width = 200; c.height = 200; picto(c.getContext('2d'), 100, 108, 88, i); b.append(c); b.onclick = () => { son.init(); son.cran(); pageM = i; pupitre(); }; $('manuel').append(b); });
$('b-page').onclick = () => { pageM = -1; pupitre(); };
function pupitre() {
  const j = jeu(); $('b-go').style.display = j || !enJeu ? 'none' : 'block'; $('b-go').textContent = E.phase === 'attente' ? 'Lancer le vol' : 'Repartir'; $('jeu').classList.toggle('enjeu', j); const pn = j && !!E.panne; $('manuel').hidden = !pn || pageM >= 0; $('suite').hidden = !pn || pageM < 0; $('outil').hidden = pn; $('fiche').classList.toggle('rouge', pn);
  if (pn && pageM >= 0) { const g = $('b-page').firstChild.getContext('2d'); g.clearRect(0, 0, 160, 220); picto(g, 80, 100, 70, pageM); texte(g, 'changer', 80, 198, 26, '#f3e8cc'); const L = $('suite').querySelector('ol'); L.innerHTML = ''; E.manuel[pageM].forEach((c, i) => { const l = document.createElement('li'), p = document.createElement('i'); p.style.background = COULEUR[c]; l.append(p, COMMANDES[c].v); if (pageM === E.sym) l.className = i < E.k ? 'fait' : i === E.k ? 'ici' : ''; L.append(l); }); }
}
/* ---------- radar : vu de dessus, l'avion monte toujours vers le haut de l'écran ---------- */
let tCrac = 0, tCarte = 0; const texte = (g, t, x, y, p, c = ENCRE, a = 'center', gras = 600) => { g.font = `${gras} ${p}px ${POLICE}`; g.textAlign = a; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y); };
function toile(id) { const c = $(id), w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return null; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return [g, w, h]; }
const K = { px: 16, w: 250, h: 250, c: document.createElement('canvas'), x: 0, z: 0 }; K.c.width = K.w; K.c.height = K.h; const kg = K.c.getContext('2d'), kI = kg.createImageData(K.w, K.h), kN = new Uint8Array(K.w * K.h);
/* 3 plus haut que l'avion, 2 trop juste, 1 et 0 libres */
function carte() {
  K.x = P.x - K.w * K.px / 2; K.z = P.z - 1150; const D8 = kI.data; for (let j = 0; j < K.h; j++) for (let i = 0; i < K.w; i++) { const h = hauteur(K.x + i * K.px, K.z + (K.h - 1 - j) * K.px); kN[j * K.w + i] = h > P.y - 12 ? 3 : h > P.y - 100 ? 2 : h > P.y - 270 ? 1 : 0; }
  const TN = [[111, 163, 141], [170, 190, 140], [226, 160, 62], [200, 64, 47]]; for (let j = 0; j < K.h; j++) for (let i = 0; i < K.w; i++) { const q = j * K.w + i, n = kN[q], b = i && kN[q - 1] !== n || j && kN[q - K.w] !== n; let c = TN[n]; if (n === 3 && (i + j) % 9 < 2) c = [150, 40, 32]; if (b) c = n > 1 || kN[q - 1] > 1 || kN[q - K.w] > 1 ? [10, 15, 20] : [84, 128, 112]; D8[q * 4] = c[0]; D8[q * 4 + 1] = c[1]; D8[q * 4 + 2] = c[2]; D8[q * 4 + 3] = 255; } kg.putImageData(kI, 0, 0);
}
/* chemin prévu si le pilote ne touche à rien, ou avec un autre virage */
function chemin(n, tour = Math.tan(P.roll) * R.virage / Math.max(P.v, 30)) { const L = []; let x = P.x, z = P.z, h = P.h; for (let i = 0; i < n * 2; i++) { h += tour * 0.5; x += Math.sin(h) * P.v * 0.5; z += Math.cos(h) * P.v * 0.5; L.push([x, z]); } return L; }
const plafond = L => L.reduce((a, [x, z]) => Math.max(a, hauteur(x, z)), 0), touche = L => E.orages.map(o => placeOrage(o, chrono)).find(o => L.some(([x, z]) => Math.hypot(x - o.x, z - o.z) < o.r));
function tracerRadar(t, dt) {
  const Z = toile('plan'); if (!Z) return; const [g, w, h] = Z, cx = w / 2, cy = h * 0.76, S = (cy - 46) / 2050; if ((tCarte -= dt) <= 0) { tCarte = 0.22; carte(); }
  g.fillStyle = '#17303b'; g.fillRect(0, 0, w, h); g.save(); g.translate(cx, cy); if (tCrac > 0) { tCrac -= dt; g.translate(Math.sin(t * 90) * 7, Math.cos(t * 70) * 5); } g.rotate(-P.h); const X = x => (x - P.x) * S, Y = z => -(z - P.z) * S;
  g.imageSmoothingEnabled = true; g.drawImage(K.c, X(K.x), Y(K.z + K.h * K.px), K.w * K.px * S, K.h * K.px * S);
  // brouillard givrant
  for (const z of E.gels) { const a = R.zoneGel / 2, y0 = Y(z + a), y1 = Y(z - a); g.save(); g.beginPath(); g.rect(X(P.x - 2600), y0, 5200 * S, y1 - y0); g.clip(); g.fillStyle = '#d5edf055'; g.fillRect(X(P.x - 2600), y0, 5200 * S, y1 - y0); g.strokeStyle = '#eefafa'; g.lineWidth = 2; for (let i = -18; i < 18; i++) for (let k = 0; k < 3; k++) { const x = X(i * 230 + k * 90), y = y0 + (k + 0.5) / 3 * (y1 - y0); for (let q = 0; q < 3; q++) { const c = q * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(c) * 6, y - Math.sin(c) * 6); g.lineTo(x + Math.cos(c) * 6, y + Math.sin(c) * 6); g.stroke(); } } g.restore(); }
  // piste
  g.fillStyle = ENCRE; g.fillRect(X(-R.large - 30), Y(R.L + R.piste), (2 * R.large + 60) * S, R.piste * S); g.strokeStyle = '#f3e8cc'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(X(0), Y(R.L)); g.lineTo(X(0), Y(R.L + R.piste)); g.stroke(); g.strokeStyle = '#f3e8cc'; g.beginPath(); g.moveTo(X(0), Y(R.L)); g.lineTo(X(0), Y(R.L - 2300)); g.stroke(); g.setLineDash([]);
  // orages
  for (const o of E.orages) { const p = placeOrage(o, chrono), x = X(p.x), y = Y(p.z), r = p.r * S; g.save(); g.translate(x, y); g.fillStyle = '#26333ff0'; g.strokeStyle = ENCRE; g.lineWidth = 3.5; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t * 0.12; g.moveTo(Math.cos(a) * r * 0.72 + r * 0.36, Math.sin(a) * r * 0.72); g.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.36, 0, 7); } g.stroke(); g.fill(); g.beginPath(); g.arc(0, 0, r * 0.8, 0, 7); g.fill(); g.rotate(P.h); const f = Math.sin(t * 5 + o.z) > -0.5; g.fillStyle = f ? '#ffd86a' : '#8a7a45'; g.lineWidth = 2.5; g.beginPath(); for (const q of [[4, -17], [-9, 2], [-1, 2], [-5, 17], [10, -4], [2, -4], [9, -17]]) g.lineTo(q[0] * r / 28, q[1] * r / 28); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  // route prévue
  const L = chemin(16); L.forEach(([x, z], i) => { if (i % 4 !== 3) return; g.fillStyle = '#fff6e0'; g.strokeStyle = ENCRE; g.lineWidth = 2; g.beginPath(); g.arc(X(x), Y(z), 5 - i * 0.07, 0, 7); g.fill(); g.stroke(); }); g.restore();
  // avion
  g.save(); g.translate(cx, cy); g.scale(1.25 * Math.max(0.75, 1), 1.25); g.transform(Math.cos(P.roll), 0, 0, 1, 0, 0); g.fillStyle = '#f3e8cc'; g.strokeStyle = ENCRE; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); for (const q of [[0, -19], [4, -12], [4, -5], [23, 0], [23, 6], [4, 5], [3, 14], [10, 18], [10, 22], [-10, 22], [-10, 18], [-3, 14], [-4, 5], [-23, 6], [-23, 0], [-4, -5], [-4, -12]]) g.lineTo(...q); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#c8402f'; g.fillRect(-2.5, -13, 5, 7); g.strokeStyle = '#c8402f'; g.lineWidth = 3; if (P.regime !== 0 && !E.panne) { g.beginPath(); g.ellipse(0, -20, 9 * Math.abs(Math.sin(t * 25)) + 2, 1.4, 0, 0, 7); g.stroke(); } g.restore();
  // cap vers la piste
  const dx = -P.x, dz = R.L - P.z, dist = Math.hypot(dx, dz), a = plie(Math.atan2(dx, dz) - P.h); g.save(); g.translate(clamp(cx + Math.sin(a) * w * 0.8, 76, w - 76), 66); g.fillStyle = '#0a0f14'; g.fillRect(-56, -15, 112, 30); texte(g, dz > 0 ? `Piste ${(dist / 1000).toFixed(1).replace('.', ',')} km` : dz > -R.piste ? 'Piste' : 'Trop loin !', 0, 1, 16, '#e6ae35'); if (Math.abs(a) > 0.35) { g.fillStyle = '#e6ae35'; const s = Math.sign(a); g.beginPath(); g.moveTo(s * 72, 0); g.lineTo(s * 60, -10); g.lineTo(s * 60, 10); g.fill(); } g.restore();
  g.textAlign = 'left'; const pl = (t, y, x = 8) => { g.font = `600 15px ${POLICE}`; const l = g.measureText(t).width + 14; g.fillStyle = '#0a0f14'; g.fillRect(x, y - 13, l, 26); texte(g, t, x + 7, y + 1, 15, '#f3e8cc', 'left'); }; if (jeu()) pl(`Altitude ${Math.round(P.y / 10) * 10} m`, h - 50); if (jeu()) pl(`Vitesse ${Math.round(P.v * 3 / 5) * 5}`, h - 20);
  // sans radio : neige sur l'écran
  const n = E.radio ? 0 : 1 - D.signal * 0.35; if (n > 0) { g.fillStyle = '#8a938f'; g.globalAlpha = n; g.fillRect(0, 0, w, h); g.globalAlpha = 1; for (let i = 0; i < 420; i++) { g.fillStyle = Math.random() < 0.5 ? '#0a0f14' : '#f3e8cc'; g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 26, 2.5); } g.fillStyle = '#0a0f14'; g.fillRect(cx - 118, h * 0.42 - 27, 236, 54); texte(g, E.etape ? 'RADIO PERDUE' : 'PAS DE SIGNAL', cx, h * 0.42 + 1, 30, '#e6ae35', 'center', 700); }
}
/* ---------- instrument du bas : ce que la tour voit selon le moment ---------- */
const ecrire = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }, dis = (t, a, b) => { ecrire('titre', t); ecrire('dis', a); ecrire('aide', b); };
const cadreT = (g, w, h) => cadreTrait(g, 2, 2, w - 4, h - 4, 4);
function tracerOutil(t) {
  if (E.panne) { const rate = pageM >= 0 && pageM !== E.sym && E.k === 0; return dis(`Panne moteur${E.panne && pageM < 0 ? ' : le manuel' : ''}`, pageM < 0 ? '« Décris-moi le voyant rouge ! »' : E.k < 3 ? `« ${COMMANDES[E.manuel[pageM][Math.min(2, pageM === E.sym ? E.k : 0)]].v}. »` : '', pageM < 0 ? 'Touche le même dessin que lui.' : rate ? 'Lis dans l’ordre. Si ça rate, vérifiez le dessin ensemble.' : 'Lis dans l’ordre. Manche lâché, l’avion suit la vallée en descendant.'); }
  const Z = toile('outil'); if (!Z) return; const [g, w, h] = Z; g.clearRect(0, 0, w, h); g.lineJoin = 'round';
  if (!E.radio) { // deux ondes à superposer
    const d = E.freq - D.freq, bon = Math.abs(d) < R.justeRadio, cy = h * 0.5, on = (f, c, l) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); for (let x = 4; x < w - 4; x += 3) { const y = cy + Math.sin((x - w / 2) * (0.03 + f * 0.09) + t * 3) * h * 0.33; x > 4 ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }; g.fillStyle = '#17303b'; g.fillRect(0, 0, w, h); on(E.freq, '#2fae7c', 11); on(D.freq, bon ? '#fff6e0' : '#ff7a4a', 5); if (D.prog > 0) { g.fillStyle = '#2fae7c'; g.fillRect(0, h - 12, w * D.prog, 12); } cadreT(g, w, h);
    return dis(E.etape ? 'Radio perdue' : 'Trouver la fréquence', bon ? '« Stop ! Ne bouge plus. »' : `« Tourne la radio vers la ${d > 0 ? 'droite' : 'gauche'}${Math.abs(d) < 0.1 ? ', doucement' : ''}. »`, 'L’onde orange doit recouvrir la verte. Trop large : à droite. Trop serrée : à gauche.');
  }
  const kx = v => 8 + v * (w - 16);
  if (E.etape >= 2) { // profil d'approche et axe
    const l = Math.min(w * 0.27, h - 8), W = w - l - 12, d0 = R.L + 500 - P.z, tot = Math.max(1100, d0 + 250), Xp = z => 26 + (z - (P.z - 120)) / tot * (W - 32), top = Math.max(200, P.y + 60, pente(P.z) + 70), Yp = y => h - 16 - (y - R.sol) / top * (h - 34); g.save(); g.beginPath(); g.rect(0, 0, W, h); g.clip(); g.fillStyle = '#a9cdca'; g.fillRect(0, 0, W, h); g.fillStyle = '#5f7f5a'; g.fillRect(0, h - 16, W, 16); g.fillStyle = ENCRE; g.fillRect(Xp(R.L), h - 18, Xp(R.L + R.piste) - Xp(R.L), 7); g.strokeStyle = '#2fae7c'; g.lineWidth = 15; g.globalAlpha = 0.6; g.beginPath(); for (let z = P.z - 160; z < R.L + 150; z += 40) g.lineTo(Xp(z), Yp(pente(z))); g.stroke(); g.globalAlpha = 1; g.translate(Xp(P.z), Yp(P.y)); g.rotate(-P.pitch * 1.6); g.fillStyle = '#f3e8cc'; g.strokeStyle = ENCRE; g.lineWidth = 2.5; g.beginPath(); for (const q of [[17, 1], [9, -5], [-12, -4], [-17, -12], [-21, -12], [-18, 2], [-8, 5], [11, 5]]) g.lineTo(...q); g.closePath(); g.fill(); g.stroke(); g.restore(); cadreT(g, W, h);
    const cx = W + 12 + l / 2, av = plie(Math.atan2(-P.x, Math.max(650, (R.L - P.z) * 0.55)) - P.h - Math.tan(P.roll) * 0.35), e = clamp(-av / 0.3, -1, 1); g.fillStyle = '#17303b'; g.fillRect(W + 12, 0, l, h); g.fillStyle = '#56656f'; g.beginPath(); g.moveTo(cx - 6, 18); g.lineTo(cx + 6, 18); g.lineTo(cx + 24, h - 26); g.lineTo(cx - 24, h - 26); g.fill(); const fx = cx + e * (l / 2 - 14); g.fillStyle = Math.abs(e) < 0.28 ? '#2fae7c' : '#ff7a4a'; g.beginPath(); g.moveTo(fx, h * 0.42); g.lineTo(fx + 12, h * 0.42 + 25); g.lineTo(fx - 12, h * 0.42 + 25); g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 2.5; g.stroke(); texte(g, 'axe', cx, h - 13, 15, '#f3e8cc'); g.save(); g.translate(W + 12, 0); cadreT(g, l, h); g.restore();
    if (E.etape === 3) return dis('Posé !', '« Bravo, laisse rouler ! »', 'L’avion freine tout seul.'); const dy = P.y - pente(P.z), vite = P.v > R.vPose - 2; if (P.z > R.L + R.piste - 150) return dis('Piste manquée', '« Remonte et fais demi-tour ! »', 'Ramène-le devant la piste.');
    const surP = P.z > R.L - 60, bas = surP || dy > 40, haut2 = !surP && dy < -30, cote = Math.abs(e) > 0.26 && !surP ? `Un peu à ${e > 0 ? 'gauche' : 'droite'}` : ''; const c = cote ? `« ${cote}${bas ? ', et descends' : haut2 ? ', et remonte' : ''}. »` : surP ? '« Descends, pose-toi ! »' : bas ? '« Descends doucement. »' : haut2 ? '« Remonte un peu ! »' : vite ? '« Baisse les gaz ! »' : '« Parfait, continue comme ça. »'; return dis('L’approche', c, vite && P.z > R.L - 1400 ? 'Trop vite, il va rebondir sur la piste.' : 'Garde l’avion dans la bande verte et la flèche au centre.');
  }
  // en vol : la coupe du relief devant lui
  const L = chemin(28), n = L.length, haut = Math.max(P.y + 260, 760), Y = y => h - 6 - y / haut * (h - 14); g.fillStyle = '#a9cdca'; g.fillRect(0, 0, w, h); if (Y(R.gel) > 0) { g.fillStyle = '#e6f5f6'; g.fillRect(0, 0, w, Y(R.gel)); texte(g, 'givre', w - 28, Math.max(12, Y(R.gel) - 11), 14, '#3f7487'); }
  g.fillStyle = '#6d7a5e'; g.strokeStyle = ENCRE; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h + 5); g.lineTo(0, Y(hauteur(P.x, P.z))); L.forEach(([x, z], i) => g.lineTo(32 + (i + 1) / n * (w - 32), Y(hauteur(x, z)))); g.lineTo(w + 5, h + 5); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = '#c8402f'; g.setLineDash([8, 7]); g.lineWidth = 3; g.beginPath(); g.moveTo(52, Y(P.y)); g.lineTo(w, Y(clamp(P.y + P.vy * 9, 0, 1400))); g.stroke(); g.setLineDash([]);
  g.save(); g.translate(32, Y(P.y)); g.rotate(-P.pitch * 1.6); g.fillStyle = '#f3e8cc'; g.strokeStyle = ENCRE; g.lineWidth = 2.5; g.beginPath(); for (const q of [[17, 1], [9, -5], [-12, -4], [-17, -12], [-21, -12], [-18, 2], [-8, 5], [11, 5]]) g.lineTo(...q); g.closePath(); g.fill(); g.stroke(); g.restore(); cadreT(g, w, h);
  if (!P.pilote) return dis('En vol', '« Prends le manche ! »', 'Il est entre ses genoux.'); const pres = chemin(13), m = plafond(pres), o = touche(chemin(15)), ec = viseVallee(), cote = ec < 0 ? 'gauche' : 'droite';
  if (D.orage === 1) return dis('Dans l’orage !', `« Sors de là, à ${cote} ! »`, 'Chaque éclair abîme l’avion et coupe la radio.');
  if (m > P.y + 110) return dis('Montagne devant', `« Vire à ${cote} ! »`, 'Trop haute pour passer par-dessus.'); if (m > P.y - 60) return dis('Relief devant', Math.abs(ec) > 0.45 ? `« Monte, et vire à ${cote} ! »` : '« Monte ! »', 'La ligne rouge doit passer au-dessus du sol.');
  if (o) return dis('Orage devant', Math.abs(ec) < 0.12 ? '« Garde ce cap, ça passe. »' : `« Contourne par la ${cote}. »`, 'Le nuage noir du radar. Dedans, la foudre frappe.');
  if (Math.abs(ec) > 0.6) return dis('La vallée tourne', `« Un peu à ${cote}. »`, 'Suis le vert, entre les montagnes rouges.');
  if (P.y > R.gel) return dis('Trop haut', '« Descends, tu givres ! »', 'Sous 900 m, plus de givre.'); if (givreM > 0.3) return dis('L’avion givre', '« Frotte ta vitre ! »', 'Le givre alourdit l’avion, il descend.'); if (D.gele) return dis('Brouillard givrant', '« Ta vitre va geler, frotte-la. »', 'Continue de le guider, il ne voit plus rien.');
  if (P.z > R.L - 4300 && P.y > 520 && plafond(chemin(24)) < P.y - 250) return dis('Bientôt la piste', '« Descends doucement. »', 'Vise 400 m avant l’approche.');
  dis('En vol', '« C’est bon, tout droit. »', 'En rouge, plus haut que l’avion. Les points, sa route dans 16 secondes.');
}
let der = null; function affiche(dt) {
  if (role !== 'client' || !net.on) return; const j = jeu(), reste = E.phase === 'attente' ? R.duree : R.duree - chrono; $('degats').firstChild.style.transform = `scaleX(${degats})`; $('degats').firstChild.style.background = degats > 0.6 ? '#c8402f' : '#c8702f'; ecrire('essence', heure(reste)); $('essence').classList.toggle('vite', reste < 31);
  $('plan').hidden = false; if (E.phase !== 'attente') tracerRadar(tt, dt); else { const Z = toile('plan'); if (Z) { const [g, w, h] = Z; g.fillStyle = '#17303b'; g.fillRect(0, 0, w, h); const x = w / 2, y = h / 2; g.strokeStyle = '#2c5566'; g.lineWidth = 3; for (let r = 60; r < h; r += 60) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } g.fillStyle = '#2fae7c44'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, h, tt, tt + 0.7); g.fill(); } } if (j) tracerOutil(tt);
  const t = net.cut ? 'Liaison coupée. Reprise en cours…' : !enJeu ? 'Le pilote enfile son casque…' : E.phase === 'attente' ? '' : !j ? verdict() + (E.phase === 'gagne' ? ' ' + heure(E.duree) : '') : ''; if (t !== der) { der = t; $('msg').innerHTML = ''; if (t) { const s = document.createElement('span'); s.textContent = t; $('msg').append(s); } }
}
/* pilote à l'écran : flèches ou ZQSD pour le manche, + et - (ou E et A) pour les gaz, souris pour les commandes et la vitre */
const touches = new Set(); let lx = 0, ly = -0.1, drag = null; addEventListener('keydown', e => { if (role === 'hote' && enJeu && !xrOn) { touches.add(e.code); if (/Arrow|Space/.test(e.code)) e.preventDefault(); } }); addEventListener('keyup', e => touches.delete(e.code)); addEventListener('blur', () => touches.clear());
const rayon = e => { const c = $('c').getBoundingClientRect(); return scene.createPickingRay(e.clientX - c.left, e.clientY - c.top, B.Matrix.Identity(), oeil); }, surVitre = r => { const t = (PB.z - r.origin.z) / r.direction.z; return r.origin.add(r.direction.scale(t)); };
function viser(e) { const r = rayon(e); let m = null, md = 1; for (const q of prises) { const d = q.p().subtract(r.origin), l = d.length(), a = Math.acos(clamp(B.Vector3.Dot(d, r.direction) / l, -1, 1)) * l / (q.r * 0.75); if (a < md) { md = a; m = q; } } return m; }
const ACT = { levier: 0, tirette: 1, pompe: 2, bouton: 3 };
$('c').onpointerdown = e => { if (role !== 'hote' || xrOn || !enJeu) return; $('c').setPointerCapture(e.pointerId); if (!jeu() && E.phase !== 'attente') { if (tFin > 2.5) lancer(); return; } const q = viser(e), p = surVitre(rayon(e)); drag = { q, x: e.clientX, y: e.clientY, v: !q && p.y > PB.y0 - 0.05 && p.y < PB.y1 + 0.05 && givreM > 0.02 };
  if (q && q.id in ACT) { if (q.id === 'pompe') { C.pompe = 1; son.bruit(0.14, 0.5, 500 + D.pompe * 200); if (++D.pompe >= 3) { D.pompe = 0; actionner(2, POMPE.add(V(-0.08, 0.2, 0))); } } else { C[q.id] = 1; actionner(ACT[q.id], q.p().add(V(0, 0.2, -0.04))); } drag = null; } };
$('c').onpointermove = e => { if (role !== 'hote' || xrOn || !enJeu) return; if (!drag) { vise[1] = viser(e); return; } const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; const id = drag.q && drag.q.id;
  if (id === 'radio') { const n = Math.round(D.freq * 50); D.freq = clamp(D.freq + dx * 0.0022); if (Math.round(D.freq * 50) !== n) son.cran(); } else if (id === 'manche') { P.sx = clamp(P.sx + dx * 0.012, -1, 1); P.sy = clamp(P.sy + dy * 0.012, -1, 1); clavier = true; if (jeu()) P.pilote = 1; } else if (id === 'gaz') P.gaz = clamp(P.gaz - dy * 0.006); else if (drag.v) { if (essuyer(surVitre(rayon(e)), 0.12) > 0.2) son.essuie(); } else { lx = clamp(lx - dx * 0.004, -1.3, 1.3); ly = clamp(ly + dy * 0.004, -0.9, 0.7); } };
$('c').onpointerup = $('c').onpointercancel = () => { drag = null; };
function ecran(dt) {
  const f = (...k) => k.some(c => touches.has(c)) ? 1 : 0, a = f('KeyD', 'ArrowRight') - f('KeyA', 'ArrowLeft'), b = f('KeyS', 'ArrowDown') - f('KeyW', 'ArrowUp'), g = f('KeyE', 'NumpadAdd') - f('KeyQ', 'NumpadSubtract'), tenu = drag && drag.q && drag.q.id === 'manche'; clavier = !!(a || b || tenu); const k = 1 - Math.exp(-dt * 6); if (a || b) { if (jeu()) P.pilote = 1; P.sx += (a - P.sx) * k; P.sy += (b - P.sy) * k; } P.gaz = clamp(P.gaz + g * dt * 0.6); oeil.position.set(0, OEIL_Y, 0); oeil.rotation.set(-ly, lx, 0); oeil.fov = moteur.getAspectRatio(oeil) < 1 ? 1.35 : 1.05; for (const i of [0, 1]) corps.mains[i].y = -5;
}
$('b-ecran').onclick = () => { son.init(); entrer(); };
function entrer() { enJeu = true; $('accueil').hidden = true; net.tell({ k: 'pret', v: true }); moteur.resize(); $('msg').innerHTML = xrOn ? '' : '<span>Flèches ou manche : piloter · A et E : gaz · glisser sur la radio : tourner · clic : commandes · frotter la vitre</span>'; setTimeout(() => { if (enJeu) $('msg').innerHTML = ''; }, 8000); }
/* VR : assis, la tête à la place du pilote */
let xr = null, recaler = 0; $('b-vr').onclick = async () => {
  son.init(); $('b-vr').disabled = true; try {
    if (!xr) { B.WebXRMotionControllerManager.UseOnlineRepository = false; xr = await B.WebXRDefaultExperience.CreateAsync(scene, { disableDefaultUI: true, disableTeleportation: true, disablePointerSelection: true, disableNearInteraction: true, disableHandTracking: true, inputOptions: { doNotLoadControllerMeshes: true } });
      xr.input.onControllerAddedObservable.add(c => { const i = c.inputSource.handedness === 'left' ? 0 : 1; manettes[i] = c; }); xr.input.onControllerRemovedObservable.add(c => { const i = manettes.indexOf(c); if (i >= 0) { manettes[i] = null; tient[i] = vise[i] = null; corps.mains[i].set(0, -5, 0); } });
      xr.baseExperience.onStateChangedObservable.add(e => { if (e === B.WebXRState.IN_XR) { xrOn = true; recaler = 4; xr.baseExperience.camera.minZ = 0.05; xr.baseExperience.camera.maxZ = 4200; entrer(); } else if (e === B.WebXRState.NOT_IN_XR && xrOn) { xrOn = false; enJeu = false; rig.position.setAll(0); rig.rotation.y = 0; rig.computeWorldMatrix(true); scene.activeCamera = oeil; E = nouvelleManche('attente'); degats = chrono = 0; tient.fill(null); son.fond(0, 0, 0); dire(); net.tell({ k: 'pret', v: false }); $('accueil').hidden = false; } }); }
    await xr.baseExperience.enterXRAsync('immersive-vr', 'local-floor');
  } catch (e) { erreur('La VR n’a pas démarré. Réessaie.'); } $('b-vr').disabled = false;
};
const inv = new B.Matrix(), rot = new B.Quaternion();
function casque() {
  const c = xr.baseExperience.camera, sm = xr.baseExperience.sessionManager, vue = recaler && sm.currentFrame && sm.currentFrame.getViewerPose(sm.referenceSpace); if (vue && !vue.emulatedPosition && --recaler === 0) { const d = c.getForwardRay().direction; rig.rotation.y = Math.atan2(d.x, d.z); rig.position.set(c.position.x, c.position.y - OEIL_Y, c.position.z); } rig.computeWorldMatrix(true).invertToRef(inv); B.Quaternion.RotationYawPitchRollToRef(-rig.rotation.y, 0, 0, rot);
  B.Vector3.TransformCoordinatesToRef(c.position, inv, corps.tete); rot.multiplyToRef(c.rotationQuaternion, corps.q); for (const i of [0, 1]) { const m = manettes[i]; if (!m) continue; const n = m.grip || m.pointer; n.computeWorldMatrix(true); B.Vector3.TransformCoordinatesToRef(n.absolutePosition, inv, corps.mains[i]); rot.multiplyToRef(m.pointer.rotationQuaternion || B.Quaternion.Identity(), corps.mq[i]); }
}
/* boucle */
let prec = performance.now(), tE = 0, tt = 0;
function pas(dt) { tt += dt; if (role === 'client') { recevoir(dt); affiche(dt); return; } if (enJeu) { if (xrOn) casque(); else ecran(dt); if (!net.cut) { if (xrOn) mains(); regles(dt); } consigne(...phrase()); tE += dt; if (tE > 0.05) { tE = 0; envoyer(); } } image(dt, tt); }
const horloge = () => { const n = performance.now(), dt = Math.min((n - prec) / 1000, 0.1); prec = n; return dt; };
scene.onBeforeRenderObservable.add(() => { const dt = horloge(); if (xrOn && xr.baseExperience.sessionManager.session.visibilityState === 'hidden') return; pas(dt); });
scene.activeCamera = oeil; pupitre(); moteur.runRenderLoop(() => { if (role === 'client') { if (net.on) pas(horloge()); } else if (enJeu) scene.render(); }); addEventListener('resize', () => moteur.resize()); new ResizeObserver(() => { if (role !== 'client') moteur.resize(); }).observe($('vue'));
document.addEventListener('visibilitychange', () => { if (!document.hidden && role === 'client') eveil(); });
</script></body></html>
