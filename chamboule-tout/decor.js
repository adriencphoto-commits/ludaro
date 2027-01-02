/* ============================================================
   decor.js — La fête foraine : lumière, baraque, rideau, lampions,
   et autour, à l'écran seulement, la nuit, la grande roue et les tentes.
   En AR il ne reste que la baraque, posée dans la vraie pièce.

   Tout est calculé, aucun fichier à charger. Chaque allée a son heure et
   son rideau (AMBIANCES).

   Dépend de : CONFIG. Appelé par game.js, qui fournit la scène.
   ============================================================ */
const AMBIANCES = [
  { rideau: '#c98a2e', etoiles: false, ciel: ['#1c2a52', '#6d4a68', '#e0935a'], brume: '#5b4257', lampe: '#ffd9a0', jour: 0.62 },   // le soir tombe
  { rideau: '#2c7f93', etoiles: false, ciel: ['#0b1638', '#1d3565', '#4d6a9a'], brume: '#22375f', lampe: '#ffe2b8', jour: 0.5 },    // la nuit bleue
  { rideau: '#5a3a86', etoiles: true, ciel: ['#090a20', '#1c1740', '#4a2c63'], brume: '#241b42', lampe: '#ffd0b0', jour: 0.44 },    // minuit
];

/* Reflets : un intérieur de baraque, rampes de lampes au-dessus, nuit autour.
   Calculé ici, pour que le métal brille pareil partout, même sans réseau. */
