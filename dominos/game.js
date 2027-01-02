/* =====================================================================
   DOMINOS  (v0.3), Ludaro Lab
   Structure séparée : config.js, levels.js, game.js.
   - Placement libre de dominos pour compléter une chaîne (souris, doigt ou VR)
   - 8 niveaux : ligne droite, virage, slalom, étage, descente, fourche
     (deux arrivées), la bille (rampe + bille), la falaise (chute depuis une
     terrasse haute + rampe + bille). Records rangés par identifiant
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
  score: 0,
  dominos: [],          // { mesh, agg, init:{pos,rot}, type, tombe }
  billes: [],           // { mesh, agg, init } (niveau à bille)
  tombes: 0,
  phase: 'chargement',  // placement | chaine | finiOk | finiEchec | termine
  calmeDepuis: 0,
  enXR: false,
  modeAR: false,
  sonActif: true,
};

/* ---------- Moteur / scène ---------- */
const canvas = document.getElementById('vue');
const engine = new BABYLON.Engine(canvas, true, { stencil: true });
const scene = new BABYLON.Scene(engine);
scene.clearColor = BABYLON.Color4.FromHexString('#0a0a0fff');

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
hemi.groundColor = BABYLON.Color3.FromHexString('#3a2c1e');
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

/* domino classique : face avec liseré, ligne médiane et points (3 en haut,
   5 en bas), dos et tranches unis. Atlas 512x512 : moitié gauche = face
   (ratio 1:2), moitié droite = matière unie pour les tranches. */
function texDomino(nom, corps, encre) {
  const dt = new BABYLON.DynamicTexture(nom, { width: 512, height: 512 }, scene, true);
  const ctx = dt.getContext();
  ctx.fillStyle = corps;
  ctx.fillRect(0, 0, 512, 512);
  /* léger grain sur toute la matière */
  for (let i = 0; i < 500; i++) {
    const v = Math.random();
    ctx.fillStyle = v < 0.5
      ? 'rgba(255,255,255,' + (0.05 * Math.random()).toFixed(3) + ')'
      : 'rgba(40,25,10,' + (0.06 * Math.random()).toFixed(3) + ')';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }
  /* face (moitié gauche) : liseré fin */
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = encre;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 484);
  ctx.globalAlpha = 1;
  /* ligne médiane */
  ctx.fillStyle = encre;
  ctx.fillRect(26, 250, 204, 12);
  /* points : 3 en diagonale en haut, 5 en quinconce en bas */
  const pip = (cx, cy) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
  };
  pip(78, 72); pip(128, 131); pip(178, 190);
  pip(78, 318); pip(178, 318); pip(128, 381); pip(78, 444); pip(178, 444);
  dt.update();
  return dt;
}

function matDomino(nom, corps, encre) {
  const m = new BABYLON.StandardMaterial(nom, scene);
  m.diffuseTexture = texDomino('t_' + nom, corps, encre);
  m.specularColor = new BABYLON.Color3(0.22, 0.2, 0.18);
  m.specularPower = 48;
  return m;
}

/* la face des dominos (avant/arrière) prend la moitié gauche de l'atlas,
   les tranches la moitié droite (matière unie) */
const FACEUV_DOMINO = [];
for (let i = 0; i < 6; i++) {
  FACEUV_DOMINO.push(i < 2
    ? new BABYLON.Vector4(0, 0, 0.5, 1)
    : new BABYLON.Vector4(0.5, 0, 1, 1));
}

/* palette : ivoire chaud (fixes), vert pâle (joueur),
   vert Ludaro profond (départ), rouge (arrivée) */
const matDomFixe = matDomino('domFixe', '#efe4cb', '#463726');
const matDomJoueur = matDomino('domJoueur', '#7ed6a4', '#12643a');
/* halo vert : on distingue tout de suite ses propres dominos des fixes */
matDomJoueur.emissiveColor = BABYLON.Color3.FromHexString('#1c5c38');
const matDomStarter = matDomino('domStarter', '#2f9e57', '#eaf6ee');
const matDomCible = matDomino('domCible', '#d24438', '#f6e9e0');

