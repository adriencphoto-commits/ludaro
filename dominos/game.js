/* =====================================================================
   DOMINOS  (v0.4), Ludaro Lab
   Structure séparée : config.js, levels.js, game.js.
   - Placement libre de dominos pour compléter une chaîne (souris, doigt ou main)
   - 16 niveaux en 4 mondes (levels.js), trois étoiles par niveau : réussir,
     garder des dominos, tout faire tomber
   - Le domino à poser s'oriente seul dans la suite de la chaîne, les flèches
     le tournent si on veut autre chose
   - Chaîne vivante : la caméra d'écran suit le front de chute, le clac monte
     dans les aigus à l'approche de l'arrivée, confettis sur le rouge
   - En casque, fantôme vert/rouge sous le domino tenu avant de le lâcher
   - Physique Havok 240 Hz, dominos posés en startAsleep à hauteur exacte
   - Pose refusée à cheval sur un bord de marche (le domino tombait seul)
   - En XR : recentrage automatique de la scène face au joueur (entrée
     en session et recentrage système), interface = barre partagée
     « action + HUD » (shared/ludaro-xrui.js) ; sur écran, interface DOM
   - Casque : AR seulement (le mode VR a été retiré le 2 janvier 2027)
   - Menus, pause et bandeau communs : shared/ludaro-ecran.js
   ===================================================================== */
'use strict';

const DOM_W = CONFIG.DOM_W;
const DOM_H = CONFIG.DOM_H;
const DOM_T = CONFIG.DOM_T;
const TABLE_L = CONFIG.TABLE_L;
const TABLE_P = CONFIG.TABLE_P;
const TABLE_H = CONFIG.TABLE_H;
const TABLE_Z = CONFIG.TABLE_Z;
const PLATEAU_EP = CONFIG.PLATEAU_EP;

/* Réglages fins (à ajuster ici) */
const ROT_PAS = Math.PI / 12;      // pas de rotation du fantôme (15°)
const VR_GRAB_DIST = 0.10;         // distance de saisie d'un domino en VR
const MARGE_TABLE = 0.05;          // marge de placement au bord du plateau

/* ---------- État ---------- */
const etat = {
  niveau: 0,
  stock: 0,
  dominos: [],          // { mesh, agg, init:{pos,rot}, type, tombe }
  billes: [],           // { mesh, agg, init } (niveau à bille)
  pieces: [],           // { mesh, agg, init, masse } (pont, planches, poids, bascule)
  cloches: [],          // { pivot, corps, agg, tombe }
  tombes: 0,
  etoiles: null,        // résultat du dernier lancer : [réussi, économe, tout tombé]
  phase: 'chargement',  // placement | chaine | arrivee | finiOk | finiEchec
  calmeDepuis: 0,
  enXR: false,
  modeAR: false,
  sonActif: true,
};

/* ---------- Moteur / scène ---------- */
const canvas = document.getElementById('vue');
const engine = new BABYLON.Engine(canvas, true, { stencil: true });
const scene = new BABYLON.Scene(engine);
const FOND = '#16233aff';   // bleu nuit, comme les menus
scene.clearColor = BABYLON.Color4.FromHexString(FOND);

/* alpha = -PI/2 : la caméra est placée derrière la ligne de départ et regarde
   vers l'avant de la table, pour que la scène se lise de gauche à droite
   (départ vert en x négatif à gauche, arrivée rouge en x positif à droite).
   Avec +PI/2 la caméra passait de l'autre côté et le +x (rouge) se retrouvait
   à gauche de l'écran. */
const camera = new BABYLON.ArcRotateCamera('cam',
  -Math.PI / 2, 1.05, 1.7, new BABYLON.Vector3(0, TABLE_H, TABLE_Z), scene);
camera.attachControl(canvas, true);
camera.lowerRadiusLimit = 0.7;
camera.upperRadiusLimit = 3.2;
camera.upperBetaLimit = 1.45;
camera.lowerBetaLimit = 0.25;
camera.wheelDeltaPercentage = 0.012;
camera.panningSensibility = 0;
camera.minZ = 0.05;
/* les flèches servent à pivoter le domino, pas la caméra */
camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');

/* éclairage généreux, pointe dorée (même recette que le labyrinthe) */
const hemi = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0.2, 1, 0.3), scene);
hemi.intensity = 0.75;
hemi.groundColor = BABYLON.Color3.FromHexString('#6a6c7c');
const dir = new BABYLON.DirectionalLight('dir', new BABYLON.Vector3(-0.35, -1, -0.45), scene);
dir.position = new BABYLON.Vector3(1.3, 3.2, 0.6);
dir.intensity = 1.15;
dir.diffuse = BABYLON.Color3.FromHexString('#f2ead9');
const shadow = new BABYLON.ShadowGenerator(2048, dir);
shadow.useBlurExponentialShadowMap = true;
shadow.blurScale = 2;
shadow.darkness = 0.35;

const pipeline = new BABYLON.DefaultRenderingPipeline('drp', true, scene, [camera]);
pipeline.fxaaEnabled = true;
pipeline.imageProcessing.toneMappingEnabled = true;
pipeline.imageProcessing.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
pipeline.imageProcessing.exposure = 1.2;
pipeline.imageProcessing.contrast = 1.05;

/* ---------- Textures procédurales ---------- */
/* bois vivant : base chaude, veines claires ET foncées (recette labyrinthe) */
function texBois(nom, base) {
  const dt = new BABYLON.DynamicTexture(nom, { width: 512, height: 512 }, scene, true);
  const ctx = dt.getContext();
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 45; i++) {
    ctx.strokeStyle = 'rgba(215,170,115,' + (0.04 + Math.random() * 0.08).toFixed(3) + ')';
    ctx.lineWidth = 1 + Math.random() * 2.5;
    ctx.beginPath();
    const yc = Math.random() * 512;
    ctx.moveTo(0, yc);
    ctx.bezierCurveTo(170, yc + (Math.random() - 0.5) * 40, 340, yc + (Math.random() - 0.5) * 40, 512, yc + (Math.random() - 0.5) * 30);
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = 'rgba(38,22,10,' + (0.06 + Math.random() * 0.12).toFixed(3) + ')';
    ctx.lineWidth = 1 + Math.random() * 2.5;
    ctx.beginPath();
    const y = Math.random() * 512;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + (Math.random() - 0.5) * 40, 340, y + (Math.random() - 0.5) * 40, 512, y + (Math.random() - 0.5) * 30);
    ctx.stroke();
  }
  dt.update();
  return dt;
}

/* Domino : sept faces différentes (comme un vrai jeu) et une matière unie pour
   les tranches, dans une seule image de huit cases. */
const VALEURS = [[3, 5], [6, 1], [2, 4], [5, 5], [4, 0], [1, 2], [6, 3]];
const PIPS = {
  0: [], 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
function texDomino(nom, corps, encre) {
  const dt = new BABYLON.DynamicTexture(nom, { width: 2048, height: 512 }, scene, true);
  const ctx = dt.getContext();
  ctx.fillStyle = corps;
  ctx.fillRect(0, 0, 2048, 512);
  /* léger grain sur toute la matière */
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = Math.random() < 0.5
      ? 'rgba(255,255,255,' + (0.05 * Math.random()).toFixed(3) + ')'
      : 'rgba(40,25,10,' + (0.05 * Math.random()).toFixed(3) + ')';
    ctx.fillRect(Math.random() * 2048, Math.random() * 512, 1.5, 1.5);
  }
  VALEURS.forEach((v, k) => {
    const x0 = k * 256;
    ctx.fillStyle = encre;
    ctx.fillRect(x0 + 44, 251, 168, 9);
    v.forEach((n, bas) => {
      for (const [px, py] of PIPS[n]) {
        ctx.beginPath();
        ctx.arc(x0 + 128 + px * 56, (bas ? 378 : 134) + py * 66, 19, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  });
  dt.update();
  dt.anisotropicFilteringLevel = 8;
  return dt;
}

function matDomino(nom, corps, encre) {
  const m = new BABYLON.StandardMaterial(nom, scene);
  m.diffuseTexture = texDomino('t_' + nom, corps, encre);
  m.specularColor = new BABYLON.Color3(0.3, 0.28, 0.25);
  m.specularPower = 70;
  return m;
}

/* Boîte aux arêtes arrondies. `uvFace(u, v)` place l'image des deux grandes
   faces (u et v de 0 à 1), `uvCote` celle des tranches. */
function boiteArrondie(nom, w, h, d, r, uvFace, uvCote) {
  const pos = [], nor = [], uvs = [], ind = [];
  const demi = [w / 2, h / 2, d / 2];
  const coupes = a => {
    const c = demi[a] - r;
    return [-demi[a], -c - r * 0.38, -c, c, c + r * 0.38, demi[a]];
  };
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    for (const sens of [-1, 1]) {
      const base = pos.length / 3, U = coupes(u), W = coupes(v);
      for (const cu of U) for (const cv of W) {
        const p = [0, 0, 0];
        p[a] = sens * demi[a]; p[u] = cu; p[v] = cv;
        const int = p.map((x, i) => Math.max(-(demi[i] - r), Math.min(demi[i] - r, x)));
        const n = p.map((x, i) => x - int[i]);
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        for (let i = 0; i < 3; i++) { nor.push(n[i] / l); pos.push(int[i] + n[i] / l * r); }
        const q = a === 2 ? uvFace(0.5 - sens * p[0] / w, p[1] / h + 0.5)
          : uvCote(p[a === 0 ? 2 : 0] / (a === 0 ? d : w) + 0.5, p[a === 1 ? 2 : 1] / (a === 1 ? d : h) + 0.5);
        uvs.push(q[0], q[1]);
      }
      const n = W.length;
      for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < n - 1; j++) {
        const A = base + i * n + j, B = A + 1, C = A + n, D = C + 1;
        if (sens > 0) ind.push(A, B, C, B, D, C); else ind.push(A, C, B, B, C, D);
      }
    }
  }
  const m = new BABYLON.Mesh(nom, scene), vd = new BABYLON.VertexData();
  vd.positions = pos; vd.normals = nor; vd.uvs = uvs; vd.indices = ind;
  vd.applyToMesh(m);
  return m;
}
const MODELES = VALEURS.map((_, k) => {
  const m = boiteArrondie('modele' + k, DOM_W, DOM_H, DOM_T, 0.0032,
    (u, v) => [(k + 0.02 + u * 0.96) / 8, v], (u, v) => [(7.2 + u * 0.6) / 8, 0.1 + v * 0.8]);
  m.setEnabled(false);
  return m;
});

/* palette : ivoire (déjà posés), menthe (joueur), vert (départ), rouge (arrivée) */
const matDomFixe = matDomino('domFixe', '#f0e6cf', '#2b2f3a');
const matDomJoueur = matDomino('domJoueur', '#7ed6a4', '#12643a');
matDomJoueur.emissiveColor = BABYLON.Color3.FromHexString('#123d26');
const matDomStarter = matDomino('domStarter', '#2f9e57', '#eaf6ee');
const matDomCible = matDomino('domCible', '#d24438', '#f6e9e0');
/* les faces à l'ombre gardent leur couleur */
matDomFixe.emissiveColor = BABYLON.Color3.FromHexString('#2b2822');
matDomCible.emissiveColor = BABYLON.Color3.FromHexString('#4a120d');

const matFantomeOk = new BABYLON.StandardMaterial('fantomeOk', scene);
matFantomeOk.diffuseColor = BABYLON.Color3.FromHexString('#4ade80');
matFantomeOk.emissiveColor = BABYLON.Color3.FromHexString('#1d7a43');
matFantomeOk.alpha = 0.6;
const matFantomeKo = new BABYLON.StandardMaterial('fantomeKo', scene);
matFantomeKo.diffuseColor = BABYLON.Color3.FromHexString('#ff6b6b');
matFantomeKo.emissiveColor = BABYLON.Color3.FromHexString('#8a2a2a');
matFantomeKo.alpha = 0.6;

/* tapis bleu nuit dans un cadre de noyer, marches et rampes en chêne clair */
const matPlateau = new BABYLON.StandardMaterial('plateau', scene);
matPlateau.diffuseTexture = texBois('tPlateau', '#6e4c2c');
matPlateau.specularColor = new BABYLON.Color3(0.12, 0.1, 0.08);
const matTapis = new BABYLON.StandardMaterial('tapis', scene);
{
  const L = 1500, P = 900;   // un millimètre par point
  const dt = new BABYLON.DynamicTexture('tTapis', { width: L, height: P }, scene, true);
  const ctx = dt.getContext();
  ctx.fillStyle = '#2c4a72';
  ctx.fillRect(0, 0, L, P);
  for (let i = 0; i < 26000; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(5,12,28,.07)';
    ctx.fillRect(Math.random() * L, Math.random() * P, 2, 2);
  }
  ctx.strokeStyle = '#d9b35c';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, L - 28, P - 28);
  dt.update();
  dt.anisotropicFilteringLevel = 8;
  matTapis.diffuseTexture = dt;
}
matTapis.specularColor = BABYLON.Color3.Black();
const matMarche = new BABYLON.StandardMaterial('marche', scene);
matMarche.diffuseTexture = texBois('tMarche', '#a87b47');
matMarche.specularColor = new BABYLON.Color3(0.1, 0.08, 0.06);
const matChene = new BABYLON.StandardMaterial('chene', scene);
matChene.diffuseTexture = texBois('tChene', '#c2955c');
matChene.specularColor = new BABYLON.Color3(0.12, 0.1, 0.07);
const matNoyer = new BABYLON.StandardMaterial('noyer', scene);
matNoyer.diffuseColor = BABYLON.Color3.FromHexString('#54371f');
matNoyer.specularColor = new BABYLON.Color3(0.1, 0.08, 0.06);
const matLaiton = new BABYLON.StandardMaterial('laiton', scene);
matLaiton.diffuseColor = BABYLON.Color3.FromHexString('#c99a3c');
matLaiton.specularColor = new BABYLON.Color3(0.95, 0.8, 0.5);
matLaiton.specularPower = 60;
matLaiton.emissiveColor = BABYLON.Color3.FromHexString('#2e2006');
matLaiton.backFaceCulling = false;
/* bille acier poli */
const matBille = new BABYLON.StandardMaterial('bille', scene);
matBille.diffuseColor = BABYLON.Color3.FromHexString('#b9c0c8');
matBille.specularColor = new BABYLON.Color3(0.9, 0.9, 0.95);
matBille.specularPower = 96;
const uni = (nom, hex, brillant) => {
  const m = new BABYLON.StandardMaterial(nom, scene);
  m.diffuseColor = BABYLON.Color3.FromHexString(hex);
  m.specularColor = brillant ? new BABYLON.Color3(0.5, 0.5, 0.5) : new BABYLON.Color3(0.05, 0.05, 0.05);
  m.specularPower = 80;
  return m;
};
const matFaience = uni('faience', '#f4efe4', true);
const matCafe = uni('cafe', '#2a170d', true);
const matPages = uni('pages', '#e9dfc8');
const COUVERTURES = ['#a33b32', '#2f6f63', '#c58a2e'].map((c, i) => uni('couv' + i, c));

/* ---------- Décor : table, sol ---------- */
const decor = [];
const supports = []; // meshes sur lesquels on peut poser un domino (pick)

const plateau = BABYLON.MeshBuilder.CreateBox('plateau',
  { width: TABLE_L, height: PLATEAU_EP, depth: TABLE_P }, scene);
plateau.position.set(0, TABLE_H - PLATEAU_EP / 2, TABLE_Z);
plateau.material = matPlateau;
plateau.receiveShadows = true;
plateau.metadata = { support: true };
supports.push(plateau);
decor.push(plateau);

const cadre = BABYLON.MeshBuilder.CreateBox('cadre',
  { width: TABLE_L + 0.03, height: 0.03, depth: TABLE_P + 0.03 }, scene);
cadre.position.set(0, TABLE_H - PLATEAU_EP - 0.015, TABLE_Z);
cadre.material = matNoyer;
decor.push(cadre);

/* le tapis est une image posée sur le plateau, la physique reste celle du bois */
const tapis = BABYLON.MeshBuilder.CreateGround('tapis', { width: TABLE_L - 0.03, height: TABLE_P - 0.03 }, scene);
tapis.position.set(0, TABLE_H + 0.0008, TABLE_Z);
tapis.material = matTapis;
tapis.receiveShadows = true;
tapis.isPickable = false;
decor.push(tapis);

for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
  const pied = BABYLON.MeshBuilder.CreateCylinder('pied',
    { height: TABLE_H - PLATEAU_EP, diameter: 0.05, tessellation: 14 }, scene);
  pied.material = matNoyer;
  pied.position.set(sx * (TABLE_L / 2 - 0.09), (TABLE_H - PLATEAU_EP) / 2, TABLE_Z + sz * (TABLE_P / 2 - 0.09));
  decor.push(pied);
}

