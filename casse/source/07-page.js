
/* ============================================================
   PAGE : accueil, pupitre du pirate, entrée en VR, boucle
   ============================================================ */
const erreur = t => { $('erreur').textContent = t || ''; };
let veille = null; const eveil = async () => { try { veille = await navigator.wakeLock.request('screen'); } catch (e) { } };
$('b-casque').onclick = async () => { son.init(); role = 'hote'; $('p-role').hidden = true; $('p-hote').hidden = false; net.create(); let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch (e) { } $('b-vr').hidden = !ok; $('b-ecran').hidden = false; $('b-ecran').className = ok ? '' : 'fort'; };
$('b-tel').onclick = () => { son.init(); role = 'client'; $('p-role').hidden = true; $('p-client').hidden = false; $('saisie').focus(); };
const rejoindre = () => { const c = $('saisie').value.replace(/\D/g, ''); if (c.length !== 6) return erreur('Il faut six chiffres.'); son.init(); erreur('Connexion…'); eveil(); net.join(c); };
$('b-join').onclick = rejoindre; $('saisie').onkeydown = e => { if (e.key === 'Enter') rejoindre(); };
net.change = () => {
  if (net.err) erreur(net.err); else if (net.status === 'connecte') erreur('');
  if (role === 'hote') { $('code').textContent = net.code || '······'; $('etat-hote').textContent = net.on ? 'Ton pirate est connecté.' : net.status === 'attente' ? 'En attente du téléphone…' : net.status === 'parti' ? 'Le pirate est parti. Recharge la page.' : 'Connexion…'; }
  if (role === 'client' && net.status === 'connecte') { $('accueil').hidden = true; $('jeu').className = 'op'; $('alarme').hidden = false; moteur.resize(); }
};
net.dit = m => {
  if (role === 'hote') { if (m.k === '_connecte' || m.k === '_retour') { dire(); net.tell({ k: 'pret', v: enJeu }); } else ordre(m); return; }
  if (m.k === 'pret') { enJeu = !!m.v; pupitre(); }
  if (m.k === 'etat' && m.E && Array.isArray(m.E.tab)) { const a = E; E = m.E; if (a.cam !== E.cam) { son.neige(); $('neige').animate([{ opacity: 0.9 }, { opacity: 0 }], 350); } if (a.phase !== E.phase) { if (E.phase === 'perdu') { son.perdu(); cage.position.set(corps.tete.x, 3, corps.tete.z); } else son.bravo(); } if (E.phase === 'jeu') { if (E.etape > a.etape) son.bip(3); if (E.ouverts.some((o, i) => o && !a.ouverts[i] && i !== E.bon)) son.prout(); } pupitre(); }
  if (m.k === 'mot' && ['VU !', 'RATÉ', 'CLIC', 'COUIC'].includes(m.t) && Array.isArray(m.p) && m.p.length === 3 && m.p.every(Number.isFinite)) mot(m.t, V(...m.p));
  if (m.k === '_parti') { $('msg').innerHTML = '<span>L’infiltré est parti. Recharge la page.</span>'; }
};
/* pupitre */
CAMS.forEach((c, i) => { const b = document.createElement('button'); b.textContent = c.n; b.onclick = () => net.tell({ k: 'cam', i }); $('cams').append(b); });
/* manivelle : un tour de doigt donne du courant */
{ const m = $('manivelle'); let a0 = null, a = 0, du = 0, cran = 0, der = 0; const angle = e => { const r = m.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  m.onpointerdown = e => { son.init(); m.setPointerCapture(e.pointerId); a0 = angle(e); }; m.onpointerup = m.onpointercancel = () => { a0 = null; };
  m.onpointermove = e => { if (a0 === null) return; const b = angle(e), d = Math.atan2(Math.sin(b - a0), Math.cos(b - a0)); a0 = b; a += d; du += Math.abs(d); cran += Math.abs(d); m.firstChild.style.transform = `rotate(${a}rad)`; if (cran > 0.5) { cran = 0; son.cran(); if (navigator.vibrate) navigator.vibrate(6); } const n = performance.now(); if (n - der > 150) { der = n; net.tell({ k: 'tour', a: du / 6.283 }); du = 0; } }; }
/* un œil à toucher par caméra, ramené dans le cadre quand il en sort */
const oeils = CAMS.map((c, i) => { const b = document.createElement('button'); b.className = 'oeil'; b.setAttribute('aria-label', 'Faire cligner la caméra ' + c.n); b.innerHTML = '<i></i>'; b.onclick = () => { net.tell({ k: 'clin', i }); if (pile >= 1 && !clins[i]) son.clin(); if (navigator.vibrate) navigator.vibrate(20); }; $('vue').append(b); return b; });
function placerOeils() { const w = $('vue').clientWidth, h = $('vue').clientHeight, M = vueOp.getTransformationMatrix(), id = B.Matrix.Identity(), vp = new B.Viewport(0, 0, w, h); oeils.forEach((b, i) => { const la = E.phase === 'jeu' && i !== E.cam; b.style.display = la ? 'block' : 'none'; if (!la) return; const p = B.Vector3.Project(yeux[i].n.getAbsolutePosition(), id, M, vp); b.style.transform = `translate(${clamp(p.x, 36, w - 36) - 30}px,${clamp(p.y, 76, h - 90) - 30}px)`; b.classList.toggle('clos', !!clins[i]); b.classList.toggle('voit', !!vuPar[i]); b.style.opacity = pile >= 1 || clins[i] ? 1 : 0.5; }); }
$('b-div').onclick = () => net.tell({ k: 'gramo' }); $('b-go').onclick = () => { son.init(); net.tell({ k: 'go' }); };
let nCodes = 0; function pupitre() {
  const jeu = E.phase === 'jeu'; [...$('cams').children].forEach((b, i) => b.classList.toggle('la', i === E.cam)); $('b-div').textContent = E.gramos ? 'Lancer le gramophone' : 'Gramophone à plat'; $('b-go').style.display = jeu || !enJeu ? 'none' : 'block'; $('b-go').textContent = E.phase === 'attente' ? 'Lancer le casse' : 'Rejouer';
  $('indice').innerHTML = '<b>Le secret est derrière ce portrait</b><br>'; $('indice').append(jeu ? TRAITS[E.tab[E.bon]] : 'Top secret jusqu’au départ.'); $('aide').innerHTML = '<b>Le dessin caché donne le code du socle</b>';
  if (nCodes !== E.n) { nCodes = E.n; $('codes').textContent = ''; E.codes.forEach((c, s) => { const d = document.createElement('div'), k = document.createElement('canvas'); k.width = k.height = 88; symbole(k.getContext('2d'), 88, s); d.append(k); for (const x of c) { const i = document.createElement('i'); i.style.background = COULEURS[x][1]; i.title = COULEURS[x][0]; d.append(i); } $('codes').append(d); }); }
  $('codes').style.visibility = jeu ? 'visible' : 'hidden';
}
let der = ''; function affiche() {
  if (role !== 'client' || !net.on) return; $('alarme').firstChild.style.transform = `scaleX(${alarme})`; $('alarme').firstChild.style.background = alarme > 0.6 ? '#ff3b55' : alarme > 0.3 ? '#ffb13c' : '#49d6a4'; $('pile').firstChild.style.transform = `scaleX(${pile / R.pile})`;
  [...$('cams').children].forEach((b, i) => { b.disabled = E.phase !== 'jeu' || i !== E.cam && pile < 1; }); $('b-div').disabled = E.phase !== 'jeu' || !E.gramos || tGramo > 0;
  const t = net.cut ? 'Liaison coupée. Reprise en cours…' : !enJeu ? 'L’infiltré enfile son casque…' : E.phase === 'attente' ? '' : E.phase !== 'jeu' ? resultat() : tManche < R.repit ? 'Les caméras se réveillent…' : vuPar.some(Boolean) ? 'IL EST VU !' : ['Touche un œil pour le faire cligner.', 'Demande-lui ce qu’il voit, donne les couleurs.', 'La cloche est levée !', 'Vers la trappe, doucement !'][E.etape]; if (t !== der) { der = t; $('msg').innerHTML = ''; if (t) { const s = document.createElement('span'); s.textContent = t; $('msg').append(s); } }
}
/* infiltré à l'écran : souris ou doigt pour regarder, ZQSD pour marcher, C pour s'accroupir */
const touches = new Set(); let lx = 0, ly = 0, drag = null; const marche = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyC']);
addEventListener('keydown', e => { if (marche.has(e.code)) touches.add(e.code); }); addEventListener('keyup', e => touches.delete(e.code)); addEventListener('blur', () => touches.clear());
$('c').onpointerdown = e => { drag = [e.clientX, e.clientY, 0]; $('c').setPointerCapture(e.pointerId); };
$('c').onpointermove = e => { if (!drag || role !== 'hote' || xrOn) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY, drag[2] + Math.abs(dx) + Math.abs(dy)]; lx -= dx * 0.005; ly = clamp(ly - dy * 0.005, -1.4, 1.4); };
$('c').onpointerup = e => { const d = drag; drag = null; if (!d || d[2] > 8 || role !== 'hote' || xrOn || !enJeu) return; if (E.phase !== 'jeu') { if (E.phase !== 'attente' && tFin > 2) lancer(); return; } const r = $('c').getBoundingClientRect(), h = scene.pick(e.clientX - r.left, e.clientY - r.top, m => !!m.quoi); if (B.Vector3.Distance(corps.tete, BUTIN) < 1 && E.etape === 2) return saisir(1); if (h.hit && h.distance < 1.25) { const [q, i] = h.pickedMesh.quoi; q === 'tableau' ? ouvrir(i) : appuyer(i); } };
function ecran(dt) {
  const f = k => k.some(c => touches.has(c)) ? 1 : 0, a = f(['KeyW', 'ArrowUp']) - f(['KeyS', 'ArrowDown']), c = f(['KeyD', 'ArrowRight']) - f(['KeyA', 'ArrowLeft']), n = Math.hypot(a, c) || 1, s = Math.sin(lx), k = Math.cos(lx), p = oeil.position; let x = p.x + (s * a + k * c) / n * 0.9 * dt, z = p.z + (k * a - s * c) / n * 0.9 * dt;
  x = clamp(x, -1.1, 1.1); z = clamp(z, -1.1, 1.1); const libre = (x, z) => !CACHES.some(q => Math.abs(x - q[0]) < q[2] + 0.12 && Math.abs(z - q[1]) < q[3] + 0.12); if (libre(x, p.z)) p.x = x; if (libre(p.x, z)) p.z = z;
  p.y += ((touches.has('KeyC') ? 0.85 : 1.62) - p.y) * (1 - Math.exp(-dt * 9)); oeil.rotation.set(-ly, lx, 0);
  corps.tete.copyFrom(p); B.Quaternion.RotationYawPitchRollToRef(lx, -ly, 0, corps.q); for (const i of [0, 1]) { const o = V(i ? 0.2 : -0.2, -0.28, 0.42).applyRotationQuaternion(corps.q); corps.mains[i].copyFrom(p).addInPlace(o); corps.mq[i].copyFrom(corps.q); corps.vit[i] = 0; }
}
$('b-ecran').onclick = () => { son.init(); entrer(); };
function entrer() { enJeu = true; $('accueil').hidden = true; net.tell({ k: 'pret', v: true }); moteur.resize(); $('msg').innerHTML = xrOn ? '' : '<span>ZQSD : marcher · C : s’accroupir · glisser : regarder · clic : agir</span>'; setTimeout(() => { $('msg').innerHTML = ''; }, 7000); }
/* VR */
let xr = null, recaler = 0; $('b-vr').onclick = async () => {
  son.init(); $('b-vr').disabled = true; try {
    if (!xr) { B.WebXRMotionControllerManager.UseOnlineRepository = false; xr = await B.WebXRDefaultExperience.CreateAsync(scene, { disableDefaultUI: true, disableTeleportation: true, disablePointerSelection: true, disableNearInteraction: true, disableHandTracking: true, inputOptions: { doNotLoadControllerMeshes: true } });
      xr.input.onControllerAddedObservable.add(c => { const i = c.inputSource.handedness === 'left' ? 0 : 1; manettes[i] = c; }); xr.input.onControllerRemovedObservable.add(c => { const i = manettes.indexOf(c); if (i >= 0) { manettes[i] = null; corps.mains[i].set(0, -5, 0); } });
      xr.baseExperience.onStateChangedObservable.add(e => { if (e === B.WebXRState.IN_XR) { xrOn = true; recaler = 4; xr.baseExperience.camera.minZ = 0.03; entrer(); } else if (e === B.WebXRState.NOT_IN_XR && xrOn) { xrOn = false; enJeu = false; rig.position.setAll(0); rig.rotation.y = 0; rig.computeWorldMatrix(true); scene.activeCamera = oeil; E = nouvelleManche('attente'); alarme = 0; dire(); net.tell({ k: 'pret', v: false }); $('accueil').hidden = false; } }); }
    await xr.baseExperience.enterXRAsync('immersive-vr', 'local-floor');
  } catch (e) { erreur('La VR n’a pas démarré. Réessaie.'); } $('b-vr').disabled = false;
};
const inv = new B.Matrix(), rot = new B.Quaternion();
function casque(dt) {
  const c = xr.baseExperience.camera; const sm = xr.baseExperience.sessionManager, vue = recaler && sm.currentFrame && sm.currentFrame.getViewerPose(sm.referenceSpace); if (vue && !vue.emulatedPosition && --recaler === 0) { const d = c.getForwardRay().direction; rig.rotation.y = Math.atan2(d.x, d.z); rig.position.set(c.position.x, 0, c.position.z); } rig.computeWorldMatrix(true).invertToRef(inv); B.Quaternion.RotationYawPitchRollToRef(-rig.rotation.y, 0, 0, rot);
  B.Vector3.TransformCoordinatesToRef(c.position, inv, corps.tete); rot.multiplyToRef(c.rotationQuaternion, corps.q);
  for (const i of [0, 1]) { const m = manettes[i]; if (!m) continue; const n = m.grip || m.pointer; n.computeWorldMatrix(true); corps.av[i].copyFrom(corps.mains[i]); B.Vector3.TransformCoordinatesToRef(n.absolutePosition, inv, corps.mains[i]); rot.multiplyToRef(m.pointer.rotationQuaternion || B.Quaternion.Identity(), corps.mq[i]); const v = B.Vector3.Distance(corps.av[i], corps.mains[i]) / Math.max(dt, 0.005); corps.vit[i] += (Math.min(v, 5) - corps.vit[i]) * 0.25; }
}
/* boucle */
let prec = performance.now(), tE = 0, tt = 0; const vueOp = new B.UniversalCamera('op', V(0, 0, 0), scene); vueOp.inputs.clear(); vueOp.parent = rig; vueOp.minZ = 0.05; vueOp.maxZ = 20;
function pas(dt) {
  tt += dt; if (role === 'client') { recevoir(dt); const c = CAMS[E.cam].p; vueOp.position.copyFrom(c); vueOp.setTarget(V(0, 0.95, 0)); const r = moteur.getAspectRatio(vueOp); vueOp.fov = r < 1 ? 2 * Math.atan(Math.tan(0.72) / Math.max(r, 0.7)) : 1.35; scene.activeCamera = vueOp; affiche(); placerOeils(); }
  else if (enJeu) { if (xrOn) casque(dt); else ecran(dt); if (!net.cut) { if (xrOn) mains(); regles(dt); } consigne(phrase()); tE += dt; if (tE > 0.05) { tE = 0; envoyer(); } }
  image(dt, tt);
}
scene.onBeforeRenderObservable.add(() => { const n = performance.now(), dt = Math.min((n - prec) / 1000, 0.1); prec = n; if (xrOn && xr.baseExperience.sessionManager.session.visibilityState === 'hidden') return; pas(dt); });
scene.activeCamera = oeil; pupitre(); moteur.runRenderLoop(() => { if (role === 'client' ? net.on : enJeu) scene.render(); }); addEventListener('resize', () => moteur.resize()); new ResizeObserver(() => moteur.resize()).observe($('vue'));
document.addEventListener('visibilitychange', () => { if (!document.hidden && role === 'client') eveil(); });
</script></body></html>