const matFantomeOk = new BABYLON.StandardMaterial('fantomeOk', scene);
matFantomeOk.diffuseColor = BABYLON.Color3.FromHexString('#4ade80');
matFantomeOk.emissiveColor = BABYLON.Color3.FromHexString('#14532d');
matFantomeOk.alpha = 0.5;
const matFantomeKo = new BABYLON.StandardMaterial('fantomeKo', scene);
matFantomeKo.diffuseColor = BABYLON.Color3.FromHexString('#ff6b6b');
matFantomeKo.emissiveColor = BABYLON.Color3.FromHexString('#5c1f1f');
matFantomeKo.alpha = 0.5;

/* table en noyer moyen chaud ; marches en noyer clair (même essence, à peine
   plus claire que le plateau) avec vrai grain de bois pour lire le relief sans
   couleur criarde */
const matPlateau = new BABYLON.StandardMaterial('plateau', scene);
matPlateau.diffuseTexture = texBois('tPlateau', '#6e4c2c');
matPlateau.specularColor = new BABYLON.Color3(0.12, 0.1, 0.08);
const matMarche = new BABYLON.StandardMaterial('marche', scene);
matMarche.diffuseTexture = texBois('tMarche', '#7d5730');
matMarche.specularColor = new BABYLON.Color3(0.1, 0.08, 0.06);
const matChene = new BABYLON.StandardMaterial('chene', scene);
matChene.diffuseColor = BABYLON.Color3.FromHexString('#8a6134');
matChene.specularColor = new BABYLON.Color3(0.12, 0.1, 0.07);
const matNoyer = new BABYLON.StandardMaterial('noyer', scene);
matNoyer.diffuseColor = BABYLON.Color3.FromHexString('#54371f');
matNoyer.specularColor = new BABYLON.Color3(0.1, 0.08, 0.06);
const matSol = new BABYLON.StandardMaterial('sol', scene);
matSol.diffuseTexture = texBois('tSol', '#3a2818');
matSol.specularColor = BABYLON.Color3.Black();
/* bille acier poli */
const matBille = new BABYLON.StandardMaterial('bille', scene);
matBille.diffuseColor = BABYLON.Color3.FromHexString('#b9c0c8');
matBille.specularColor = new BABYLON.Color3(0.9, 0.9, 0.95);
matBille.specularPower = 96;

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

for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
  const pied = BABYLON.MeshBuilder.CreateCylinder('pied',
    { height: TABLE_H - PLATEAU_EP, diameter: 0.05, tessellation: 14 }, scene);
  pied.material = matNoyer;
  pied.position.set(sx * (TABLE_L / 2 - 0.09), (TABLE_H - PLATEAU_EP) / 2, TABLE_Z + sz * (TABLE_P / 2 - 0.09));
  decor.push(pied);
}

const sol = BABYLON.MeshBuilder.CreateBox('sol', { width: 9, height: 0.05, depth: 9 }, scene);
sol.position.y = -0.025;
sol.material = matSol;
sol.receiveShadows = true;
decor.push(sol);

/* ---------- Physique ---------- */
let statiquesNiveau = [];
async function initPhysique() {
  const hk = await HavokPhysics();
  const plugin = new BABYLON.HavokPlugin(true, hk);
  scene.enablePhysics(new BABYLON.Vector3(0, -9.81, 0), plugin);
  const pe = scene.getPhysicsEngine();
  if (pe && pe.setSubTimeStep) pe.setSubTimeStep(1000 / 240);
  // Havok est prêt : c'est la plus longue attente sur Quest (compilation du
  // WASM), on la matérialise par un vrai palier sur la barre de chargement.
  if (window.LudaroLoader) LudaroLoader.jalon(76);

  /* statiques permanents : plateau (boîte fine) + sol invisible (boîte, pas
     de CreateGround : boîte dégénérée côté Havok) */
  plateau.computeWorldMatrix(true);
  new BABYLON.PhysicsAggregate(plateau, BABYLON.PhysicsShapeType.BOX,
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
function sonPose() { bip(1250, 0.05, 'sine', 0.08); }
function sonReprise() { bip(700, 0.06, 'sine', 0.07); }
function sonLancer() { bip(330, 0.1, 'triangle', 0.1); bip(494, 0.12, 'triangle', 0.07, 0.05); }
function sonVictoire() { [659, 830, 988, 1319].forEach((f, i) => bip(f, 0.22, 'triangle', 0.14, i * 0.11)); }
function sonDefaite() { [392, 330, 262].forEach((f, i) => bip(f, 0.28, 'sawtooth', 0.07, i * 0.17)); }
/* pose refusée en casque : le domino retourne à la réserve, on l'entend */
function sonRefus() { bip(240, 0.08, 'triangle', 0.09); bip(180, 0.1, 'triangle', 0.07, 0.07); }

/* ---------- HUD ---------- */
const elNiveau = document.getElementById('nomNiveau');
const elStock = document.getElementById('stock');
const elChaine = document.getElementById('chaine');
const elScore = document.getElementById('valScore');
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
    s += '<span' + (i < etat.stock ? '' : ' class="off"') + '>▮</span>';
  }
  elStock.innerHTML = s;
  elChaine.textContent = etat.tombes + '/' + etat.dominos.length;
  elScore.textContent = etat.score;
  btnLancer.style.display = (etat.phase === 'placement' && !etat.enXR) ? 'block' : 'none';
  elCtrl.style.display = (etat.phase === 'placement' && !etat.enXR) ? 'flex' : 'none';
  const aDesPoses = etat.dominos.some(d => d.type === 'joueur');
  btnAnnuler.disabled = !aDesPoses;
  btnVider.disabled = !aDesPoses;
  majStockMeshes();
  majUIXR();
}