/* sol d'écran : un rond de lumière qui se fond dans la nuit */
const sol = BABYLON.MeshBuilder.CreateDisc('sol', { radius: 4.5, tessellation: 48 }, scene);
sol.rotation.x = Math.PI / 2;
sol.position.set(0, 0, TABLE_Z);
{
  const dt = new BABYLON.DynamicTexture('tSol', 512, scene, true), ctx = dt.getContext();
  const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, '#41597f'); g.addColorStop(0.45, '#25375a'); g.addColorStop(1, FOND.slice(0, 7));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512); dt.update();
  const m = new BABYLON.StandardMaterial('sol', scene);
  m.disableLighting = true; m.emissiveTexture = dt; m.diffuseColor = m.specularColor = BABYLON.Color3.Black();
  sol.material = m;
}
sol.isPickable = false;
decor.push(sol);
/* la nuit autour : même matière que le sol, donc même couleur à l'image */
const ciel = BABYLON.MeshBuilder.CreateSphere('ciel', { diameter: 24, segments: 8, sideOrientation: BABYLON.Mesh.BACKSIDE }, scene);
ciel.isPickable = false;
ciel.material = new BABYLON.StandardMaterial('ciel', scene);
ciel.material.disableLighting = true;
ciel.material.emissiveColor = BABYLON.Color3.FromHexString(FOND.slice(0, 7));
ciel.material.diffuseColor = ciel.material.specularColor = BABYLON.Color3.Black();

/* ---------- Physique ---------- */
let statiquesNiveau = [];
let plateauAgg = null;   // les axes (bascule, cloche) y sont fixés
async function initPhysique() {
  const hk = await HavokPhysics();
  const plugin = new BABYLON.HavokPlugin(true, hk);
  scene.enablePhysics(new BABYLON.Vector3(0, -9.81, 0), plugin);
  const pe = scene.getPhysicsEngine();
  pe.setSubTimeStep(1000 / 240);
  /* le réveil des dominos suit la physique et non l'image : sur un téléphone
     lent, la chaîne avancerait sinon plus vite qu'on ne les libère */
  const pasPhysique = pe._step.bind(pe);
  let n = 0;
  pe._step = d => { if (n++ % 3 === 0) reveiller(); pasPhysique(d); };
  // Havok est prêt : c'est la plus longue attente sur Quest (compilation du
  // WASM), on la matérialise par un vrai palier sur la barre de chargement.
  if (window.LudaroLoader) LudaroLoader.jalon(76);

  /* statiques permanents : plateau (boîte fine) + sol invisible (boîte, pas
     de CreateGround : boîte dégénérée côté Havok) */
  plateau.computeWorldMatrix(true);
  plateauAgg = new BABYLON.PhysicsAggregate(plateau, BABYLON.PhysicsShapeType.BOX,
    { mass: 0, friction: 0.55, restitution: 0.02 }, scene);
  const solPhys = BABYLON.MeshBuilder.CreateBox('solPhys', { width: 16, height: 0.1, depth: 16 }, scene);
  solPhys.position.y = -0.05;
  solPhys.isVisible = false;
  solPhys.computeWorldMatrix(true);
  new BABYLON.PhysicsAggregate(solPhys, BABYLON.PhysicsShapeType.BOX,
    { mass: 0, friction: 0.7, restitution: 0.05 }, scene);
}

/* ---------- Audio (WebAudio, 100 % procédural) ---------- */
let ac = null;
let dernierClac = 0;
function audio() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  return ac;
}
function bip(freq, dur, type, vol, quand) {
  if (!etat.sonActif) return;
  const a = audio();
  const t = a.currentTime + (quand || 0);
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.15, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}
/* le clac-clac : souffle court filtré passe-bande. La hauteur monte avec
   l'avancée de la chaîne (progression 0 à 1) : on entend l'arrivée approcher. */
function sonClac(progression) {
  const maintenant = performance.now();
  if (maintenant - dernierClac < 24) return;
  dernierClac = maintenant;
  if (!etat.sonActif) return;
  const a = audio();
  const dur = 0.05;
  const base = 1300 + 1000 * Math.min(1, progression || 0);
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = base + Math.random() * 500;
  f.Q.value = 6;
  const g = a.createGain();
  g.gain.value = 0.2;
  src.connect(f);
  f.connect(g);
  g.connect(a.destination);
  src.start();
}
/* la cloche : quelques partiels inharmoniques qui s'éteignent */
function sonCloche() {
  [[1, 0.2, 2.6], [2.01, 0.11, 1.9], [2.76, 0.08, 1.3], [5.4, 0.04, 0.6]].forEach(([k, v, d]) => bip(880 * k, d, 'sine', v));
}
/* bois sourd : pont qui s'abat, bascule qui cogne */
function sonBois(force) { bip(120, 0.16, 'triangle', 0.3 * force); bip(74, 0.22, 'sine', 0.35 * force); }
function sonEtoile(i) { bip([784, 988, 1319][i], 0.3, 'triangle', 0.13); bip([1568, 1976, 2637][i], 0.2, 'sine', 0.05); }
function sonPose() { bip(1250, 0.05, 'sine', 0.08); }
function sonReprise() { bip(700, 0.06, 'sine', 0.07); }
function sonLancer() { bip(330, 0.1, 'triangle', 0.1); bip(494, 0.12, 'triangle', 0.07, 0.05); }
function sonVictoire() { [659, 830, 988, 1319].forEach((f, i) => bip(f, 0.22, 'triangle', 0.14, i * 0.11)); }
function sonDefaite() { [330, 262].forEach((f, i) => bip(f, 0.24, 'triangle', 0.1, i * 0.16)); }
/* pose refusée en casque : le domino retourne à la réserve, on l'entend */
function sonRefus() { bip(240, 0.08, 'triangle', 0.09); bip(180, 0.1, 'triangle', 0.07, 0.07); }

/* ---------- HUD ---------- */
const elNiveau = document.getElementById('nomNiveau');
const elStock = document.getElementById('stock');
const elChaine = document.getElementById('chaine');
const elEtoiles = document.getElementById('valEtoiles');
const elConseil = document.getElementById('conseil');
const btnRefaire = document.getElementById('btnRefaire');
const elMsg = document.getElementById('msg');
const elMsgGrand = document.getElementById('msgGrand');
const elMsgPetit = document.getElementById('msgPetit');
const btnLancer = document.getElementById('btnLancer');
const btnAction = document.getElementById('btnAction');
const elCtrl = document.getElementById('ctrl');
const btnAnnuler = document.getElementById('btnAnnuler');
const btnVider = document.getElementById('btnVider');
let msgTimer = null;

function message(grand, petit, duree) {
  elMsgGrand.textContent = grand;
  elMsgPetit.textContent = petit || '';
  elMsg.classList.add('on');
  if (msgTimer) clearTimeout(msgTimer);
  if (duree) msgTimer = setTimeout(() => elMsg.classList.remove('on'), duree);
  uiXR.setMessage(grand, petit);
}
function cacherMessage() {
  elMsg.classList.remove('on');
  uiXR.setMessage('');
}

function majHUD() {
  const niv = NIVEAUX[etat.niveau];
  elNiveau.textContent = (etat.niveau + 1) + '. ' + niv.nom;
  let s = '';
  for (let i = 0; i < niv.stock; i++) {
    /* les dominos à garder pour l'étoile sont les derniers, en menthe */
    s += '<span class="' + (i < etat.stock ? '' : 'off ') + (i < niv.garde ? 'garde' : '') + '">▮</span>';
  }
  elStock.innerHTML = s;
  elChaine.textContent = etat.tombes + '/' + etat.dominos.length;
  elEtoiles.textContent = totalEtoiles() + '/' + NIVEAUX.length * 3;
  majObjectifs();
  btnRefaire.style.display = (etat.phase === 'finiOk' && !etat.enXR) ? 'block' : 'none';
  btnLancer.style.display = (etat.phase === 'placement' && !etat.enXR) ? 'block' : 'none';
  elCtrl.style.display = (etat.phase === 'placement' && !etat.enXR) ? 'flex' : 'none';
  const aDesPoses = etat.dominos.some(d => d.type === 'joueur');
  btnAnnuler.disabled = !aDesPoses;
  btnVider.disabled = !aDesPoses;
  majStockMeshes();
  majUIXR();
}

/* Les trois étoiles, rappelées en bas pendant la pose. Celles déjà gagnées
   sont pleines. */
function textesObjectifs(niv) {
  return [(LANGUE==="en"?"Succeed":LANGUE==="es"?"Lograrlo":LANGUE==="eo"?"Sukcesi":'Réussir'), niv.garde > 1 ? (LANGUE==="en"?"Keep {0} dominoes":LANGUE==="es"?"Guardar {0} fichas":LANGUE==="eo"?"Konservi {0} domenojn":'Garder {0} dominos').replace('{0}', niv.garde) : (LANGUE==="en"?"Keep 1 domino":LANGUE==="es"?"Guardar 1 ficha":LANGUE==="eo"?"Konservi 1 domenon":'Garder 1 domino'), (LANGUE==="en"?"Knock everything down":LANGUE==="es"?"Tirarlo todo":LANGUE==="eo"?"Faligi ĉion":'Tout faire tomber')];
}
function majObjectifs() {
  elConseil.textContent = '';
  if (etat.phase !== 'placement' || etat.enXR) return;
  const niv = NIVEAUX[etat.niveau], eu = chargerEtoiles()[niv.id] || [0, 0, 0];
  textesObjectifs(niv).forEach((t, i) => {
    const e = document.createElement('span');
    e.className = 'but' + (eu[i] ? ' eu' : '');
    e.textContent = (eu[i] ? '★ ' : '☆ ') + t;
    elConseil.append(e);
  });
}

