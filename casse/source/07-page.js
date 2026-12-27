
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
  if (role === 'hote') { $('code').textContent = net.code || '······'; $('etat-hote').textContent = net.on ? 'Ton complice est connecté.' : net.status === 'attente' ? 'En attente du téléphone…' : net.status === 'parti' ? 'Ton complice est parti. Recharge la page.' : 'Connexion…'; }
  if (role === 'client' && net.status === 'connecte') { $('accueil').hidden = true; $('jeu').className = 'op'; $('alarme').hidden = false; moteur.resize(); }
};
net.dit = m => {
  if (role === 'hote') { if (m.k === '_connecte' || m.k === '_retour') { dire(); net.tell({ k: 'pret', v: enJeu }); } else ordre(m); return; }
  if (m.k === 'pret') { enJeu = !!m.v; pupitre(); }
  if (m.k === 'etat' && m.E && Array.isArray(m.E.tab)) { const a = E; E = m.E; if (a.phase !== E.phase) { if (E.phase === 'perdu') { son.perdu(); cage.position.set(corps.tete.x, 3, corps.tete.z); } else son.bravo(); } if (E.phase === 'jeu') { if (E.etape > a.etape) son.bip(3); } pupitre(); }
  if (m.k === 'mot' && ['VU !', 'RATÉ', 'CLIC', 'COUIC', 'DRING', 'HEIN ?'].includes(m.t) && Array.isArray(m.p) && m.p.length === 3 && m.p.every(Number.isFinite)) mot(m.t, V(...m.p));
  if (m.k === '_parti') { $('msg').innerHTML = '<span>L’infiltré est parti. Recharge la page.</span>'; }
};
/* pupitre */
[0, 1].forEach(i => { $('s-' + i).onclick = () => { son.init(); if (pile >= 1 && G.etat !== 3) { son.dring(); if (navigator.vibrate) navigator.vibrate([40, 30, 40]); } net.tell({ k: 'sonne', i }); }; });
/* manivelle : un tour de doigt donne du courant */
{ const m = $('manivelle'); let a0 = null, a = 0, du = 0, cran = 0, der = 0; const angle = e => { const r = m.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  m.onpointerdown = e => { son.init(); m.setPointerCapture(e.pointerId); a0 = angle(e); }; m.onpointerup = m.onpointercancel = () => { a0 = null; };
  m.onpointermove = e => { if (a0 === null) return; const b = angle(e), d = Math.atan2(Math.sin(b - a0), Math.cos(b - a0)); a0 = b; a += d; du += Math.abs(d); cran += Math.abs(d); m.firstChild.style.transform = `rotate(${a}rad)`; if (cran > 0.5) { cran = 0; son.cran(); if (navigator.vibrate) navigator.vibrate(6); } const n = performance.now(); if (n - der > 150) { der = n; net.tell({ k: 'tour', a: du / 6.283 }); du = 0; } }; }
/* le plan du musée : le garde s'y promène, au complice de le surveiller */
const SALLES = [['Égypte', 0.5, 0.055], ['Momies', 0.5, 0.945]];
function tracerPlan(t) {
  const c = $('plan'), w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
  const L = Math.min(76, w * 0.19), x0 = 14 + L / 2, x1 = w - x0, y0 = 62 + L / 2, y1 = h - 74, bas = y1 - y0, P = u => u < 0.35 ? [x0, y1 - u / 0.35 * bas] : u < 0.65 ? [x0 + (u - 0.35) / 0.3 * (x1 - x0), y0] : [x1, y0 + (u - 0.65) / 0.35 * bas];
  g.fillStyle = '#17303b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0a0f14'; g.lineWidth = 1.5; for (let x = -h; x < w; x += 9) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
  const chemin = () => { g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0, y0); g.lineTo(x1, y0); g.lineTo(x1, y1); }; g.lineJoin = 'miter'; g.lineCap = 'square'; for (const [e, k] of [[L + 10, '#0a0f14'], [L, '#d9a24e'], [L * 0.62, '#a8322a'], [L * 0.5, '#c04a38']]) { g.lineWidth = e; g.strokeStyle = k; chemin(); g.stroke(); }
  // la salle, dont on ne voit rien
  const a = x0 + L / 2 + 9, b = x1 - L / 2 - 9, k = y0 + L / 2 + 9; g.fillStyle = '#0a0f14'; g.fillRect(a - 4, k - 4, b - a + 8, y1 - k + 40); g.fillStyle = '#f3e2a9'; g.fillRect(a, k, b - a, y1 - k + 32); g.fillStyle = '#0a0f14'; g.textAlign = 'center'; g.textBaseline = 'middle'; const cx = (a + b) / 2, cy = (k + y1 + 32) / 2;
  g.font = `600 17px ${POLICE}`; g.fillText('Salle du capybara', cx, k + 24); g.font = `700 ${Math.min(92, (y1 - k) * 0.46)}px ${POLICE}`; g.fillStyle = E.etape === 3 ? '#c8402f' : '#0a0f14'; g.fillText(E.etape === 3 ? '!' : '?', cx, cy + 6); g.fillStyle = '#0a0f14'; g.font = `400 14px ${POLICE}`; g.fillText('Ton complice est là.', cx, y1 + 12);
  PORTES.forEach((p, i) => { const [, y] = P(p.g), X = i ? b : a - 9; g.fillStyle = G.etat === 1 && G.porte === i && Math.sin(t * 14) > 0 && G.dur - G.t < 3 ? '#fff6e0' : '#b98a3e'; g.fillRect(X, y - 21, 9, 42); g.strokeStyle = '#0a0f14'; g.lineWidth = 3; g.strokeRect(X, y - 21, 9, 42); });
  // le garde, vu de face, avec sa lanterne
  const [x, y] = P(clamp(G.g)), n = P(clamp(G.g + (G.sens || 1) * 0.02)), an = G.etat === 1 && Math.abs(G.g - PORTES[G.porte].g) < 0.012 ? (G.porte ? Math.PI : 0) : Math.atan2(n[1] - y, n[0] - x), saut = Math.abs(Math.sin(t * 7)) * (G.etat === 3 && Math.abs(G.g - Math.round(G.g)) < 0.02 ? 0 : 3), r = Math.min(27, L * 0.4); g.save(); g.translate(x, y - saut);
  g.save(); g.rotate(an); g.fillStyle = '#ffe9a0aa'; g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 2.6, -r * 1.05); g.lineTo(r * 2.6, r * 1.05); g.fill(); g.restore();
  const e = (X, Y, A, C, f, l = 3) => { g.beginPath(); g.ellipse(X, Y, A, C, 0, 0, 7); g.fillStyle = f; g.fill(); if (l) { g.lineWidth = l; g.strokeStyle = '#0a0f14'; g.stroke(); } }; e(-r * 0.72, -r * 0.42, 5, 5, '#8d6044'); e(r * 0.72, -r * 0.42, 5, 5, '#8d6044'); e(0, 0, r * 0.86, r, '#a9744a'); e(0, r * 0.3, r * 0.6, r * 0.44, '#7a5140', 0); e(0, r * 0.12, r * 0.24, r * 0.13, '#0a0f14', 0); for (const s of [-1, 1]) { e(s * r * 0.44, -r * 0.18, 4.2, 3.4, '#efe3c4', 1.5); e(s * r * 0.44 + Math.cos(an) * 1.6, -r * 0.18, 1.8, 2, '#0a0f14', 0); }
  g.fillStyle = '#3a2a24'; g.beginPath(); g.moveTo(0, r * 0.4); g.quadraticCurveTo(r * 0.5, r * 0.3, r * 0.74, r * 0.62); g.quadraticCurveTo(r * 0.3, r * 0.74, 0, r * 0.56); g.quadraticCurveTo(-r * 0.3, r * 0.74, -r * 0.74, r * 0.62); g.quadraticCurveTo(-r * 0.5, r * 0.3, 0, r * 0.4); g.fill(); g.fillStyle = '#2f4a6b'; g.strokeStyle = '#0a0f14'; g.lineWidth = 3; g.beginPath(); g.moveTo(-r * 0.78, -r * 0.42); g.lineTo(-r * 0.86, -r * 1.12); g.lineTo(r * 0.86, -r * 1.12); g.lineTo(r * 0.78, -r * 0.42); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#e2a93b'; g.fillRect(-r * 0.78, -r * 0.62, r * 1.56, r * 0.2); g.restore();
}
$('b-go').onclick = () => { son.init(); net.tell({ k: 'go' }); };
const goutte = i => { const e = document.createElement('i'); e.style.background = COULEURS[i][1]; e.title = COULEURS[i][0]; return e; };
let nCodes = 0; function pupitre() {
  const jeu = E.phase === 'jeu'; $('b-go').style.display = jeu || !enJeu ? 'none' : 'block'; $('b-go').textContent = E.phase === 'attente' ? 'Lancer le casse' : 'Rejouer';
  if (nCodes !== E.n) { nCodes = E.n; $('indices').textContent = ''; E.ordre.forEach(m => { const l = document.createElement('li'); l.textContent = TRAITS[E.tab[m]]; $('indices').append(l); }); $('codes').textContent = ''; for (const s of [0, 1, 2, 3]) { const d = document.createElement('div'), k = document.createElement('canvas'); k.width = k.height = 88; symbole(k.getContext('2d'), 88, s); d.append(k, goutte(E.teintes[s])); $('codes').append(d); } }
  [...$('indices').children].forEach((l, i) => l.classList.toggle('fait', E.etape > 0 || i < E.saisie)); $('dossier').classList.toggle('secret', !jeu);
}
let der = ''; const HUMEUR = ['distrait', 'consciencieux', 'méfiant'];
function affiche() {
  if (role !== 'client' || !net.on) return; const jeu = E.phase === 'jeu', yeuxG = jeu && G.etat === 2, reste = E.phase === 'attente' ? R.duree : R.duree - tManche; $('alarme').firstChild.style.transform = `scaleX(${alarme})`; $('alarme').firstChild.style.background = alarme > 0.6 ? '#e0402e' : '#c8702f'; $('heure').textContent = heure(reste); $('heure').classList.toggle('vite', reste < 31); $('pile').firstChild.style.transform = `scaleX(${pile / R.pile})`;
  $('plan').hidden = !jeu || yeuxG; $('vue').classList.toggle('yeux', yeuxG); if (!$('plan').hidden) tracerPlan(tt); for (const i of [0, 1]) { $('s-' + i).hidden = !jeu; $('s-' + i).disabled = pile < 1 || G.etat === 3; }
  const v = expose; let t = net.cut ? 'Liaison coupée. Reprise en cours…' : !enJeu ? 'L’infiltré enfile son casque…' : E.phase === 'attente' ? '' : !jeu ? resultat() : ''; if (yeuxG) t = cadreOk ? '« Joli portrait. »' : v & 1 ? 'Il voit sa tête !' : v & 2 ? 'Il voit son manteau !' : v ? 'Il voit une main !' : G.t < R.grace ? 'Tu vois par les yeux du garde.' : 'Rien ne dépasse. Chut…'; else if (jeu && G.etat === 3) t = '« Allô ? … Allô ? »'; else if (jeu && tManche < 9) t = 'Surveille le garde, préviens ton complice.'; else if (jeu && G.etat === 1 && G.humeur !== 1) t = 'Il a l’air ' + HUMEUR[G.humeur] + '.';
  if (t !== der) { der = t; $('msg').innerHTML = ''; if (t) { const s = document.createElement('span'); s.textContent = t; $('msg').append(s); } }
}
/* infiltré à l'écran : souris ou doigt pour regarder, ZQSD pour marcher, C pour s'accroupir */
const touches = new Set(); let lx = 0, ly = 0, drag = null; const marche = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyC']);
addEventListener('keydown', e => { if (marche.has(e.code)) touches.add(e.code); }); addEventListener('keyup', e => touches.delete(e.code)); addEventListener('blur', () => touches.clear());
$('c').onpointerdown = e => { drag = [e.clientX, e.clientY, 0]; $('c').setPointerCapture(e.pointerId); };
$('c').onpointermove = e => { if (!drag || role !== 'hote' || xrOn) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY, drag[2] + Math.abs(dx) + Math.abs(dy)]; lx -= dx * 0.005; ly = clamp(ly - dy * 0.005, -1.4, 1.4); };
$('c').onpointerup = e => { const d = drag; drag = null; if (!d || d[2] > 8 || role !== 'hote' || xrOn || !enJeu) return; if (E.phase !== 'jeu') { if (E.phase !== 'attente' && tFin > 2) lancer(); return; } const r = $('c').getBoundingClientRect(), h = scene.pick(e.clientX - r.left, e.clientY - r.top, m => !!m.quoi); if (B.Vector3.Distance(corps.tete, BUTIN) < 1 && E.etape === 2) return saisir(1); if (h.hit && h.distance < 1.25) { const [q, i] = h.pickedMesh.quoi; if (q === 'tableau') ouvrir(i); else if (q === 'bouton') appuyer(i); else if (q === 'rideau') { tireRideau = tireRideau < 0 ? 2 : -1; son.etoffe(); } else cadreEn = cadreEn < 0 ? 1 : -1; } else if (cadreEn >= 0) cadreEn = -1; };
function ecran(dt) {
  const f = k => k.some(c => touches.has(c)) ? 1 : 0, a = f(['KeyW', 'ArrowUp']) - f(['KeyS', 'ArrowDown']), c = f(['KeyD', 'ArrowRight']) - f(['KeyA', 'ArrowLeft']), n = Math.hypot(a, c) || 1, s = Math.sin(lx), k = Math.cos(lx), p = oeil.position; let x = p.x + (s * a + k * c) / n * 0.9 * dt, z = p.z + (k * a - s * c) / n * 0.9 * dt;
  x = clamp(x, -1.1, 1.1); z = clamp(z, -1.1, 1.1); const libre = (x, z) => !CACHES.some(q => Math.abs(x - q[0]) < q[2] + 0.12 && Math.abs(z - q[1]) < q[3] + 0.12); if (libre(x, p.z)) p.x = x; if (libre(p.x, z)) p.z = z;
  p.y += ((touches.has('KeyC') ? 0.85 : 1.62) - p.y) * (1 - Math.exp(-dt * 9)); oeil.rotation.set(-ly, lx, 0);
  corps.tete.copyFrom(p); B.Quaternion.RotationYawPitchRollToRef(lx, -ly, 0, corps.q); for (const i of [0, 1]) { const o = V(i ? 0.2 : -0.2, -0.28, 0.42).applyRotationQuaternion(corps.q); corps.mains[i].copyFrom(p).addInPlace(o); corps.mq[i].copyFrom(corps.q); corps.vit[i] = 0; } if (cadreEn >= 0) corps.mains[1].copyFrom(p).addInPlace(V(0, -0.27, 0.34).applyRotationQuaternion(corps.q)); if (tireRideau === 2) rid = Math.min(1, rid + dt * 1.6);
}
$('b-ecran').onclick = () => { son.init(); entrer(); };
function entrer() { enJeu = true; $('accueil').hidden = true; net.tell({ k: 'pret', v: true }); moteur.resize(); $('msg').innerHTML = xrOn ? '' : '<span>ZQSD : marcher · C : s’accroupir · glisser : regarder · clic : agir, ouvrir, tirer le rideau, prendre le cadre</span>'; setTimeout(() => { $('msg').innerHTML = ''; }, 7000); }
/* VR */
let xr = null, recaler = 0; $('b-vr').onclick = async () => {
  son.init(); $('b-vr').disabled = true; try {
    if (!xr) { B.WebXRMotionControllerManager.UseOnlineRepository = false; xr = await B.WebXRDefaultExperience.CreateAsync(scene, { disableDefaultUI: true, disableTeleportation: true, disablePointerSelection: true, disableNearInteraction: true, disableHandTracking: true, inputOptions: { doNotLoadControllerMeshes: true } });
      xr.input.onControllerAddedObservable.add(c => { const i = c.inputSource.handedness === 'left' ? 0 : 1; manettes[i] = c; }); xr.input.onControllerRemovedObservable.add(c => { const i = manettes.indexOf(c); if (i >= 0) { manettes[i] = null; corps.mains[i].set(0, -5, 0); } });
      xr.baseExperience.onStateChangedObservable.add(e => { if (e === B.WebXRState.IN_XR) { xrOn = true; recaler = 4; xr.baseExperience.camera.minZ = 0.03; entrer(); } else if (e === B.WebXRState.NOT_IN_XR && xrOn) { xrOn = false; enJeu = false; rig.position.setAll(0); rig.rotation.y = 0; rig.computeWorldMatrix(true); scene.activeCamera = oeil; E = nouvelleManche('attente'); alarme = 0; tManche = 0; dire(); net.tell({ k: 'pret', v: false }); $('accueil').hidden = false; } }); }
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
  tt += dt; if (role === 'client') { recevoir(dt); const p = PORTES[G.porte], a = Math.sin(tt * 0.5) * 0.12; vueOp.position.copyFrom(p.oeil); vueOp.setTarget(V(a, 0.86, -0.42 + a)); const r = moteur.getAspectRatio(vueOp); vueOp.fov = r < 1 ? 2 * Math.atan(Math.tan(0.78) / Math.max(r, 0.7)) : 1.35; scene.activeCamera = vueOp; affiche(); }
  else if (enJeu) { if (xrOn) casque(dt); else ecran(dt); if (!net.cut) { if (xrOn) mains(); regles(dt); } consigne(phrase()); tE += dt; if (tE > 0.05) { tE = 0; envoyer(); } }
  image(dt, tt);
}
scene.onBeforeRenderObservable.add(() => { const n = performance.now(), dt = Math.min((n - prec) / 1000, 0.1); prec = n; if (xrOn && xr.baseExperience.sessionManager.session.visibilityState === 'hidden') return; pas(dt); });
scene.activeCamera = oeil; pupitre(); moteur.runRenderLoop(() => { if (role === 'client' ? net.on : enJeu) { if (role === 'client' && !$('plan').hidden) { const n = performance.now(), dt = Math.min((n - prec) / 1000, 0.1); prec = n; pas(dt); } else scene.render(); } }); addEventListener('resize', () => moteur.resize()); new ResizeObserver(() => moteur.resize()).observe($('vue'));
document.addEventListener('visibilitychange', () => { if (!document.hidden && role === 'client') eveil(); });
</script></body></html>