/* ---------- Dominos ---------- */
function creerDominoMesh(type) {
  const m = BABYLON.MeshBuilder.CreateBox('dom',
    { width: DOM_W, height: DOM_H, depth: DOM_T, faceUV: FACEUV_DOMINO }, scene);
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
    if (lx >= ma.x0 && lx <= ma.x1 && Math.abs(lz) <= ma.zw / 2) h = Math.max(h, ma.h);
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
function ajouterDomino(lx, lz, rot, type) {
  const mesh = creerDominoMesh(type);
  const y = TABLE_H + infoPose(lx, lz, rot).h + DOM_H / 2 - CONFIG.ENFONCEMENT;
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
  return true;
}

/* ---------- Marches, pastilles d'aide, plateau de stock ---------- */
let marcheMeshes = [];
let indicesMeshes = [];
let stockMeshes = [];

function construireMarches(niv) {
  for (const m of marcheMeshes) m.dispose();
  marcheMeshes = [];
  for (const a of statiquesNiveau) a.dispose();
  statiquesNiveau = [];
  for (const ma of niv.marches) {
    const w = ma.x1 - ma.x0;
    const b = BABYLON.MeshBuilder.CreateBox('marche',
      { width: w, height: ma.h, depth: ma.zw }, scene);
    b.position.set(ma.x0 + w / 2, TABLE_H + ma.h / 2, TABLE_Z);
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

/* ligne-guide pointillée : montre le trajet à combler du vert au rouge, en
   suivant la hauteur des marches. Sert de repère pour savoir où poser.
   Une fourche en a deux (guide + guide2). */
let guideMeshes = [];
function construireGuide(niv) {
  for (const g of guideMeshes) g.dispose();
  guideMeshes = [];
  for (const trace of [niv.guide, niv.guide2]) {
    if (!trace || trace.length < 2) continue;
    const pts = trace.map(p =>
      new BABYLON.Vector3(p[0], TABLE_H + hauteurSupport(p[0], p[1]) + 0.004, TABLE_Z + p[1]));
    /* nombre de tirets proportionnel à la longueur : même rythme partout */
    let long = 0;
    for (let i = 1; i < pts.length; i++) long += BABYLON.Vector3.Distance(pts[i - 1], pts[i]);
    const g = BABYLON.MeshBuilder.CreateDashedLines('guide',
      { points: pts, dashSize: 5, gapSize: 5, dashNb: Math.max(20, Math.round(long * 110)) }, scene);
    g.color = BABYLON.Color3.FromHexString('#4ade80');
    g.alpha = 0.55;
    g.isPickable = false;
    guideMeshes.push(g);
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
    m.position.set(TABLE_L / 2 - 0.08, TABLE_H + DOM_H / 2, TABLE_Z - 0.3 + i * 0.055);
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
  etat.niveau = i;
  const niv = NIVEAUX[i];
  viderDominos();
  construireMarches(niv);
  construireRampes(niv);
  construireBilles(niv);
  etat.stock = niv.stock;
  etat.tombes = 0;
  etat.phase = 'placement';
  for (const p of niv.fixes) ajouterDomino(p.x, p.z, p.rot, 'fixe');
  starterD = ajouterDomino(niv.starter.x, niv.starter.z, niv.starter.rot, 'starter');
  ciblesD = (niv.cibles || [niv.cible]).map(c => ajouterDomino(c.x, c.z, c.rot, 'cible'));
  construireIndices(niv);
  construireGuide(niv);
  construireStock(niv);
  btnAction.style.display = 'none';
  message(niv.nom, niv.aide || (LANGUE==="en"?"Link the green start domino to the red one with your dominoes":LANGUE==="es"?"Une el dominó verde de salida con el rojo usando tus fichas":LANGUE==="eo"?"Ligu la verdan startan domenon al la ruĝa per viaj domenoj":'Relie le domino vert de départ au domino rouge avec tes dominos'), 4200);
  cadrerVue(true);
  majHUD();
}

/* remet tous les dominos debout (placements du joueur conservés) */
function reinitialiserChaine() {
  for (const d of etat.dominos) {
    if (d.agg) d.agg.dispose();
    d.mesh.position.copyFrom(d.init.pos);
    d.mesh.rotationQuaternion = BABYLON.Quaternion.FromEulerAngles(0, d.init.rot, 0);
    d.mesh.computeWorldMatrix(true);
    d.agg = creerAggDomino(d.mesh);
    d.tombe = false;
  }
  for (const b of etat.billes) {
    if (b.agg) b.agg.dispose();
    b.mesh.position.copyFrom(b.init);
    b.mesh.rotationQuaternion = BABYLON.Quaternion.Identity();
    b.mesh.computeWorldMatrix(true);
    b.agg = creerAggBille(b.mesh);
  }
  etat.tombes = 0;
  etat.phase = 'placement';
  montrerIndices(true);
  montrerGuide(true);
  btnAction.style.display = 'none';
  cacherMessage();
  majHUD();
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
  dernierTombe = starterD;
  const dir = new BABYLON.Vector3(Math.sin(starterD.init.rot), 0, Math.cos(starterD.init.rot));
  const pointe = starterD.mesh.absolutePosition.add(new BABYLON.Vector3(0, DOM_H * 0.42, 0));
  starterD.agg.body.applyImpulse(dir.scale(CONFIG.IMPULSION), pointe);
  majHUD();
}

const vTmp = new BABYLON.Vector3();
function suivreChaine(dt) {
  if (etat.phase !== 'chaine') return;
  let vitesseMax = 0;
  let nouveaux = 0;
  /* on compte TOUT le tour avant de conclure : les dominos du joueur sont
     rangés après le rouge dans etat.dominos, conclure dès le rouge les
     oubliait (chaîne affichée 23/30 et points de chute perdus) */
  for (const d of etat.dominos) {
    if (!d.tombe && d.mesh.getDirection(BABYLON.Axis.Y).y < CONFIG.SEUIL_CHUTE) {
      d.tombe = true;
      etat.tombes++;
      nouveaux++;
      sonClac(etat.tombes / etat.dominos.length);
      dernierTombe = d;
    }
    if (d.agg && d.agg.body) {
      d.agg.body.getLinearVelocityToRef(vTmp);
      const v = vTmp.length();
      if (v > vitesseMax) vitesseMax = v;
    }
  }
  if (ciblesD.length && ciblesD.every(c => c.tombe)) { victoire(); return; }
  if (nouveaux) majHUD();
  /* une bille qui roule maintient la chaîne « vivante » */
  for (const b of etat.billes) {
    if (b.agg && b.agg.body) {
      b.agg.body.getLinearVelocityToRef(vTmp);
      const v = vTmp.length();
      if (v > vitesseMax) vitesseMax = v;
    }
  }
  if (vitesseMax < 0.02) {
    etat.calmeDepuis += dt;
    if (etat.calmeDepuis > CONFIG.CALME_S) defaite();
  } else {
    etat.calmeDepuis = 0;
  }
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

/* En portrait (téléphone), la table de 1,5 m ne tenait pas en largeur à
   1,7 m : on recule juste ce qu'il faut pour la voir d'un bord à l'autre. */
function rayonIdeal() {
  const asp = engine.getAspectRatio(camera) || 1;
  return Math.max(1.7, 0.82 / (Math.tan(camera.fov / 2) * asp));
}
function ajusterCadrage() {
  const r = rayonIdeal();
  camera.upperRadiusLimit = Math.max(3.2, r + 0.6);
  if (camera.radius < r) camera.radius = r;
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
    viseeCam.set(p.x * 0.55, TABLE_H, TABLE_Z + (p.z - TABLE_Z) * 0.55);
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

/* ---------- Records par niveau (menu de sélection) ---------- */
/* Records rangés par identifiant de niveau (NIVEAUX[i].id) et non par rang :
   l'ordre des niveaux peut changer sans attribuer un record au mauvais
   niveau. Les anciens records, rangés par rang (0 à 4), sont repris une fois. */
const ANCIENS_RANGS = ['ligne', 'virage', 'etage', 'bille', 'falaise'];
function chargerScores() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(CONFIG.SCORES_KEY)) || {}; }
  catch (e) { return {}; }
  if (typeof s !== 'object' || Array.isArray(s)) return {};
  let migre = false;
  for (let i = 0; i < ANCIENS_RANGS.length; i++) {
    if (s[i] != null) {
      const id = ANCIENS_RANGS[i];
      if (s[id] == null || s[i] > s[id]) s[id] = s[i];
      delete s[i];
      migre = true;
    }
  }
  if (migre) {
    try { localStorage.setItem(CONFIG.SCORES_KEY, JSON.stringify(s)); } catch (e) {}
  }
  return s;
}
/* On garde le meilleur gain obtenu sur le niveau, pas le score cumulé :
   c'est la seule valeur comparable d'une partie à l'autre.
   Renvoie vrai si c'est un nouveau record (et non le premier passage). */
function sauverScore(id, points) {
  try {
    const s = chargerScores();
    const ancien = s[id];
    if (ancien == null || points > ancien) {
      s[id] = points;
      localStorage.setItem(CONFIG.SCORES_KEY, JSON.stringify(s));
      return ancien != null;
    }
  } catch (e) {}
  return false;
}

function victoire() {
  etat.phase = 'finiOk';
  /* dans un virage, des dominos penchent encore (appuyés sur le voisin)
     quand le rouge tombe : ils ont été touchés, on les compte */
  for (const d of etat.dominos) {
    if (!d.tombe && d.mesh.getDirection(BABYLON.Axis.Y).y < 0.95) {
      d.tombe = true;
      etat.tombes++;
    }
  }
  const bonus = 30 * etat.stock;
  const gain = 100 + 5 * etat.tombes + bonus;
  etat.score += gain;
  const record = sauverScore(NIVEAUX[etat.niveau].id, gain);
  sonVictoire();
  feterArrivee();
  const dernier = etat.niveau >= NIVEAUX.length - 1;
  message(record ? (LANGUE==="en"?"New record!":LANGUE==="es"?"¡Nuevo récord!":LANGUE==="eo"?"Nova rekordo!":'Nouveau record !') : (LANGUE==="en"?"Chain complete!":LANGUE==="es"?"¡Cadena completa!":LANGUE==="eo"?"Ĉeno kompleta!":'Chaîne complète !'),
    '+' + gain + (LANGUE==="en"?" pts":LANGUE==="es"?" pts":LANGUE==="eo"?" poentoj":' pts') + (bonus ? (LANGUE==="en"?" (incl. ":LANGUE==="es"?" (incl. ":LANGUE==="eo"?" (inkluzive de ":' (dont ') + bonus + (LANGUE==="en"?" in stock)":LANGUE==="es"?" en reserva)":LANGUE==="eo"?" en rezervo)":' de stock)') : ''), 0);
  btnAction.textContent = (LANGUE==="en"?"Next level":LANGUE==="es"?"Siguiente nivel":LANGUE==="eo"?"Sekva nivelo":'Niveau suivant');
  btnAction.style.display = dernier ? 'none' : 'block';
  if (dernier) {
    etat.phase = 'termine';
    if (!etat.enXR) ecran.info({ titre: (LANGUE==="en"?"Everything is down!":LANGUE==="es"?"¡Todo al suelo!":LANGUE==="eo"?"Ĉio falis!":'Tout est tombé !'), texte: (LANGUE==="en"?"Final score: ":LANGUE==="es"?"Puntuación final: ":LANGUE==="eo"?"Fina poentaro: ":'Score final : ') + etat.score, boutons: [
      { t: (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":'Rejouer'), f: () => { ecran.fermer(); actionCourante(); } },
      { t: (LANGUE==="en"?"Choose a level":LANGUE==="es"?"Elegir un nivel":LANGUE==="eo"?"Elekti nivelon":'Choisir un niveau'), f: () => ecran.aller('niveaux') },
      { t: (LANGUE==="en"?"Back to home":LANGUE==="es"?"Volver al inicio":LANGUE==="eo"?"Reen al la hejmpaĝo":'Retour à l’accueil'), f: accueillir }] });
  }
  majHUD();
}

function defaite() {
  etat.phase = 'finiEchec';
  sonDefaite();
  message((LANGUE==="en"?"The chain stopped…":LANGUE==="es"?"La cadena se ha parado…":LANGUE==="eo"?"La ĉeno haltis…":'La chaîne s\u2019est arrêtée…'), (LANGUE==="en"?"Try again or move your dominoes":LANGUE==="es"?"Reinténtalo o recoloca tus fichas":LANGUE==="eo"?"Reprovu aŭ remetu viajn domenojn":'Réessaie ou replace tes dominos'), 0);
  btnAction.textContent = (LANGUE==="en"?"Try again":LANGUE==="es"?"Reintentar":LANGUE==="eo"?"Reprovi":'Réessayer');
  btnAction.style.display = 'block';
  majHUD();
}

function actionCourante() {
  if (etat.phase === 'finiEchec') {
    reinitialiserChaine();
  } else if (etat.phase === 'finiOk') {
    construireNiveau(etat.niveau + 1);
  } else if (etat.phase === 'termine') {
    etat.score = 0;
    construireNiveau(0);
  }
}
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
function choisirNiveau(i) { etat.score = 0; construireNiveau(i); }
function itemsNiveaux() {
  const scores = chargerScores();
  return NIVEAUX.map((niv, i) => ({
    label: nomNiveau(i),
    temps: scores[niv.id] != null ? scores[niv.id] + (LANGUE==="en"?" pts":LANGUE==="es"?" pts":LANGUE==="eo"?" poentoj":' pts') : '',
    accent: i === etat.niveau,
    action: () => choisirNiveau(i),
  }));
}
function accueillir() { choisirNiveau(etat.niveau); ecran.aller('accueil'); }
const ecran = LudaroEcran({
  jouer: () => choisirNiveau(etat.niveau),
  recommencer: () => choisirNiveau(etat.niveau),
  quitter: () => choisirNiveau(etat.niveau),
  niveau: () => nomNiveau(etat.niveau),
  niveaux: itemsNiveaux,
  msgNiveaux: () => (LANGUE==="en"?"The score starts again from zero.":LANGUE==="es"?"La puntuación vuelve a cero.":LANGUE==="eo"?"La poentaro rekomenciĝas de nulo.":'Le score repart de zéro.'),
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
let fantomeValide = false;
/* dernière position du pointeur sur le canvas : sert à rejouer la validation
   de la pose quand on pivote le domino sans bouger la souris */
const souris = { x: 0, y: 0 };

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
  rotFantome += sens * ROT_PAS;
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
let mainQuiTient = null; // { ctrl, mesh, origine:'stock'|'pose' }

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
  else if (etat.phase === 'termine') { lib = (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":'Rejouer'); kind = 'next'; }
  else if (etat.phase === 'chaine') { lib = '…'; kind = 'wait'; }
  uiXR.setAction({ label: lib, kind: kind });

  const niv = NIVEAUX[etat.niveau];
  uiXR.setTitre((etat.niveau + 1) + '. ' + niv.nom);
  uiXR.setHUD([
    { k: (LANGUE==="en"?"Stock":LANGUE==="es"?"Reserva":LANGUE==="eo"?"Rezervo":'Stock'), pips: { n: niv.stock, on: etat.stock } },
    { k: (LANGUE==="en"?"Chain":LANGUE==="es"?"Cadena":LANGUE==="eo"?"Ĉeno":'Chaîne'), v: etat.tombes + '/' + etat.dominos.length },
    { k: (LANGUE==="en"?"Score":LANGUE==="es"?"Puntuación":LANGUE==="eo"?"Poentaro":'Score'), v: etat.score },
  ]);
  uiXR.setLegende(LEGENDE_XR);
  uiXR.setSon(etat.sonActif);
}

/* Le menu 3D reprend les niveaux et les records du menu HTML : en casque
   on doit pouvoir changer de niveau sans retirer le casque. */
function majMenuXR() {
  uiXR.setMenu({
    titre: (LANGUE==="en"?"Levels":LANGUE==="es"?"Niveles":LANGUE==="eo"?"Niveloj":'Niveaux'),
    msg: (LANGUE==="en"?"The score starts again from zero.":LANGUE==="es"?"La puntuación vuelve a cero.":LANGUE==="eo"?"La poentaro rekomenciĝas de nulo.":'Le score repart de zéro.'),
    items: itemsNiveaux(),
  });
}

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
    infos: () => nomNiveau(etat.niveau) + (LANGUE==="en"?". Score ":LANGUE==="es"?". Puntuación ":LANGUE==="eo"?". Poentaro ":'. Score ') + etat.score + '.',
    regles: (LANGUE==="en"?"Link the green domino to the red one with yours, then press Launch. Take a domino from the reserve with the trigger and release it where you want. It is green if the spot is good. Bring your hand to a placed domino to take it back.":LANGUE==="es"?"Une la ficha verde con la roja usando las tuyas y pulsa Lanzar. Coge una ficha de la reserva con el gatillo y suéltala donde quieras. Está verde si el sitio es bueno. Acerca la mano a una ficha colocada para recuperarla.":LANGUE==="eo"?"Ligu la verdan domenon al la ruĝa per la viaj, poste premu Lanĉi. Prenu domenon el la rezervo per la ellasilo kaj lasu ĝin kie vi volas. Ĝi estas verda se la loko taŭgas. Alproksimigu la manon al metita domeno por repreni ĝin.":'Relie le domino vert au rouge avec les tiens, puis appuie sur Lancer. Prends un domino dans la réserve avec la gâchette, et relâche-le où tu veux. Il est vert si la place est bonne. Approche la main d’un domino posé pour le reprendre.'),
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
      if (etat.modeAR) {
        scene.clearColor = new BABYLON.Color4(0, 0, 0, 0);
        sol.setEnabled(false);
      }
      uiXR.fermerMenu();
      uiXR.setEnabled(true);
      fantome.setEnabled(false);
      ecran.fermer();
      majMenuXR();
      majHUD();
      uiXR.setAide((LANGUE==="en"?"Bring your hand to a domino in the reserve and squeeze the trigger":LANGUE==="es"?"Acerca la mano a una ficha de la reserva y aprieta el gatillo":LANGUE==="eo"?"Alproksimigu la manon al domeno en la rezervo kaj premu la ellasilon":'Approche la main d’un domino de la réserve et serre la gâchette'));
    } else if (s === BABYLON.WebXRState.NOT_IN_XR) {
      etat.enXR = false;
      etat.modeAR = false;
      scene.clearColor = BABYLON.Color4.FromHexString('#0a0a0fff');
      sol.setEnabled(true);
      uiXR.setEnabled(false);
      if (mainQuiTient) lacherVR(mainQuiTient.ctrl, true);
      casque.ranger();
      majHUD();
      ecran.aller(etat.phase === 'termine' ? 'accueil' : 'pause');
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
      mainQuiTient = { ctrl: ctrl, mesh: tenu, origine: 'stock' };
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
      mainQuiTient = { ctrl: ctrl, mesh: tenu, origine: 'pose' };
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
  const yaw = yawDe(ctrl);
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
  const yaw = yawDe(mainQuiTient.ctrl);
  const ok = placementValide(lx, lz, yaw);
  fantome.setEnabled(true);
  fantome.position.set(lx, TABLE_H + infoPose(lx, lz, yaw).h + DOM_H / 2, m.position.z);
  fantome.rotation.set(0, yaw, 0);
  fantome.material = ok ? matFantomeOk : matFantomeKo;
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
      mainQuiTient.mesh.rotation.set(0, yawDe(mainQuiTient.ctrl), 0);
    }
    majFantomeVR();
  }
  suivreCamera(dt);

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