/* ---------- Dominos ---------- */
let tirage = 0;
function creerDominoMesh(type) {
  const m = MODELES[tirage++ % MODELES.length].clone('dom');
  m.setEnabled(true);
  m.material = type === 'cible' ? matDomCible
    : type === 'joueur' ? matDomJoueur
    : type === 'starter' ? matDomStarter
    : matDomFixe;
  shadow.addShadowCaster(m);
  m.metadata = { domino: true, type: type };
  return m;
}

function hauteurSupport(lx, lz) {
  const niv = NIVEAUX[etat.niveau];
  let h = 0;
  for (const ma of niv.marches) {
    if (lx >= ma.x0 && lx <= ma.x1 && Math.abs(lz - (ma.z || 0)) <= ma.zw / 2) h = Math.max(h, ma.h);
  }
  return h;
}

/* hauteur et planéité sous l'empreinte du domino : on échantillonne le
   centre et les 4 coins. Un domino posé à cheval sur un bord de marche
   pénétrait le décor et tombait tout seul au lancement. */
function infoPose(lx, lz, rot) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const hw = DOM_W / 2;
  const ht = DOM_T / 2;
  let hMin = Infinity;
  let hMax = -Infinity;
  for (const [cx, cz] of [[0, 0], [hw, ht], [hw, -ht], [-hw, ht], [-hw, -ht]]) {
    const h = hauteurSupport(lx + cx * c + cz * s, lz - cx * s + cz * c);
    if (h < hMin) hMin = h;
    if (h > hMax) hMax = h;
  }
  return { h: hMax, plat: hMax - hMin < 0.001 };
}

/* Pose : la base mord de ENFONCEMENT (0,3 mm) dans son support.
   Posé pile au ras, sans jeu ni pénétration, Havok n'a pas de contact franc
   quand le corps se réveille : le domino se met à vibrer sur sa base (jusqu'à
   3 rad/s alors qu'il est encore droit) et finit par basculer tout seul, avant
   même que la chaîne l'atteigne. Le premier domino lancé réveille d'un coup
   toute l'île de contacts, y compris ceux posés à 90 cm de là, donc le plus
   instable tombait alors que rien ne l'avait touché — le virage du niveau 2
   mourait ainsi sur son avant-dernier domino. 0,3 mm ne se voit pas. */
function ajouterDomino(lx, lz, rot, type, etage) {
  const mesh = creerDominoMesh(type);
  const y = TABLE_H + (etage === undefined ? infoPose(lx, lz, rot).h : etage) + DOM_H / 2 - CONFIG.ENFONCEMENT;
  mesh.position.set(lx, y, TABLE_Z + lz);
  mesh.rotationQuaternion = BABYLON.Quaternion.FromEulerAngles(0, rot, 0);
  const d = {
    mesh: mesh,
    agg: null,
    init: { pos: mesh.position.clone(), rot: rot },
    type: type,
    tombe: false,
  };
  mesh.computeWorldMatrix(true);
  d.agg = creerAggDomino(mesh);
  figer(d);
  etat.dominos.push(d);
  return d;
}

function creerAggDomino(mesh) {
  return new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, {
    mass: CONFIG.MASSE_DOM,
    friction: CONFIG.FRICTION_DOM,
    restitution: 0.02,
    startAsleep: true,
  }, scene);
}

function retirerDomino(d) {
  if (domSurvol === d) domSurvol = null; /* évite de toucher un mesh disposé */
  if (d.agg) d.agg.dispose();
  d.mesh.dispose();
  etat.dominos.splice(etat.dominos.indexOf(d), 1);
}

function placementValide(lx, lz, rot) {
  if (Math.abs(lx) > TABLE_L / 2 - MARGE_TABLE) return false;
  if (Math.abs(lz) > TABLE_P / 2 - MARGE_TABLE) return false;
  const niv = NIVEAUX[etat.niveau];
  if (niv.interdits) {
    for (const zo of niv.interdits) {
      if (lx > zo.x0 && lx < zo.x1 && lz > zo.z0 && lz < zo.z1) return false;
    }
  }
  if (!infoPose(lx, lz, rot || 0).plat) return false;
  for (const d of etat.dominos) {
    const dx = d.mesh.position.x - lx;
    const dz = d.mesh.position.z - (TABLE_Z + lz);
    if (dx * dx + dz * dz < CONFIG.DIST_MIN * CONFIG.DIST_MIN) return false;
  }
  for (const o of niv.obstacles || []) if (toucheObstacle(o, lx, lz)) return false;
  for (const p of niv.pieces || []) {
    if (p.y < hauteurSupport(lx, lz) + DOM_H && Math.abs(lx - p.x) < p.w / 2 + 0.014 && Math.abs(lz - p.z) < p.d / 2 + 0.024) return false;
  }
  return true;
}

/* objets posés sur la table : rectangle tourné ou rond, avec la place d'un domino */
function toucheObstacle(o, lx, lz) {
  const dx = lx - o.x, dz = lz - o.z;
  if (o.r) return dx * dx + dz * dz < (o.r + 0.02) * (o.r + 0.02);
  const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
  return Math.abs(dx * c - dz * s) < o.w / 2 + 0.018 && Math.abs(dx * s + dz * c) < o.d / 2 + 0.018;
}

/* ---------- Marches, pastilles d'aide, plateau de stock ---------- */
let marcheMeshes = [];
let indicesMeshes = [];
let stockMeshes = [];

function construireMarches(niv) {
  for (const m of marcheMeshes) { supports.splice(supports.indexOf(m), 1); m.dispose(); }
  marcheMeshes = [];
  for (const a of statiquesNiveau) a.dispose();
  statiquesNiveau = [];
  for (const ma of niv.marches) {
    const w = ma.x1 - ma.x0;
    const b = BABYLON.MeshBuilder.CreateBox('marche',
      { width: w, height: ma.h, depth: ma.zw }, scene);
    b.position.set(ma.x0 + w / 2, TABLE_H + ma.h / 2, TABLE_Z + (ma.z || 0));
    shadow.addShadowCaster(b);
    b.material = matMarche;
    b.receiveShadows = true;
    b.metadata = { support: true };
    supports.push(b);
    marcheMeshes.push(b);
    /* statique créé APRÈS mise à jour de la matrice monde */
    b.computeWorldMatrix(true);
    statiquesNiveau.push(new BABYLON.PhysicsAggregate(b, BABYLON.PhysicsShapeType.BOX,
      { mass: 0, friction: 0.55, restitution: 0.02 }, scene));
  }
}

/* rampes : boîtes statiques, éventuellement inclinées (niveau à bille) */
let rampeMeshes = [];
function construireRampes(niv) {
  for (const m of rampeMeshes) m.dispose();
  rampeMeshes = [];
  if (!niv.rampes) return;
  for (const r of niv.rampes) {
    const b = BABYLON.MeshBuilder.CreateBox('rampe',
      { width: r.w, height: r.h, depth: r.d }, scene);
    b.position.set(r.x, TABLE_H + r.y, TABLE_Z + r.z);
    b.rotation.set(r.rx || 0, r.ry || 0, r.rz || 0);
    b.material = matChene;
    b.receiveShadows = true;
    shadow.addShadowCaster(b);
    b.computeWorldMatrix(true);
    statiquesNiveau.push(new BABYLON.PhysicsAggregate(b, BABYLON.PhysicsShapeType.BOX,
      { mass: 0, friction: 0.4, restitution: 0.05 }, scene));
    rampeMeshes.push(b);
  }
}

/* ---------- Pont, poids, planches, bascule : des pièces de bois qui bougent ---------- */
/* { x, y, z, w, h, d, m, genre } : y = dessous de la pièce au-dessus du tapis.
   `pivot: { x, y }` la fait tourner autour d'un axe (bascule), `rz` l'incline. */
function creerAggPiece(p) {
  const def = p.def;
  p.agg = new BABYLON.PhysicsAggregate(p.mesh, BABYLON.PhysicsShapeType.BOX,
    { mass: def.m, friction: def.fr === undefined ? 0.5 : def.fr, restitution: 0.02, startAsleep: true }, scene);
  if (def.pivot) {
    const axe = new BABYLON.Vector3(0, 0, 1);
    const monde = new BABYLON.Vector3(def.pivot.x, TABLE_H + def.pivot.y, TABLE_Z + def.z);
    const local = BABYLON.Vector3.TransformCoordinates(monde, BABYLON.Matrix.Invert(p.mesh.computeWorldMatrix(true)));
    p.lien = new BABYLON.HingeConstraint(monde.subtract(plateau.position), local, axe, axe, scene);
    plateauAgg.body.addConstraint(p.agg.body, p.lien);
    p.lien.isCollisionsEnabled = true;   // sinon la planche traverse la table
  }
}
function viderPieces() {
  for (const p of etat.pieces) { if (p.lien) p.lien.dispose(); p.agg.dispose(); p.mesh.dispose(); }
  etat.pieces = [];
}
function construirePieces(niv) {
  viderPieces();
  for (const def of niv.pieces || []) {
    const mesh = boiteArrondie('piece', def.w, def.h, def.d, Math.min(0.003, def.h / 3, def.w / 3), (u, v) => [u, v * 0.4], (u, v) => [u * 0.9, v * 0.4]);
    mesh.material = def.genre === 'poids' ? matLaiton : matChene;
    mesh.receiveShadows = true;
    mesh.isPickable = false;
    shadow.addShadowCaster(mesh);
    mesh.position.set(def.x, TABLE_H + def.y + def.h / 2, TABLE_Z + def.z);
    mesh.rotationQuaternion = BABYLON.Quaternion.FromEulerAngles(0, 0, def.rz || 0);
    mesh.computeWorldMatrix(true);
    if (def.charniere) {
      const t = BABYLON.MeshBuilder.CreateCylinder('charniere', { height: def.d + 0.012, diameter: 0.012, tessellation: 16 }, scene);
      t.rotation.x = Math.PI / 2; t.position.set(def.pivot.x - def.x, -def.h / 2 + (def.rz ? -0.004 : 0.003), 0); t.parent = mesh;
      t.material = matLaiton; t.isPickable = false;
    }
    const p = { mesh, def, init: mesh.position.clone(), q0: mesh.rotationQuaternion.clone(), vy: 0 };
    creerAggPiece(p);
    etat.pieces.push(p);
  }
}
function remettrePieces() {
  for (const p of etat.pieces) {
    if (p.lien) { p.lien.dispose(); p.lien = null; }
    p.agg.dispose();
    p.mesh.position.copyFrom(p.init);
    p.mesh.rotationQuaternion = p.q0.clone();
    p.mesh.computeWorldMatrix(true);
    creerAggPiece(p);
  }
}

/* ---------- Cloche : une arrivée qui sonne ---------- */
/* Elle pend à une potence, et tourne autour de son attache. Elle sonne dès
   qu'elle s'écarte de la verticale. */