function creerReflets(scene) {
  const S = 64, faces = [], borne = x => Math.max(0, Math.min(1, x)), pas = (a, b, x) => { x = borne((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const dirs = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
  for (const f of dirs) {
    const d = new Uint8Array(S * S * 4);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      let [x, y, z] = f((i + 0.5) / S * 2 - 1, (j + 0.5) / S * 2 - 1);
      const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      const k = y > 0 ? 0.30 + 0.16 * y : 0.27 + 0.12 * y;
      let r = k * 1.04, g = k * 0.97, b = k * 0.92;
      const add = (a, R, G, B) => { r += (R - r) * a; g += (G - g) * a; b += (B - b) * a; };
      if (y > 0.15) for (const q of [-0.7, 0.1, 0.9]) add(pas(0.16, 0.07, Math.abs(z / y - q)) * pas(1.9, 1.5, Math.abs(x / y)), 1, 0.9, 0.72);
      if (z > 0) add(pas(1, 0.4, Math.max(Math.abs(x / z) / 0.9, Math.abs(y / z - 0.3) / 0.6)) * 0.5, 0.8, 0.78, 0.82);
      const o = (j * S + i) * 4; d[o] = 255 * borne(r); d[o + 1] = 255 * borne(g); d[o + 2] = 255 * borne(b); d[o + 3] = 255;
    }
    faces.push(d);
  }
  const K = BABYLON.Constants, t = new BABYLON.RawCubeTexture(scene, faces, S, K.TEXTUREFORMAT_RGBA, K.TEXTURETYPE_UNSIGNED_BYTE, true, false, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
  t.gammaSpace = true;
  t.sphericalPolynomial = BABYLON.CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({
    size: S, right: faces[0], left: faces[1], up: faces[2], down: faces[3], front: faces[4], back: faces[5],
    format: K.TEXTUREFORMAT_RGBA, type: K.TEXTURETYPE_UNSIGNED_BYTE, gammaSpace: true });
  scene.environmentTexture = t;
  scene.environmentIntensity = 1.15;
}

/* o : { scene, stand, boite, matBois, matBoisClair, shadow, glow, env } ; `env`
   reçoit ce qu'il faut cacher en AR. Rend { ambiance, animer, feter }. */
function creerDecor(o) {
  const B = BABYLON, { scene, stand, env } = o, V = (x, y, z) => new B.Vector3(x, y, z), C = h => B.Color3.FromHexString(h);
  const L = CONFIG.STAND_L, P = CONFIG.STAND_P, H = CONFIG.STAND_H;
  const dessin = (nom, l, h, f) => { const t = new B.DynamicTexture(nom, { width: l, height: h }, scene, true); f(t.getContext(), l, h); t.update(); return t; };
  const mat = (nom, hex, rugueux, metal) => { const m = new B.PBRMaterial(nom, scene); m.albedoColor = C(hex).toLinearSpace(); m.roughness = rugueux; m.metallic = metal || 0; return m; };
  const lueur = (nom, hex) => { const m = new B.StandardMaterial(nom, scene); m.emissiveColor = C(hex); m.disableLighting = true; return m; };
  const or = mat('laiton', '#d8a945', 0.28, 0.9);

  /* ---------- la toile du toit et son lambrequin ---------- */
  const toile = new B.PBRMaterial('toile', scene);
  toile.albedoTexture = dessin('dtToile', 1024, 128, (c, l, h) => {
    for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#f0e8d4' : '#2f7a53'; c.fillRect(i * l / 16, 0, l / 16 + 1, h); }
    for (let i = 0; i < 2600; i++) { c.fillStyle = i % 2 ? 'rgba(0,0,0,.035)' : 'rgba(255,255,255,.04)'; c.fillRect(Math.random() * l, Math.random() * h, 3, 1); }
  });
  toile.metallic = 0; toile.roughness = 0.85; toile.backFaceCulling = false; toile.twoSidedLighting = true;
  const X = L / 2 + 0.2, AV = P / 2 + 0.22, AR = -P / 2 - 0.34, YAV = H + 1.1, YAR = H + 1.42;
  const ruban = (nom, chemins, m, uvs) => { const r = B.MeshBuilder.CreateRibbon(nom, { pathArray: chemins, sideOrientation: B.Mesh.DOUBLESIDE, uvs }, scene); r.material = m; r.parent = stand; return r; };
  const N = 96, ligne = (y, z) => Array.from({ length: N + 1 }, (_, i) => V(-X + 2 * X * i / N, y, z));
  const uv = (v0, v1) => [v0, v1].flatMap(v => Array.from({ length: N + 1 }, (_, i) => new B.Vector2(i / N, v)));
  const toit = ruban('toit', [ligne(YAR, AR), ligne(YAV, AV)], toile, uv(0, 1));
  o.shadow.addShadowCaster(toit);
  // le bas du lambrequin est festonné, une feston par bande de couleur
  const bas = ligne(0, AV + 0.004); bas.forEach((p, i) => { p.y = YAV - 0.075 - 0.06 * Math.sqrt(Math.abs(Math.sin(Math.PI * 16 * i / N))); });
  ruban('lambrequin', [ligne(YAV + 0.01, AV + 0.004), bas], toile, uv(0, 1));
  const ourlet = B.MeshBuilder.CreateTube('ourlet', { path: bas.map(p => p.add(V(0, 0, 0.003))), radius: 0.0045, tessellation: 6 }, scene); ourlet.material = or; ourlet.parent = stand;
  for (const s of [-1, 1]) {   // montants avant, tournés
    const m = B.MeshBuilder.CreateLathe('montant', { shape: [[0.03, 0], [0.03, 0.08], [0.019, 0.11], [0.019, 0.5], [0.028, 0.54], [0.028, 0.58], [0.019, 0.62], [0.019, 1.96], [0.03, 2.0], [0, YAV]].map(q => V(q[0], q[1], 0)), tessellation: 16 }, scene);
    m.material = o.matBois; m.parent = stand; m.position.set(s * (X - 0.03), 0, AV - 0.04);
    const g = B.MeshBuilder.CreateSphere('pommeau', { diameter: 0.07, segments: 12 }, scene); g.material = or; g.parent = stand; g.position.set(s * X, YAV + 0.03, AV);
  }

  /* ---------- l'enseigne, devant le toit ---------- */
  const ens = B.MeshBuilder.CreateBox('enseigne', { width: 1.16, height: 0.2, depth: 0.03 }, scene);
  ens.material = o.matBois; ens.parent = stand; ens.position.set(0, YAV + 0.14, AV + 0.01);
  const panneau = B.MeshBuilder.CreatePlane('enseigneTexte', { width: 1.12, height: 0.16 }, scene);
  panneau.parent = stand; panneau.rotation.y = Math.PI; panneau.position.set(0, YAV + 0.14, AV + 0.027);
  const dtE = new B.DynamicTexture('dtEnseigne', { width: 1120, height: 160 }, scene, true), mE = new B.StandardMaterial('matEnseigne', scene);
  const peindre = () => {
    const c = dtE.getContext(), t = (LANGUE==="en"?"Tin Can Knockdown":LANGUE==="es"?"Derriba latas":LANGUE==="eo"?"Faligu la skatolojn":'Chamboule-Tout'); c.fillStyle = '#133a2b'; c.fillRect(0, 0, 1120, 160); c.strokeStyle = '#f2c75c'; c.lineWidth = 5; c.strokeRect(10, 10, 1100, 140);
    let px = 108; do { px -= 4; c.font = '400 ' + px + 'px "Abril Fatface", Didot, Georgia, serif'; } while (c.measureText(t).width > 1020);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f4ecd8'; c.fillText(t, 560, 84); dtE.update();
  };
  peindre(); if (document.fonts) document.fonts.load('400 90px "Abril Fatface"').then(peindre, () => {});
  mE.emissiveTexture = dtE; mE.disableLighting = true; panneau.material = mE; o.glow.addExcludedMesh(panneau);

  /* ---------- les ampoules : deux jeux, allumés à tour de rôle ---------- */
  const amp = [lueur('ampouleA', '#ffe2a6'), lueur('ampouleB', '#ffe2a6')], clair = C('#ffe2a6'), eteint = C('#7a5a2c');
  const souches = amp.map((m, i) => { const s = B.MeshBuilder.CreateSphere('ampoule' + i, { diameter: 0.034, segments: 8 }, scene); s.material = m; s.parent = stand; return s; });
  const nA = 20, places = [];
  for (let i = 0; i <= nA; i++) places.push(V(-X + 2 * X * i / nA, YAV + 0.012, AV + 0.022));
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) places.push(V(s * (L / 2 + 0.09), H + 0.1 + i * 0.11, -P / 2 - 0.1));
  for (const pair of [0, 1]) { const m = places.filter((_, i) => i % 2 === pair).flatMap(p => [...B.Matrix.Translation(p.x, p.y, p.z).asArray()]); souches[pair].thinInstanceSetBuffer('matrix', new Float32Array(m), 16, true); }

  /* ---------- le rideau du fond : il arrête les balles et les canettes ---------- */
  const mR = new B.PBRMaterial('rideau', scene); mR.metallic = 0; mR.roughness = 0.9; mR.backFaceCulling = false; mR.twoSidedLighting = true;
  const Z = -P / 2 - 0.42, LR = L + 0.1, plis = 13, NR = 120, haut = [], basR = [];
  for (let i = 0; i <= NR; i++) { const x = -LR / 2 + LR * i / NR, f = Math.sin(i / NR * plis * 2 * Math.PI); haut.push(V(x, H + 1.3, Z + f * 0.008)); basR.push(V(x, 0.04, Z + f * 0.028)); }
  const rid = B.MeshBuilder.CreateRibbon('rideau', { pathArray: [haut, basR], sideOrientation: B.Mesh.DOUBLESIDE }, scene); rid.parent = stand; rid.material = mR; rid.receiveShadows = true;
  const etoffe = etoiles => dessin('dtRideau', 1024, 1024, (c, l, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, l, h);
    for (let x = 0; x < l; x++) { const k = Math.sin(x / l * plis * 2 * Math.PI); c.fillStyle = k > 0 ? `rgba(255,255,255,${k * 0.1})` : `rgba(0,0,0,${-k * 0.34})`; c.fillRect(x, 0, 1, h); }
    if (etoiles) for (let i = 0; i < 60; i++) { const x = (i * 377 + 90) % l, y = (i * 233 + 60) % h, r = 7 + i % 3 * 4; c.fillStyle = '#ffe9a8'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * 0.42 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.25, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); c.fillStyle = g; c.fillRect(0, 0, l, h);
  });
  const etoffes = [etoffe(false), etoffe(true)];
  const mur = o.boite('murRideau', L + 0.2, H + 1.3, 0.03, o.matBois, true); mur.position.set(0, (H + 1.3) / 2, Z - 0.05); mur.isVisible = false;

  /* ---------- la planche des lots ---------- */
  const planche = o.boite('plancheLots', L + 0.12, 0.022, 0.17, o.matBoisClair, true); planche.position.set(0, H + 0.86, -P / 2 - 0.26);
  const garde = o.boite('gardeLots', L + 0.1, 0.2, 0.15, o.matBois, true); garde.position.set(0, H + 0.97, -P / 2 - 0.26); garde.isVisible = false;

  /* ---------- autour : la fête, à l'écran ---------- */
  const loin = new B.TransformNode('fete', scene), dehors = m => { m.parent = loin; m.applyFog = false; m.isPickable = false; return m; }; env.push(loin);
  const ciel = dehors(B.MeshBuilder.CreateSphere('ciel', { diameter: 70, segments: 24, sideOrientation: B.Mesh.BACKSIDE }, scene)), mC = new B.StandardMaterial('ciel', scene); mC.disableLighting = true; ciel.material = mC; o.glow.addExcludedMesh(ciel);
  const ciels = AMBIANCES.map((a, n) => dessin('dtCiel' + n, 1024, 512, (c, l, h) => {
    // la sphère de Babylon a son pôle haut en haut de l'image
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a.ciel[0]); g.addColorStop(0.3, a.ciel[1]); g.addColorStop(0.49, a.ciel[2]); g.addColorStop(0.53, a.brume); g.addColorStop(1, a.brume); c.fillStyle = g; c.fillRect(0, 0, l, h);
    for (let i = 0; i < 120 + n * 160; i++) { const y = Math.random() ** 1.3 * h * 0.44, r = Math.random() * 1.1 + 0.3; c.fillStyle = `rgba(255,246,225,${(1 - y / h * 2) * (0.35 + n * 0.25) * Math.random()})`; c.beginPath(); c.arc(Math.random() * l, y, r, 0, 7); c.fill(); }
  }));
  const plat = (nom, hex) => { const m = new B.StandardMaterial(nom, scene); m.emissiveColor = C(hex); m.disableLighting = true; return m; };

  const fusion = (L, m) => { const f = B.Mesh.MergeMeshes(L, true, true); f.material = m; return dehors(f); };
  // tentes rayées, éclairées de l'intérieur
  const mT = new B.StandardMaterial('tentes', scene); mT.disableLighting = true; mT.backFaceCulling = false;
  mT.emissiveTexture = dessin('dtTente', 512, 256, (c, l, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#d9b583' : '#8c3f3a'; c.fillRect(i * l / 16, 0, l / 16 + 1, h); } const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(12,10,34,.72)'); g.addColorStop(1, 'rgba(12,10,34,.18)'); c.fillStyle = g; c.fillRect(0, 0, l, h); });
  const tentes = [];
  for (const [x, z, r, h] of [[5.6, -11, 1.5, 1.7], [-4.3, -12.5, 1.3, 1.5], [9.8, -13, 2, 2.1], [-10.6, -12.5, 1.7, 1.9], [2.6, -16, 1.7, 1.9]]) {
    const mu = B.MeshBuilder.CreateCylinder('t', { height: h, diameter: r * 2, tessellation: 32, cap: B.Mesh.NO_CAP }, scene); mu.position.set(x, h / 2, z);
    const co = B.MeshBuilder.CreateCylinder('t', { height: r * 0.95, diameterTop: 0.05, diameterBottom: r * 2.3, tessellation: 32, cap: B.Mesh.NO_CAP }, scene); co.position.set(x, h + r * 0.47, z); tentes.push(mu, co);
  }
  fusion(tentes, mT);
  // la grande roue, avec ses nacelles et ses lampes
  const roue = new B.TransformNode('roue', scene); roue.parent = loin; roue.position.set(-7.2, 6.3, -19);
  const R = 5.2, acier = plat('acier', '#51486b'), barres = [];
  for (const r of [R, R * 0.72]) { const t = B.MeshBuilder.CreateTorus('a', { diameter: r * 2, thickness: 0.09, tessellation: 64 }, scene); t.rotation.x = Math.PI / 2; t.bakeCurrentTransformIntoVertices(); barres.push(t); }
  const feux = [], couleurs = ['#ffd27a', '#ff8fa8', '#8ff0c2'], lampes = couleurs.map((h, i) => { const s = dehors(B.MeshBuilder.CreateSphere('feu' + i, { diameter: 0.2, segments: 6 }, scene)); s.material = plat('feu' + i, h); s.parent = roue; feux.push([]); return s; });
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, c = B.MeshBuilder.CreateCylinder('a', { height: R, diameter: 0.05, tessellation: 5 }, scene); c.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0); c.rotation.z = a - Math.PI / 2; c.bakeCurrentTransformIntoVertices(); barres.push(c);
    for (let k = 1; k <= 5; k++) feux[i % 3].push(...B.Matrix.Translation(Math.cos(a) * R * k / 5, Math.sin(a) * R * k / 5, 0.1).asArray()); feux[(i + 1) % 3].push(...B.Matrix.Translation(Math.cos(a + Math.PI / 16) * R, Math.sin(a + Math.PI / 16) * R, 0.1).asArray());
  }
  fusion(barres, acier).parent = roue; lampes.forEach((s, i) => s.thinInstanceSetBuffer('matrix', new Float32Array(feux[i]), 16, true));
  const nacelle = dehors(B.MeshBuilder.CreateCylinder('nacelle', { height: 0.6, diameterTop: 0.85, diameterBottom: 0.55, tessellation: 10 }, scene)); nacelle.material = plat('nacelle', '#b8674f'); const nac = new Float32Array(8 * 16);
  const poserNacelles = () => { for (let i = 0; i < 8; i++) { const a = roue.rotation.z + i * Math.PI / 4; B.Matrix.Translation(roue.position.x + Math.cos(a) * R, roue.position.y + Math.sin(a) * R - 0.5, roue.position.z + 0.3).copyToArray(nac, i * 16); } nacelle.thinInstanceSetBuffer('matrix', nac, 16, false); };
  poserNacelles(); nacelle.alwaysSelectAsActiveMesh = true;
  const pieds = [-1, 1].map(s => { const c = B.MeshBuilder.CreateCylinder('a', { height: 7, diameter: 0.16, tessellation: 6 }, scene); c.position.set(-7.2 + s * 1.5, 3.1, -19); c.rotation.z = s * 0.44; c.bakeCurrentTransformIntoVertices(); return c; }); fusion(pieds, acier);
  // guirlandes de lampions, tendues d'un mât à l'autre
  const boules = [], fils = [];
  for (const [a, b, creux, n] of [[V(-7, 3.6, -6.5), V(-1.1, 2.9, -4.4), 0.6, 15], [V(1.1, 2.9, -4.4), V(7, 3.6, -6.5), 0.6, 15], [V(-7, 3.9, -3.2), V(7, 3.9, -3.2), 1.05, 30]]) {
    const ch = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = B.Vector3.Lerp(a, b, t); p.y -= creux * 4 * t * (1 - t); return p; });
    fils.push(B.MeshBuilder.CreateTube('fil', { path: ch, radius: 0.008, tessellation: 4 }, scene)); ch.slice(1, -1).forEach(p => boules.push(...B.Matrix.Translation(p.x, p.y - 0.05, p.z).asArray()));
  }
  fusion(fils, plat('fil', '#1a1526')); const lampion = dehors(B.MeshBuilder.CreateSphere('lampion', { diameter: 0.075, segments: 8 }, scene)); lampion.material = plat('lampion', '#ffc873'); lampion.thinInstanceSetBuffer('matrix', new Float32Array(boules), 16, true);

  let t = 0, fete = 0, rang = 0;
  return {
    planche: { y: H + 0.871, z: -P / 2 - 0.25 },
    ambiance(n) {
      const a = AMBIANCES[n] || AMBIANCES[0];
      mR.albedoColor = C(a.rideau).toLinearSpace(); mR.albedoTexture = etoffes[+a.etoiles]; mC.emissiveTexture = ciels[AMBIANCES.indexOf(a)]; scene.fogColor = C(a.brume);
      return a;
    },
    feter(s) { fete = s; },                       // les ampoules s'emballent
    animer(dt) {
      t += dt * (fete > 0 ? 7 : 1); fete = Math.max(0, fete - dt);
      const n = Math.floor(t / 0.7) % 2; if (n !== rang) { rang = n; amp[n].emissiveColor.copyFrom(clair); amp[1 - n].emissiveColor.copyFrom(eteint); }
      if (loin.isEnabled()) { roue.rotation.z += dt * 0.07; poserNacelles(); }
    },
  };
}
