/* ============================================================
   CAMÉRA À L'ÉCRAN, FLUIDITÉ, BOUCLE
   ============================================================ */
const camS = { p: new V3(), c: new V3(), vu: new V3(0, 1.73, 0), pret: false }; let orbite = 0;
function cadrer(dt) {
  const port = portrait(), a = innerWidth / innerHeight, B = camS, H = cfg.haut, T = Math.tan; let k = 4.5, f; const tenir = (w, h, d) => 2 * Math.atan(Math.max(w / a, h) / d);
  if (state === 'accueil' || state === 'menu' && vue !== 'pause') { orbite += CALME.matches ? 0 : dt; const w = 0.36 + Math.sin(orbite * 0.16) * 0.16; if (port) { B.p.set(Math.sin(w) * 1.5, H + 0.05, 1.55); f = tenir(0.40, 1.12, 1.5); B.c.set(0, H - T(f / 2) * 1.5 * 0.77, 0); } else { B.p.set(Math.sin(w) * 1.7, H + 0.06, 1.75); f = tenir(0.62, 0.50, 1.8); B.c.set(-T(f / 2) * a * 1.8 * 0.36, H, 0); } k = 2.4; }
  else { const z = 1.42; B.p.set(0, H + 0.02, z); f = port ? tenir(0.252, 0.30, z - FACE) : tenir(0.64, 0.292, z - FACE); B.c.set(0, H - (port ? 0.045 : 0.012), 0); if ((P.phase === 'fin' || P.phase === 'fini' || P.phase === 'plante' && P.res && P.res.fin) && state === 'jeu') { const L = D.flechettes.filter(q => q.plante); if (L.length) { const x = L.reduce((s, q) => s + q.plante[0], 0) / L.length, y = L.reduce((s, q) => s + q.plante[1], 0) / L.length; f *= port ? 0.97 : 0.93; B.c.set(x * 0.3, H + y * 0.45 - (port ? 0.03 : 0.01), 0); B.p.x = x * 0.5 + (port ? 0.34 : 0.24); B.p.y = H + 0.12; B.p.z = 1.36; k = 3.6; } } }
  k = CALME.matches || !B.pret ? 1 : 1 - Math.exp(-dt * k); B.pret = true; V3.LerpToRef(cam.position, B.p, k, cam.position); V3.LerpToRef(B.vu, B.c, k, B.vu); cam.fov += (f - cam.fov) * k; cam.setTarget(B.vu);
}
const perf = { q: 0, n: 0, slow: 0, t: 0, fps: 0, hz: 60, rest: 2 }, KEY = () => 'flechettes-q-' + (xrOn ? 'ar' : 'ecran');
function setQuality(q) { perf.q = q; perf.rest = 2; perf.n = perf.slow = perf.t = 0; D.quality(q); if (xrOn) { const s = xr && xr.baseExperience.sessionManager.session, l = s && s.renderState && s.renderState.baseLayer; if (l && 'fixedFoveation' in l) l.fixedFoveation = [0, 0.3, 0.7, 1][q]; } else engine.setHardwareScalingLevel(BASE * [1, 1.15, 1.4, 1.9][q]); }
function startQuality() { let q = 0; if (cfg.gfx === 'fluide') q = 2; else if (cfg.gfx === 'auto') q = clamp(+relis(KEY()) || 0, 0, 3); if (!xrOn) perf.hz = 60; setQuality(q); }
function watch(raw) { if (raw > 0.5) return; perf.n++; perf.t += raw; if (raw > 1.35 / perf.hz) perf.slow++; if (perf.t < 1.5) return; perf.fps = Math.round(perf.n / perf.t); const bad = perf.slow / perf.n; perf.n = perf.slow = perf.t = 0; if (perf.rest > 0) { perf.rest--; return; } if (cfg.gfx === 'auto' && bad > 0.25 && perf.q < 3) { setQuality(perf.q + (perf.fps < perf.hz * 0.5 && perf.q < 2 ? 2 : 1)); garde(KEY(), perf.q); } }