const CLOCHE_H = 0.062, CLOCHE_R = 0.034;
function creerAggCloche(c) {
  c.agg = new BABYLON.PhysicsAggregate(c.corps, BABYLON.PhysicsShapeType.CYLINDER,
    { mass: 0.05, friction: 0.2, restitution: 0.1, startAsleep: true }, scene);
  c.agg.body.setAngularDamping(0.9);
  const axe = new BABYLON.Vector3(Math.cos(c.def.rot), 0, -Math.sin(c.def.rot));
  c.lien = new BABYLON.HingeConstraint(c.attache.subtract(plateau.position), new BABYLON.Vector3(0, c.attache.y - c.init.y, 0), axe, axe, scene);
  plateauAgg.body.addConstraint(c.agg.body, c.lien);
}
function construireCloches(niv) {
  for (const c of etat.cloches) { c.lien.dispose(); c.agg.dispose(); c.racine.dispose(); c.corps.dispose(); }
  etat.cloches = [];
  for (const def of niv.cloches || []) {
    const sol0 = TABLE_H + hauteurSupport(def.x, def.z), racine = new BABYLON.TransformNode('cloche', scene);
    racine.position.set(def.x, sol0, TABLE_Z + def.z);
    racine.rotation.y = def.rot;
    /* la potence : deux montants de chaque côté du chemin et une traverse */
    const haut = 0.165;
    for (const cote of [-1, 1]) {
      const m = BABYLON.MeshBuilder.CreateCylinder('montant', { height: haut, diameter: 0.011, tessellation: 14 }, scene);
      m.parent = racine; m.position.set(cote * 0.062, haut / 2, 0); m.material = matNoyer; shadow.addShadowCaster(m);
      const pied = BABYLON.MeshBuilder.CreateCylinder('pied', { height: 0.008, diameter: 0.034, tessellation: 20 }, scene);
      pied.parent = racine; pied.position.set(cote * 0.062, 0.004, 0); pied.material = matNoyer;
    }
    const t = BABYLON.MeshBuilder.CreateCylinder('traverse', { height: 0.15, diameter: 0.011, tessellation: 14 }, scene);
    t.parent = racine; t.rotation.z = Math.PI / 2; t.position.y = haut; t.material = matNoyer; shadow.addShadowCaster(t);
    for (const m of racine.getChildMeshes()) m.isPickable = false;
    const corps = BABYLON.MeshBuilder.CreateCylinder('corpsCloche', { height: CLOCHE_H, diameter: CLOCHE_R * 2, tessellation: 20 }, scene);
    corps.isVisible = false; corps.isPickable = false;
    corps.position.set(def.x, sol0 + 0.045 + CLOCHE_H / 2, TABLE_Z + def.z);
    corps.rotationQuaternion = BABYLON.Quaternion.Identity();
    corps.computeWorldMatrix(true);
    const R = CLOCHE_R, H = CLOCHE_H, v = (x, y) => new BABYLON.Vector3(x, y, 0);
    const peau = BABYLON.MeshBuilder.CreateLathe('peau', { tessellation: 32, sideOrientation: BABYLON.Mesh.DOUBLESIDE, shape: [
      v(0, H * 0.5), v(R * 0.3, H * 0.49), v(R * 0.5, H * 0.4), v(R * 0.58, H * 0.2), v(R * 0.64, -H * 0.08), v(R * 0.78, -H * 0.32), v(R * 1.02, -H * 0.5), v(R * 0.9, -H * 0.48), v(R * 0.66, -H * 0.3)] }, scene);
    const battant = BABYLON.MeshBuilder.CreateSphere('battant', { diameter: 0.013 }, scene), tige = BABYLON.MeshBuilder.CreateCylinder('tige', { height: 0.06, diameter: 0.003 }, scene);
    battant.position.y = -H * 0.52; tige.position.y = haut - 0.045 - H / 2 - 0.03;
    for (const m of [peau, battant, tige]) { m.parent = corps; m.material = matLaiton; m.isPickable = false; shadow.addShadowCaster(m); }
    const c = { def, racine, corps, init: corps.position.clone(), attache: new BABYLON.Vector3(def.x, sol0 + haut, TABLE_Z + def.z), tombe: false, mesh: corps };
    creerAggCloche(c);
    etat.cloches.push(c);
  }
}
function remettreCloches() {
  for (const c of etat.cloches) {
    c.lien.dispose(); c.agg.dispose();
    c.corps.position.copyFrom(c.init); c.corps.rotationQuaternion = BABYLON.Quaternion.Identity(); c.corps.computeWorldMatrix(true);
    c.tombe = false;
    creerAggCloche(c);
  }
}

/* ---------- Objets à contourner : tasse, livres ---------- */
let obstacleMeshes = [];
function construireObstacles(niv) {
  for (const m of obstacleMeshes) m.dispose();
  obstacleMeshes = [];
  const suivre = (m, mat) => { m.material = mat; m.isPickable = false; m.receiveShadows = true; shadow.addShadowCaster(m); obstacleMeshes.push(m); return m; };
  for (const o of niv.obstacles || []) {
    const X = o.x, Z = TABLE_Z + o.z;
    if (o.t === 'tasse') {
      const v = (x, y) => new BABYLON.Vector3(x, y, 0);
      const tourner = (nom, shape, mat) => { const m = suivre(BABYLON.MeshBuilder.CreateLathe(nom, { shape, tessellation: 40, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene), mat); m.position.set(X, TABLE_H, Z); return m; };
      tourner('soucoupe', [v(0, 0.004), v(0.03, 0.003), v(0.045, 0.006), v(0.068, 0.014), v(0.07, 0.012), v(0.046, 0.001), v(0, 0.001)], matFaience);
      tourner('tasse', [v(0, 0.012), v(0.02, 0.012), v(0.034, 0.026), v(0.041, 0.05), v(0.043, 0.072), v(0.0405, 0.072), v(0.038, 0.05), v(0.03, 0.028), v(0, 0.02)], matFaience);
      const cafe = suivre(BABYLON.MeshBuilder.CreateDisc('cafe', { radius: 0.0395, tessellation: 32 }, scene), matCafe);
      cafe.rotation.x = Math.PI / 2; cafe.position.set(X, TABLE_H + 0.062, Z);
      const anse = suivre(BABYLON.MeshBuilder.CreateTorus('anse', { diameter: 0.036, thickness: 0.008, tessellation: 28 }, scene), matFaience);
      const a = o.rot || 0; anse.rotation.set(Math.PI / 2, a, 0, 0); anse.position.set(X + Math.cos(a) * 0.052, TABLE_H + 0.046, Z - Math.sin(a) * 0.052);
    } else {
      /* une pile de livres, un peu de travers comme dans la vraie vie */
      let y = 0;
      for (let i = 0; i < (o.n || 2); i++) {
        const e = 0.026 + (i % 2) * 0.008, k = 1 - i * 0.08, tour = (o.rot || 0) + (i % 2 ? 0.09 : 0);
        const noeud = new BABYLON.TransformNode('livre', scene); noeud.position.set(X, TABLE_H + y, Z); noeud.rotation.y = tour; obstacleMeshes.push(noeud);
        const boite = (w, h, d, px, py, mat) => { const m = suivre(BABYLON.MeshBuilder.CreateBox('livre', { width: w, height: h, depth: d }, scene), mat); m.parent = noeud; m.position.set(px, py, 0); };
        const w = o.w * k, d = o.d * k, couv = COUVERTURES[(i + (o.c || 0)) % 3];
        boite(w, 0.003, d, 0, 0.0015, couv); boite(w, 0.003, d, 0, e - 0.0015, couv); boite(0.004, e, d, -w / 2 + 0.002, e / 2, couv);
        boite(w - 0.01, e - 0.006, d - 0.008, -0.001, e / 2, matPages);
        y += e;
      }
    }
    /* la physique : une simple boîte ou un cylindre invisible */
    const b = o.r ? BABYLON.MeshBuilder.CreateCylinder('butee', { diameter: o.r * 2, height: 0.07 }, scene)
      : BABYLON.MeshBuilder.CreateBox('butee', { width: o.w, height: 0.07, depth: o.d }, scene);
    b.position.set(X, TABLE_H + 0.035, Z); b.rotation.y = o.rot || 0; b.isVisible = false; b.isPickable = false; b.computeWorldMatrix(true);
    statiquesNiveau.push(new BABYLON.PhysicsAggregate(b, o.r ? BABYLON.PhysicsShapeType.CYLINDER : BABYLON.PhysicsShapeType.BOX, { mass: 0, friction: 0.5 }, scene));
    obstacleMeshes.push(b);
  }
}

/* billes : endormies tant que la chaîne ne les touche pas */
function creerAggBille(mesh) {
  return new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.SPHERE, {
    mass: CONFIG.BILLE_M,
    friction: 0.22,      // roule mieux jusqu'aux dominos du bas
    restitution: 0.05,   // moins de rebond : elle pousse au lieu de sauter
    startAsleep: true,
  }, scene);
}

function viderBilles() {
  for (const b of etat.billes) {
    if (b.agg) b.agg.dispose();
    b.mesh.dispose();
  }
  etat.billes = [];
}

function construireBilles(niv) {
  viderBilles();
  if (!niv.billes) return;
  for (const p of niv.billes) {
    const m = BABYLON.MeshBuilder.CreateSphere('bille',
      { diameter: CONFIG.BILLE_D, segments: 24 }, scene);
    m.material = matBille;
    m.isPickable = false;
    shadow.addShadowCaster(m);
    m.position.set(p.x, TABLE_H + p.h + CONFIG.BILLE_D / 2, TABLE_Z + p.z);
    m.computeWorldMatrix(true);
    etat.billes.push({ mesh: m, agg: creerAggBille(m), init: m.position.clone() });
  }
}

function construireIndices(niv) {
  for (const m of indicesMeshes) m.dispose();
  indicesMeshes = [];
  if (!niv.indices) return;
  for (const p of niv.indices) {
    const disc = BABYLON.MeshBuilder.CreateDisc('indice', { radius: 0.02, tessellation: 20 }, scene);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(p.x, TABLE_H + hauteurSupport(p.x, p.z) + 0.002, TABLE_Z + p.z);
    disc.material = matFantomeOk;
    indicesMeshes.push(disc);
  }
}
function montrerIndices(v) {
  for (const m of indicesMeshes) m.setEnabled(v);
}

/* chemin conseillé : des points de laiton du vert au rouge, à la hauteur des
   marches. Une fourche en a deux (guide + guide2). Les derniers mondes n'en
   ont pas : le chemin est à inventer. */
let guideMeshes = [];
const pointGuide = BABYLON.MeshBuilder.CreateDisc('pointGuide', { radius: 0.0038, tessellation: 12 }, scene);
pointGuide.rotation.x = Math.PI / 2;
pointGuide.bakeCurrentTransformIntoVertices();
pointGuide.material = new BABYLON.StandardMaterial('pointGuide', scene);
pointGuide.material.emissiveColor = BABYLON.Color3.FromHexString('#d9b35c');
pointGuide.material.disableLighting = true;
pointGuide.isPickable = false;
pointGuide.setEnabled(false);
function construireGuide(niv) {
  for (const g of guideMeshes) g.dispose();
  guideMeshes = [];
  for (const trace of [niv.guide, niv.guide2]) {
    if (!trace) continue;
    const PAS = 0.0275;
    let reste = 0;
    for (let i = 1; i < trace.length; i++) {
      const [ax, az] = trace[i - 1], [bx, bz] = trace[i], l = Math.hypot(bx - ax, bz - az);
      let t = reste;
      for (; t < l; t += PAS) {
        const x = ax + (bx - ax) * t / l, z = az + (bz - az) * t / l, g = pointGuide.createInstance('guide');
        g.position.set(x, TABLE_H + hauteurSupport(x, z) + 0.0025, TABLE_Z + z);
        g.isPickable = false;
        guideMeshes.push(g);
      }
      reste = t - l;
    }
  }
}
function montrerGuide(v) {
  for (const g of guideMeshes) g.setEnabled(v);
}

/* petit plateau de stock à droite de la table (sert de réserve saisissable en VR) */
function construireStock(niv) {
  for (const m of stockMeshes) m.dispose();
  stockMeshes = [];
  for (let i = 0; i < niv.stock; i++) {
    const m = creerDominoMesh('joueur');
    m.position.set(TABLE_L / 2 - 0.035 - 0.05 * Math.floor(i / 12), TABLE_H + DOM_H / 2, TABLE_Z - 0.36 + (i % 12) * 0.05);
    m.rotationQuaternion = BABYLON.Quaternion.FromEulerAngles(0, 0, 0);
    m.metadata.stockIndex = i;
    stockMeshes.push(m);
  }
}
function majStockMeshes() {
  for (let i = 0; i < stockMeshes.length; i++) {
    stockMeshes[i].setEnabled(i < etat.stock && etat.phase === 'placement' &&
      (!mainQuiTient || mainQuiTient.mesh !== stockMeshes[i]));
  }
}

/* ---------- Construction / réinitialisation de niveau ---------- */
let starterD = null;
let ciblesD = [];   // une ou plusieurs arrivées rouges : toutes doivent tomber

function viderDominos() {
  while (etat.dominos.length) retirerDomino(etat.dominos[0]);
  starterD = null;
  ciblesD = [];
}

function construireNiveau(i) {
  hesitant = null;
  etat.niveau = i;
  const niv = NIVEAUX[i];
  viderDominos();
  construireMarches(niv);
  construireRampes(niv);
  construireBilles(niv);
  etat.stock = niv.stock;
  construirePieces(niv);
  construireCloches(niv);
  construireObstacles(niv);
  etat.tombes = 0;
  etat.phase = 'placement';
  tirage = 0;
  for (const p of niv.fixes) ajouterDomino(p.x, p.z, p.rot, 'fixe', p.h);
  starterD = ajouterDomino(niv.starter.x, niv.starter.z, niv.starter.rot, 'starter');
  ciblesD = (niv.cibles || (niv.cible ? [niv.cible] : [])).map(c => ajouterDomino(c.x, c.z, c.rot, 'cible', c.h)).concat(etat.cloches);
  rotManuelle = 0;
  construireIndices(niv);
  construireGuide(niv);
  construireStock(niv);
  btnAction.style.display = 'none';
  message(niv.nom, niv.aide, 5200);
  for (const o of corpsDuNiveau()) figer(o);
  cadrerVue(true);
  majHUD();
}

/* remet tous les dominos debout (placements du joueur conservés) */
function reinitialiserChaine() {
  hesitant = null;
  for (const d of etat.dominos) {
    if (d.agg) d.agg.dispose();
    d.mesh.position.copyFrom(d.init.pos);
    d.mesh.rotationQuaternion = BABYLON.Quaternion.FromEulerAngles(0, d.init.rot, 0);
    d.mesh.computeWorldMatrix(true);
    d.agg = creerAggDomino(d.mesh);
    d.tombe = false;
  }
  remettrePieces();
  remettreCloches();
  for (const b of etat.billes) {
    if (b.agg) b.agg.dispose();
    b.mesh.position.copyFrom(b.init);
    b.mesh.rotationQuaternion = BABYLON.Quaternion.Identity();
    b.mesh.computeWorldMatrix(true);
    b.agg = creerAggBille(b.mesh);
  }
  for (const o of corpsDuNiveau()) figer(o);
  etat.tombes = 0;
  etat.phase = 'placement';
  montrerIndices(true);
  montrerGuide(true);
  btnAction.style.display = 'none';
  cacherMessage();
  majHUD();
}

