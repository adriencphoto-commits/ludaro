/* MODE AR : le plateau posé sur la vraie table, ou sur une table en bois. Les cartes sont devant le joueur, on prend les nains à la main ou en visant.
   J : accès à la partie, fourni par 06-jeu.js. Le repère T est en mètres, le plateau y est posé à l'échelle k. */
function ModeAR(J) {
  const B = BABYLON, V3 = B.Vector3, Q4 = B.Quaternion, { scene, P, moteur } = J, V = (x, y, z) => new V3(x, y, z), T = new B.TransformNode('table-ar', scene), hud = new B.TransformNode('hud-ar', scene); hud.parent = T; hud.setEnabled(false);
  const FONT = 'Jost, system-ui, sans-serif', TITRE = '"Abril Fatface", Georgia, serif', C = { fond: '#2c1d13', fond2: '#4a3220', texte: '#f8ecd2', doux: '#d3bd9a', filet: 'rgba(248,236,210,.32)', fort: '#ffcf5a', surFort: '#2a1709' };
  let xr = null, on = false, etat = '', page = '', attendre = 0, k = 0.8, sol = 'vraie', signature = '', dernier = 0, meuble = null, debut = 0;

  /* ---------- surfaces dessinées ---------- */
  const lum = (nom, hex, a = 1) => { const m = new B.StandardMaterial(nom, scene); m.disableLighting = true; m.emissiveColor = B.Color3.FromHexString(hex); m.alpha = a; m.imageProcessingConfiguration = new B.ImageProcessingConfiguration(); return m; };
  const surface = (nom, w, h, pw, ph, groupe = 0) => { const m = B.MeshBuilder.CreatePlane(nom, { width: w, height: h }, scene), t = new B.DynamicTexture(nom, { width: pw, height: ph }, scene, true), q = lum(nom, '#000000'); t.hasAlpha = true; t.update(); t.anisotropicFilteringLevel = 8; q.emissiveTexture = t; q.opacityTexture = t; q.backFaceCulling = false; m.material = q; m.parent = hud; m.isPickable = false; m.renderingGroupId = groupe; m.alphaIndex = 800; return { m, t, g: t.getContext(), w, h, pw, ph, zones: [] }; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); }, ecrire = (g, s, x, y, t, c = C.texte, al = 'left', f = FONT, p = 400, max) => { g.font = `${p} ${t}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; max ? g.fillText(s, x, y, max) : g.fillText(s, x, y); };
  const couper = (g, s, t, w, f = FONT, p = 400) => { g.font = `${p} ${t}px ${f}`; const L = ['']; for (const m of String(s || '').split(' ')) { const q = (L[L.length - 1] + ' ' + m).trim(); if (g.measureText(q).width > w && L[L.length - 1]) L.push(m); else L[L.length - 1] = q; } return L; };
  const panneau = surface('panneau-ar', 0.40, 0.32, 1000, 800), bulle = surface('bulle-ar', 0.24, 0.09, 960, 360, 1), grande = surface('grande-ar', 0.170, 0.2414, 360, 511, 1); bulle.m.billboardMode = grande.m.billboardMode = 7; bulle.m.isVisible = grande.m.isVisible = false;

  /* ---------- cartes ---------- */
  const images = {}, textures = {};
  const image = (cle, src, f) => { let i = images[cle]; if (!i) { i = images[cle] = new Image(); i.src = src; } if (!i.complete) i.addEventListener('load', f, { once: true }); return i; };
  function carteTex(c) { if (textures[c]) return textures[c]; const t = textures[c] = new B.DynamicTexture('carte-' + c, { width: 480, height: 681 }, scene, true), g = t.getContext(), [nom, effet, , genre] = CARTES[c]; t.hasAlpha = true; t.anisotropicFilteringLevel = 8;
    const peindre = () => { const cuir = image('cuir-' + genre, CUIR[genre], peindre), art = image(c, ART[c], peindre); g.clearRect(0, 0, 480, 681); g.save(); rr(g, 1, 1, 478, 679, 28); g.clip(); g.fillStyle = '#2a1a10'; g.fillRect(0, 0, 480, 681); if (cuir.complete) g.drawImage(cuir, 0, 0, 480, 681); if (art.complete) g.drawImage(art, 24, 20, 432, 397); g.restore(); ecrire(g, nom, 240, 448, 58, '#f6d98c', 'center', TITRE, 400, 410); const L = couper(g, effet, 36, 400), n = L.length > 3; L.forEach((l, i) => ecrire(g, l, 240, 506 + i * (n ? 37 : 42), n ? 32 : 36, '#f8ecd2', 'center', FONT, 500, 408)); if (APRES_DE.includes(c)) { rr(g, 372, 26, 82, 82, 16); g.fillStyle = '#f6e9cd'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#2a1709'; g.stroke(); g.fillStyle = '#2a1709'; for (const [x, y] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(413 + x * 22, 67 + y * 22, 8, 0, 7); g.fill(); } } t.update(); };
    peindre(); return t; }
  const main = [...Array(5)].map((_, i) => { const m = B.MeshBuilder.CreatePlane('carte-ar' + i, { width: 0.078, height: 0.1107 }, scene), q = lum('carte-ar' + i, '#000000'); q.backFaceCulling = false; m.material = q; m.parent = hud; m.isPickable = false; m.isVisible = false; m.alphaIndex = 700; return { m, q, k: '', chaud: false, h: 0 }; });

  /* ---------- mains ---------- */
  const mRay = lum('rayon-ar', '#ffd257', 0.55), mBout = lum('bout-ar', '#fff2cf', 0.9);
  const hands = ['left', 'right'].map(side => { const h = { side, ok: false, main: false, p: V(0, 0, 0), ro: V(0, 0, 0), rd: V(0, 0, 1), bout: V(0, 0, 0), sq: false, tr: false, ax: 0, ay: 0, hot: null, drag: null, tient: null }; h.ray = B.MeshBuilder.CreateCylinder('rayon-ar', { height: 1, diameterTop: 0.0012, diameterBottom: 0.004, tessellation: 8 }, scene); h.ray.bakeTransformIntoVertices(B.Matrix.Translation(0, 0.5, 0)); h.ray.material = mRay; h.ray.rotationQuaternion = new Q4(); h.point = B.MeshBuilder.CreateSphere('bout-ar', { diameter: 0.008, segments: 8 }, scene); h.point.material = mBout; for (const m of [h.ray, h.point]) { m.isPickable = false; m.isVisible = false; } return h; });
  const pulse = (h, a, ms) => { const g = h.src && h.src.gamepad, act = g && g.hapticActuators && g.hapticActuators[0]; if (act && act.pulse) try { act.pulse(clamp(a, 0, 1), ms); } catch (e) { } };
  const doigt = (f, src, n, ref) => { const j = src.hand && src.hand.get(n), p = j && f.getJointPose && f.getJointPose(j, ref); return p ? p.transform.position : null; };
  function lireMains(frame, ref) { // le casque donne z vers l'arrière, la scène z vers l'avant : on inverse z
    for (const h of hands) { h.ok = false; h.src = null; h.ray0 = false; }
    for (const src of frame.session.inputSources) { if (src.handedness === 'none') continue; const h = hands[src.handedness === 'left' ? 0 : 1], sq0 = h.sq, tr0 = h.tr; h.src = src; h.main = !!src.hand; h.ax = h.ay = 0; h.aDown = h.bDown = false; const a = frame.getPose(src.targetRaySpace, ref); if (a) { const p = a.transform.position, m = a.transform.matrix; h.ro.set(p.x, p.y, -p.z); h.rd.set(-m[8], -m[9], m[10]); }
      if (h.main) { const p = doigt(frame, src, 'thumb-tip', ref), i = doigt(frame, src, 'index-finger-tip', ref); if (!p || !i) continue; const d = Math.hypot(p.x - i.x, p.y - i.y, p.z - i.z); h.bout.set((p.x + i.x) / 2, (p.y + i.y) / 2, -(p.z + i.z) / 2); h.p.copyFrom(h.bout); h.sq = h.tr = sq0 ? d < 0.028 : d < 0.018; h.ok = true; h.ray0 = !!a; }
      else { const g = src.gripSpace && frame.getPose(src.gripSpace, ref); if (!g || !a) continue; const p = g.transform.position, b = src.gamepad ? src.gamepad.buttons : [], val = i => b[i] ? b[i].value || +b[i].pressed : 0, dn = i => !!(b[i] && b[i].pressed), v = Math.max(val(1), val(0)), x = src.gamepad ? src.gamepad.axes : []; h.p.set(p.x, p.y, -p.z); h.bout.copyFrom(h.ro).addInPlaceFromFloats(h.rd.x * 0.035, h.rd.y * 0.035, h.rd.z * 0.035); h.ok = h.ray0 = true; h.sq = sq0 ? v > 0.35 : v > 0.55; h.tr = val(0) > 0.5; h.aDown = dn(4) && !h.b4; h.b4 = dn(4); h.bDown = dn(5) && !h.b5; h.b5 = dn(5); h.ax = Math.abs(x[2] || 0) > 0.15 ? x[2] : 0; h.ay = Math.abs(x[3] || 0) > 0.15 ? x[3] : 0; }
      h.sqDown = h.sq && !sq0; h.trDown = h.tr && !tr0; }
    for (const h of hands) if (!h.ok) { h.sq = h.tr = h.sqDown = h.trDown = h.aDown = h.bDown = false; } }
  const rayon = (h, L) => { h.ray.isVisible = true; h.ray.position.copyFrom(h.ro); h.ray.scaling.y = L; Q4.FromUnitVectorsToRef(V3.UpReadOnly, _t.copyFrom(h.rd).normalize(), h.ray.rotationQuaternion); };
  const _i = new B.Matrix(), _o = V(0, 0, 0), _d = V(0, 0, 0), _t = V(0, 0, 0), _w = V(0, 0, 0);
  // point visé sur une surface plane, en fraction de sa taille
  const viser = (h, m, w, hh) => { m.computeWorldMatrix(true).invertToRef(_i); V3.TransformCoordinatesToRef(h.ro, _i, _o); V3.TransformNormalToRef(h.rd, _i, _d); const t = -_o.z / _d.z; if (!(t > 0 && t < 4)) return null; const x = (_o.x + _d.x * t) / w, y = (_o.y + _d.y * t) / hh; return Math.abs(x) < 0.5 && Math.abs(y) < 0.5 ? { x: x + 0.5, y: 0.5 - y, t } : null; };
  const monde = p => V3.TransformCoordinates(p, P.racine.getWorldMatrix()), versPlateau = p => V3.TransformCoordinates(p, B.Matrix.Invert(P.racine.getWorldMatrix()));

  /* ---------- placement ---------- */
  const regard = () => { const c = xr.baseExperience.camera, f = c.getForwardRay().direction, l = Math.hypot(f.x, f.z) || 1; return { c, fx: f.x / l, fz: f.z / l }; };
  function disposer() { dernierTour = null; // taille du plateau, table en bois, places des panneaux
    P.racine.scaling.setAll(k); P.racine.position.set(0, 0.030 * k, 0); const bx = 0.31 * k, bz = .59 * k; main.forEach(c => { c.z = -bz - 0.070; }); panneau.m.position.set(bx + 0.235, 0.215, -0.02); panneau.m.rotation.set(0.34, 0.60, 0); grande.m.position.set(0, 0.36, -bz + 0.06); if (!meuble) faireMeuble(); meuble.setEnabled(sol === 'bois'); if (sol === 'bois') T.position.y = 0.74; }
  function faireMeuble() { meuble = new B.TransformNode('meuble', scene); meuble.parent = T; const bois = (n, a, b) => { const m = new B.PBRMaterial(n, scene); m.albedoTexture = texBois(scene, n, veines(512, 512, a, b, { onde: 0.5, cernes: 5, force: 1, pores: 1 })); m.metallic = 0; m.roughness = 0.5; m.maxSimultaneousLights = 2; return m; }, plat = bois('chene-ar', [150, 98, 56], [92, 56, 28]), pied = bois('pied-ar', [112, 70, 38], [64, 38, 19]), boite = (w, h, d, x, y, z, m) => { const b = B.MeshBuilder.CreateBox('m', { width: w, height: h, depth: d }, scene); b.material = m; b.position.set(x, y, z); b.parent = meuble; b.isPickable = false; b.receiveShadows = true; return b; };
    for (let i = 0; i < 6; i++) boite(0.152, 0.030, 1.22, -0.385 + i * 0.154, -0.0155, -0.03, plat); for (const x of [-0.38, 0.38]) for (const z of [-0.54, 0.48]) boite(0.062, 0.695, 0.062, x, -0.378, z, pied); for (const z of [-0.54, 0.48]) boite(0.70, 0.070, 0.028, 0, -0.080, z, pied); for (const x of [-0.38, 0.38]) boite(0.028, 0.070, 0.96, x, -0.080, -0.03, pied); }
  function devant() { const { c, fx, fz } = regard(), d = .32 + .59 * k; T.rotation.y = Math.atan2(fx, fz); T.position.set(c.position.x + fx * d, sol === 'bois' ? 0.74 : clamp(c.position.y - 0.52, 0.30, 1.05), c.position.z + fz * d); }
  function placer(dt) { const libre = sol === 'vraie', borne = y => clamp(y, 0, 1.4), { fx, fz } = regard();
    for (const h of hands) { if (!h.ok) { h.drag = null; continue; } const yaw = Math.atan2(h.rd.x, h.rd.z); if (h.sq && !h.hot && !h.verrou && !hands.some(o => o !== h && o.drag)) { if (!h.drag) h.drag = { x: h.p.x, y: h.p.y, z: h.p.z, yaw, rx: T.position.x, ry: T.position.y, rz: T.position.z, a: T.rotation.y }; const d = h.drag; let a = h.main ? 0 : yaw - d.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const ox = d.rx - d.x, oz = d.rz - d.z, c = Math.cos(a), s = Math.sin(a); T.position.x = h.p.x + c * ox + s * oz; T.position.z = h.p.z - s * ox + c * oz; T.rotation.y = d.a + a; if (libre) T.position.y = borne(d.ry + h.p.y - d.y); break; }
      h.drag = null; if (!h.sq) h.verrou = false; if (h.side === 'left') { T.position.x += (fz * h.ax - fx * h.ay) * dt * 0.6; T.position.z += (-fx * h.ax - fz * h.ay) * dt * 0.6; } else { T.rotation.y += h.ax * dt * 1.1; if (libre) T.position.y = borne(T.position.y - h.ay * dt * 0.25); } } }
  function eclairer() { const a = T.rotation.y, c = Math.cos(a), s = Math.sin(a), tourne = (x, y, z) => V(c * x + s * z, y, -s * x + c * z); P.soleil.direction = tourne(0.55, -1, 0.42).normalize(); P.soleil.position = tourne(-0.5, 0.95, -0.4).add(T.position); }
  const mettre = e => { etat = e; page = ''; signature = ''; for (const h of hands) { h.drag = null; h.verrou = true; lacher(h); } if (e === 'placement') { P.figer(false); P.ombres(true); } };
  function pose() { eclairer(); P.figer(true); P.ombres(true); mettre('jeu'); attendre = -8; hands.forEach(h => pulse(h, 0.4, 30)); }

  /* ---------- panneau ---------- */
  const REGLES = ['Lance le dé, puis avance un nain de ce nombre de cases, toujours vers la mine.', 'Une carte avant le dé si tu veux, plus une carte dé après. Cinq cartes en main au maximum.', 'Tu arrives pile sur un adversaire ? Il retourne au dernier bouclier.', 'Flocon : on glisse si on s’y arrête. Vagues : on s’arrête net.', 'Bouclier : personne ne peut t’y toucher. Son numéro est celui de l’étage qui commence.', 'Le premier clan qui met ses trois nains dans la mine gagne.'];
  function contenu() { const $v = i => !$(i).hidden, b = (t, f, o) => ({ t, f, ...o });
    if (etat === 'placement') return { titre: 'Pose le jeu', texte: sol === 'vraie' ? 'Attrape-le avec la gâchette, ou pince et tire. Baisse-le jusqu’à ta table.' : 'Attrape la table avec la gâchette, ou pince et tire.', deux: 1, boutons: [b('Ma vraie table', () => { sol = 'vraie'; disposer(); }, { on: sol === 'vraie' }), b('Table en bois', () => { sol = 'bois'; disposer(); }, { on: sol === 'bois' }), b('Petit plateau', () => { k = 0.62; disposer(); }, { on: k < 0.7 }), b('Grand plateau', () => { k = 0.8; disposer(); }, { on: k > 0.7 }), b('Devant moi', devant), b('C’est bon', pose, { fort: 1 })] };
    if (page === 'regles') return { titre: 'Règles', liste: REGLES, boutons: [b('Compris', () => { page = ''; }, { fort: 1 })] };
    if (!J.G) { const g = J.lire(), r = g && g.mode !== 'd', nb = J.lireNombre(), bots = nb === 2 ? [b('Marcel, facile', () => J.lancer('0')), b('Mado, coriace', () => J.lancer('1')), b('Nino, rusé', () => J.lancer('2'))] : (nb === 3 ? ['01', '02', '12'] : ['012']).map(m => b(nomsBots(m), () => J.lancer(m))); return { titre: 'Contre qui ?', texte: 'Trois nains vont à la mine. Trois autres aussi.', deux: 1, boutons: [...(r ? [b('Reprendre', () => J.lancer(g.mode, g), { fort: 1 })] : []), b(`${nb} joueurs`, () => { J.choisirNombre(nb === 4 ? 2 : nb + 1); }, { on: 1 }), ...bots, ...(r || nb > 2 ? [b('Règles', () => { page = 'regles'; })] : [])] }; }
    if ($v('fin') && $v('menu')) return { titre: $('finT').textContent, texte: $('finP').textContent, boutons: $('rejouer').hidden ? [b('Retour', () => $('finM').click())] : [b('Rejouer', () => $('rejouer').click(), { fort: 1 }), b('Changer d’adversaire', () => $('finM').click())] };
    const L = []; if (!J.occupe) { if ($v('jouer') && !J.apercu) L.push(b($('jouer').textContent, () => $('jouer').click(), { fort: 1 })); if ($v('chiffres')) for (const q of $('chiffres').children) L.push(b(q.textContent, () => q.click(), { petit: 1 })); if (J.choix && J.choix.type === 'carte') { const q = $('main').querySelector('.prise'); if (q) L.push(b('Reposer la carte', () => q.click(), { petit: 0 })); } if ($v('finir')) L.push(b('Finir le tour', () => $('finir').click())); }
    return { jeu: 1, texte: disponible() && !J.G.e.de && (prise || !J.choix) ? (prise ? 'Lâche le dé pour le lancer.' : !actions(J.G.e).length ? 'Prends le dé à gauche et lance-le. Gâchette ou pincement.' : J.G.e.pioche ? 'Joue une carte si tu veux, ou prends le dé à gauche et lance-le.' : 'Main pleine, tu ne pioches pas. Joue une carte, ou prends le dé à gauche et lance-le.') : $('conseil').textContent.replace(/Touche/g, 'Vise').replace(/touche/g, 'vise').replace(/([!?])\./g, '$1'), de: J.G.e.de, boutons: L }; }
  let vu = null;
  function dessiner() { const c = vu, S = panneau, g = S.g, W = S.pw, H = S.ph, M = 52; g.clearRect(0, 0, W, H); rr(g, 4, 4, W - 8, H - 8, 34); g.fillStyle = C.fond; g.fill(); g.lineWidth = 5; g.strokeStyle = C.filet; g.stroke(); S.zones = []; let y = 78;
    if (c.jeu) { const n = J.G.e.m.length, w = (W - 2 * M + 20) / n - 20; J.G.e.m.forEach((_, j) => { const x = M + j * (w + 20), trait = J.G.e.j === j; rr(g, x, 36, w, 96, 16); g.fillStyle = ['#cf3d2e','#3a78c2','#237344','#956100'][j]; g.fill(); if (trait) { g.lineWidth = 8; g.strokeStyle = C.fort; g.stroke(); } ecrire(g, n > 2 ? J.nom(j) + ' ' + arrivees(J.G.e,j) + '/3' : J.nom(j), x + 16, 86, 46, '#fff', 'left', FONT, 600, w - (n > 2 ? 32 : 180)); if (n <= 2) for (let i = 0; i < 3; i++) { const X = x + w - 128 + i * 38; g.beginPath(); g.moveTo(X + 14, 62); g.lineTo(X + 28, 98); g.lineTo(X + 28, 108); g.lineTo(X, 108); g.lineTo(X, 98); g.closePath(); g.fillStyle = i < arrivees(J.G.e, j) ? C.fort : 'rgba(0,0,0,.35)'; g.fill(); } }); y = 190; if (c.de) { rr(g, W - M - 120, 158, 120, 120, 22); g.fillStyle = '#f6e9cd'; g.fill(); ecrire(g, c.de, W - M - 60, 222, 88, C.surFort, 'center', TITRE); } const L = couper(g, c.texte, 46, W - 2 * M - (c.de ? 150 : 0)); L.forEach((l, i) => ecrire(g, l, M, y + 10 + i * 58, 46)); y += L.length * 58 + 20; }
    else { ecrire(g, c.titre, M, y, 74, C.texte, 'left', TITRE, 400, W - 2 * M); y += 74; if (c.texte) { for (const l of couper(g, c.texte, 40, W - 2 * M)) { ecrire(g, l, M, y, 40, C.doux); y += 50; } y += 8; } for (const q of c.liste || []) { const L = couper(g, q, 36, W - 2 * M - 34); g.fillStyle = C.fort; g.beginPath(); g.arc(M + 8, y, 8, 0, 7); g.fill(); for (const l of L) { ecrire(g, l, M + 34, y, 36); y += 44; } y += 10; } }
    const N = c.boutons, col = N[0] && N[0].petit ? (N.length > 6 ? 4 : 6) : c.deux ? 2 : N.length > 3 ? 2 : 1, rang = Math.ceil(N.length / col), h = Math.min(col === 1 ? 118 : 122, (H - 40 - y) / Math.max(1, rang) - 16), y0 = H - 36 - rang * (h + 16) + 16, w = (W - 2 * M - (col - 1) * 16) / col;
    N.forEach((q, i) => { const x = M + (i % col) * (w + 16), Y = y0 + (i / col | 0) * (h + 16), chaud = hands.some(o => o.hot === i), plein = q.fort || q.on; rr(g, x, Y, w, h, 18); g.fillStyle = plein ? (q.fort ? C.fort : C.texte) : chaud ? '#6a4a30' : C.fond2; g.fill(); g.lineWidth = chaud ? 10 : 3; g.strokeStyle = chaud ? '#fff6df' : C.filet; g.stroke(); ecrire(g, q.t, x + w / 2, Y + h / 2 + 3, 46, plein ? C.surFort : C.texte, 'center', FONT, 600, w - 24); S.zones.push([x, Y, w, h, q.f]); }); S.t.update(); }

  /* ---------- cartes devant soi ---------- */
  function majCartes(dt) { const L = J.G && etat === 'jeu' && $('menu').hidden ? [...$('main').children] : [], n = L.length, repos = J.occupe || (J.G && J.bot()); main.forEach((c, i) => { const b = L[i]; c.m.isVisible = !!b; c.b = b || null; if (!b) return; const id = b.dataset.k, vide = b.classList.contains('vide'), prise = b.classList.contains('prise'), e = repos ? '#6b6b6b' : vide ? '#808080' : '#ffffff'; if (c.k !== id) { c.k = id; c.q.diffuseTexture = null; c.q.emissiveTexture = carteTex(id); c.q.opacityTexture = carteTex(id); } c.e !== e && (c.e = e, c.q.emissiveTexture.level = 1); c.q.alpha = repos ? 0.45 : vide ? 0.6 : 1;
      const but = prise ? 1 : c.chaud ? 0.55 : 0; c.h += (but - c.h) * (1 - Math.exp(-dt * 14)); const x = (i - (n - 1) / 2) * 0.083; c.m.position.set(x, 0.052 + c.h * 0.030, c.z + c.h * 0.006); c.m.rotation.set(0.78 - c.h * 0.16, x * 0.5, 0); c.m.scaling.setAll(1 + c.h * 0.12); }); }

  /* ---------- prendre un nain, viser une case ---------- */
  function lacher(h) { if (!h.tient) return; h.tient = null; if (J.G) { J.survoler(null); P.placer(J.G.e, J.vueDe()); } }
  function jouer(dt) { const libre = J.G && !J.occupe && !J.bot() && $('menu').hidden, L = libre ? J.candidats() : []; let survol = null, change = false; for (const c of main) c.chaud = false;
    for (const h of hands) { const avant = h.hot; h.hot = null; h.point.isVisible = false; if (!h.ok) { lacher(h); if (avant !== null) change = true; continue; } h.point.isVisible = !h.main; h.point.position.copyFrom(h.bout);
      if (h.tient) { const N = P.nains[h.tient.id], p = versPlateau(h.bout); if (!libre) { h.tient = null; continue; } if (!h.sq) { const c = h.tient.b && h.tient.b.c; h.tient = null; J.survoler(null); if (c) { pulse(h, 0.5, 25); P.placer(J.G.e, J.vueDe()); J.agir(c); return; } P.placer(J.G.e, J.vueDe()); Sons.poum(); continue; } N.position.set(p.x, p.y - 0.030, p.z); N.rotation.x = 0; let m = Math.min(0.055, Math.hypot(h.tient.d.x - p.x, h.tient.d.z - p.z)), b = null; for (const o of L) if (o.c) { const d = Math.hypot(o.v.x - p.x, o.v.z - p.z) + Math.max(0, Math.abs(p.y - 0.03 - o.v.y) - 0.05); if (d < m) { m = d; b = o; } } survol = b || survol; if (b !== h.tient.b) { h.tient.b = b; if (b) pulse(h, 0.25, 12); } continue; }
      let pris = null; // le nain à portée de main passe avant tout le reste
      if (etat === 'jeu') { if (libre) for (const { id, v } of J.prenables()) { const d = V3.Distance(monde(v), h.bout); if (d < 0.055 && (!pris || d < pris.d)) pris = { o: { id, v }, d }; } }
      if (!h.ray0 && !pris) continue; let t = 0.35, f = null; { const v = !pris && viser(h, panneau.m, panneau.w, panneau.h); if (v) { t = v.t; const X = v.x * panneau.pw, Y = v.y * panneau.ph, i = panneau.zones.findIndex(z => X > z[0] && X < z[0] + z[2] && Y > z[1] && Y < z[1] + z[3]); if (i >= 0) { h.hot = i; f = panneau.zones[i][4]; } } if (h.hot !== avant) { change = true; if (h.hot !== null) pulse(h, 0.12, 8); }
        if (!v && etat === 'jeu') { 
          if (pris) { if (h.trDown && !h.sqDown) f = () => J.prendre(pris.o); h.point.position.copyFrom(monde(pris.o.v)); if (h.sqDown) { if (!(J.choix && J.choix.type === 'nain' && J.choix.id === pris.o.id)) J.choisir({ type: 'nain', id: pris.o.id }); h.tient = { id: pris.o.id, b: null, d: P.nains[pris.o.id].position.clone() }; pulse(h, 0.45, 18); continue; } }
          else { let c = null; for (const q of main) if (q.m.isVisible) { const w = viser(h, q.m, 0.078, 0.1107); if (w && (!c || w.t < c.t)) c = { q, t: w.t }; }
            if (c) { t = c.t; c.q.chaud = true; if (libre) f = () => { const b = c.q.b; if (b.classList.contains('prise') && J.coup && !J.apercu) J.agir(J.coup); else b.click(); }; }
            else if (libre) { let m = 1, b = null; for (const o of L) { const w = monde(o.v), q = w.subtract(h.ro), l = V3.Dot(q, h.rd), e = Math.sqrt(Math.max(0, q.lengthSquared() - l * l)) / (0.016 + 0.020 * l); if (l > 0.02 && e < m) { m = e; b = o; t = l; } } if (b) { survol = b; f = () => J.prendre(b); } } } }
      } if (!h.point.isVisible || t < 3) rayon(h, t); if (f && h.trDown) { pulse(h, 0.35, 14); f(); signature = ''; if (J.occupe) return; } }
    J.survoler(survol && survol.c ? survol : null); const s = survol && survol.c; if (s !== jouer.s) { jouer.s = s; if (s) hands.forEach(h => pulse(h, 0.08, 6)); } if (change) signature = ''; }

  /* ---------- bulles et carte montrée ---------- */
  let dit = '', montre = ''; function majBulles() { const s = $('dit').textContent, q = J.qui; if (s !== dit) { dit = s; bulle.m.isVisible = !!s; if (s) { const g = bulle.g, L = couper(g, s, 62, 820, TITRE), h = L.length * 72 + 56, w = Math.max(...L.map(l => g.measureText(l).width)) + 96, x = (960 - w) / 2, y = 320 - h; g.clearRect(0, 0, 960, 360); rr(g, x, y, w, h, 40); g.fillStyle = '#f8ecd2'; g.fill(); if (q >= 0) { g.beginPath(); g.moveTo(448, 318); g.lineTo(512, 318); g.lineTo(480, 356); g.fill(); } L.forEach((l, i) => ecrire(g, l, 480, y + 66 + i * 72, 62, '#2a1709', 'center', TITRE)); bulle.t.update(); } } if (s) { const p = q >= 0 ? P.nains[q].position : V(0, 0.36, 0.1); bulle.m.position.set(p.x * k, 0.030 * k + p.y * k + (q >= 0 ? 0.062 * k + 0.050 : 0.05), p.z * k); }
    const c = $('montre').hidden || !J.G ? '' : J.carte; if (c !== montre) { montre = c; grande.m.isVisible = !!c; if (c) { grande.m.material.emissiveTexture = carteTex(c); grande.m.material.opacityTexture = carteTex(c); } } }

  /* ---------- menu du casque ---------- */
  const casque = MenuCasque({ scene, mains: () => hands, tete: () => xr.baseExperience.camera, pulse, tic: () => Sons.clic(), quitter: () => xr.baseExperience.exitXRAsync(), panneau: [], theme: { fond: C.fond, fond2: C.fond2, texte: C.texte, doux: C.doux, filet: C.filet, fort: C.fort, surFort: C.surFort, rayon: '#ffd257', police: FONT, affiche: TITRE, rond: 18 },
    pret: () => on && attendre <= 0, enJeu: () => false, pause: () => { }, occupee: h => prise?.h === h || !!h.tient || !!h.drag, ou: p => V3.TransformCoordinatesToRef(V(-0.31 * k - 0.13, 0.11, -0.40 * k), T.computeWorldMatrix(true), p), perte: () => '',
    menu: () => { const vif = J.G && $('menu').hidden; return { titre: vif ? 'Pause' : 'Menu', fort: { t: vif ? 'Reprendre' : 'Fermer', f: () => { } }, infos: J.G?.mode === 'ligne' ? 'En ligne' : vif ? `Contre ${nomsBots(J.G.mode)}. La partie est gardée si tu quittes.` : '', liste: [vif && J.G.mode === 'ligne' && !$('micro').hidden && { t: $('micro').textContent, f: () => $('micro').click() }, vif && J.G.mode !== 'ligne' && { t: 'Recommencer', sur: { t: 'Recommencer ?', x: 'La partie en cours sera perdue.', oui: 'Oui, recommencer' }, f: () => J.lancer(J.G.mode) }, vif && { t: 'Changer d’adversaire', f: () => $('quitter').click() }, { t: 'Règles du jeu', f: () => { if (etat === 'jeu') page = 'regles'; } }, { t: 'Déplacer le jeu', f: () => mettre('placement') }, { t: Sons.actif ? 'Couper le son' : 'Remettre le son', f: () => { Sons.bascule(); return true; } }] }; } });

  /* ---------- boucle ---------- */
  scene.onBeforeRenderObservable.add(() => { if (!on) return; const now = performance.now(), dt = clamp((now - dernier) / 1000, 0.001, 0.1); dernier = now; const sm = xr.baseExperience.sessionManager; if (!sm.currentFrame || sm.session.visibilityState === 'hidden') return; casque.avant(); lireMains(sm.currentFrame, sm.referenceSpace);
    if (attendre > 0) { if (xr.baseExperience.camera.position.y > 0.3 && --attendre === 0) { devant(); hud.setEnabled(true); P.racine.setEnabled(true); mettre('placement'); } return; } if (attendre < 0 && ++attendre === 0) P.ombres(J.occupe);
    for (const h of hands) h.ray.isVisible = h.point.isVisible = false; casque.image(); hud.setEnabled(!casque.ouvert); if (casque.ouvert) { if (prise) rangerDe(); return; }
    if (FINALE.on && FINALE.t > 0.6 && hands.some(h => h.ok && (h.aDown || h.trDown))) FINALE.passer();
    afficherPiles(); if (!saisirDe(dt)) jouer(dt); if (etat === 'placement') { placer(dt); T.computeWorldMatrix(true); eclairer(); if (hands.some(h => h.ok && h.aDown)) pose(); } majCartes(dt); majBulles();
    vu = contenu(); const s = [etat, page, vu.titre, vu.texte, vu.de, J.G && J.G.e.j, J.G && J.G.e.m.map((_,j) => arrivees(J.G.e,j)).join('-'), vu.boutons.map(b => b.t + (b.on ? 1 : 0)), hands.map(h => h.hot)].join('|'); if (s !== signature) { signature = s; dessiner(); } });

  async function entrer() { $('erreur').textContent = ''; try {
    if (!xr) { xr = await B.WebXRDefaultExperience.CreateAsync(scene, { disableDefaultUI: true, disableTeleportation: true, disablePointerSelection: true, disableNearInteraction: true, disableHandTracking: true, ignoreNativeCameraTransformation: true, inputOptions: { doNotLoadControllerMeshes: true, disableOnlineControllerRepository: true }, optionalFeatures: false });
      xr.baseExperience.onStateChangedObservable.add(s => { if (s === B.WebXRState.IN_XR) { on = true; dernier = performance.now(); scene.clearColor = new B.Color4(0, 0, 0, 0); P.racine.parent = T; P.table.setEnabled(false); P.figer(false); disposer(); P.racine.setEnabled(false); hud.setEnabled(false); signature = dit = montre = ''; etat = 'attente'; attendre = 3; const ses = xr.baseExperience.sessionManager.session, fr = ses.supportedFrameRates; if (fr && ses.updateTargetFrameRate) ses.updateTargetFrameRate(Array.from(fr).includes(72) ? 72 : Math.max(...fr)).catch(() => { }); const l = ses.renderState && ses.renderState.baseLayer; if (l && 'fixedFoveation' in l) l.fixedFoveation = 0.6; J.entre(); }
        else if (s === B.WebXRState.NOT_IN_XR && on) { on = false; dernierTour = prise = jet = null; casque.ranger(); for (const h of hands) { lacher(h); h.ray.isVisible = h.point.isVisible = false; } hud.setEnabled(false); if (meuble) meuble.setEnabled(false); P.figer(false); P.racine.parent = null; P.racine.scaling.setAll(1); P.racine.position.setAll(0); P.racine.setEnabled(true); T.position.setAll(0); T.rotation.y = 0; eclairer(); P.table.setEnabled(true); P.figer(true); scene.clearColor = B.Color4.FromHexString('#120c08ff'); scene.activeCamera = J.cam; J.sort(); } }); }
    await xr.baseExperience.enterXRAsync('immersive-ar', 'local-floor', undefined, { optionalFeatures: ['hand-tracking'] }); } catch (e) { $('erreur').textContent = 'L’AR n’a pas pu démarrer : ' + (e && e.message || e); } }
  /* le dé et la pièce, posés à côté du plateau */
  // Le dé se manipule en mètres dans le repère de la table, quelle que soit la taille du plateau.
  const placeDe = () => V(-.31 * k - .085, .02025, -.36);
  let prise = null, jet = null, dernierTour = null;
  const disponible = () => etat === 'jeu' && J.G && !J.occupe && !J.bot() && $('menu').hidden &&
    !$('lancer').hidden;
  function rangerDe() {
    prise = jet = null;
    P.de.parent = T; P.de.scaling.setAll(1.35); P.de.position.copyFrom(placeDe());
    P.de.rotationQuaternion = Q4.Identity(); P.de.setEnabled(true);
  }
  function saisirDe(dt) {
    if (!disponible()) {
      if (prise) rangerDe();
      dernierTour = null;
      return false;
    }
    const d = P.de;
    if (dernierTour !== J.G.e) { rangerDe(); dernierTour = J.G.e; }
    const locale = h => V3.TransformCoordinates(h.bout, B.Matrix.Invert(T.computeWorldMatrix(true)));
    if (!prise) {
      const h = hands.find(h => h.ok && h.sqDown && !h.tient && V3.Distance(locale(h), d.position) < .064);
      if (!h) return false;
      prise = { h, v: V(0,0,0), p: locale(h), haut: 0 };
      pulse(h,.35,18);
    }
    const { h, v, p } = prise;
    if (!h.ok) { rangerDe(); return true; }
    const a = locale(h);
    a.y = Math.max(a.y, .02025);
    v.addInPlace(a.subtract(p).scale(1 / Math.max(dt,.008)).subtract(v).scale(1 - Math.exp(-dt * 24)));
    prise.haut = Math.max(prise.haut, a.y);
    d.position.copyFrom(a); p.copyFrom(a);
    if (!h.sq) {
      if (prise.haut < .045 && v.length() < .18) { rangerDe(); return true; }
      jet = { depart: a, v }; prise = null; pulse(h,.55,28);
      $('lancer').click();
    }
    return true;
  }
  // Trajectoire intégrée à 120 Hz. Le geste donne la vitesse et la rotation.
  // La valeur du dé reste tirée par les règles, donc par l'hôte en ligne.
  function lancerPhysique() {
    const repos = placeDe(), depart = jet?.depart || repos.add(V(0,.19,-.09));
    const v = jet?.v.clone() || V(.12,.15,1.05); jet = null;
    if (v.length() > 2.8) v.normalize().scaleInPlace(2.8);
    const p = depart.clone(), chemin = [p.clone()], chocs = [];
    const axe = V(v.z + .3, v.y * .45, -.25 - v.x).normalize(), vitesse = 12 + 8*v.length();
    const bord = (q, min, max) => {
      if (p[q] >= min && p[q] <= max) return;
      p[q] = clamp(p[q], min, max);
      if ((p[q] === min) === (v[q] < 0)) v[q] *= -.52;
    };
    for (let i=1; i<=240; i++) {
      v.y -= 9.81 / 120;
      p.addInPlace(v.scale(1/120));
      if (p.y <= repos.y) {
        p.y = repos.y;
        if (v.y < -.32) chocs.push(i);
        v.y = v.y < -.32 ? -v.y*.39 : 0;
        v.x *= .75; v.z *= .75;
      }
      bord('x', -.425, -.31*k-.029); bord('z', -.49, -.035);
      chemin.push(p.clone());
      if (p.y === repos.y && v.length() < .025) break;
    }
    return { chemin, chocs, axe, vitesse };
  }

  // Deux piles à droite, sur la table. Le dos de la pioche indique le nombre restant.
  const piles = ['Pioche','Défausse'].map(nom => {
    const corps = B.MeshBuilder.CreateBox(nom, {width:.077,depth:.11,height:1}, scene);
    corps.material = lum(nom, '#cfb588'); corps.parent = hud; corps.isPickable = false;
    const face = surface(nom + '-dessus',.078,.111,320,456);
    face.m.rotation.x = Math.PI/2;
    return {corps, face, nom};
  });
  function afficherPiles() {
    const e = J.G?.e, visible = !!e && etat === 'jeu' && $('menu').hidden;
    piles.forEach(({corps, face, nom},i) => {
      corps.isVisible = face.m.isVisible = visible;
      if (!visible) return;
      const n = i ? e.d.length : e.p[Math.max(0,J.vueDe())].length;
      const haut = Math.min(.025, .002 + n*.00072), x = .31*k+.064, z = -.405 + i*.13;
      corps.scaling.y = haut; corps.position.set(x, haut/2, z);
      face.m.position.set(x, haut+.0005, z);
      const carte = i && n ? e.d[n-1] : null;
      if (face.cle === (carte || n)) return;
      face.cle = carte || n;
      if (carte) {
        face.m.material.emissiveTexture = face.m.material.opacityTexture = carteTex(carte);
        return;
      }
      face.m.material.emissiveTexture = face.m.material.opacityTexture = face.t;
      const g = face.g;
      g.fillStyle = '#42291c'; g.fillRect(0,0,320,456);
      g.strokeStyle = g.fillStyle = '#efcb80'; g.lineWidth = 6;
      g.strokeRect(14,14,292,428); g.strokeRect(25,25,270,406);
      g.textAlign = 'center'; g.font = '600 43px Jost, sans-serif'; g.fillText(nom,160,169,245);
      g.font = 'bold 100px Jost, sans-serif'; g.fillText(n || '–',160,310); face.t.update();
    });
  }

  return { entrer, T, placeDe, lancerPhysique, get on() { return on; }, get k() { return k; }, get etat() { return etat; }, hands, panneau, main, casque, pose, get vu() { return vu; } };
}