let lastT = performance.now();
function update(now) {
  const raw = (now - lastT) / 1000, dt = Math.min(0.1, Math.max(0.001, raw)); lastT = now; watch(raw);
  if (xrOn) {
    const sm = xr.baseExperience.sessionManager; if (sm.session.visibilityState === 'hidden') return; if (sm.currentFrame) { casque.avant(); readPads(sm.currentFrame, sm.referenceSpace); }
    if (needPlace && xr.baseExperience.camera.position.y > 0.3 && --needPlace === 0) { placeFront(); D.root.setEnabled(true); showPanel('placement'); }
    for (const h of hands) h.ray.isVisible = false; casque.image(); if (panel.m.isVisible && !casque.ouvert) pointPanel(); if (state === 'placement' && !casque.ouvert && !needPlace && sm.currentFrame) { place(dt, sm.currentFrame, sm.referenceSpace); if (hands.some(h => h.ok && h.aDown)) placed(); } else if (state === 'jeu') { if (hands.some(h => h.ok && h.bDown)) pause(); else tenirAR(); }
    hands.forEach((h, i) => mesMains.montrer(i, h.ok && h.main, dt));
  }
  if (state === 'jeu') { P.t += dt; const s = P.phase;
    if (s === 'autre') bot.jouer(); else if (s === 'vol') { const V = P.vol; if (P.t >= V.T || !V.c && !V.bute && V.p[1] + V.v[1] * P.t - G / 2 * P.t * P.t < -cfg.haut + 0.01) { if (!V.c) { V.T = Math.min(V.T, P.t); heurter(V); } impact(); } }
    else if (s === 'plante' && P.t > P.attente) compter(); else if (s === 'fin' && P.t > P.attente) { P.phase = 'retire'; P.t = 0; snd.retire(mondeV(0, 0, FACE)); }
    else if (s === 'retire') { D.flechettes.forEach((f, i) => { f.sort = lisse(i * 0.08, 0.28 + i * 0.08, P.t); }); if (P.t > 0.5) { D.flechettes.forEach(f => { f.sort = 0; }); ranger(); suivant(M); donner(); if (duo()) say(nomDe(M.tour), xrOn ? 'passe le casque' : 'à toi de jouer', 1.2); } } }
  if (P.phase !== 'autre' || state !== 'jeu') gants.mains[0].setEnabled(false);
  if (!xrOn) cadrer(dt); flatUpdate(dt); montrer(dt); vivreAmi(dt); envoyerGeste(now);
  { const on = xrOn && aLancer() && cfg.aide === 2 && P.c && M.depart > 0; D.repere.setEnabled(on); if (on) { const [x, y] = lieuDe(P.c.n, P.c.m), s = P.c.n === 25 ? 0.010 : P.c.m > 1 ? 0.0115 : 0.017; D.repere.position.set(x, y, FACE + 0.0028); D.repere.scaling.setAll(s * (1 + Math.sin(now / 260) * 0.06)); } }
  if (msg && now > msg.until) { msg = null; craieSale = true; } if (craieSale) { craieSale = false; drawArdoises(); } bandeau.m.isVisible = xrOn && state === 'jeu' && !bandeau.vide; bandeau.m.position.set(0, -HAUTE - 0.16, 0.05); if (hudSale && !xrOn) hud();
  if (snd.ctx) { const c = scene.activeCamera; snd.listener(c.globalPosition, c.getForwardRay(1).direction, V3.UpReadOnly); }
}
function hud() {
  hudSale = false; const n = essai() ? 1 : M.n; $('joueurs').className = n > 2 ? 'quatre' : ''; $('joueurs').innerHTML = Array.from({ length: n }, (_, e) => `<div class="eq${M.tour === e && n > 1 && enCours() ? ' tour' : ''}" style="--c:${EQUIPES[e].c};--t:${EQUIPES[e].t}"><span></span><b>${essai() ? moyenne(0) : M.s[e]}</b></div>`).join(''); [...$('joueurs').children].forEach((q, e) => { q.firstChild.textContent = essai() ? 'Moy.' : nomDe(e); });
  $('volee').hidden = P.phase === 'idle'; $('volee').innerHTML = [0, 1, 2].map(i => M.vol[i] ? `<i class="la">${court(M.vol[i])}</i>` : '<i></i>').join('') + (M.vol.length > 1 ? `<b>${M.vol.reduce((a, z) => a + z.v, 0)}</b>` : ''); if (P.phase === 'idle' && ami()) { $('joueurs').replaceChildren(); $('conseil').hidden = false; $('conseil').textContent = net.tousPrets ? net.host ? 'La partie commence…' : 'On attend l’hôte' : `On attend ${retard()}, qui ${net.retardataires().length > 1 ? 'doivent' : 'doit'} appuyer sur Jouer`; }
}
scene.onBeforeRenderObservable.add(() => update(performance.now()));