/* ---------- Ce qui n'a pas encore été touché ne bouge pas ---------- */
/* Un domino posé de travers vibre sur sa base dès qu'il est réveillé, et finit
   par tomber tout seul à l'autre bout de la table. Tout reste donc figé, et
   n'est rendu à la physique que quand quelque chose qui bouge s'approche à
   moins de 13 cm : bien avant le choc, et beaucoup moins de calcul au casque. */
const REVEIL = 0.13;
const figer = o => { o.fige = true; o.seul = 0; o.agg.body.setMotionType(BABYLON.PhysicsMotionType.STATIC); };
/* redressement d'un objet, 1 = debout. Lu sur le quaternion : juste même entre
   deux images, pendant les petits pas de la physique */
const hautDe = o => { const q = o.mesh.rotationQuaternion; return 1 - 2 * (q.x * q.x + q.z * q.z); };
const liberer = o => { o.fige = false; o.agg.body.setMotionType(BABYLON.PhysicsMotionType.DYNAMIC); };
const corpsDuNiveau = () => [...etat.dominos, ...etat.pieces, ...etat.billes, ...etat.cloches];
const vAxe = new BABYLON.Vector3(), vEcart = new BABYLON.Vector3(), vBout = new BABYLON.Vector3();
/* point de l'objet le plus proche de p, le long de son grand axe */
function prochePoint(o, p, sortie) {
  const c = o.mesh.position, d = o.def && o.def.w ? o.def : null;
  const demi = d ? Math.max(d.w, d.h) / 2 : o.type ? DOM_H / 2 : 0;
  if (!demi) return sortie.copyFrom(c);
  (d && d.w > d.h ? BABYLON.Axis.X : BABYLON.Axis.Y).rotateByQuaternionToRef(o.mesh.rotationQuaternion, vAxe);
  p.subtractToRef(c, vEcart);
  const t = Math.max(-demi, Math.min(demi, BABYLON.Vector3.Dot(vEcart, vAxe)));
  return sortie.set(c.x + vAxe.x * t, c.y + vAxe.y * t, c.z + vAxe.z * t);
}
function reveiller() {
  if (etat.phase !== 'chaine' && etat.phase !== 'arrivee') return;
  const tous = corpsDuNiveau();
  /* un domino encore bien droit ne compte pas comme un mouvement, et on le
     refige si plus rien ne bouge autour de lui : la chaîne l'a manqué */
  const droit = d => d.type && hautDe(d) > 0.9995;
  const calmes = tous.filter(o => o.fige || droit(o));
  const proches = new Set();
  for (const o of tous) {
    if (o.fige || droit(o)) continue;
    o.agg.body.getLinearVelocityToRef(vEcart);
    if (vEcart.length() < 0.03) continue;
    for (const f of calmes) {
      if (proches.has(f)) continue;
      prochePoint(o, f.mesh.position, vBout);
      prochePoint(f, vBout, vTmp);
      prochePoint(o, vTmp, vBout);
      if (BABYLON.Vector3.DistanceSquared(vBout, vTmp) < REVEIL * REVEIL) { proches.add(f); if (f.fige) liberer(f); }
    }
  }
  for (const f of calmes) {
    if (f.fige || f === starterD) continue;
    f.seul = proches.has(f) ? 0 : (f.seul || 0) + 1;
    if (f.seul > 30) figer(f);   // environ 0,4 s sans rien autour
  }
}

/* ---------- Lancement et suivi de la chaîne ---------- */
function lancer() {
  if (etat.phase !== 'placement') return;
  etat.phase = 'chaine';
  etat.calmeDepuis = 0;
  montrerIndices(false);
  montrerGuide(false);
  fantome.setEnabled(false);
  cacherMessage();
  sonLancer();
  for (const o of corpsDuNiveau()) if (BABYLON.Vector3.Distance(o.mesh.position, starterD.mesh.position) < REVEIL) liberer(o);
  dernierTombe = starterD;
  const dir = new BABYLON.Vector3(Math.sin(starterD.init.rot), 0, Math.cos(starterD.init.rot));
  const pointe = starterD.mesh.absolutePosition.add(new BABYLON.Vector3(0, DOM_H * 0.42, 0));
  starterD.agg.body.applyImpulse(dir.scale(CONFIG.IMPULSION), pointe);
  majHUD();
}

const vTmp = new BABYLON.Vector3();
let depuisArrivee = 0;
function suivreChaine(dt) {
  if (etat.phase !== 'chaine' && etat.phase !== 'arrivee') return;
  let vitesseMax = 0;
  let nouveaux = 0;
  const mesurer = b => {
    b.getLinearVelocityToRef(vTmp);
    const v = vTmp.length();
    if (v > vitesseMax) vitesseMax = v;
    return vTmp.y;
  };
  /* on compte TOUT le tour avant de conclure : les dominos du joueur sont
     rangés après le rouge dans etat.dominos */
  for (const d of etat.dominos) {
    if (!d.tombe && d.mesh.getDirection(BABYLON.Axis.Y).y < CONFIG.SEUIL_CHUTE) {
      d.tombe = true;
      etat.tombes++;
      nouveaux++;
      sonClac(etat.tombes / etat.dominos.length);
      dernierTombe = d;
    }
    mesurer(d.agg.body);
  }
  /* une bille qui roule, un pont qui tombe : la chaîne est encore vivante */
  for (const b of etat.billes) {
    if (b.mesh.position.y < TABLE_H - 0.1) continue;   // tombée de la table : elle ne compte plus
    mesurer(b.agg.body);
    if (vTmp.length() > 0.12) dernierTombe = b;
  }
  for (const p of etat.pieces) {
    const vy = mesurer(p.agg.body);
    if (p.vy < -0.25 && vy > p.vy * 0.4) sonBois(Math.min(1, -p.vy));   // elle vient de cogner
    p.vy = vy;
  }
  for (const c of etat.cloches) {
    if (!c.tombe && c.corps.getDirection(BABYLON.Axis.Y).y < 0.9985) { c.tombe = true; dernierTombe = c; sonCloche(); }
  }
  if (nouveaux) majHUD();
  if (etat.phase === 'chaine' && ciblesD.every(c => c.tombe)) {
    etat.phase = 'arrivee';
    depuisArrivee = 0;
    sonVictoire();
    feterArrivee();
  }
  etat.calmeDepuis = vitesseMax < 0.02 ? etat.calmeDepuis + dt : 0;
  if (etat.phase === 'arrivee') {
    /* on laisse finir ce qui tombe encore avant de compter les étoiles */
    depuisArrivee += dt;
    if (depuisArrivee > 0.7 && (etat.calmeDepuis > 0.3 || depuisArrivee > 4)) victoire();
  } else if (etat.calmeDepuis > CONFIG.CALME_S) defaite();
}

/* ---------- Caméra d'écran : cadrage et suivi de la chaîne ---------- */
/* Pendant la chaîne, la vue glisse doucement vers le dernier domino tombé
   (à mi-chemin du centre de la table, pour garder le parcours en vue) ; elle
   revient au centre quand on repasse en placement. Angles et distance ne
   bougent pas : seul le point visé se déplace. Rien de tout ça en casque, où
   la caméra est la tête du joueur, ni si l'utilisateur réduit les animations. */
let dernierTombe = null;
const CENTRE_TABLE = new BABYLON.Vector3(0, TABLE_H, TABLE_Z);
const viseeCam = CENTRE_TABLE.clone();
const mouvementReduit = window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* En portrait (téléphone), on se place au bout de la table : le départ est en
   bas, l'arrivée en haut, et le parcours remplit l'écran au lieu d'y tenir
   dans une bande. */
let portrait = null;
function ajusterCadrage() {
  const asp = engine.getAspectRatio(camera) || 1, p = asp < 0.8;
  const t = Math.tan(camera.fov / 2);
  const r = p ? Math.max(1.75, 0.56 / (t * asp) + 0.35) : Math.max(1.5, 0.8 / (t * asp));
  camera.upperRadiusLimit = Math.max(3.2, r + 0.6);
  if (p !== portrait) {
    portrait = p;
    camera.alpha = p ? -Math.PI + 0.001 : -Math.PI / 2;
    camera.beta = p ? 0.62 : 0.86;
    camera.radius = r;
  } else if (camera.radius < r) camera.radius = r;
}
function cadrerVue(immediat) {
  dernierTombe = null;
  viseeCam.copyFrom(CENTRE_TABLE);
  if (immediat) camera.setTarget(CENTRE_TABLE.clone(), false, false, true);
}
const vVisee = new BABYLON.Vector3();
function suivreCamera(dt) {
  if (etat.enXR) return;
  if (etat.phase === 'chaine' && dernierTombe && !mouvementReduit) {
    const p = dernierTombe.mesh.position;
    const k = portrait ? 0.25 : 0.5;
    viseeCam.set(p.x * k, TABLE_H, TABLE_Z + (p.z - TABLE_Z) * k);
  } else if (etat.phase === 'placement') {
    viseeCam.copyFrom(CENTRE_TABLE);
  }
  const t = camera.target;
  if (BABYLON.Vector3.DistanceSquared(t, viseeCam) < 1e-7) return;
  BABYLON.Vector3.LerpToRef(t, viseeCam, 1 - Math.exp(-dt * 2.2), vVisee);
  camera.setTarget(vVisee.clone(), false, false, true);
}

/* ---------- Fête à l'arrivée : gerbe de confettis sur chaque rouge ---------- */
/* Petits rectangles aux couleurs Ludaro (vert, ambre, ivoire), lancés vers le
   haut et retombant sur la table. Une gerbe ponctuelle, pas un feu continu. */
const confettis = [];
let texConfetti = null;
function creerConfettis() {
  if (!texConfetti) {
    texConfetti = new BABYLON.DynamicTexture('tConfetti', { width: 32, height: 32 }, scene, false);
    const ctx = texConfetti.getContext();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, 10, 24, 12);
    texConfetti.hasAlpha = true;
    texConfetti.update();
  }
  const ps = new BABYLON.ParticleSystem('confettis', 160, scene);
  ps.particleTexture = texConfetti;
  ps.createPointEmitter(new BABYLON.Vector3(-0.35, 1.2, -0.35), new BABYLON.Vector3(0.35, 1.8, 0.35));
  ps.minSize = 0.008; ps.maxSize = 0.016;
  ps.minLifeTime = 1.1; ps.maxLifeTime = 1.9;
  ps.minEmitPower = 0.35; ps.maxEmitPower = 0.6;   // ~25 cm de haut, reste dans le cadre
  ps.gravity = new BABYLON.Vector3(0, -2.4, 0);
  ps.minAngularSpeed = -8; ps.maxAngularSpeed = 8;
  ps.color1 = BABYLON.Color4.FromHexString(LudaroTokens.color.green + 'ff');
  ps.color2 = BABYLON.Color4.FromHexString(LudaroTokens.color.amber + 'ff');
  ps.colorDead = BABYLON.Color4.FromHexString(LudaroTokens.color.ivory + '00');
  ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
  ps.emitRate = 0;
  ps.targetStopDuration = 0;
  ps.start();
  return ps;
}
/* un système par arrivée (une fourche en a deux) : chacun son point
   d'émission, créés à la première victoire puis réutilisés */
function feterArrivee() {
  const n = mouvementReduit ? 40 : 120;
  ciblesD.forEach((c, i) => {
    if (!confettis[i]) confettis[i] = creerConfettis();
    confettis[i].emitter = c.mesh.absolutePosition.add(new BABYLON.Vector3(0, 0.06, 0));
    confettis[i].manualEmitCount = n;
  });
}

/* ---------- Étoiles par niveau ---------- */
/* Rangées par identifiant de niveau : { ligne: [1, 0, 1], ... }. Chaque étoile
   gagnée reste acquise, même si on ne les a pas toutes du même coup. Les
   anciens records en points valent la première étoile. */
const ANCIENS_RANGS = ['ligne', 'virage', 'etage', 'bille', 'falaise'];
let etoiles = null;
function chargerEtoiles() {
  if (etoiles) return etoiles;
  etoiles = {};
  try {
    const s = JSON.parse(localStorage.getItem(CONFIG.ETOILES_KEY));
    if (s) return etoiles = s;
    const vieux = JSON.parse(localStorage.getItem(CONFIG.SCORES_KEY)) || {};
    for (const k of Object.keys(vieux)) etoiles[ANCIENS_RANGS[k] || k] = [1, 0, 0];
  } catch (e) { /* stockage refusé : la partie se joue quand même */ }
  return etoiles;
}
function garderEtoiles(id, gain) {
  const e = chargerEtoiles(), avant = e[id] || [0, 0, 0];
  e[id] = avant.map((v, i) => (v || gain[i] ? 1 : 0));
  try { localStorage.setItem(CONFIG.ETOILES_KEY, JSON.stringify(e)); } catch (err) { /* rien */ }
}
const nbEtoiles = id => (chargerEtoiles()[id] || []).reduce((a, b) => a + b, 0);
const totalEtoiles = () => NIVEAUX.reduce((a, n) => a + nbEtoiles(n.id), 0);
const dessinEtoiles = n => '★'.repeat(n) + '☆'.repeat(3 - n);

