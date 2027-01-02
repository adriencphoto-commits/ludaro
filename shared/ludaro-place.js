/* ============================================================
   PLACER LA SCÈNE DANS LA PIÈCE, le même système que le Babyfoot
   Viser et tirer à la gâchette, tourner à deux mains ou au stick droit,
   glisser au stick gauche, hauteur au stick droit, « C'est bon » ou A/X.
   Le casque garde une ancre : la scène reprend sa place à la visite suivante.

   Ici la physique vit dans le repère du monde : on ne bouge donc pas les
   objets, mais l'espace de référence du casque. `P` est la pose du meuble dans
   la pièce (repère WebXR, main droite, le joueur du côté +Z du meuble), comme
   table.root au Babyfoot, d'où les mêmes calculs.

   Appelé par LudaroCasque avec son option `place` :
     cle       nom gardé pour l'ancre
     pivot     { x, z } du meuble dans la scène
     face      0 si le joueur est du côté +Z de la scène, Math.PI sinon
     recul     distance entre le meuble et le joueur, en mètres
     plan      () => hauteur visée par la manette
     emprise   { l, p } au sol        marge     hauteur réglable, ± en mètres
     panneau   { x, y, z, yaw, echelle } dans le repère du meuble (+Z vers le joueur)
     nom, menu, attrape, note         textes
     devant(y) la scène arrive devant le joueur, y = hauteur des yeux
     debut()   le placement recommence ; fin() il est validé
   ============================================================ */