/* ============================================================
   SESSION AR
   ============================================================ */
async function enterAR() {
  snd.init(); $('erreur').textContent = ''; const suite = state === 'menu' && enCours();
  try {
    if (!xr) {
      xr = await BABYLON.WebXRDefaultExperience.CreateAsync(scene, { disableDefaultUI: true, disableTeleportation: true, disablePointerSelection: true, disableNearInteraction: true, disableHandTracking: true, ignoreNativeCameraTransformation: true, inputOptions: { doNotLoadControllerMeshes: true, disableOnlineControllerRepository: true }, optionalFeatures: false });
      xr.baseExperience.onStateChangedObservable.add(s => {
        if (s === BABYLON.WebXRState.IN_XR) {
          xrOn = true; sondes = []; sondeEn = false; murVu = 0; document.body.classList.add('xr'); scene.clearColor = new BABYLON.Color4(0, 0, 0, 0); state = 'placement'; flat.id = null; main.p = null; for (const h of hands) h.tient = false; if (!enCours()) ranger(); poserCible(); D.root.setEnabled(false); needPlace = 3; lastT = performance.now(); craieSale = true; snd.ambiance(0);
          const ses = xr.baseExperience.sessionManager.session, fr = ses.supportedFrameRates; if (fr && ses.updateTargetFrameRate) { const l = Array.from(fr); perf.hz = l.includes(90) ? 90 : l.includes(72) ? 72 : Math.max(...l); ses.updateTargetFrameRate(perf.hz).catch(() => { perf.hz = 72; }); } startQuality();
        } else if (s === BABYLON.WebXRState.NOT_IN_XR && xrOn) {
          xrOn = false; casque.ranger(); attenteAR = null; document.body.classList.remove('xr'); scene.clearColor = NUIT.clone(); scene.activeCamera = cam; bandeau.m.isVisible = false; mesMains.cacher(); hidePanel(); D.mire.setEnabled(false); D.point.setEnabled(false); D.point.scaling.setAll(1); D.root.position.setAll(0); D.root.rotation.y = 0; D.root.setEnabled(true); main.p = null; startQuality(); lastT = performance.now(); camS.pret = false; hudSale = true; if (!enCours()) home(ami() ? 'ligne' : 'accueil'); else { state = 'menu'; vue = 'pause'; if (ami()) { net.preparer(false); } drawDom(); } poserCible();
        }
      });
    }
    attenteAR = () => play(suite); await xr.baseExperience.enterXRAsync('immersive-ar', 'local-floor', undefined, { optionalFeatures: ['hand-tracking', 'hit-test'] });
  } catch (e) { attenteAR = null; $('erreur').textContent = 'L’AR n’a pas pu démarrer. ' + (e && e.message || e); }
}

/* ============================================================
   PAGE
   ============================================================ */