function victoire() {
  etat.phase = 'finiOk';
  /* dans un virage, des dominos penchent encore (appuyés sur le voisin) :
     ils ont été touchés, on les compte */
  for (const d of etat.dominos) {
    if (!d.tombe && d.mesh.getDirection(BABYLON.Axis.Y).y < 0.95) {
      d.tombe = true;
      etat.tombes++;
    }
  }
  const niv = NIVEAUX[etat.niveau];
  const gain = [1, etat.stock >= niv.garde ? 1 : 0, etat.tombes === etat.dominos.length ? 1 : 0];
  etat.etoiles = gain;
  garderEtoiles(niv.id, gain);
  const n = gain[0] + gain[1] + gain[2];
  for (let i = 0; i < n; i++) setTimeout(() => sonEtoile(i), 150 + i * 190);
  const debout = etat.dominos.length - etat.tombes;
  const manque = [];
  if (!gain[1]) manque.push(niv.garde > 1 ? (LANGUE==="en"?"Keep {0} dominoes for the star":LANGUE==="es"?"Guarda {0} fichas para la estrella":LANGUE==="eo"?"Konservu {0} domenojn por la stelo":'Garde {0} dominos pour l’étoile').replace('{0}', niv.garde) : (LANGUE==="en"?"Keep 1 domino for the star":LANGUE==="es"?"Guarda 1 ficha para la estrella":LANGUE==="eo"?"Konservu 1 domenon por la stelo":'Garde 1 domino pour l’étoile'));
  if (!gain[2]) manque.push(debout > 1 ? (LANGUE==="en"?"{0} dominoes still standing":LANGUE==="es"?"{0} fichas siguen en pie":LANGUE==="eo"?"{0} domenoj ankoraŭ staras":'{0} dominos encore debout').replace('{0}', debout) : (LANGUE==="en"?"1 domino still standing":LANGUE==="es"?"1 ficha sigue en pie":LANGUE==="eo"?"1 domeno ankoraŭ staras":'1 domino encore debout'));
  const fini = etat.niveau >= NIVEAUX.length - 1;
  message(dessinEtoiles(n), manque.join(' · ') || (LANGUE==="en"?"Perfect, everything fell!":LANGUE==="es"?"¡Perfecto, todo ha caído!":LANGUE==="eo"?"Perfekte, ĉio falis!":'Parfait, tout est tombé !'), 0);
  btnAction.textContent = fini ? (LANGUE==="en"?"Choose a level":LANGUE==="es"?"Elegir un nivel":LANGUE==="eo"?"Elekti nivelon":'Choisir un niveau') : (LANGUE==="en"?"Next level":LANGUE==="es"?"Siguiente nivel":LANGUE==="eo"?"Sekva nivelo":'Niveau suivant');
  btnAction.style.display = 'block';
  if (totalEtoiles() === NIVEAUX.length * 3 && !etat.enXR) ecran.info({ titre: (LANGUE==="en"?"Everything is down!":LANGUE==="es"?"¡Todo al suelo!":LANGUE==="eo"?"Ĉio falis!":'Tout est tombé !'), texte: (LANGUE==="en"?"You have every star in the game.":LANGUE==="es"?"Tienes todas las estrellas del juego.":LANGUE==="eo"?"Vi havas ĉiujn stelojn de la ludo.":'Tu as toutes les étoiles du jeu.'), boutons: [
    { t: (LANGUE==="en"?"Choose a level":LANGUE==="es"?"Elegir un nivel":LANGUE==="eo"?"Elekti nivelon":'Choisir un niveau'), f: () => ecran.aller('niveaux') },
    { t: (LANGUE==="en"?"Back to home":LANGUE==="es"?"Volver al inicio":LANGUE==="eo"?"Reen al la hejmpaĝo":'Retour à l’accueil'), f: accueillir }] });
  majHUD();
}

/* Chaîne arrêtée : le domino qu'elle n'a pas su renverser dit non de la tête.
   On voit tout de suite où ça coince. */
let hesitant = null;
function chercherHesitant() {
  const d0 = dernierTombe && dernierTombe.init.pos ? dernierTombe : null;
  const ref = d0 ? d0.init.pos : (dernierTombe || starterD).mesh.absolutePosition;
  let mieux = null, dMin = 0.3;
  for (const d of etat.dominos) {
    if (d.tombe || d.mesh.getDirection(BABYLON.Axis.Y).y < 0.98) continue;
    const l = BABYLON.Vector3.Distance(ref, d.mesh.position);
    if (l < dMin) { dMin = l; mieux = d; }
  }
  if (!mieux) return;
  mieux.agg.body.setMotionType(BABYLON.PhysicsMotionType.ANIMATED);
  mieux.agg.body.disablePreStep = false;
  hesitant = { d: mieux, t: 0, q: mieux.mesh.rotationQuaternion.clone() };
}
function animerHesitant(dt) {
  if (!hesitant) return;
  hesitant.t += dt;
  const t = hesitant.t % 2.6, a = t < 1.1 ? Math.sin(t * 17) * 0.3 * Math.sin(Math.PI * t / 1.1) : 0;
  hesitant.d.mesh.rotationQuaternion = BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Y, mouvementReduit ? 0 : a).multiply(hesitant.q);
}

function defaite() {
  etat.phase = 'finiEchec';
  sonDefaite();
  chercherHesitant();
  message((LANGUE==="en"?"The chain stopped…":LANGUE==="es"?"La cadena se ha parado…":LANGUE==="eo"?"La ĉeno haltis…":'La chaîne s\u2019est arrêtée…'), hesitant ? (LANGUE==="en"?"The domino shaking its head was not hit hard enough":LANGUE==="es"?"La ficha que dice que no no recibió un golpe lo bastante fuerte":LANGUE==="eo"?"La domeno, kiu neas, ne estis sufiĉe forte trafita":'Le domino qui dit non n’a pas été touché assez fort') : (LANGUE==="en"?"Try again or move your dominoes":LANGUE==="es"?"Reinténtalo o recoloca tus fichas":LANGUE==="eo"?"Reprovu aŭ remetu viajn domenojn":'Réessaie ou replace tes dominos'), 0);
  btnAction.textContent = (LANGUE==="en"?"Try again":LANGUE==="es"?"Reintentar":LANGUE==="eo"?"Reprovi":'Réessayer');
  btnAction.style.display = 'block';
  majHUD();
}

function actionCourante() {
  if (etat.phase === 'finiEchec') reinitialiserChaine();
  else if (etat.phase === 'finiOk') {
    if (etat.niveau < NIVEAUX.length - 1) construireNiveau(etat.niveau + 1);
    else if (etat.enXR) { majMenuXR(); uiXR.ouvrirMenu(); }
    else ecran.aller('niveaux');
  }
}
/* refaire le niveau en gardant ses dominos, pour aller chercher une étoile */
function refaire() { if (etat.phase === 'finiOk' || etat.phase === 'finiEchec') reinitialiserChaine(); }
btnRefaire.addEventListener('click', refaire);
btnAction.addEventListener('click', actionCourante);
btnLancer.addEventListener('click', lancer);
/* Un seul basculement, appelé par le bouton HTML comme par la barre 3D :
   le son ne peut pas se désynchroniser entre les deux interfaces. */
function basculerSon() {
  etat.sonActif = !etat.sonActif;
  uiXR.setSon(etat.sonActif);
}

/* ---------- Menus à l'écran (shared/ludaro-ecran.js) ---------- */
const nomNiveau = i => (i + 1) + '. ' + NIVEAUX[i].nom;
function choisirNiveau(i) { construireNiveau(i); }
function itemsNiveaux() {
  return NIVEAUX.map((niv, i) => ({
    label: nomNiveau(i),
    temps: dessinEtoiles(nbEtoiles(niv.id)),
    couleurTemps: nbEtoiles(niv.id) ? LudaroTokens.color.accent : undefined,
    accent: i === etat.niveau,
    action: () => choisirNiveau(i),
  }));
}
/* à l'écran, un titre par monde avec ses étoiles */
function niveauxParMonde() {
  return itemsNiveaux().flatMap((it, i) => i % 4 ? [it] : [
    { titre: MONDES[i / 4], temps: NIVEAUX.slice(i, i + 4).reduce((a, n) => a + nbEtoiles(n.id), 0) + '/12' }, it]);
}
function accueillir() { choisirNiveau(etat.niveau); ecran.aller('accueil'); }
const ecran = LudaroEcran({
  jouer: () => choisirNiveau(etat.niveau),
  recommencer: () => choisirNiveau(etat.niveau),
  quitter: () => choisirNiveau(etat.niveau),
  niveau: () => nomNiveau(etat.niveau),
  niveaux: niveauxParMonde,
  msgNiveaux: () => (LANGUE==="en"?"{0} stars out of {1}":LANGUE==="es"?"{0} estrellas de {1}":LANGUE==="eo"?"{0} steloj el {1}":'{0} étoiles sur {1}').replace('{0}', totalEtoiles()).replace('{1}', NIVEAUX.length * 3),
  son: () => etat.sonActif, basculerSon,
  entrerAR,
  change: p => { if (p) { fantome.setEnabled(false); surligner(null); } },
});
let casque = null;   // menu du casque, créé avec la session
/* Un menu ouvert, à l'écran ou au casque, met la partie en pause */
const enPause = () => (etat.enXR ? uiXR.menuEstOuvert() || !!(casque && casque.ouvert) : ecran.ouvert);

/* ---------- Placement à la souris (fantôme + clic) ---------- */
const fantome = BABYLON.MeshBuilder.CreateBox('fantome',
  { width: DOM_W, height: DOM_H, depth: DOM_T }, scene);
fantome.material = matFantomeOk;
fantome.isPickable = false;
fantome.setEnabled(false);
let rotFantome = Math.PI / 2;
let rotManuelle = 0;      // ce que le joueur ajoute avec les flèches, remis à zéro après la pose
let fantomeValide = false;
/* dernière position du pointeur sur le canvas : sert à rejouer la validation
   de la pose quand on pivote le domino sans bouger la souris */
const souris = { x: 0, y: 0 };

/* Le domino se tourne seul pour prolonger la chaîne. Près d'un voisin orienté
   `a`, dans la direction `v`, l'arc qui part de ce voisin arrive avec l'angle
   2v - a : en posant des points le long d'une courbe, on obtient la courbe. */
function rotationNaturelle(lx, lz) {
  let mieux = null, dMin = 0.125;
  for (const d of etat.dominos) {
    const l = Math.hypot(lx - d.init.pos.x, lz - (d.init.pos.z - TABLE_Z));
    if (l > 0.012 && l < dMin) { dMin = l; mieux = d; }
  }
  if (!mieux) return Math.PI / 2;
  const v = Math.atan2(lx - mieux.init.pos.x, lz - (mieux.init.pos.z - TABLE_Z));
  let e = v - mieux.init.rot;
  e -= Math.PI * Math.round(e / Math.PI);           // un domino se lit dans les deux sens
  if (Math.abs(e) > Math.PI / 4) return mieux.init.rot;   // à côté du voisin, pas devant
  return v + Math.max(-0.45, Math.min(0.45, e));
}

function majFantome(px, py) {
  if (etat.phase !== 'placement' || etat.stock <= 0 || etat.enXR) {
    fantome.setEnabled(false);
    return;
  }
  const pick = scene.pick(px, py, m => m.metadata && m.metadata.support);
  if (!pick || !pick.hit) {
    fantome.setEnabled(false);
    return;
  }
  const lx = pick.pickedPoint.x;
  const lz = pick.pickedPoint.z - TABLE_Z;
  rotFantome = rotationNaturelle(lx, lz) + rotManuelle;
  fantomeValide = placementValide(lx, lz, rotFantome);
  fantome.setEnabled(true);
  fantome.position.set(lx, TABLE_H + infoPose(lx, lz, rotFantome).h + DOM_H / 2, TABLE_Z + lz);
  fantome.rotation.set(0, rotFantome, 0);
  fantome.material = fantomeValide ? matFantomeOk : matFantomeKo;
}

function domJoueurSousCurseur(px, py) {
  const pick = scene.pick(px, py, m => m.metadata && m.metadata.domino &&
    m.metadata.type === 'joueur' && m.metadata.stockIndex === undefined);
  return (pick && pick.hit) ? etat.dominos.find(x => x.mesh === pick.pickedMesh) : null;
}