function LudaroPlace(o) {
  const B = window.BABYLON, S = o.scene, xr = o.xr, sm = xr.baseExperience.sessionManager, C = window.LudaroTokens.color, F = window.LudaroTokens.font;
  const PHI = (o.face || 0) + Math.PI, P = { x: 0, y: 0, z: 0, a: 0 }, CLE = 'ludaro-ancre-' + o.cle, MARGE = o.marge || 0.25;
  const borner = (v, a, b) => Math.max(a, Math.min(b, v)), tour = a => Math.atan2(Math.sin(a), Math.cos(a));
  let etat = 'repos', attente = 0, derniere = '';   // repos, attente, placement

  /* ---------- la pièce et la scène ---------- */
  function appliquer(cache) {
    const s = P.a - PHI, c = Math.cos(s), n = Math.sin(s), tx = o.pivot.x, tz = -o.pivot.z;
    const x = P.x - (tx * c + tz * n), z = P.z - (-tx * n + tz * c), y = cache ? -500 : P.y, k = [x, y, z, s].map(v => v.toFixed(4)).join();
    if (k === derniere || !sm.baseReferenceSpace) return;
    derniere = k;
    sm.referenceSpace = sm.baseReferenceSpace.getOffsetReferenceSpace(new XRRigidTransform({ x, y, z }, { x: 0, y: Math.sin(s / 2), z: 0, w: Math.cos(s / 2) }));
  }
  function regard(fr) {
    const v = fr.getViewerPose(sm.baseReferenceSpace); if (!v) return null;
    const p = v.transform.position, m = v.transform.matrix, l = Math.hypot(m[8], m[10]) || 1; return { x: p.x, y: p.y, z: p.z, fx: -m[8] / l, fz: -m[10] / l };
  }
  function devant(r) { P.x = r.x + r.fx * o.recul; P.z = r.z + r.fz * o.recul; P.a = Math.atan2(-r.fx, -r.fz); }

  /* ---------- manettes, dans la pièce (p, ro, rd) et dans la scène (so, sd) ---------- */
  const mains = ['left', 'right'].map(side => ({ side, ok: false, p: {}, ro: {}, rd: {}, so: new B.Vector3(), sd: new B.Vector3(), sq: false, tr: false, a: false, ax: 0, ay: 0, hot: null, drag: null, src: null }));
  function lire(fr) {
    for (const h of mains) h.ok = false;
    for (const src of fr.session.inputSources) {
      if (src.handedness === 'none' || !src.gripSpace) continue;
      const h = mains[src.handedness === 'left' ? 0 : 1], g = fr.getPose(src.gripSpace, sm.baseReferenceSpace), r = fr.getPose(src.targetRaySpace, sm.baseReferenceSpace), q = fr.getPose(src.targetRaySpace, sm.referenceSpace); if (!g || !r || !q) continue;
      const v = t => ({ x: t.x, y: t.y, z: t.z }), m = r.transform.matrix, n = q.transform.matrix, e = q.transform.position; h.ok = true; h.src = src; h.p = v(g.transform.position); h.ro = v(r.transform.position); h.rd = { x: -m[8], y: -m[9], z: -m[10] };
      h.so.set(e.x, e.y, -e.z); h.sd.set(-n[8], -n[9], n[10]);
      const b = src.gamepad ? src.gamepad.buttons : [], on = i => !!b[i] && (b[i].pressed || b[i].value > 0.5), ax = src.gamepad ? src.gamepad.axes : [], j = k => Math.abs(ax[k] || 0) > 0.15 ? ax[k] : 0;
      h.sqDown = on(1) && !h.sq; h.trDown = on(0) && !h.tr; h.aDown = on(4) && !h.a; h.sq = on(1); h.tr = on(0); h.a = on(4); h.ax = j(2); h.ay = j(3);
    }
    for (const h of mains) if (!h.ok) { h.sq = h.tr = h.a = h.sqDown = h.trDown = h.aDown = false; h.ax = h.ay = 0; h.hot = h.drag = null; }
  }
  const pulse = (h, f, ms) => { const g = h.src && h.src.gamepad, a = g && g.hapticActuators && g.hapticActuators[0]; if (a && a.pulse) try { a.pulse(f, ms); } catch (e) { /* rien */ } };

  /* ---------- l'ancre : la scène se souvient de sa place ---------- */
  const memo = { id: '', a: null, tour: 0, dem: false, fin: 0, n: 0 }; try { memo.id = localStorage.getItem(CLE) || ''; } catch (e) { /* rien */ }
  async function ancrer(fr) {
    if (!fr || !fr.createAnchor || !window.XRRigidTransform) return;
    try {
      const ses = sm.session, a = await fr.createAnchor(new XRRigidTransform({ x: P.x, y: P.y, z: P.z }, { x: 0, y: Math.sin(P.a / 2), z: 0, w: Math.cos(P.a / 2) }), sm.baseReferenceSpace); if (sm.session !== ses) return; memo.a = a; memo.tour = 0;
      if (a.requestPersistentHandle) { const id = await a.requestPersistentHandle(), vieux = memo.id; memo.id = id; try { localStorage.setItem(CLE, id); } catch (e) { /* rien */ } if (vieux && vieux !== id && ses.deletePersistentAnchor) ses.deletePersistentAnchor(vieux).catch(() => { }); }
    } catch (e) { /* casque sans ancres : on replace à chaque visite */ }
  }
  function chercherAncre() {
    const s = sm.session; memo.a = null; memo.dem = false; memo.fin = 0; if (!memo.id || !s.restorePersistentAnchor) return;
    memo.dem = true; memo.fin = performance.now() + 2500; s.restorePersistentAnchor(memo.id).then(a => { if (sm.session === s) { memo.a = a; memo.tour = null; } }).catch(() => { memo.dem = false; });
  }
  function poseAncre(fr) {
    if (!memo.a) return null; let p = null; try { p = fr.getPose(memo.a.anchorSpace, sm.baseReferenceSpace); } catch (e) { /* rien */ } if (!p) return null;
    const q = p.transform.orientation, t = p.transform.position; return { x: t.x, y: t.y, z: t.z, a: Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)) };
  }
  const poser = p => { P.x = p.x; P.y = Math.abs(p.y) > MARGE + 0.05 ? 0 : p.y; P.z = p.z; P.a = p.a + (memo.tour || 0); };
  function retrouver(fr, r) {
    const p = poseAncre(fr); if (!p || Math.hypot(p.x - r.x, p.z - r.z) > 5) return false;
    // arrivé de l'autre côté, le meuble se tourne vers toi
    memo.tour = Math.sin(p.a) * (r.x - p.x) + Math.cos(p.a) * (r.z - p.z) < -0.1 ? Math.PI : 0; poser(p); return true;
  }
  function suivre(fr) { // le casque recentre parfois son repère : la scène, elle, ne bouge pas
    if (++memo.n % 20 || memo.tour === null) return; const p = poseAncre(fr); if (!p) return;
    if (Math.hypot(p.x - P.x, p.z - P.z) > 0.02 || Math.abs(tour(p.a + memo.tour - P.a)) > 0.012) poser(p);
  }

  /* ---------- le dessin au sol, l'anneau et les rayons ---------- */
  const socle = new B.TransformNode('place', S); socle.position.set(o.pivot.x, 0, o.pivot.z); socle.rotation.y = o.face || 0;
  const brut = (nom, t, hex) => { const m = new B.StandardMaterial(nom, S); m.disableLighting = true; m.diffuseColor = m.specularColor = B.Color3.Black(); m.emissiveColor = B.Color3.FromHexString(hex); m.backFaceCulling = false; m.fogEnabled = false; if (t) { t.hasAlpha = true; m.opacityTexture = t; } if (!o.rendu) m.imageProcessingConfiguration = new B.ImageProcessingConfiguration(); return m; };
  const LS = Math.max(o.emprise.l, 1) + 0.3, HS = 2 * (Math.max(o.recul, o.emprise.p / 2) + 0.45), px = 256 / Math.max(1, HS / 4), tS = new B.DynamicTexture('place-sol', { width: Math.round(LS * px), height: Math.round(HS * px) }, S, true);
  const maille = (nom, w, h, plat) => { const m = new B.Mesh(nom, S), d = new B.VertexData(), a = w / 2, b = h / 2; d.positions = plat ? [a, 0, b, -a, 0, b, -a, 0, -b, a, 0, -b] : [a, -b, 0, -a, -b, 0, -a, b, 0, a, b, 0]; d.indices = [0, 1, 2, 0, 2, 3]; d.uvs = [0, 0, 1, 0, 1, 1, 0, 1]; d.normals = plat ? [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0] : [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]; d.applyToMesh(m); m.parent = socle; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); return m; };
  const sol = maille('place-sol', LS, HS, true); sol.material = brut('place-sol', tS, C.accent); sol.position.y = 0.006;
  function dessinerSol() {
    const g = tS.getContext(), X = x => (x + LS / 2) * px, Z = z => (z + HS / 2) * px, l = o.emprise.l, p = o.emprise.p; g.clearRect(0, 0, LS * px, HS * px); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = px * 0.02;
    g.beginPath(); g.roundRect(X(-l / 2), Z(-p / 2), l * px, p * px, px * 0.06); g.globalAlpha = 0.16; g.fill(); g.globalAlpha = 1; g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X(s * 0.09), Z(o.recul - 0.04), px * 0.05, px * 0.085, s * 0.12, 0, 7); g.fill(); g.beginPath(); g.ellipse(X(s * 0.08), Z(o.recul + 0.105), px * 0.038, px * 0.048, 0, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${px * 0.17}px ${F.titre}`; g.fillText((LANGUE==="en"?"Your spot":LANGUE==="es"?"Tu sitio":LANGUE==="eo"?"Via loko":'Ta place'), X(0), Z(o.recul + 0.3)); tS.update();
  }
  const anneau = B.MeshBuilder.CreateTorus('place-point', { diameter: 0.07, thickness: 0.009, tessellation: 28 }, S); anneau.material = brut('place-point', null, C.accent); anneau.isPickable = false; anneau.setEnabled(false);
  const rayons = mains.map(() => { const r = B.MeshBuilder.CreateCylinder('place-rayon', { height: 1, diameterTop: 0.0018, diameterBottom: 0.005, tessellation: 8 }, S); r.bakeTransformIntoVertices(B.Matrix.Translation(0, 0.5, 0)); r.rotationQuaternion = new B.Quaternion(); r.material = brut('place-rayon', null, C.texte); r.material.alpha = 0.75; r.isPickable = false; r.alwaysSelectAsActiveMesh = true; r.renderingGroupId = 2; r.setEnabled(false); return r; });
  const trait = (i, h, l) => { const r = rayons[i]; r.setEnabled(true); r.position.copyFrom(h.so); r.scaling.y = l; B.Quaternion.FromUnitVectorsToRef(B.Vector3.UpReadOnly, h.sd.normalizeToNew(), r.rotationQuaternion); };

  /* ---------- le panneau ---------- */
  const W = 1200, H = 940, LP = 0.84, HP = 0.658, tP = new B.DynamicTexture('place-panneau', { width: W, height: H }, S, true), plaque = maille('place-panneau', LP, HP, false), mP = brut('place-panneau', tP, '#000000'); mP.emissiveTexture = tP; plaque.material = mP; plaque.renderingGroupId = 1; tP.anisotropicFilteringLevel = 8;
  let boutons = [];
  function dessiner() {
    const g = tP.getContext(), M = 60, w = W - M * 2; g.clearRect(0, 0, W, H); g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 44); g.fillStyle = C.fond; g.fill(); g.lineWidth = 6; g.strokeStyle = C.filet; g.stroke(); g.textBaseline = 'middle';
    const t = (s, x, y, n, p, c, al, f) => { g.font = `${p} ${n}px ${f || F.sans}`; g.fillStyle = c; g.textAlign = al || 'left'; g.fillText(s, x, y); };
    const plier = (s, x, y, l, n, ht, c) => { g.font = `400 ${n}px ${F.sans}`; let b = ''; for (const m of s.split(' ')) { if (g.measureText(b + m).width > l && b) { t(b, x, y, n, 400, c); y += ht; b = ''; } b += m + ' '; } t(b, x, y, n, 400, c); };
    t(o.nom, M, 104, 78, 400, C.texte, 'left', F.titre);
    [[(LANGUE==="en"?"Grab":LANGUE==="es"?"Agarra":LANGUE==="eo"?"Kaptu":'Attrape'), o.attrape], [(LANGUE==="en"?"Turn":LANGUE==="es"?"Gira":LANGUE==="eo"?"Turnu":'Tourne'), (LANGUE==="en"?"Grip with both hands and pivot, or push the right stick sideways.":LANGUE==="es"?"Aprieta con las dos manos y gira, o empuja el stick derecho de lado.":LANGUE==="eo"?"Premu per ambaŭ manoj kaj pivotu, aŭ puŝu la dekstran stirstangeton flanken.":'Serre des deux mains et pivote, ou pousse le stick droit de côté.')], [(LANGUE==="en"?"Adjust":LANGUE==="es"?"Ajusta":LANGUE==="eo"?"Alĝustigu":'Ajuste'), (LANGUE==="en"?"Left stick to slide, right stick up and down for height.":LANGUE==="es"?"Stick izquierdo para deslizar, stick derecho arriba y abajo para la altura.":LANGUE==="eo"?"Maldekstra stangeto por gliti, dekstra supren kaj malsupren por alto.":'Stick gauche pour glisser, stick droit haut et bas pour la hauteur.')]].forEach((l, i) => { const y = 214 + i * 150; g.beginPath(); g.arc(M + 34, y + 22, 34, 0, 7); g.fillStyle = C.accent; g.fill(); t(String(i + 1), M + 34, y + 24, 44, 400, C.surFort, 'center', F.titre); t(l[0], M + 96, y, 46, 600, C.texte); plier(l[1], M + 96, y + 50, w - 100, 36, 42, C.doux); });
    plier(o.note, M, 676, w, 34, 42, C.texte);
    boutons = [{ x: M, w: 420, t: (LANGUE==="en"?"Bring it in front of me":LANGUE==="es"?"Volver a ponerlo delante de mí":LANGUE==="eo"?"Reporti antaŭ min":'Remettre devant moi'), f: remettre }, { x: M + 434, w: w - 434, t: (LANGUE==="en"?"Got it":LANGUE==="es"?"Ya está":LANGUE==="eo"?"En ordo":'C’est bon'), f: valider, fort: 1 }];
    boutons.forEach((b, i) => { b.y = H - 166; b.h = 106; const c = mains.some(h => h.hot === i), plein = b.fort || c; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 18); g.fillStyle = plein ? C.fort : C.fond2; g.fill(); g.lineWidth = c ? 12 : 3; g.strokeStyle = c ? C.accent : plein ? C.fort : C.filet; g.stroke(); let n = b.fort ? 48 : 38; do { g.font = `600 ${n}px ${F.sans}`; } while (g.measureText(b.t).width > b.w - 30 && --n > 20); t(b.t, b.x + b.w / 2, b.y + b.h / 2 + 3, n, 600, plein ? C.surFort : C.texte, 'center'); });
    tP.update();
  }
  const _i = new B.Matrix(), _o = new B.Vector3(), _d = new B.Vector3();
  function pointer() { // rend la main qui a cliqué, et son bouton
    let change = false, clic = null; plaque.computeWorldMatrix(true).invertToRef(_i);
    mains.forEach((h, i) => {
      const avant = h.hot; h.hot = null; h.loin = 0; if (h.ok && !h.drag) {
        B.Vector3.TransformCoordinatesToRef(h.so, _i, _o); B.Vector3.TransformNormalToRef(h.sd, _i, _d); const t = -_o.z / _d.z, x = W / 2 - (_o.x + _d.x * t) / LP * W, y = H / 2 - (_o.y + _d.y * t) / HP * H;
        if (t > 0 && t < 6 && x > 0 && x < W && y > 0 && y < H) { h.loin = t; const k = boutons.findIndex(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h); if (k >= 0) { h.hot = k; if (h.trDown) clic = [h, boutons[k]]; } }
      }
      if (avant !== h.hot) { change = true; if (h.hot !== null) pulse(h, 0.1, 8); }
    });
    if (change) dessiner(); return clic;
  }

  /* ---------- prendre, tirer, tourner ---------- */
  let tirage = null, cran = 0;
  const cap = () => Math.atan2(-(mains[1].p.x - mains[0].p.x), -(mains[1].p.z - mains[0].p.z));
  const vise = h => { const y = P.y + o.plan(); if (h.rd.y > -0.04 || h.ro.y < y) return null; const t = (y - h.ro.y) / h.rd.y; return t < 6 ? { x: h.ro.x + h.rd.x * t, z: h.ro.z + h.rd.z * t, y, t } : null; };
  function bouger(dt, r) {
    for (const h of mains) { if (!(h.ok && (h.sq || h.tr))) h.drag = null; else if (!h.drag && (h.sqDown || h.trDown) && h.hot === null) { h.drag = true; pulse(h, 0.5, 25); } }
    const pris = mains.filter(h => h.drag), mode = pris.length === 2 ? 'deux' : pris.length ? pris[0].side : '', mi = k => (mains[0].p[k] + mains[1].p[k]) / 2;
    if (!mode) tirage = null;
    else if (!tirage || tirage.mode !== mode) { const a = pris[0], v = mode === 'deux' ? null : vise(a); tirage = mode === 'deux' ? { mode, cap: cap(), ry: P.a, x: P.x, z: P.z, mx: mi('x'), mz: mi('z') } : { mode, loin: !!v, dx: P.x - (v || a.p).x, dz: P.z - (v || a.p).z }; tirage.ex = P.x; tirage.ez = P.z; tirage.er = P.a; }
    const T = tirage;
    if (T) {
      if (mode === 'deux') { T.er = T.ry + tour(cap() - T.cap); T.ex = T.x + mi('x') - T.mx; T.ez = T.z + mi('z') - T.mz; }
      else { const h = pris[0], v = T.loin ? vise(h) : h.p; if (v) { T.ex = v.x + T.dx; T.ez = v.z + T.dz; } }
      const dx = T.ex - r.x, dz = T.ez - r.z, d = Math.hypot(dx, dz); if (d > 4) { T.ex = r.x + dx * 4 / d; T.ez = r.z + dz * 4 / d; }
      const k = 1 - Math.exp(-dt * 16), x = (T.ex - P.x) * k, z = (T.ez - P.z) * k, a = (T.er - P.a) * k; P.x += x; P.z += z; P.a += a;
      cran += Math.hypot(x, z) + Math.abs(a) * 0.5; if (cran > 0.08) { cran = 0; for (const h of pris) pulse(h, 0.12, 8); }
    }
    for (const h of mains) if (h.ok) {
      if (h.side === 'left') { const q = dt * 0.7, x = (-r.fz * h.ax - r.fx * h.ay) * q, z = (r.fx * h.ax - r.fz * h.ay) * q; P.x += x; P.z += z; if (T) { T.dx += x; T.dz += z; T.x += x; T.z += z; } }
      else { const t = Math.abs(h.ax) > Math.abs(h.ay), a = t ? -h.ax * dt * 1.1 : 0; P.a += a; if (T) { T.er += a; T.ry += a; } if (!t && h.ay) P.y = borner(P.y - h.ay * dt * 0.22, -MARGE, MARGE); }
    }
    sol.material.emissiveColor = B.Color3.FromHexString(T ? '#ffffff' : C.accent); sol.position.y = 0.006 - P.y; plaque.setEnabled(!T);
    const h = T ? pris[0] : mains.find(q => q.ok && !q.loin && vise(q)), v = h && mode !== 'deux' && vise(h), pres = v && (T || Math.hypot(v.x - P.x, v.z - P.z) < Math.max(o.emprise.l, o.emprise.p) * 0.75 + 0.2); anneau.setEnabled(!!pres); if (pres) anneau.position.set(h.so.x + h.sd.x * v.t, h.so.y + h.sd.y * v.t + 0.01, h.so.z + h.sd.z * v.t);
    mains.forEach((q, i) => { rayons[i].setEnabled(false); if (!q.ok || (T && (!q.drag || mode === 'deux'))) return; const u = vise(q); trait(i, q, q.loin || (u ? u.t : 0.35)); });
  }

  /* ---------- déroulé ---------- */
  function ouvrir() { etat = 'placement'; tirage = null; for (const h of mains) { h.hot = h.drag = null; h.tr = h.sq = h.a = true; } const p = o.panneau; plaque.position.set(p.x || 0, typeof p.y === 'function' ? p.y() : p.y, p.z || 0); plaque.rotation.set(-0.12, p.yaw || 0, 0); plaque.scaling.setAll(p.echelle || 1); dessinerSol(); dessiner(); sol.setEnabled(true); plaque.setEnabled(true); }
  function cacher() { sol.setEnabled(false); plaque.setEnabled(false); anneau.setEnabled(false); rayons.forEach(r => r.setEnabled(false)); tirage = null; }
  function valider() { if (etat !== 'placement') return; etat = 'repos'; cacher(); ancrer(sm.currentFrame); for (const h of mains) pulse(h, 0.4, 30); if (o.fin) o.fin(); }
  function remettre() { const r = sm.currentFrame && regard(sm.currentFrame); if (!r) return; devant(r); tirage = null; for (const h of mains) pulse(h, 0.3, 20); }
  return {
    entrer() { etat = 'attente'; attente = 3; derniere = ''; P.x = P.y = P.z = P.a = 0; appliquer(true); chercherAncre(); },
    deplacer() { if (o.debut) o.debut(); ouvrir(); },
    /* le meuble a bougé dans la scène (plateau tenu en main) : P le rejoint */
    rejoindre(x, z, lacet) { const s = P.a - PHI, c = Math.cos(s), n = Math.sin(s), dx = x - o.pivot.x, dz = -(z - o.pivot.z); P.x += dx * c + dz * n; P.z += -dx * n + dz * c; P.a -= lacet; },
    remettre, valider,
    image(dt, menuOuvert) {
      const fr = sm.currentFrame; if (!fr || etat === 'repos' && !memo.a) return;
      const r = regard(fr); if (!r) return;
      if (etat === 'attente') {
        if (r.y < 0.3) return; if (attente > 1) { attente--; return; }
        const trouve = retrouver(fr, r); if (!trouve && memo.dem && performance.now() < memo.fin) return;
        if (o.devant) o.devant(r.y); if (trouve) { etat = 'repos'; if (o.fin) o.fin(); } else { devant(r); ouvrir(); }
      } else if (etat === 'repos') suivre(fr);
      else if (menuOuvert) { cacher(); lire(fr); }
      else { lire(fr); sol.setEnabled(true); plaque.setEnabled(!tirage); const clic = pointer(); if (clic) { pulse(clic[0], 0.35, 14); clic[1].f(); } else if (mains.some(h => h.aDown)) valider(); if (etat === 'placement') bouger(Math.min(dt, 0.05), r); }
      appliquer(false);
    },
    ranger() { etat = 'repos'; memo.a = null; cacher(); },
    meshes: [sol, plaque, anneau, ...rayons], pose: P,
    get actif() { return etat !== 'repos'; }, get attend() { return etat === 'attente'; },
  };
}