let veille = null; const LIGNE_OK = !!window.RTCPeerConnection && !/claude/.test(location.hostname) && window.origin !== 'null';
async function eveil(on) { try { if (on && navigator.wakeLock && !veille) { veille = await navigator.wakeLock.request('screen'); veille.addEventListener('release', () => { veille = null; }); } else if (!on && veille) await veille.release(); } catch (e) { } }
function play(suite) {
  snd.init(); snd.ambiance(xrOn ? 0 : 0.5); state = 'jeu'; hidePanel(); taire(); lastT = performance.now(); hudSale = craieSale = true; poserCible(); for (const h of hands) h.tient = false; if (!suite) ranger();
  if (ami()) { if (!suite && P.phase !== 'fini') P.phase = 'idle'; pretLigne(); conseiller(); } else if (!suite) { const n = essai() ? 1 : duo() ? cfg.nb : 2; nouvelle({ depart: essai() ? 0 : cfg.depart, double: cfg.double, n, ouvre: P.phase === 'fini' && P.ouvreSuite < n ? P.ouvreSuite : 0 }); if (!essai()) say(duo() ? `${nomDe(M.tour)} commence` : M.tour ? `${nomDe(1)} commence` : 'À toi', `${M.depart}, ${M.double ? 'fin sur un double' : 'fin libre'}`, 1.6); } else conseiller();
  eveil(true); drawDom(); if (!xrOn && document.activeElement) document.activeElement.blur();
}
function pause() { if (state !== 'jeu' || P.phase === 'fini') return; state = 'menu'; vue = 'pause'; flat.id = null; eveil(false); taire(); for (const h of hands) h.tient = false; if (ami()) { net.preparer(false); if (P.phase === 'idle' && !xrOn) { state = 'accueil'; vue = 'ligne'; } } drawDom(); if (xrOn) showPanel('menu'); }
function vitrine() { ranger(); M = manche(301, true, 2, 0); [[0.004, 0.1035], [-0.040, 0.128], [0.006, 0.002]].forEach((c, i) => { const f = D.flechettes[i]; f.peindre(i === 2 ? 1 : 0); f.plante = c; f.dir = new V3((i - 1) * 0.07, -0.13 + i * 0.03, -1).normalize(); f.t = 9; f.tour = i; }); craieSale = true; }
function home(v = 'accueil') { state = 'accueil'; vue = v; P.phase = 'idle'; P.vol = null; taire(); eveil(false); snd.ambiance(0); if (v !== 'ligne') mode = 'solo'; vitrine(); poserCible(); drawDom(); }
const quitter = () => { if (ami() && net.on) net.fini(true); else if (ami()) net.close(); home(); };
function bilan() { if (essai()) return [['Moyenne par volée', moyenne(0)], ['Meilleure volée', '' + M.st[0].best], ['Volées', '' + M.st[0].volees]]; if (M.n > 2) return [['Meilleure volée', '' + Math.max(...M.st.map(q => q.best))]]; const L = [['Moyenne par volée', `${moyenne(0)} contre ${moyenne(1)}`], ['Meilleure volée', `${M.st[0].best} contre ${M.st[1].best}`]]; if (P.phase === 'fini' && M.gagnant >= 0) L.push(['Fléchettes pour finir', '' + M.st[M.gagnant].f]); return L; }
const ecran = () => vue === 'reglages' || vue === 'regles' ? vue : state === 'menu' ? 'pause' : vue, opt = k => OPTIONS.find(o => o.k === k);
const segment = o => `<fieldset><legend>${o.label}</legend><div>${o.v.map((v, i) => `<button type="button" data-o="${o.k}" data-i="${i}" aria-pressed="${cfg[o.k] === v[0]}">${v[1]}</button>`).join('')}</div></fieldset>`;
function drawDom() {
  const e = ecran(), fini = P.phase === 'fini', relie = net.on, joue = ['solo', 'duo', 'essai', 'pause'].includes(e) || e === 'ligne' && relie; document.body.dataset.etat = state; hudSale = true; if (drawDom.v !== e + state) { drawDom.v = e + state; $('menu').scrollTop = 0; } for (const q of document.querySelectorAll('#menu section')) q.hidden = !q.dataset.v.split(' ').includes(e);
  $('titre').textContent = { reglages: 'Réglages', regles: 'Règles du jeu', solo: 'Contre un bot', duo: 'Même écran', ligne: 'En ligne', essai: 'Entraînement', pause: fini ? titreFin() : 'Pause' }[e] || 'Fléchettes';
  $('sous').textContent = e === 'accueil' ? 'Comment veux-tu jouer ?' : e === 'duo' ? 'On se passe l’appareil après trois fléchettes.' : e === 'essai' ? 'Trois fléchettes, on additionne, et on recommence.' : e === 'pause' && fini && mode === 'solo' && Verdict.r ? Verdict.r.sous : e === 'pause' && ami() && net.cut ? 'Liaison coupée, elle revient toute seule.' : ''; $('sous').hidden = !$('sous').textContent; $('note').textContent = arOk ? 'En AR, la cible s’accroche à ton vrai mur.' : 'Pour jouer en AR, ouvre cette page dans un casque Quest.'; $('arriere').hidden = e === 'accueil' || e === 'pause';
  $('gens').innerHTML = opt('level').v.map((v, i) => `<button type="button" data-o="level" data-i="${i}" aria-pressed="${cfg.level === v[0]}"><b>${v[1]}</b><span>${v[2]}</span></button>`).join(''); $('o-partie').innerHTML = (e === 'essai' ? ['aide'] : e === 'ligne' ? relie && net.host ? ['depart', 'double'] : [] : e === 'duo' ? ['nb', 'depart', 'double'] : ['depart', 'double']).map(k => segment(opt(k))).join(''); $('options').innerHTML = OPTIONS.filter(o => !o.partie && (!o.xr || arOk)).map(segment).join('');
  for (const b of document.querySelectorAll('[data-o]')) b.onclick = () => { const { o, i } = b.dataset; setOpt(o, opt(o).v[i][0]); const q = document.querySelector(`section:not([hidden]) [data-o=${o}][data-i="${i}"]`); q && q.focus(); };
  { const st = net.status, att = st === 'attente', seul = net.autres().length === 0, chez = net.host && net.code; net.afficher($('salon'), e === 'ligne'); $('moncode').hidden = !(chez && (att || relie) && net.places.size < net.max && !net.ferme); $('lecode').textContent = net.code; const vide = !relie && !att && st !== 'accord'; $('creer').hidden = !vide || !LIGNE_OK; $('creer').disabled = st === 'ouverture' || st === 'recherche'; $('rejoindre').hidden = !vide || !LIGNE_OK; $('identite').hidden = !LIGNE_OK; const r = P.annonce;
    $('etatnet').textContent = !LIGNE_OK ? 'Le jeu en ligne marche depuis la page publiée du jeu, pas depuis cet aperçu.' : net.err || (relie ? (net.cut ? 'Liaison coupée, elle revient toute seule.' : etatSalon() + (net.parRelais ? ' Ta liaison passe par un relais chiffré, sans la voix.' : '') + (net.host || !r ? '' : ` Vous jouez en ${r.depart}, ${r.double ? 'fin sur un double' : 'fin libre'}.`)) : { ouverture: 'Ouverture de la partie…', recherche: net.r ? 'Liaison directe impossible, on passe par le relais…' : 'Recherche de la partie…', accord: 'L’hôte doit accepter ta demande.', attente: 'Tu acceptes ou refuses chaque personne qui arrive.', parti: 'La partie en ligne est terminée.' }[st] || 'Crée une partie, ou tape le code de ton ami. De deux à quatre joueurs.'); }
  { const v = net.voix, t = v.err || (v.mic ? 'Micro ouvert, couper' : 'Micro coupé, ouvrir'); $('b-micro').hidden = !net.on || net.parRelais || (e !== 'ligne' && e !== 'pause'); $('b-micro').textContent = t; $('micro').hidden = !net.on || net.parRelais; for (const b of [$('b-micro'), $('micro')]) b.setAttribute('aria-pressed', v.mic); $('micro').setAttribute('aria-label', v.mic ? 'Couper le micro' : 'Ouvrir le micro'); }
  $('bilan').hidden = essai(); $('bilan').className = M.n > 2 ? 'trois' : ''; $('bilan').innerHTML = M.s.map((s, i) => `<div style="--c:${EQUIPES[i].c};--t:${EQUIPES[i].t}"><span></span><b>${s}</b></div>`).join(''); [...$('bilan').children].forEach((q, i) => { q.firstChild.textContent = nomDe(i); }); $('stats').innerHTML = bilan().map(q => `<div><dt>${q[0]}</dt><dd>${q[1]}</dd></div>`).join('');
  document.querySelector('.go').hidden = !joue; $('ar').hidden = !arOk; const l = e === 'pause' ? (fini ? 'Rejouer' : 'Reprendre') : 'Jouer'; $('ar').textContent = l + ' en AR'; $('essai').textContent = l + (arOk ? ' sur cet écran' : ''); $('essai').classList.toggle('fort', !arOk); $('regler').hidden = e === 'reglages' || e === 'regles'; $('regles').hidden = e === 'regles' || e === 'pause'; $('retour').hidden = !(e === 'pause' || e === 'ligne' && (relie || ['attente', 'accord'].includes(net.status))); $('retour').textContent = e === 'ligne' ? 'Annuler' : 'Quitter la partie'; $('maj').hidden = !nouvelleV || e !== 'accueil';
}
const aller = v => { avant = ['reglages', 'regles'].includes(vue) ? avant : vue; vue = v; if (['solo', 'duo', 'essai'].includes(v)) mode = v; drawDom(); };
for (const k of ['solo', 'ligne', 'duo', 'essai']) $('v-' + k).onclick = () => aller(k); $('regler').onclick = () => aller('reglages'); $('regles').onclick = () => aller('regles'); $('arriere').onclick = () => { if (['reglages', 'regles'].includes(vue)) vue = avant; else { if (vue === 'ligne' && (net.on || net.status)) { if (net.on) net.fini(true); net.close(); mode = 'solo'; } vue = 'accueil'; } drawDom(); };
$('b-micro').onclick = $('micro').onclick = () => { snd.init(); net.voix.toggle(); }; Id.champs($('identite'), () => { net.presenter(); drawDom(); });
$('creer').onclick = () => { snd.init(); net.create(); }; $('rejoindre').onsubmit = e => { e.preventDefault(); snd.init(); const c = $('code').value.replace(/\D/g, ''); if (c.length === 6) net.join(c); else { net.err = 'Le code a six chiffres.'; drawDom(); } };
$('copier').onclick = async () => { const u = location.href.split(/[?#]/)[0] + '#' + net.code; try { await navigator.clipboard.writeText(u); $('copier').textContent = 'Lien copié'; } catch (e) { $('copier').textContent = 'Copie refusée, donne le code'; } setTimeout(() => { $('copier').textContent = 'Copier le lien'; }, 2200); };
$('ar').onclick = enterAR; $('essai').onclick = () => play(state === 'menu' && enCours()); $('pause').onclick = pause; $('retour').onclick = quitter; $('maj').onclick = () => location.replace('?v=' + nouvelleV);
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.key === 'Escape') state === 'jeu' ? pause() : state === 'menu' && enCours() && play(true); }); addEventListener('resize', () => engine.resize()); document.addEventListener('visibilitychange', () => { lastT = performance.now(); if (!document.hidden && state === 'jeu') eveil(true); });
(async () => { let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-ar'); } catch (e) { } arOk = ok; drawDom(); if (ok) setTimeout(() => { if (!mesMains.mains) mesMains.creer(); }, 900); })();
if (location.protocol === 'https:' && LIGNE_OK) fetch('version.json?' + Date.now(), { cache: 'no-store' }).then(q => q.json()).then(q => { if (+q.v > VERSION) { nouvelleV = +q.v; drawDom(); } }).catch(() => { });
home(); apply(); startQuality(); engine.runRenderLoop(() => scene.render());
if (LIGNE_OK) { const g = net.restore(); if (g) { mode = 'ligne'; net.set('connecte'); if (g.p && rejouer(g.p) && enCours()) { state = 'menu'; vue = 'pause'; } else { P.phase = 'idle'; vue = 'ligne'; } drawDom(); } else if (/^#\d{6}$/.test(location.hash)) { vue = 'ligne'; $('code').value = location.hash.slice(1); drawDom(); } }
if (document.fonts) Promise.all(['400 40px "Abril Fatface"', '400 40px Jost', '600 40px Jost'].map(p => document.fonts.load(p))).then(() => { D.graver(); craieSale = hudSale = true; });
$('charge').remove();
if (window.__banc) window.__j = { P, cfg, D, cam, camS, bot, flat, hands, scene, engine, net, main, enterAR, recu, play, pause, lancer, setOpt, panel, casque, placed, update, home, viseeAR, perf, avatar, gants, mesMains, get M() { return M; }, set M(v) { M = v; }, get state() { return state; }, get mode() { return mode; }, set mode(v) { mode = v; }, get xrOn() { return xrOn; }, get vue() { return vue; }, set vue(v) { vue = v; }, get msg() { return msg; } };