function clic(px, py) {
  if (etat.phase !== 'placement' || etat.enXR) return;
  /* on revalide à la position réelle du clic : le fantôme peut être périmé
     (rotation au clavier ou aux boutons, tap sans survol préalable) et on ne
     doit jamais poser sur un emplacement que placementValide() refuse */
  majFantome(px, py);
  /* priorité à la pose : tant que l'emplacement visé est valide, un clic pose
     un domino. On ne reprend un domino déjà posé que si la pose est refusée là
     (typiquement parce qu'on clique pile dessus) : ça évite de reprendre un
     voisin par erreur en voulant en poser un à côté. */
  if (etat.stock > 0 && fantome.isEnabled() && fantomeValide) {
    ajouterDomino(fantome.position.x, fantome.position.z - TABLE_Z, rotFantome, 'joueur');
    etat.stock--;
    rotManuelle = 0;
    sonPose();
    majHUD();
    return;
  }
  /* reprise d'un domino posé par le joueur (clic direct dessus) */
  const d = domJoueurSousCurseur(px, py);
  if (d) {
    if (domSurvol === d) surligner(null);
    retirerDomino(d);
    etat.stock++;
    sonReprise();
    majHUD();
  }
}

/* surbrillance du domino visé pour reprise : on voit ce qu'un clic va reprendre
   quand la pose n'est pas possible à cet endroit */
let domSurvol = null;
function surligner(d) {
  if (domSurvol === d) return;
  if (domSurvol && domSurvol.mesh) domSurvol.mesh.renderOverlay = false;
  domSurvol = d;
  if (d) {
    d.mesh.renderOverlay = true;
    d.mesh.overlayColor = BABYLON.Color3.FromHexString('#ff6b6b');
    d.mesh.overlayAlpha = 0.35;
  }
  canvas.style.cursor = d ? 'pointer' : '';
}

function majSurvol(px, py) {
  if (etat.phase !== 'placement' || etat.enXR) { surligner(null); return; }
  /* on ne propose la reprise que si la pose n'est pas prioritaire ici */
  surligner((fantome.isEnabled() && fantomeValide && etat.stock > 0)
    ? null : domJoueurSousCurseur(px, py));
}

/* pivote le fantôme et l'affiche tout de suite (sans attendre un
   mouvement de souris). La hauteur de pose ET la validité dépendent de la
   rotation (une pose à cheval sur deux marches est refusée) : on rejoue donc
   toute la validation. Sans ça le fantôme restait vert après rotation et le
   clic posait un domino en porte-à-faux au bord d'une marche, qui basculait
   dès qu'il était réveillé. */
function tournerFantome(sens) {
  rotManuelle += sens * ROT_PAS;
  majFantome(souris.x, souris.y);
  majSurvol(souris.x, souris.y);
}

/* reprend le dernier domino posé par le joueur */
function annulerDernier() {
  if (etat.phase !== 'placement') return;
  for (let i = etat.dominos.length - 1; i >= 0; i--) {
    if (etat.dominos[i].type === 'joueur') {
      retirerDomino(etat.dominos[i]);
      etat.stock++;
      sonReprise();
      majHUD();
      return;
    }
  }
}

/* reprend tous les dominos posés par le joueur */
function toutRetirer() {
  if (etat.phase !== 'placement') return;
  let n = 0;
  for (let i = etat.dominos.length - 1; i >= 0; i--) {
    if (etat.dominos[i].type === 'joueur') {
      retirerDomino(etat.dominos[i]);
      n++;
    }
  }
  if (!n) return;
  etat.stock += n;
  sonReprise();
  majHUD();
}

let pointerDown = null;
canvas.addEventListener('pointerdown', e => {
  pointerDown = { x: e.clientX, y: e.clientY };
  /* au doigt il n'y a pas de survol : le fantôme apparaît dès le contact,
     on voit où le domino va se poser avant de lever le doigt */
  if (e.pointerType === 'touch') {
    souris.x = e.clientX;
    souris.y = e.clientY;
    majFantome(e.clientX, e.clientY);
  }
});
canvas.addEventListener('pointerup', e => {
  if (!pointerDown) return;
  const dx = e.clientX - pointerDown.x;
  const dy = e.clientY - pointerDown.y;
  if (dx * dx + dy * dy < 100) clic(e.clientX, e.clientY);
  pointerDown = null;
});
canvas.addEventListener('pointermove', e => {
  souris.x = e.clientX;
  souris.y = e.clientY;
  majFantome(e.clientX, e.clientY);
  majSurvol(e.clientX, e.clientY);
});

addEventListener('keydown', e => {
  /* menu ouvert : il prend le clavier, sinon Espace lancerait la chaîne */
  if (ecran.ouvert) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); annulerDernier(); }
  else if (k === 'a' || k === 'arrowleft') { e.preventDefault(); tournerFantome(1); }
  else if (k === 'e' || k === 'arrowright') { e.preventDefault(); tournerFantome(-1); }
  else if (k === ' ') { e.preventDefault(); lancer(); }
  else if (k === 'r' && (etat.phase === 'finiEchec')) reinitialiserChaine();
});

function lierBouton(id, action) {
  document.getElementById(id).addEventListener('click', function (e) {
    action();
    e.currentTarget.blur(); /* évite que Espace re-déclenche le bouton */
  });
}
lierBouton('btnRotG', () => tournerFantome(1));
lierBouton('btnRotD', () => tournerFantome(-1));
lierBouton('btnAnnuler', annulerDernier);
lierBouton('btnVider', toutRetirer);

/* ---------- WebXR : passthrough AR + placement à la main ---------- */
let xr = null;
let mainQuiTient = null; // { ctrl, mesh, origine:'stock'|'pose', yaw0 }

/* Interface immersive : mobilier de la table, partagé par tous les jeux
   (voir shared/ludaro-xrui.js). Elle n'existe qu'en casque, où le HTML
   n'est pas visible ; sur écran, l'interface reste le DOM et celle-ci est
   masquée. Rien ne suit le regard : tout est posé une fois pour toutes.

   Le joueur est debout en Z_JOUEUR, du côté -Z (comme la caméra desktop),
   face à la table, regard vers +Z : c'est le côté pour lequel les niveaux
   sont écrits, donc le vert (départ) tombe à gauche et le rouge à droite. Le
   mobilier est retourné (lacet PI) pour faire face au joueur.

     Le TABLEAU est monté sur deux montants plantés au bord opposé de la
     table, comme un tableau de scores de vrai domino rally : il est dans
     l'axe du regard, derrière le parcours, sans jamais le masquer. Il est
     à ~1,6 m, donc agrandi d'autant pour rester lisible.

     Le PUPITRE est encastré au bord près du joueur, juste hors du plateau :
     les touches tombent sous les mains sans jamais empiéter sur le parcours,
     et il est assez bas pour qu'on voie la table par-dessus.

     Le MENU se dresse au-dessus du pupitre, à ~0,7 m : c'est une liste
     qu'on lit et qu'on pointe, elle vient au joueur au lieu d'aller se
     perdre au fond de la table. */
const Z_JOUEUR = TABLE_Z - TABLE_P / 2 - 0.55;
const Z_PUPITRE = TABLE_Z - TABLE_P / 2 - 0.035;
const Y_TABLEAU = TABLE_H + 0.40;
const Z_TABLEAU = TABLE_Z + TABLE_P / 2 + 0.05;
const uiXR = LudaroXRUI.creer(scene, {
  couleursExactes: true,
  tableau: {
    position: new BABYLON.Vector3(0, Y_TABLEAU, Z_TABLEAU),
    yaw: Math.PI,   // face au joueur, désormais du côté -Z
    echelle: LudaroXRUI.echellePour(Math.abs(Z_JOUEUR - Z_TABLEAU)),
    poseSur: TABLE_H,   // les montants descendent jusqu'au plateau
  },
  pupitre: { position: new BABYLON.Vector3(0, TABLE_H, Z_PUPITRE), yaw: Math.PI },
  menu: { position: new BABYLON.Vector3(0, TABLE_H + 0.34, Z_PUPITRE + 0.04), yaw: Math.PI },
  onAction: actionXR,
  onMenu: () => casque && casque.ouvrir(),
  onSon: basculerSon,
  onAction2: action2XR,
  action2Label: (LANGUE==="en"?"Clear":LANGUE==="es"?"Vaciar":LANGUE==="eo"?"Malplenigi":'Vider'),
  action2Width: 0.1,
});

/* La légende ne dépend que des règles du jeu : elle est identique à celle
   du HUD HTML, pastille comprise. */
const LEGENDE_XR = [
  { c: '#2f9e57', t: (LANGUE==="en"?"Start: the green domino falls first":LANGUE==="es"?"Salida: la ficha verde cae primero":LANGUE==="eo"?"Starto: la verda domeno falas unue":'Départ : le domino vert tombe en premier') },
  { c: '#d24438', t: (LANGUE==="en"?"Finish: the chain must knock over the red one":LANGUE==="es"?"Meta: la cadena debe derribar la roja":LANGUE==="eo"?"Celo: la ĉeno devas renversi la ruĝan":'Arrivée : la chaîne doit renverser le rouge') },
  { c: '#7ed6a4', t: (LANGUE==="en"?"Your dominoes: bring your hand close to take them back":LANGUE==="es"?"Tus fichas: acerca la mano para recuperarlas":LANGUE==="eo"?"Viaj domenoj: alproksimigu la manon por repreni ilin":'Tes dominos : approche la main pour les reprendre') },
];

function majUIXR() {
  let lib = (LANGUE==="en"?"Launch":LANGUE==="es"?"Lanzar":LANGUE==="eo"?"Lanĉi":'Lancer');
  let kind = 'go';
  if (etat.phase === 'finiEchec') { lib = (LANGUE==="en"?"Try again":LANGUE==="es"?"Reintentar":LANGUE==="eo"?"Reprovi":'Réessayer'); kind = 'retry'; }
  else if (etat.phase === 'finiOk') { lib = (LANGUE==="en"?"Next":LANGUE==="es"?"Siguiente":LANGUE==="eo"?"Sekva":'Suivant'); kind = 'next'; }
  else if (etat.phase === 'chaine' || etat.phase === 'arrivee') { lib = '…'; kind = 'wait'; }
  uiXR.setAction({ label: lib, kind: kind });
  uiXR.setAction2(etat.phase === 'finiOk' ? (LANGUE==="en"?"Replay":LANGUE==="es"?"Repetir":LANGUE==="eo"?"Refari":'Refaire') : (LANGUE==="en"?"Clear":LANGUE==="es"?"Vaciar":LANGUE==="eo"?"Malplenigi":'Vider'));

  const niv = NIVEAUX[etat.niveau];
  uiXR.setTitre((etat.niveau + 1) + '. ' + niv.nom);
  uiXR.setHUD([
    { k: (LANGUE==="en"?"Stock":LANGUE==="es"?"Reserva":LANGUE==="eo"?"Rezervo":'Stock'), pips: { n: niv.stock, on: etat.stock } },
    { k: (LANGUE==="en"?"Chain":LANGUE==="es"?"Cadena":LANGUE==="eo"?"Ĉeno":'Chaîne'), v: etat.tombes + '/' + etat.dominos.length },
    { k: (LANGUE==="en"?"Stars":LANGUE==="es"?"Estrellas":LANGUE==="eo"?"Steloj":'Étoiles'), v: totalEtoiles() + '/' + NIVEAUX.length * 3 },
  ]);
  uiXR.setLegende(LEGENDE_XR);
  uiXR.setAide(etat.niveau ? '★ ' + textesObjectifs(niv).join(' · ') : (LANGUE==="en"?"Bring your hand to a domino in the reserve and squeeze the trigger":LANGUE==="es"?"Acerca la mano a una ficha de la reserva y aprieta el gatillo":LANGUE==="eo"?"Alproksimigu la manon al domeno en la rezervo kaj premu la ellasilon":'Approche la main d’un domino de la réserve et serre la gâchette'));
  uiXR.setSon(etat.sonActif);
}

/* Le menu 3D reprend les niveaux et les records du menu HTML : en casque
   on doit pouvoir changer de niveau sans retirer le casque. */
function majMenuXR() {
  uiXR.setMenu({
    titre: (LANGUE==="en"?"Levels":LANGUE==="es"?"Niveles":LANGUE==="eo"?"Niveloj":'Niveaux'),
    msg: (LANGUE==="en"?"{0} stars out of {1}":LANGUE==="es"?"{0} estrellas de {1}":LANGUE==="eo"?"{0} steloj el {1}":'{0} étoiles sur {1}').replace('{0}', totalEtoiles()).replace('{1}', NIVEAUX.length * 3),
    items: itemsNiveaux(),
    parPage: 4,   // un monde par page
    titrePage: i => MONDES[i],
  });
}

/* à gauche de Lancer : reprendre tous ses dominos, ou refaire le niveau */
function action2XR() { if (etat.phase === 'placement') toutRetirer(); else refaire(); }
function actionXR() {
  sonPose();
  if (etat.phase === 'placement') lancer();
  else actionCourante();
}

/* Appelé au clic : le navigateur exige un geste pour ouvrir l'AR */
async function entrerAR(depuisAccueil) {
  if (!xr) return;
  ecran.erreur('');
  try {
    await xr.baseExperience.enterXRAsync('immersive-ar', 'local-floor');
    if (depuisAccueil) choisirNiveau(etat.niveau);
  } catch (e) { ecran.erreur((LANGUE==="en"?"AR could not start.":LANGUE==="es"?"La RA no ha podido iniciarse.":LANGUE==="eo"?"AR ne povis startiĝi.":'L’AR n’a pas pu démarrer.')); console.warn(e); }
}

async function initXR() {
  if (!await ecran.arPossible()) return;

  xr = await scene.createDefaultXRExperienceAsync({
    disableDefaultUI: true,
    disableTeleportation: true,
  });
  ecran.arPrete();
  casque = LudaroCasque({
    scene, xr, ui: uiXR, enXR: () => etat.enXR,
    infos: () => nomNiveau(etat.niveau) + ' · ' + textesObjectifs(NIVEAUX[etat.niveau]).join(', '),
    regles: (LANGUE==="en"?"Link the green domino to the red one with yours, then press Launch. Take a domino from the reserve with the trigger and release it where you want. It is green if the spot is good. Bring your hand to a placed domino to take it back. Three stars per level: succeed, keep some dominoes, knock everything down.":LANGUE==="es"?"Une la ficha verde con la roja usando las tuyas y pulsa Lanzar. Coge una ficha de la reserva con el gatillo y suéltala donde quieras. Está verde si el sitio es bueno. Acerca la mano a una ficha colocada para recuperarla. Tres estrellas por nivel: lograrlo, guardar fichas y tirarlo todo.":LANGUE==="eo"?"Ligu la verdan domenon al la ruĝa per la viaj, poste premu Lanĉi. Prenu domenon el la rezervo per la ellasilo kaj lasu ĝin kie vi volas. Ĝi estas verda se la loko taŭgas. Alproksimigu la manon al metita domeno por repreni ĝin. Tri steloj por nivelo: sukcesi, konservi domenojn, faligi ĉion.":'Relie le domino vert au rouge avec les tiens, puis appuie sur Lancer. Prends un domino dans la réserve avec la gâchette, et relâche-le où tu veux. Il est vert si la place est bonne. Approche la main d’un domino posé pour le reprendre. Trois étoiles par niveau : réussir, garder des dominos, tout faire tomber.'),
    niveaux: () => { majMenuXR(); uiXR.ouvrirMenu(); },
    recommencer: () => choisirNiveau(etat.niveau),
    son: () => etat.sonActif, basculerSon,
  });

  /* Recentrage : la position initiale en XR dépend de la pose physique du
     casque, la table pouvait donc apparaître n'importe où (voire derrière).
     On replace la caméra XR debout devant la table, face à elle ; Babylon
     ajuste l'espace de référence en conséquence. Relancé quelques frames
     après l'entrée en session et après un recentrage système du casque. */
  let recentrageFrames = 0;
  const YAW_CIBLE = 0;   // face à la table depuis le côté -Z, regard vers +Z (comme le desktop)
  function recentrerXR() {
    const cam = xr.baseExperience.camera;
    /* On ne réécrit pas l'orientation du casque : Babylon ne déplace pas la
       caméra, il convertit l'écart entre la pose suivie et celle qu'on écrit
       en décalage d'espace de référence. Imposer un lacet pur pendant que la
       tête est penchée vers la table embarque donc l'inverse de ce tangage
       dans le décalage, et c'est tout le monde qui penche. On se contente
       d'ajouter une rotation autour de la verticale du monde : l'écart reste
       un lacet pur, l'horizon reste horizontal. */
    const avant = BABYLON.Vector3.Zero();
    BABYLON.Vector3.Forward().rotateByQuaternionToRef(cam.rotationQuaternion, avant);
    const lacet = Math.atan2(avant.x, avant.z);
    /* corr en premier dans le produit : c'est l'ordre qui applique le lacet
       dans le repère du monde et non dans celui de la tête (même ordre que la
       téléportation de Babylon). Inversé, il repencherait la scène. */
    const corr = BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Y, YAW_CIBLE - lacet);
    cam.rotationQuaternion = corr.multiply(cam.rotationQuaternion);
    cam.position = new BABYLON.Vector3(0, cam.position.y, Z_JOUEUR);
  }
  let espaceEcoute = null;
  function ecouterResetEspace() {
    const rs = xr.baseExperience.sessionManager.referenceSpace;
    if (!rs || rs === espaceEcoute || !rs.addEventListener) return;
    espaceEcoute = rs;
    try {
      rs.addEventListener('reset', () => { recentrageFrames = 10; });
    } catch (e) { /* rien */ }
  }
  xr.baseExperience.sessionManager.onXRFrameObservable.add(() => {
    if (!etat.enXR) return;
    ecouterResetEspace();
    if (recentrageFrames > 0 && --recentrageFrames === 0) recentrerXR();
  });

  xr.baseExperience.onStateChangedObservable.add(s => {
    if (s === BABYLON.WebXRState.IN_XR) {
      etat.enXR = true;
      // En AR (passthrough), le fond doit être transparent pour voir la pièce
      const session = xr.baseExperience.sessionManager.session;
      const blend = session && session.environmentBlendMode;
      etat.modeAR = blend === 'additive' || blend === 'alpha-blend';
      espaceEcoute = null;
      recentrageFrames = 10;
      /* le rendu d'écran passe par une image finale que le casque n'a pas : les
         matières font alors elles-mêmes la conversion, sinon tout est sombre */
      scene.imageProcessingConfiguration.applyByPostProcess = false;
      if (etat.modeAR) {
        scene.clearColor = new BABYLON.Color4(0, 0, 0, 0);
        sol.setEnabled(false);
        ciel.setEnabled(false);
      }
      uiXR.fermerMenu();
      uiXR.setEnabled(true);
      fantome.setEnabled(false);
      ecran.fermer();
      majMenuXR();
      majHUD();
    } else if (s === BABYLON.WebXRState.NOT_IN_XR) {
      etat.enXR = false;
      etat.modeAR = false;
      scene.imageProcessingConfiguration.applyByPostProcess = true;
      scene.clearColor = BABYLON.Color4.FromHexString(FOND);
      sol.setEnabled(true);
      ciel.setEnabled(true);
      uiXR.setEnabled(false);
      if (mainQuiTient) lacherVR(mainQuiTient.ctrl, true);
      casque.ranger();
      majHUD();
      ecran.aller('pause');
    }
  });

  xr.input.onControllerAddedObservable.add(ctrl => {
    ctrl.onMotionControllerInitObservable.add(mc => {
      const comp = mc.getComponent('xr-standard-trigger');
      if (!comp) return;
      comp.onButtonStateChangedObservable.add(() => {
        if (comp.changes.pressed) {
          if (comp.pressed) saisirVR(ctrl);
          else lacherVR(ctrl, false);
        }
      });
    });
  });
}

function gripDe(ctrl) {
  return ctrl.grip || ctrl.pointer;
}

function saisirVR(ctrl) {
  if (!etat.enXR || mainQuiTient || casque.occupe || uiXR.menuEstOuvert()) return;
  const grip = gripDe(ctrl);
  if (!grip) return;
  const p = grip.absolutePosition;

  /* pupitre : la main enfonce la touche qu'elle atteint. Il est hors du
     plateau, on ne risque donc pas d'y toucher en posant un domino. */
  const tou = uiXR.toucheSous(p);
  if (tou) {
    uiXR.presserTouche(tou);
    return;
  }
  if (etat.phase !== 'placement') return;

  /* saisie dans la réserve */
  for (const m of stockMeshes) {
    if (m.isEnabled() && BABYLON.Vector3.Distance(p, m.absolutePosition) < VR_GRAB_DIST) {
      const tenu = creerDominoMesh('joueur');
      tenu.isPickable = false;
      mainQuiTient = { ctrl: ctrl, mesh: tenu, origine: 'stock', yaw0: yawDe(ctrl) };
      etat.stock--;
      sonReprise();
      majHUD();
      return;
    }
  }
  /* reprise d'un domino déjà posé par le joueur */
  for (const d of etat.dominos) {
    if (d.type === 'joueur' && BABYLON.Vector3.Distance(p, d.mesh.absolutePosition) < VR_GRAB_DIST) {
      retirerDomino(d);
      const tenu = creerDominoMesh('joueur');
      tenu.isPickable = false;
      mainQuiTient = { ctrl: ctrl, mesh: tenu, origine: 'pose', yaw0: yawDe(ctrl) };
      sonReprise();
      majHUD();
      return;
    }
  }
}

function lacherVR(ctrl, forcerRetour) {
  if (!mainQuiTient || mainQuiTient.ctrl !== ctrl) return;
  const mesh = mainQuiTient.mesh;
  const lx = mesh.position.x;
  const lz = mesh.position.z - TABLE_Z;
  const yaw = yawPose(mainQuiTient);
  mesh.dispose();
  mainQuiTient = null;
  fantome.setEnabled(false);
  if (!forcerRetour && etat.phase === 'placement' && placementValide(lx, lz, yaw)) {
    /* pose : snap vertical à hauteur exacte, corps endormi */
    ajouterDomino(lx, lz, yaw, 'joueur');
    sonPose();
  } else {
    etat.stock++; /* retour à la réserve */
    if (!forcerRetour) sonRefus();
  }
  majHUD();
}

/* En casque, le fantôme suit le domino tenu et montre, avant de lâcher, où
   il va se poser (à la hauteur de la marche visée) : vert si la pose est
   acceptée, rouge sinon. Hors du plateau, rien : il n'y a pas de pose. */
function majFantomeVR() {
  if (!mainQuiTient || etat.phase !== 'placement') { fantome.setEnabled(false); return; }
  const m = mainQuiTient.mesh;
  const lx = m.position.x;
  const lz = m.position.z - TABLE_Z;
  if (Math.abs(lx) > TABLE_L / 2 || Math.abs(lz) > TABLE_P / 2 ||
      m.position.y < TABLE_H - 0.05) {
    fantome.setEnabled(false);
    return;
  }
  const yaw = yawPose(mainQuiTient);
  const ok = placementValide(lx, lz, yaw);
  fantome.setEnabled(true);
  fantome.position.set(lx, TABLE_H + infoPose(lx, lz, yaw).h + DOM_H / 2, m.position.z);
  fantome.rotation.set(0, yaw, 0);
  fantome.material = ok ? matFantomeOk : matFantomeKo;
}

/* Au casque aussi, le domino se tourne seul dans la suite de la chaîne. Le
   poignet ne compte qu'au-delà de 20° depuis la prise, pour corriger. */
function yawPose(tenu) {
  let e = yawDe(tenu.ctrl) - tenu.yaw0;
  e = Math.atan2(Math.sin(e), Math.cos(e));
  const mou = 0.35, plus = Math.abs(e) < mou ? 0 : e - Math.sign(e) * mou;
  return rotationNaturelle(tenu.mesh.position.x, tenu.mesh.position.z - TABLE_Z) + plus;
}
function yawDe(ctrl) {
  const grip = gripDe(ctrl);
  if (!grip) return 0;
  const d = grip.getDirection(BABYLON.Axis.Z);
  /* VR_TWIST à valider sur casque réel : inverser le signe si la rotation
     du domino part du mauvais côté */
  return Math.atan2(d.x, d.z);
}

/* ---------- Boucle principale ---------- */
let tSuivi = 0;
scene.onBeforeRenderObservable.add(() => {
  const dt = engine.getDeltaTime() / 1000;
  if (casque) casque.image();
  const pause = enPause();
  scene.physicsEnabled = !pause;

  if (mainQuiTient) {
    const grip = gripDe(mainQuiTient.ctrl);
    if (grip) {
      mainQuiTient.mesh.position.copyFrom(grip.absolutePosition);
      mainQuiTient.mesh.position.y -= 0.03;
      mainQuiTient.mesh.rotationQuaternion = null;
      mainQuiTient.mesh.rotation.set(0, yawPose(mainQuiTient), 0);
    }
    majFantomeVR();
  }
  suivreCamera(dt);
  if (!pause) animerHesitant(dt);

  /* retour visuel du pupitre : la touche d'action s'éclaircit sous la main,
     et chaque touche remonte de son enfoncement */
  if (etat.enXR && xr) {
    let survol = false;
    for (const c of xr.input.controllers) {
      const g = gripDe(c);
      if (g && uiXR.hitAction(g.absolutePosition)) { survol = true; break; }
    }
    uiXR.setHover(survol);
    uiXR.update(dt);
  }

  if (pause) return;
  tSuivi += dt;
  if (tSuivi > 0.1) {
    suivreChaine(tSuivi);
    tSuivi = 0;
  }
});

/* ---------- Démarrage ---------- */
(async function () {
  ajusterCadrage();
  await initPhysique();
  await initXR();
  /* confettis prêts d'avance : pas de compilation de shader au moment de la
     victoire, qui ferait saccader l'image en casque */
  confettis.push(creerConfettis(), creerConfettis());
  construireNiveau(0);
  ecran.aller('accueil');
  engine.runRenderLoop(() => scene.render());
  scene.executeWhenReady(() => window.LudaroLoader && LudaroLoader.hide());
})();
addEventListener('resize', () => { engine.resize(); ajusterCadrage(); });
