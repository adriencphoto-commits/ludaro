/* ============================================================
   game.js — Logique du jeu
   Construction de la scène, physique, contrôles (gyroscope mobile avec
   repli tactile, manettes AR à deux mains), menus et chrono. Le jeu ne se
   joue qu'en AR (casque) et sur mobile ; sur ordinateur, une invite s'affiche.
   En principe, tu n'as pas besoin de toucher ce fichier pour
   ajouter des niveaux : tout se passe dans niveaux.js.

   La bille elle-même roule dans physique.js, le son et les vibrations
   vivent dans retours.js, et ce que le jeu retient d'une partie à
   l'autre (records, médailles, fantômes, statistiques) dans
   progression.js. Ce fichier-ci construit la scène et relie le tout.

   Dépend de : CONFIG (config.js), LEVELS (levels.js),
   PhysiqueLabyrinthe (physique.js), Progression (progression.js) et
   Retours (retours.js).
   ============================================================ */

const canvas = document.getElementById("renderCanvas");

/* Détection de l'appareil : trois familles mutuellement exclusives.
   Ce jeu ne se joue qu'en AR (casque, saisie du plateau à deux mains) et sur
   mobile (téléphone incliné au gyroscope). Sur ordinateur il n'est pas
   jouable : on affiche une invite (voir le bas du fichier) et on ne construit
   même pas la scène 3D, inutile de créer un contexte WebGL pour rien. */
const IS_QUEST   = /OculusBrowser|Quest|Meta/i.test(navigator.userAgent);
const IS_MOBILE  = !IS_QUEST && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const IS_DESKTOP = !IS_QUEST && !IS_MOBILE;

const engine = IS_DESKTOP ? null : new BABYLON.Engine(canvas, true, { stencil: true });

// Constantes issues de la config (raccourcis locaux)
const BOARD_SIZE = CONFIG.BOARD_SIZE, FLOOR_H = CONFIG.FLOOR_H, WALL_H = CONFIG.WALL_H,
      WALL_T = CONFIG.WALL_T, MAZE_WALL_H = CONFIG.MAZE_WALL_H, MAZE_WALL_T = CONFIG.MAZE_WALL_T,
      BALL_R = CONFIG.BALL_R, HOLE_R = CONFIG.HOLE_R, TILT_MAX = CONFIG.TILT_MAX,
      GRAVITY = CONFIG.GRAVITY, RESTITUTION = CONFIG.RESTITUTION,
      GRAB_RANGE = CONFIG.GRAB_RANGE, TRAY_Y = CONFIG.TRAY_Y;
const BOARD_BASE_POS = new BABYLON.Vector3(0, 1.0, 0);
const Physique = PhysiqueLabyrinthe;

if (IS_MOBILE) {
  document.getElementById("hud").innerHTML =
    (LANGUE==="en"?"<strong>Labyrinth<\/strong><br>Hold your phone flat (portrait) and <strong>tilt it<\/strong> ":LANGUE==="es"?"<strong>Laberinto<\/strong><br>Sujeta el móvil plano (en vertical) e <strong>inclínalo<\/strong> ":LANGUE==="eo"?"<strong>Labirinto<\/strong><br>Tenu la telefonon plata (vertikale) kaj <strong>klinu ĝin<\/strong> ":"<strong>Labyrinthe</strong><br>Tiens ton téléphone à plat (en portrait) et <strong>incline-le</strong> ") +
    (LANGUE==="en"?"to guide the ball. The neutral position is taken when the level starts; ":LANGUE==="es"?"para guiar la bola. La posición neutra se toma al empezar el nivel; ":LANGUE==="eo"?"por gvidi la globeton. La neŭtra pozicio estas prenata je la komenco de la nivelo; ":"pour guider la bille. La position neutre est prise au lancement du niveau ; ") +
    (LANGUE==="en"?"if you change posture, tap <strong>Recalibrate<\/strong> to set it again.<br>":LANGUE==="es"?"si cambias de postura, toca <strong>Recalibrar<\/strong> para fijarla de nuevo.<br>":LANGUE==="eo"?"se vi ŝanĝas sintenon, tuŝu <strong>Realĝustigi<\/strong> por repreni ĝin.<br>":"change de posture puis touche <strong>Recalibrer</strong> pour la reprendre.<br>") +
    (LANGUE==="en"?"<span id='gyroState'>sensors: waiting…<\/span>":LANGUE==="es"?"<span id='gyroState'>sensores: esperando…<\/span>":LANGUE==="eo"?"<span id='gyroState'>sensiloj: atendante…<\/span>":"<span id='gyroState'>capteurs : en attente…</span>");
}

const fmtTime = (ms) => (ms / 1000).toFixed(1).replace(".", window.LANGUE === "en" ? "." : ",") + " s";

/* Signale les records locaux (ticket 0032) à la page qui charge le jeu, pour
   qu'un compte WordPress connecté puisse les enregistrer. Le jeu ignore tout
   de la connexion : c'est la page parente qui décide d'agir ou non sur ce
   signal (rien ne change ici si personne n'est connecté). N'émet rien hors
   iframe (jeu ouvert directement dans un onglet), et le slug est déduit de
   l'URL (/app/{slug}/) plutôt que codé en dur, pour ne pas dupliquer un nom
   déjà porté par le dossier et par la page WordPress qui le charge. */
function signalerProgressionAuParent() {
  if (window.parent === window) return;
  try {
    const slug = location.pathname.split("/").filter(Boolean)[1] || "";
    if (!slug) return;
    window.parent.postMessage(
      { ludaro: true, type: "score", jeu: slug, scores: Progression.records(), total: LEVELS.length },
      window.location.origin
    );
  } catch {}
}

const createScene = () => {
  const scene = new BABYLON.Scene(engine);
  const DEFAULT_CLEAR = BABYLON.Color4.FromHexString("#0a0a0fff");
  scene.clearColor = DEFAULT_CLEAR;

  /* Caméra sans contrôle utilisateur : l'orbite à la souris et le zoom molette
     étaient les commandes desktop, désormais retirées. Sur mobile la vue est
     fixe (fitCamera la cadre), en AR c'est la caméra du casque qui prend le
     relais. On garde juste un plan proche serré pour le plateau tenu de près.
     Alpha = +PI/2 : la caméra se tient côté +Z, à la place du joueur en
     casque (recentrerXR). Les deux modes voient ainsi le plateau dans le même
     sens, celui des schémas de niveau, le dosseret au fond. */
  const camera = new BABYLON.ArcRotateCamera("cam", Math.PI / 2, Math.PI / 3.2, 0.75,
    BOARD_BASE_POS.clone(), scene);
  camera.minZ = 0.01;

  // Cadrage adapté au mobile (portrait) — la vue AR (casque) est inchangée
  function fitCamera() {
    if (!IS_MOBILE) return;
    const aspect = engine.getRenderWidth() / Math.max(engine.getRenderHeight(), 1);
    camera.beta = Math.PI / 4.2; // vue plus plongeante : on voit tout le parcours
    // Distances réglées pour un plateau de 0,40 m, rapportées à sa taille réelle
    camera.radius = (aspect < 1 ? Math.min(0.72 / aspect, 1.5) : 0.78) * (BOARD_SIZE / 0.40);
  }
  fitCamera();
  engine.onResizeObservable.add(fitCamera);

  /* Anticrénelage post-traitement (FXAA), en plus du MSAA matériel du
     moteur : chamboule-tout et Dominos l'ont déjà, ce jeu ne l'avait jamais
     eu. C'est aussi ce que suppose le ramp noyer partagé (ludaro-tokens.js,
     woodDarkMat/borderMat s'en inspirent) pour bien se rendre. Étendu à la
     caméra XR explicitement plus bas (Dominos ne le fait pas pour la
     sienne). */
  const pipeline = new BABYLON.DefaultRenderingPipeline("drp", true, scene, [camera]);
  pipeline.fxaaEnabled = true;
  // Le tone mapping ACES (essayé ici un temps) assombrissait toute la scène :
  // contrairement à Dominos/chamboule-tout, ce jeu n'a jamais été calibré
  // avec, retiré plutôt que de deviner des compensations d'exposition.

  const hemi = new BABYLON.HemisphericLight("hemi", new BABYLON.Vector3(0.2, 1, 0.1), scene);
  hemi.intensity = 0.75;
  const dir = new BABYLON.DirectionalLight("dir", new BABYLON.Vector3(-0.4, -1, -0.3), scene);
  dir.position = new BABYLON.Vector3(1, 2, 1);
  dir.intensity = 1.1;
  dir.diffuse = BABYLON.Color3.FromHexString("#f2ead9");
  const shadows = new BABYLON.ShadowGenerator(1024, dir);
  shadows.useBlurExponentialShadowMap = true;

  // ---------- Matériaux ----------
  // Plateau en noyer chaleureux, accents Ludaro (vert néon / ambre)
  const woodTex = new BABYLON.DynamicTexture("woodTex", { width: 512, height: 512 }, scene);
  const wctx = woodTex.getContext();
  wctx.fillStyle = "#6e4c2c";
  wctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 45; i++) { // veines claires, pour un bois vivant
    wctx.strokeStyle = `rgba(215, 170, 115, ${0.04 + Math.random() * 0.08})`;
    wctx.lineWidth = 1 + Math.random() * 2.5;
    wctx.beginPath();
    const yc = Math.random() * 512;
    wctx.moveTo(0, yc);
    wctx.bezierCurveTo(170, yc + (Math.random() - 0.5) * 40, 340, yc + (Math.random() - 0.5) * 40, 512, yc + (Math.random() - 0.5) * 30);
    wctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    wctx.strokeStyle = `rgba(38, 22, 10, ${0.06 + Math.random() * 0.12})`;
    wctx.lineWidth = 1 + Math.random() * 2.5;
    wctx.beginPath();
    const y = Math.random() * 512;
    wctx.moveTo(0, y);
    wctx.bezierCurveTo(170, y + (Math.random() - 0.5) * 40, 340, y + (Math.random() - 0.5) * 40, 512, y + (Math.random() - 0.5) * 30);
    wctx.stroke();
  }
  woodTex.update();

  const woodMat = new BABYLON.StandardMaterial("woodMat", scene);
  woodMat.diffuseTexture = woodTex;
  woodMat.specularColor = new BABYLON.Color3(0.12, 0.1, 0.08);

  // Murs intérieurs : chêne plus clair que le sol noyer, pour bien lire le parcours
  const woodDarkMat = new BABYLON.StandardMaterial("woodDarkMat", scene);
  woodDarkMat.diffuseColor = BABYLON.Color3.FromHexString("#8a6134");
  woodDarkMat.specularColor = new BABYLON.Color3(0.12, 0.1, 0.07);

  const borderMat = new BABYLON.StandardMaterial("borderMat", scene);
  borderMat.diffuseColor = BABYLON.Color3.FromHexString("#54371f");
  borderMat.specularColor = new BABYLON.Color3(0.1, 0.08, 0.06);
  /* specularPower par défaut (64) = reflet étroit, sur le rebord (géométrie
     fine, très regardée en VR) ça scintille en stéréo, même tête immobile :
     chaque oeil accroche le reflet à un endroit légèrement différent, et le
     cerveau ne fusionne pas deux crénelages différents. Un pouvoir plus bas
     étale le reflet et le rend beaucoup moins sensible à ça. */
  borderMat.specularPower = 12;

  const trayMat = new BABYLON.StandardMaterial("trayMat", scene);
  trayMat.diffuseColor = BABYLON.Color3.FromHexString("#241812");
  trayMat.specularColor = BABYLON.Color3.Black();

  const goalRingMat = new BABYLON.StandardMaterial("goalRingMat", scene);
  goalRingMat.diffuseColor = BABYLON.Color3.FromHexString("#4ade80");
  goalRingMat.emissiveColor = BABYLON.Color3.FromHexString("#16a34a");

  // Liseré des trous pièges : sur le sol sombre, un repère est indispensable
  const holeRingMat = new BABYLON.StandardMaterial("holeRingMat", scene);
  holeRingMat.diffuseColor = BABYLON.Color3.FromHexString("#ff6b6b");
  holeRingMat.emissiveColor = BABYLON.Color3.FromHexString("#5c1f1f");

  // Trampoline : coussin bondissant, dôme bleu sur socle sombre
  const trampoBaseMat = new BABYLON.StandardMaterial("trampoBaseMat", scene);
  trampoBaseMat.diffuseColor = BABYLON.Color3.FromHexString("#241812");
  trampoBaseMat.specularColor = BABYLON.Color3.Black();

  const trampoMat = new BABYLON.StandardMaterial("trampoMat", scene);
  trampoMat.diffuseColor = BABYLON.Color3.FromHexString("#5e9dff");
  trampoMat.emissiveColor = BABYLON.Color3.FromHexString("#2a4d8f");
  trampoMat.specularColor = new BABYLON.Color3(0.3, 0.3, 0.3);

  const speedMat = new BABYLON.StandardMaterial("speedMat", scene);
  speedMat.diffuseColor = BABYLON.Color3.FromHexString("#ffb74d");
  speedMat.emissiveColor = BABYLON.Color3.FromHexString("#8a5a1a");
  speedMat.specularColor = BABYLON.Color3.Black();

  // Zone fléchée : dalle sombre avec une flèche claire, réoriente l'élan de la bille
  const arrowTex = new BABYLON.DynamicTexture("arrowTex", { width: 256, height: 256 }, scene);
  const actx = arrowTex.getContext();
  actx.clearRect(0, 0, 256, 256);
  actx.fillStyle = "#241812";
  actx.fillRect(0, 0, 256, 256);
  actx.fillStyle = "#f4f4fa";
  actx.beginPath();              // flèche pointant vers le haut de la texture (+z local)
  actx.moveTo(128, 36);
  actx.lineTo(206, 140);
  actx.lineTo(160, 140);
  actx.lineTo(160, 220);
  actx.lineTo(96, 220);
  actx.lineTo(96, 140);
  actx.lineTo(50, 140);
  actx.closePath();
  actx.fill();
  arrowTex.update();

  const arrowMat = new BABYLON.StandardMaterial("arrowMat", scene);
  arrowMat.diffuseTexture = arrowTex;
  arrowMat.emissiveTexture = arrowTex;
  arrowMat.emissiveColor = new BABYLON.Color3(0.5, 0.5, 0.5);
  arrowMat.specularColor = BABYLON.Color3.Black();

  // Bille : texture mouchetée pour que le ROULEMENT soit visible
  const ballTex = new BABYLON.DynamicTexture("ballTex", { width: 256, height: 256 }, scene);
  const bctx = ballTex.getContext();
  bctx.fillStyle = "#e2e6ee";
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 55; i++) { // taches sombres
    bctx.fillStyle = `rgba(120, 128, 144, ${0.25 + Math.random() * 0.4})`;
    bctx.beginPath();
    bctx.arc(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 11, 0, Math.PI * 2);
    bctx.fill();
  }
  for (let i = 0; i < 25; i++) { // reflets clairs
    bctx.fillStyle = `rgba(235, 240, 248, ${0.2 + Math.random() * 0.3})`;
    bctx.beginPath();
    bctx.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 0, Math.PI * 2);
    bctx.fill();
  }
  ballTex.update();

  const ballMat = new BABYLON.PBRMaterial("ballMat", scene);
  ballMat.metallic = 0.9;
  ballMat.roughness = 0.32;
  ballMat.albedoTexture = ballTex;

  // Apparence de la bille pendant l'effet turbo : ambrée et lumineuse
  const ballBoostMat = new BABYLON.PBRMaterial("ballBoostMat", scene);
  ballBoostMat.metallic = 0.75;
  ballBoostMat.roughness = 0.28;
  ballBoostMat.albedoColor = BABYLON.Color3.FromHexString("#ffb74d");
  ballBoostMat.emissiveColor = BABYLON.Color3.FromHexString("#7a4d12");

  /* Fantôme : la bille du meilleur parcours, rejouée en transparence. Un
     verre dépoli à peine lumineux, qu'on distingue de la vraie bille d'acier
     sans qu'il attire l'oeil plus qu'elle. */
  const ghostMat = new BABYLON.StandardMaterial("ghostMat", scene);
  ghostMat.diffuseColor = BABYLON.Color3.FromHexString("#e8edf5");
  ghostMat.emissiveColor = new BABYLON.Color3(0.28, 0.30, 0.34);
  ghostMat.specularColor = BABYLON.Color3.Black();
  ghostMat.alpha = 0.35;

  /* Repères des présentations : un anneau vert qui pulse autour de la
     mécanique présentée (accent néon, petit et posé sur le bois). */
  const repereMat = new BABYLON.StandardMaterial("repereMat", scene);
  repereMat.diffuseColor = BABYLON.Color3.FromHexString("#4ade80");
  repereMat.emissiveColor = BABYLON.Color3.FromHexString("#16a34a");
  repereMat.specularColor = BABYLON.Color3.Black();

  if (CONFIG.ENV_TEXTURE) {
    scene.environmentTexture = BABYLON.CubeTexture.CreateFromPrefilteredData(
      CONFIG.ENV_TEXTURE, scene, '.env');
  } else {
    /* Version lien Claude : pas de fichier .env. Un ciel d'atelier peint sur
       un canvas, en projection équirectangulaire (haut = zénith, bas = sol),
       donne à la bille d'acier quelque chose à refléter : jour froid
       au-dessus, noyer sombre dessous, deux fenêtres pour un reflet net. */
    const W = 256, H = 128;
    const ciel = document.createElement("canvas");
    ciel.width = W; ciel.height = H;
    const cx = ciel.getContext("2d");
    const grad = cx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#eef3fb");
    grad.addColorStop(0.42, "#b8c2d0");
    grad.addColorStop(0.5, "#7d7670");
    grad.addColorStop(0.62, "#4a3220");
    grad.addColorStop(1, "#1e140b");
    cx.fillStyle = grad;
    cx.fillRect(0, 0, W, H);
    cx.fillStyle = "rgba(255, 250, 240, 0.85)";
    cx.fillRect(W * 0.18, H * 0.16, W * 0.08, H * 0.16);
    cx.fillRect(W * 0.62, H * 0.20, W * 0.05, H * 0.12);
    scene.environmentTexture = new BABYLON.EquiRectangularCubeTexture(ciel.toDataURL("image/png"), scene, 128);
  }

  // ---------- Plateau ----------
  const boardRoot = new BABYLON.TransformNode("boardRoot", scene);
  boardRoot.position.copyFrom(BOARD_BASE_POS);
  let boardYaw = 0;
  const BORD_PLATEAU = (BOARD_SIZE + WALL_T) / 2; // demi-largeur du contour, jusqu'au centre du rebord

  [
    { w: BOARD_SIZE + WALL_T * 2, d: WALL_T, x: 0, z:  (BOARD_SIZE + WALL_T) / 2 },
    { w: BOARD_SIZE + WALL_T * 2, d: WALL_T, x: 0, z: -(BOARD_SIZE + WALL_T) / 2 },
    { w: WALL_T, d: BOARD_SIZE, x:  (BOARD_SIZE + WALL_T) / 2, z: 0 },
    { w: WALL_T, d: BOARD_SIZE, x: -(BOARD_SIZE + WALL_T) / 2, z: 0 },
  ].forEach((def, i) => {
    const wall = BABYLON.MeshBuilder.CreateBox("border" + i,
      { width: def.w, depth: def.d, height: WALL_H + 0.06 }, scene);
    wall.material = borderMat;
    wall.parent = boardRoot;
    wall.position.set(def.x, (WALL_H + 0.06) / 2 - 0.06, def.z);
    shadows.addShadowCaster(wall);
  });

  /* Le fond de la boîte est désaffleuré de 2,5 mm par côté, pour la même
     raison que le dosseret plus bas. À la largeur exacte du contour
     (BOARD_SIZE + WALL_T * 2), ses faces latérales tombaient dans le MÊME
     PLAN que les faces externes des rebords, et les deux volumes se
     chevauchent sur 5 mm de hauteur : les rebords descendent jusqu'à
     -0,060 alors que le dessus du fond est à TRAY_Y, soit -0,055. Cette
     bande coplanaire faisait tout le tour du plateau, en bas, et
     clignotait en casque (chaque oeil tranche différemment le z-fighting).
     Le retrait supprime la cause au lieu de la masquer et passe pour un
     assemblage. La hauteur, elle, ne bouge pas : le dessus du fond doit
     rester à TRAY_Y, là où une bille tombée vient se poser. */
  const tray = BABYLON.MeshBuilder.CreateBox("tray",
    { width: BOARD_SIZE + WALL_T * 2 - 0.005, depth: BOARD_SIZE + WALL_T * 2 - 0.005, height: 0.008 }, scene);
  tray.material = trayMat;
  tray.parent = boardRoot;
  tray.position.y = TRAY_Y - 0.004;

  /* ---------- Poignées de saisie ----------
     Une barre de prise VISIBLE, montée à plat sur chaque flanc extérieur
     (gauche / droit) du coffret. Ni haute anse en saillie (elle dominait le
     plateau), ni creux encastré (invisible dans l'ombre du flanc) : une barre
     horizontale nette, décollée de la face par deux montants pour qu'on passe
     les doigts derrière, comme une poignée de meuble. Elle reste au ras du
     flanc (sur le côté, pas au-dessus de l'aire de jeu) mais bien lisible.

     Même bois que le cadre (mêmes réglages que borderMat) : la barre est
     lisible par sa GÉOMÉTRIE (elle se détache du flanc) et par son accent vert
     DISCRET qui respire au repos pour appeler la prise, franc à l'approche ou
     une fois saisi (voir la boucle de rendu), sans trancher par la teinte. Il
     faut les deux mains (une par flanc) pour incliner le plateau.

     La barre court sur PRESQUE TOUTE la longueur du flanc et se saisit N'IMPORTE
     OÙ le long de sa course (avant, milieu, arrière, au choix du joueur) : la
     détection de saisie vise le point le plus proche de la barre, pas un centre
     unique (voir handleGrabPoint). Les deux montants sont reportés près des
     extrémités pour laisser toute la longueur libre à la main. */
  const HANDLE_OUTER_X = BORD_PLATEAU + WALL_T / 2; // plan de la face externe des flancs
  const GRIP_Y = 0.006;        // hauteur de la barre, un peu sous le haut du rebord
  const RAIL_L = BOARD_SIZE - 0.060; // longueur de la barre : presque tout le flanc
  const RAIL_R = 0.009;        // grosseur de la barre
  const RAIL_STANDOFF = 0.024; // distance face -> axe de la barre (dégagement des doigts)
  const POST_Z = RAIL_L / 2 - 0.030; // demi-écart des deux montants (reportés près des bouts)
  const RAIL_HALF = RAIL_L / 2 - RAIL_R; // extrémités utiles (partie cylindrique) pour la saisie

  // Exactement la teinte et le rendu du cadre (borderMat) : même noyer,
  // même reflet doux (specularPower bas, anti-scintillement stéréo).
  const handleBaseMat = new BABYLON.StandardMaterial("handleBaseMat", scene);
  handleBaseMat.diffuseColor = borderMat.diffuseColor.clone();   // #54371f
  handleBaseMat.specularColor = borderMat.specularColor.clone(); // (0.1, 0.08, 0.06)
  handleBaseMat.specularPower = borderMat.specularPower;          // 12

  const handleMats = [0, 1].map((i) => handleBaseMat.clone("handleMat" + i));
  /* handles[i] référence la BARRE (support du retour visuel et repère de
     saisie) ; gripAnchors[i] est le point de la barre visé par la main. */
  const gripAnchors = [];
  const handles = [-1, 1].map((side, i) => {
    const anchor = new BABYLON.TransformNode("gripAnchor" + i, scene);
    anchor.parent = boardRoot;
    // Le point de saisie est sur l'AXE de la barre, à distance de la face.
    anchor.position.set(side * (HANDLE_OUTER_X + RAIL_STANDOFF), GRIP_Y, 0);
    gripAnchors[i] = anchor;

    // Deux montants qui décollent la barre de la face
    [-1, 1].forEach((postSide) => {
      const post = BABYLON.MeshBuilder.CreateCylinder("gripPost" + i + postSide,
        { diameter: RAIL_R * 1.1, height: RAIL_STANDOFF, tessellation: 12 }, scene);
      post.material = handleMats[i];
      post.parent = anchor;
      post.rotation.z = Math.PI / 2;                 // couché, perpendiculaire à la face
      post.position.set(-side * RAIL_STANDOFF / 2, 0, postSide * POST_Z); // relie face -> barre
      shadows.addShadowCaster(post);
    });

    // La barre elle-même, parallèle au flanc (le long de Z), à l'écart de la face
    const rail = BABYLON.MeshBuilder.CreateCapsule("gripRail" + i,
      { height: RAIL_L, radius: RAIL_R, tessellation: 16, capSubdivisions: 6 }, scene);
    rail.material = handleMats[i];
    rail.parent = anchor;
    rail.rotation.x = Math.PI / 2; // le long de Z
    rail.metadata = { anchor };
    shadows.addShadowCaster(rail);
    return rail;
  });

  /* Point de saisie : le point le plus proche de la MAIN sur l'axe de la barre
     (segment le long de Z, ± RAIL_HALF autour de l'ancre), et non un centre
     figé. Ainsi on peut empoigner la barre à l'avant, au milieu ou à l'arrière,
     et la détection comme le liseré suivent la main. Sans position fournie, on
     renvoie le centre (repli). */
  const handleGrabPoint = (h, p) => {
    const a = h.metadata.anchor;
    a.computeWorldMatrix(true);
    const m = a.getWorldMatrix();
    const A = BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(0, 0, -RAIL_HALF), m);
    const B = BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(0, 0,  RAIL_HALF), m);
    if (!p) return A.add(B).scale(0.5);
    const AB = B.subtract(A);
    const t = Math.max(0, Math.min(1,
      BABYLON.Vector3.Dot(p.subtract(A), AB) / (BABYLON.Vector3.Dot(AB, AB) || 1e-6)));
    return A.add(AB.scale(t));
  };

  // ---------- Bille ----------
  const ball = BABYLON.MeshBuilder.CreateSphere("ball", { diameter: BALL_R * 2, segments: 32 }, scene);
  ball.material = ballMat;
  ball.parent = boardRoot;
  let ballCastsShadow = false;
  function setBallShadow(on) {
    if (on === ballCastsShadow) return;
    if (on) shadows.addShadowCaster(ball);
    else shadows.removeShadowCaster(ball);
    ballCastsShadow = on;
  }
  setBallShadow(true);

  // Fantôme : ni ombre, ni sélection, masqué tant qu'il n'a rien à rejouer
  const ghost = BABYLON.MeshBuilder.CreateSphere("ghost", { diameter: BALL_R * 2, segments: 20 }, scene);
  ghost.material = ghostMat;
  ghost.parent = boardRoot;
  ghost.isPickable = false;
  ghost.setEnabled(false);

  /* ---------- Interface immersive ----------
     Le HTML n'existe pas en VR/AR : mobilier 3D partagé (voir
     shared/ludaro-xrui.js), mêmes libellés et mêmes gestes que dans les
     autres jeux Ludaro, touche son (♪) comprise.

     Ici l'interface est VISSÉE AU PLATEAU (`parent: boardRoot`) et pas posée
     dans la pièce, contrairement aux autres jeux. Le plateau est un objet
     qu'on saisit à deux mains et qu'on promène : une console fixe au sol
     serait dans le dos du joueur dès qu'il se tourne. Vissée, elle ne suit
     plus le plateau à retardement, elle FAIT partie de la boîte, tableau au
     bord opposé et touches sur le bord près des mains, comme sur un vrai jeu
     d'adresse en bois.

     Tout est ramené à ~0,67 : le plateau ne fait que 0,50 m de côté, une
     pièce à l'échelle 1 serait plus large que le jeu. C'est cohérent, on le
     tient à ~0,5 m des yeux et non à 0,75 m. */
  const ECH_UI = LudaroXRUI.echellePour(0.5);
  /* Le tableau, au bord opposé, s'éloigne des yeux quand le plateau grandit :
     il grossit d'autant (0,87 m au lieu de 0,775 avec le plateau de 0,40 m)
     pour se lire sous le même angle. Son bas reste à la même hauteur, juste
     au-dessus du dosseret. */
  const K_TABLEAU = 1 + 0.5 * (BOARD_SIZE / 0.40 - 1);
  const REMONTE_TABLEAU = 0.100 * (K_TABLEAU - 1);

  /* Plan du tableau, partagé avec le dosseret construit plus bas : les deux
     DOIVENT vivre dans le même repère, sinon la plaque ressort de travers du
     bois qui est censé la porter.

     Le tableau est DEBOUT, sa face à l'aplomb du milieu du rebord du fond
     (ticket 0046). Penché vers le joueur, le pied de son dosseret avançait
     d'environ 2 cm au-dessus de l'aire de jeu et cachait les trous du fond. */
  const TAB_POS = new BABYLON.Vector3(0, 0.155 + REMONTE_TABLEAU, -BORD_PLATEAU);
  const TAB_PITCH = 0;

  let quitterXR = () => {};   // remplacé une fois la session XR construite
  const uiXR = LudaroXRUI.creer(scene, {
    parent: boardRoot,
    /* le tangage relève les plaques vers le joueur, qui regarde le plateau
       d'en haut et non de face */
    /* Tableau sans montants (`poseSur` omis, le cas que le module prévoit pour
       un jeu qui porte son propre mobilier) : ici c'est le dosseret construit
       juste après qui le porte. */
    tableau: { position: TAB_POS, pitch: TAB_PITCH, echelle: ECH_UI * K_TABLEAU },
    /* Le socle du pupitre déborde de moitié en avant du pivot (0,101 m de
       profondeur une fois à l'échelle). Posé à +0,026 du rebord il mordait de
       16 mm DANS l'aire de jeu et ressortait 5 mm au-dessus du plancher, un
       bloc de noyer en travers du labyrinthe. Reculé pour que sa face arrière
       se tenonne de 2 mm dans la face externe du rebord : la tablette de
       commandes est accrochée au flanc de la boîte, plus rien ne dépasse à
       l'intérieur. */
    pupitre: { position: new BABYLON.Vector3(0, -0.012, BORD_PLATEAU + 0.058), echelle: ECH_UI },
    menu: { position: new BABYLON.Vector3(0, 0.24, 0.04), pitch: -0.35, echelle: ECH_UI },
    onAction: () => actionXR(),
    onNiveaux: () => majMenuXR(),
    onSon: () => basculerSon(),
    onQuitter: () => quitterXR(),
  });

  /* Dosseret : le bois qui porte le tableau.

     Planter la plaque directement dans le rebord ne suffisait pas. Le rebord
     ne fait que 18 mm d'épaisseur et le cadre en noyer est d'une autre essence
     que la boîte : la plaque avait toujours l'air d'une pancarte fichée dans
     une arête, pas d'un élément du jeu.

     C'est donc la boîte qui monte chercher le tableau. Ce panneau de bois
     reprend le matériau du rebord (`borderMat`, il s'illumine donc avec lui
     quand une main approche pour saisir), toute la largeur du plateau, et il
     vit dans le repère du tableau : la plaque en sort dans l'axe, comme le
     dosseret sérigraphié d'un vrai jeu d'adresse.

     Les cotes sont calées sur ce repère : il monte jusqu'à 5 mm sous le bas du
     cadre (au-delà il masquerait le texte), sa face avant est celle de la
     plaque, à l'aplomb du milieu du rebord, il enveloppe le cadre sur toute son
     épaisseur, et son pied descend jusqu'au bas du rebord. Rien ne surplombe
     l'aire de jeu. */
  const BAS_CADRE = (0.30 / 2 + 0.018) * ECH_UI * K_TABLEAU; // demi-hauteur du cadre (ludaro-xrui.js)
  const HAUT_DOSSERET = BAS_CADRE + 0.005;                     // sous le pivot
  const PIED_DOSSERET = TAB_POS.y + 0.060;                     // jusqu'à y = -0,060
  const dosseretPivot = new BABYLON.TransformNode("dosseretPivot", scene);
  dosseretPivot.parent = boardRoot;
  dosseretPivot.position.copyFrom(TAB_POS);
  dosseretPivot.rotation.x = TAB_PITCH;

  /* La largeur est celle de la boîte MOINS 5 mm, et ce retrait n'est pas
     cosmétique. À la largeur exacte (BOARD_SIZE + WALL_T * 2), les faces
     latérales du dosseret tombaient dans le MÊME PLAN que les faces externes
     des rebords latéraux et du plancher, à 0,00 mm près. Deux surfaces
     coplanaires, c'est du z-fighting : le nuancier alterne entre les deux à
     chaque pixel, et en stéréo ça clignote d'autant plus que chaque oeil
     tranche différemment. Désaffleurer de 2,5 mm par côté supprime la cause au
     lieu de la masquer, et le léger retrait passe pour un assemblage.

     Pas d'ombres reçues non plus : la planche est debout, elle n'en
     montrerait rien, et une grande face qui traverse d'autres volumes
     est un nid à acné d'ombre, l'autre source de scintillement. */
  const dosseret = BABYLON.MeshBuilder.CreateBox("dosseret",
    { width: BOARD_SIZE + WALL_T * 2 - 0.005, height: PIED_DOSSERET - HAUT_DOSSERET, depth: 0.032 }, scene);
  dosseret.material = borderMat;
  dosseret.isPickable = false;
  dosseret.parent = dosseretPivot;
  dosseret.position.set(0, -(HAUT_DOSSERET + PIED_DOSSERET) / 2, -0.016);
  dosseret.receiveShadows = false;

  /* Un seul basculement, appelé par le bouton HTML comme par le pupitre 3D :
     le son ne peut pas se désynchroniser entre les deux interfaces. */
  const elBtnSon = document.getElementById("btnSon");
  function basculerSon() {
    Retours.setSon(!Retours.sonActif);
    elBtnSon.textContent = Retours.sonActif ? "♪" : "✕";
    uiXR.setSon(Retours.sonActif);
  }
  elBtnSon.addEventListener("click", basculerSon);
  uiXR.setSon(Retours.sonActif);

  /* Mode d'aide : le plateau penche moins (CONFIG.AIDE_TILT_MAX). Une
     partie où il a servi, même un instant, ne compte pas pour les records :
     runAvecAide le retient jusqu'à la fin de la manche. */
  let modeAide = Progression.aideActive();
  let runAvecAide = modeAide;
  const tiltMax = () => (modeAide ? CONFIG.AIDE_TILT_MAX : TILT_MAX);
  function basculerAide() {
    modeAide = !modeAide;
    Progression.setAide(modeAide);
    if (modeAide && (state === "playing" || state === "falling")) runAvecAide = true;
  }
  const libelleAide = () => (LANGUE==="en"?`Help mode: ${modeAide ? "on" : "off"}`:LANGUE==="es"?`Modo ayuda: ${modeAide ? "activado" : "desactivado"}`:LANGUE==="eo"?`Helpa reĝimo: ${modeAide ? "ŝaltita" : "malŝaltita"}`:`Mode aide : ${modeAide ? (LANGUE==="en"?"on":LANGUE==="es"?"activado":LANGUE==="eo"?"ŝaltita":"activé") : (LANGUE==="en"?"off":LANGUE==="es"?"desactivado":LANGUE==="eo"?"malŝaltita":"désactivé")}`);

  const timerHud = document.getElementById("timerHud");
  function updateTimerVisibility() {
    const playing = state === "playing" || state === "falling";
    timerHud.style.display = (playing && !inXR) ? "block" : "none";  // en casque : ligne du panneau partagé
  }

  // ---------- Construction d'un niveau ----------
  let levelMeshes = [];
  let trampoZones = [];  // coussins à animer (la physique a ses propres zones)
  let zones = null;      // zones du niveau pour la physique (physique.js)
  let currentLevel = 0;
  let LV = LEVELS[0];

  /* Planchers percés, gardés d'une partie à l'autre.

     Percer le plancher est de loin l'opération la plus chère du jeu, et son
     coût monte bien plus vite que le nombre de trous : 13 trous coûtaient
     0,4 s, 59 en coûtaient 19. Deux causes, traitées ici.

     1) On soustrayait les trous UN PAR UN, chaque soustraction reconstruisant
        l'arbre du plancher déjà percé. Les trous sont maintenant fusionnés en
        un seul volume, soustrait en une fois.
     2) Le plancher était refait à chaque entrée dans le niveau, y compris
        pour rejouer le même. Il est désormais conservé et simplement remontré.

     La finesse des cylindres descend de 32 à 24 pans : à 12 mm de rayon vus
     à 50 cm, le pan fait un quart de millimètre, et c'est l'anneau rouge posé
     par-dessus qui dessine le bord du trou. */
  const planchers = new Map(); // index du niveau → plancher percé

  function plancherPerce(index) {
    const garde = planchers.get(index);
    if (garde) { garde.setEnabled(true); return garde; }

    const niveau = LEVELS[index];
    const floorBox = BABYLON.MeshBuilder.CreateBox("floorTmp",
      { width: BOARD_SIZE, depth: BOARD_SIZE, height: FLOOR_H }, scene);
    floorBox.computeWorldMatrix(true);

    const cylindres = [...niveau.holes, niveau.goal].map(h => {
      const cyl = BABYLON.MeshBuilder.CreateCylinder("holeTmp",
        { diameter: HOLE_R * 2, height: FLOOR_H * 2, tessellation: 24 }, scene);
      cyl.position.set(h.x, 0, h.z);
      return cyl;
    });
    /* Les cylindres ne se touchent pas (les schémas gardent 0,8 cellule entre
       deux trous) : les fusionner ne crée donc aucune intersection à résoudre,
       c'est une simple mise bout à bout de triangles. */
    const trous = cylindres.length > 1
      ? BABYLON.Mesh.MergeMeshes(cylindres, true, true, undefined, false, false)
      : cylindres[0];
    trous.computeWorldMatrix(true);

    const floor = BABYLON.CSG.FromMesh(floorBox)
      .subtract(BABYLON.CSG.FromMesh(trous))
      .toMesh("floor" + index, woodMat, scene);
    floorBox.dispose();
    trous.dispose();

    floor.parent = boardRoot;
    floor.position.y = -FLOOR_H / 2;
    floor.receiveShadows = true;
    planchers.set(index, floor);
    return floor;
  }

  function buildLevel(index) {
    currentLevel = index;
    LV = LEVELS[index];
    levelMeshes.forEach(m => m.dispose());
    levelMeshes = [];
    trampoZones = [];
    zones = Physique.preparer(LV, CONFIG);
    retirerReperes();

    /* BOARD_SIZE (l'aire de jeu), pas BOARD_SIZE + WALL_T*2 (le contour) :
       le sol s'étendait auparavant sous tout le rebord, en plein
       chevauchement de volume avec les boîtes border0-3 sur toute cette
       largeur. Deux mesh opaques qui se battent pour la même profondeur,
       ça scintillait au moindre mouvement de caméra (confirmé par un test
       qui pioche directement quel objet s'affiche pixel par pixel : ça
       alternait littéralement entre "floor" et "border2"). Le dessous du
       plateau reste couvert par `tray`, un mesh séparé à une autre hauteur,
       donc rien ne devient invisible. */
    planchers.forEach((m, i) => m.setEnabled(i === index));
    plancherPerce(index);

    /* Un mur est une latte posée sur un segment, d'angle quelconque : le
       schéma en a des droites, des obliques et des arcs (découpés en chaîne
       de segments par levels.js). La latte est donc une boîte tournée autour
       de la verticale, allongée d'une demi-épaisseur à chaque bout pour que
       les segments d'un même arc se recouvrent au lieu de bâiller. */
    const lattes = [];
    LV.walls.forEach((def, i) => {
      const dx = def.x2 - def.x1, dz = def.z2 - def.z1;
      const longueur = Math.hypot(dx, dz);
      const wall = BABYLON.MeshBuilder.CreateBox("maze" + i,
        { width: MAZE_WALL_T, depth: longueur + MAZE_WALL_T, height: MAZE_WALL_H }, scene);
      wall.position.set((def.x1 + def.x2) / 2, MAZE_WALL_H / 2, (def.z1 + def.z2) / 2);
      wall.rotation.y = Math.atan2(dx, dz); // la profondeur de la boîte suit le segment
      lattes.push(wall);
    });
    /* Les lattes sont fusionnées en un seul mesh. Un arc se découpe en une
       soixantaine de segments (levels.js) : sans fusion, un niveau à deux
       cercles passait de 45 à 165 objets, donc autant d'appels de rendu, et
       en casque chaque oeil les paie. On les construit sans parent pour que
       la fusion travaille sur leurs coordonnées locales, puis on accroche le
       bloc au plateau. */
    if (lattes.length) {
      const murs = lattes.length > 1
        ? BABYLON.Mesh.MergeMeshes(lattes, true, true, undefined, false, false)
        : lattes[0];
      murs.name = "mazeWalls";
      murs.material = woodDarkMat;
      murs.parent = boardRoot;
      shadows.addShadowCaster(murs);
      levelMeshes.push(murs);
    }

    // Trampolines : coussin bondissant (dôme cyan qui "respire" sur un socle sombre)
    (LV.trampolines || []).forEach((def, i) => {
      const base = BABYLON.MeshBuilder.CreateCylinder("trampoBase" + i,
        { diameter: def.r * 2, height: 0.005, tessellation: 40 }, scene);
      base.material = trampoBaseMat;
      base.parent = boardRoot;
      base.position.set(def.x, 0.0025, def.z);
      levelMeshes.push(base);
      const cushion = BABYLON.MeshBuilder.CreateSphere("trampo" + i,
        { diameter: def.r * 2 - 0.008, segments: 24 }, scene);
      cushion.material = trampoMat;
      cushion.parent = boardRoot;
      cushion.scaling.y = 0.36; // dôme aplati, gonflé comme un coussin
      cushion.position.set(def.x, 0.005, def.z);
      shadows.addShadowCaster(cushion);
      levelMeshes.push(cushion);
      trampoZones.push({ x: def.x, z: def.z, r: def.r, mesh: cushion, dip: 0, phase: i * 1.7 });
    });

    // Dalles de vitesse : bandes fines en travers du chemin (inévitables mais discrètes)
    (LV.speedPads || []).forEach((def, i) => {
      const w = def.w || 0.07, d = def.d || 0.022; // largeur (travers) × longueur de la dalle
      const ang = ((def.ang || 0) * Math.PI) / 180; // orientation de la longueur
      const pad = BABYLON.MeshBuilder.CreateBox("speed" + i,
        { width: w, depth: d, height: 0.003 }, scene);
      pad.material = speedMat;
      pad.parent = boardRoot;
      pad.rotation.y = ang;
      pad.position.set(def.x, 0.0035, def.z);
      levelMeshes.push(pad);
    });

    // Zones fléchées : réorientent l'élan de la bille dans le sens de la flèche
    (LV.arrows || []).forEach((def, i) => {
      const half = def.s || 0.024;
      const pad = BABYLON.MeshBuilder.CreatePlane("arrow" + i, { size: half * 2 }, scene);
      pad.material = arrowMat;
      pad.parent = boardRoot;
      pad.rotation.x = Math.PI / 2;          // posée à plat
      pad.rotation.y = (def.dir * Math.PI) / 180; // orientation de la flèche
      pad.position.set(def.x, 0.0035, def.z);
      levelMeshes.push(pad);
    });

    LV.holes.forEach((h, i) => {
      const danger = BABYLON.MeshBuilder.CreateTorus("holeRing" + i,
        { diameter: HOLE_R * 2 + 0.002, thickness: 0.0025, tessellation: 48 }, scene);
      danger.material = holeRingMat;
      danger.parent = boardRoot;
      danger.position.set(h.x, 0.0018, h.z);
      levelMeshes.push(danger);
    });

    const ring = BABYLON.MeshBuilder.CreateTorus("goalRing",
      { diameter: HOLE_R * 2 + 0.004, thickness: 0.004, tessellation: 48 }, scene);
    ring.material = goalRingMat;
    ring.parent = boardRoot;
    ring.position.set(LV.goal.x, 0.0025, LV.goal.z);
    levelMeshes.push(ring);
  }

  /* ---------- Présentations des mécaniques ----------
     La première fois qu'un niveau contient une mécanique jamais vue, le
     jeu la présente avant de lancer le chrono : une phrase, et un anneau
     vert qui pulse autour de chaque exemplaire sur le plateau. La toute
     première partie présente aussi le but du jeu. Une fois lue, une
     présentation ne revient plus (progression.js). */
  const MECANIQUES = [
    { id: "base", titre: (LANGUE==="en"?"Labyrinth":LANGUE==="es"?"Laberinto":LANGUE==="eo"?"Labirinto":"Labyrinthe"),
      texte: (LANGUE==="en"?"Tilt the board to bring the ball to the hole ringed in green. ":LANGUE==="es"?"Inclina el tablero para llevar la bola al agujero con borde verde. ":LANGUE==="eo"?"Klinu la tabulon por alkonduki la globeton al la truo kun verda rando. ":"Incline le plateau pour amener la bille jusqu’au trou cerclé de vert. ") +
             (LANGUE==="en"?"The holes ringed in red make it fall: go around them.":LANGUE==="es"?"Los agujeros con borde rojo la hacen caer: rodéalos.":LANGUE==="eo"?"La truoj kun ruĝa rando faligas ĝin: ĉirkaŭiru ilin.":"Les trous cerclés de rouge la font tomber : contourne-les."),
      reperes: (lv) => [{ x: lv.goal.x, z: lv.goal.z, r: HOLE_R }] },
    { id: "dalle", titre: (LANGUE==="en"?"New: the booster tile":LANGUE==="es"?"Novedad: la losa aceleradora":LANGUE==="eo"?"Novaĵo: la akcela plato":"Nouveau : la dalle"),
      texte: (LANGUE==="en"?`Rolling over an amber tile launches the ball: for ${CONFIG.BOOST_MS / 1000} seconds, `:LANGUE==="es"?`Pasar sobre una losa ámbar lanza la bola: durante ${CONFIG.BOOST_MS / 1000} segundos, `:LANGUE==="eo"?`Pasi sur sukcenkoloran platon ĵetas la globeton: dum ${CONFIG.BOOST_MS / 1000} sekundoj, `:`Passer sur une dalle ambrée lance la bille : pendant ${CONFIG.BOOST_MS / 1000} secondes, `) +
             (LANGUE==="en"?"it speeds up twice as much and turns golden. Tilt with care.":LANGUE==="es"?"acelera el doble y se vuelve dorada. Dosifica la inclinación.":LANGUE==="eo"?"ĝi akceliĝas duoble kaj iĝas ora. Dozu vian klinon.":"elle accélère deux fois plus et devient dorée. Dose ton inclinaison."),
      // Une dalle est une bande : son repère est une ellipse qui l'épouse
      reperes: (lv) => (lv.speedPads || []).map(p => ({ x: p.x, z: p.z,
        a: (p.w || 0.07) / 2, b: (p.d || 0.022) / 2, ang: ((p.ang || 0) * Math.PI) / 180 })) },
    { id: "tremplin", titre: (LANGUE==="en"?"New: the springboard":LANGUE==="es"?"Novedad: el trampolín":LANGUE==="eo"?"Novaĵo: la saltilo":"Nouveau : le tremplin"),
      texte: (LANGUE==="en"?"The blue cushion makes the ball jump over walls. ":LANGUE==="es"?"El cojín azul hace saltar la bola por encima de los muros. ":LANGUE==="eo"?"La blua kuseno saltigas la globeton super la murojn. ":"Le coussin bleu fait sauter la bille par-dessus les murs. ") +
             (LANGUE==="en"?"Its momentum decides where it lands: arrive in the right direction.":LANGUE==="es"?"Su impulso decide dónde cae: llega en la dirección correcta.":LANGUE==="eo"?"Ĝia impeto decidas, kie ĝi refalos: alvenu en la ĝusta direkto.":"C’est son élan qui décide où elle retombe : arrive dans la bonne direction."),
      reperes: (lv) => (lv.trampolines || []).map(t => ({ x: t.x, z: t.z, r: t.r })) },
    { id: "aiguillage", titre: (LANGUE==="en"?"New: the switch":LANGUE==="es"?"Novedad: el desvío":LANGUE==="eo"?"Novaĵo: la direktilo":"Nouveau : l’aiguillage"),
      texte: (LANGUE==="en"?"An arrow sends the ball in its direction, without slowing it down.":LANGUE==="es"?"Una flecha envía la bola en su dirección, sin frenarla.":LANGUE==="eo"?"Sago resendas la globeton en sia direkto, sen malrapidigi ĝin.":"Une flèche renvoie la bille dans sa direction, sans la ralentir."),
      reperes: (lv) => (lv.arrows || []).map(a => ({ x: a.x, z: a.z, r: (a.s || 0.024) * 1.2 })) },
  ];
  const mecaniquesNouvelles = (lv) =>
    MECANIQUES.filter(m => m.reperes(lv).length && !Progression.dejaVue(m.id));

  let reperes = [];
  function retirerReperes() {
    reperes.forEach(r => r.dispose());
    reperes = [];
  }
  /* Un repère est un fin contour tubulaire, cercle (r) ou ellipse (a en
     travers, b en long, ang), à 7 mm de la mécanique. Un tube suivant un
     chemin plutôt qu'un tore mis à l'échelle : étiré, un tore épaissirait
     son trait dans le sens de l'étirement. */
  function poserReperes(meca) {
    retirerReperes();
    meca.reperes(LV).forEach((p, i) => {
      const a = (p.a != null ? p.a : p.r) + 0.007, b = (p.b != null ? p.b : p.r) + 0.007;
      const chemin = [];
      for (let k = 0; k <= 64; k++) {
        const t = (k / 64) * Math.PI * 2;
        chemin.push(new BABYLON.Vector3(a * Math.cos(t), 0, b * Math.sin(t)));
      }
      const anneau = BABYLON.MeshBuilder.CreateTube("repere" + i,
        { path: chemin, radius: 0.0014, tessellation: 10, cap: BABYLON.Mesh.NO_CAP }, scene);
      anneau.material = repereMat;
      anneau.parent = boardRoot;
      anneau.isPickable = false;
      anneau.position.set(p.x, 0.009, p.z);
      anneau.rotation.y = p.ang || 0;
      reperes.push(anneau);
    });
  }

  // ---------- Particules de victoire ----------
  function winBurst() {
    if (!CONFIG.FLARE_TEXTURE) return; // pas de texture → pas de particules (le jeu reste jouable)
    const ps = new BABYLON.ParticleSystem("winPs", 150, scene);
    ps.particleTexture = new BABYLON.Texture(CONFIG.FLARE_TEXTURE, scene);
    boardRoot.computeWorldMatrix(true);
    ps.emitter = BABYLON.Vector3.TransformCoordinates(
      new BABYLON.Vector3(LV.goal.x, 0.02, LV.goal.z), boardRoot.getWorldMatrix());
    ps.minEmitBox = ps.maxEmitBox = BABYLON.Vector3.Zero();
    ps.color1 = new BABYLON.Color4(0.29, 0.87, 0.50, 1);
    ps.color2 = new BABYLON.Color4(0.09, 0.64, 0.29, 1);
    ps.colorDead = new BABYLON.Color4(0, 0.2, 0.1, 0);
    ps.minSize = 0.004; ps.maxSize = 0.012;
    ps.minLifeTime = 0.35; ps.maxLifeTime = 0.8;
    ps.emitRate = 350;
    ps.gravity = new BABYLON.Vector3(0, -1.5, 0);
    ps.direction1 = new BABYLON.Vector3(-0.4, 1, -0.4);
    ps.direction2 = new BABYLON.Vector3(0.4, 1.6, 0.4);
    ps.minEmitPower = 0.15; ps.maxEmitPower = 0.5;
    ps.targetStopDuration = 0.35;
    ps.disposeOnStop = true;
    ps.start();
  }

  // Menu HTML (écran, mobile) : bien plus confortable à la souris et au doigt
  // que l'interface 3D, qui reste utilisée en VR/AR.
  let inXR = false; // déclaré ici : showPanel (appelé dès le démarrage) en dépend
  const menuEl = document.getElementById("menu");
  const menuTitre = document.getElementById("menuTitre");
  const menuMsg = document.getElementById("menuMsg");
  const menuBoutons = document.getElementById("menuBoutons");
  let panelArgs = null; // dernier panneau demandé, pour re-render en entrant/sortant de XR

  /* showPanel ne pilote plus que le HTML. En casque, l'état du jeu est rendu
     par majUIXR : message dans le panneau, choix dans la barre. Les deux
     branches lisent le même `state`, elles ne peuvent pas diverger. */
  /* opts.bas : panneau posé en bas de l'écran, sans voile, pour laisser
     voir le plateau (présentations des mécaniques). Un bouton peut porter
     `couleurTemps` (la teinte de sa médaille) et `option` (réglage, pas un
     niveau : habillage plus discret). */
  function showPanel(title, msg, buttons, titleColor, opts) {
    panelArgs = { title, msg, buttons, titleColor, opts };
    if (inXR) {
      menuEl.classList.remove("on");
      majUIXR();
      return;
    }
    menuTitre.textContent = title;
    menuTitre.style.color = titleColor || "";
    menuMsg.textContent = msg;
    menuBoutons.innerHTML = "";
    buttons.forEach(({ label, action, accent, temps, couleurTemps, option }) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "menuBtn" + (accent ? " accent" : "") + (option ? " option" : "");
      b.textContent = label;
      if (temps) {
        const t = document.createElement("span");
        t.className = "temps";
        t.textContent = temps;
        if (couleurTemps && !accent) t.style.color = couleurTemps;
        b.appendChild(t);
      }
      b.addEventListener("click", action);
      menuBoutons.appendChild(b);
    });
    menuEl.classList.toggle("bas", !!(opts && opts.bas));
    menuEl.classList.add("on");
  }
  function hidePanel() {
    menuEl.classList.remove("on");
    panelArgs = null;
    if (inXR) { uiXR.fermerMenu(); majUIXR(); }
  }
  function setPanelMsg(t) {
    menuMsg.textContent = t;
    if (panelArgs) panelArgs.msg = t;
    if (inXR) majUIXR();
  }
  function refreshPanelMedium() {
    if (panelArgs) showPanel(panelArgs.title, panelArgs.msg, panelArgs.buttons, panelArgs.titleColor, panelArgs.opts);
    else if (inXR) majUIXR();
  }

  /* Rendu de l'état courant sur l'interface immersive. Le titre et le chrono
     sont toujours là ; le message et le bouton d'action suivent la phase. */
  function majUIXR() {
    if (!inXR) return;
    uiXR.setTitre(`${currentLevel + 1}. ${LV.name}`);

    const record = Progression.records()[currentLevel];
    const lignes = [];
    if (state === "playing" || state === "falling") {
      lignes.push({ k: (LANGUE==="en"?"Timer":LANGUE==="es"?"Crono":LANGUE==="eo"?"Tempo":"Chrono"), v: timerHud.textContent });
    } else if (state === "won") {
      lignes.push({ k: (LANGUE==="en"?"Timer":LANGUE==="es"?"Crono":LANGUE==="eo"?"Tempo":"Chrono"), v: fmtTime(finalTime) });
    }
    if (record != null) {
      const m = Progression.medaille(currentLevel, record);
      lignes.push({ k: (LANGUE==="es"?"Récord":LANGUE==="eo"?"Rekordo":"Record"), v: fmtTime(record) + (m ? " · " + m.nom : "") });
    }
    const vise = Progression.prochaineMedaille(currentLevel, record);
    if (vise) lignes.push({ k: (LANGUE==="en"?"Goal":LANGUE==="es"?"Objetivo":LANGUE==="eo"?"Celo":"Objectif"), v: (LANGUE==="en"?`${vise.nom} under ${fmtTime(vise.seuil)}`:LANGUE==="es"?`${vise.nom} en menos de ${fmtTime(vise.seuil)}`:LANGUE==="eo"?`${vise.nom} sub ${fmtTime(vise.seuil)}`:`${vise.nom} sous ${fmtTime(vise.seuil)}`) });
    if (modeAide) lignes.push({ k: (LANGUE==="es"?"Modo":LANGUE==="eo"?"Reĝimo":"Mode"), v: "aide" });
    uiXR.setHUD(lignes);

    if (state === "intro") {
      uiXR.setMessage(panelArgs ? panelArgs.title : "", panelArgs ? panelArgs.msg : "");
      uiXR.setAction({ label: introFile.length > 1 ? (LANGUE==="en"?"Next":LANGUE==="es"?"Siguiente":LANGUE==="eo"?"Sekva":"Suivant") : (LANGUE==="en"?"Play":LANGUE==="es"?"Jugar":LANGUE==="eo"?"Ludi":"Jouer"), kind: "go" });
    } else if (state === "lost") {
      uiXR.setMessage((LANGUE==="en"?"Lost!":LANGUE==="es"?"¡Perdido!":LANGUE==="eo"?"Malgajnite!":"Perdu !"), panelArgs ? panelArgs.msg : (LANGUE==="en"?"The ball fell into a hole.":LANGUE==="es"?"La bola ha caído en un agujero.":LANGUE==="eo"?"La globeto falis en truon.":"La bille est tombée dans un trou."));
      uiXR.setAction({ label: (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":"Rejouer"), kind: "retry" });
    } else if (state === "won") {
      uiXR.setMessage((LANGUE==="en"?"You won!":LANGUE==="es"?"¡Ganaste!":LANGUE==="eo"?"Gajnite!":"Gagné !"), panelArgs ? panelArgs.msg : "");
      uiXR.setAction(currentLevel + 1 < LEVELS.length
        ? { label: (LANGUE==="en"?"Next":LANGUE==="es"?"Siguiente":LANGUE==="eo"?"Sekva":"Suivant"), kind: "next" }
        : { label: (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":"Rejouer"), kind: "next" });
    } else if (state === "menu") {
      uiXR.setMessage("");
      uiXR.setAction({ label: (LANGUE==="en"?"Play":LANGUE==="es"?"Jugar":LANGUE==="eo"?"Ludi":"Jouer"), kind: "go" });
    } else {
      uiXR.setMessage("");
      uiXR.setAction({ label: "…", kind: "wait" });
    }

    // Le plateau ne bouge qu'à deux mains (voir updateGrab) : l'aide guide
    // vers la deuxième poignée tant que la première seule est tenue.
    if (grabs.length === 2) {
      uiXR.setAide((LANGUE==="en"?"Raise a hand to tip it, turn your wrists to rock it.":LANGUE==="es"?"Levanta una mano para inclinar, gira las muñecas para bascular.":LANGUE==="eo"?"Levu manon por klini, turnu la manradikojn por balanci.":"Lève une main pour pencher, tourne les poignets pour basculer."));
    } else if (grabs.length === 1) {
      uiXR.setAide((LANGUE==="en"?"Handle grabbed! Take the other handle too (it is blinking) to tilt the board.":LANGUE==="es"?"¡Asa agarrada! Coge también la otra (parpadea) para inclinar el tablero.":LANGUE==="eo"?"Tenilo kaptita! Prenu ankaŭ la alian (ĝi palpebrumas) por klini la tabulon.":"Poignée saisie ! Prends aussi l’autre poignée (elle clignote) pour incliner le plateau."));
    } else {
      uiXR.setAide((LANGUE==="en"?"Bring a hand near a handle (it lights up) and squeeze the grip. You need both hands to tilt the board.":LANGUE==="es"?"Acerca una mano a un asa (se ilumina) y aprieta el grip. Hacen falta las dos manos para inclinar el tablero.":LANGUE==="eo"?"Alproksimigu manon al tenilo (ĝi lumiĝas) kaj premu la tenbutonon. Necesas ambaŭ manoj por klini la tabulon.":"Approche une main d’une poignée (elle s’illumine) et serre le grip. Il faut les deux mains pour incliner le plateau."));
    }
  }

  /* Le bouton d'action rejoue ce que propose le message courant. */
  function actionXR() {
    if (state === "intro") avancerIntro();
    else if (state === "won" && currentLevel + 1 < LEVELS.length) startLevel(currentLevel + 1);
    else startLevel(currentLevel);
  }

  /* Une ligne de niveau des deux menus : nom à gauche, record à droite,
     précédé de la médaille obtenue et teinté de sa couleur. */
  function itemNiveau(i, records) {
    const rec = records[i];
    const m = rec != null ? Progression.medaille(i, rec) : null;
    return {
      label: `${i + 1} · ${LEVELS[i].name}`,
      temps: rec != null ? (m ? m.nom + " · " : "") + fmtTime(rec) : "",
      couleurTemps: m ? m.couleur : null,
      accent: i === currentLevel,
      action: () => startLevel(i),
    };
  }

  /* Le menu 3D reprend les niveaux, les records et le mode d'aide du menu
     HTML. Le module referme le menu avant toute action : basculer l'aide
     le rouvre aussitôt, à jour. */
  function majMenuXR() {
    const records = Progression.records();
    uiXR.setMenu({
      titre: (LANGUE==="en"?"Levels":LANGUE==="es"?"Niveles":LANGUE==="eo"?"Niveloj":"Niveaux"),
      msg: (LANGUE==="en"?"Choose a level.":LANGUE==="es"?"Elige un nivel.":LANGUE==="eo"?"Elektu nivelon.":"Choisis un niveau."),
      items: [
        { label: libelleAide(), action: () => { basculerAide(); majMenuXR(); majUIXR(); uiXR.ouvrirMenu(); } },
        ...LEVELS.map((lv, i) => itemNiveau(i, records)),
      ],
    });
  }

  // ---------- État du jeu ----------
  let state = "menu"; // "menu" | "intro" | "playing" | "falling" | "lost" | "won"
  let fallOutcome = "lost";
  /* La bille telle que la physique la voit (physique.js) : position,
     vitesses, turbo, verrous. Le maillage `ball` ne fait que la recopier. */
  let bille = Physique.creerEtat(LV, CONFIG);
  const evenements = [];  // ce qui arrive à la bille pendant une frame
  let tiltX = 0, tiltZ = 0, targetX = 0, targetZ = 0;
  let fallSpeed = 0, landedAt = 0;
  let fallHole = null; // le trou dans lequel la bille est en train de tomber
  let introFile = [];  // présentations restant à lire avant de jouer
  /* Temps de repos de la bille au fond de la boîte avant le panneau de fin.
     Court au succès : la fête est déjà partie à la bascule (ticket 0036), le
     panneau doit suivre de près. Plus long à l'échec, où ce petit silence
     fait partie de la sanction. */
  const POSE_GAGNE_MS = 220, POSE_PERDU_MS = 650;
  let runStart = 0, finalTime = 0;
  const LIMIT = BOARD_SIZE / 2 - BALL_R;

  /* ---------- Fantôme ----------
     Pendant la partie, la position de la bille est relevée FANTOME_HZ fois
     par seconde ; un nouveau record garde ce relevé. À la partie suivante,
     le fantôme le rejoue au même chrono : on voit où l'on gagne et où l'on
     perd du temps sur son meilleur parcours. */
  let fantomeLu = null, fantomeCurseur = 0;
  let enregistrement = [], prochainEchantillon = 0;
  const PAS_FANTOME = 1000 / CONFIG.FANTOME_HZ;

  function enregistrerPosition(t) {
    if (t < prochainEchantillon) return;
    prochainEchantillon = t + PAS_FANTOME;
    enregistrement.push(Math.round(t),
      Math.round(bille.x * 1e4), Math.round(bille.y * 1e4), Math.round(bille.z * 1e4));
  }
  function majFantome(t) {
    if (!fantomeLu) return;
    const f = fantomeLu, n = f.length / 4;
    while (fantomeCurseur + 1 < n && f[(fantomeCurseur + 1) * 4] <= t) fantomeCurseur++;
    if (fantomeCurseur + 1 >= n) { ghost.setEnabled(false); return; } // arrivé : il a basculé dans le trou
    const i = fantomeCurseur * 4, j = i + 4;
    const k = Math.max(0, Math.min(1, (t - f[i]) / Math.max(1, f[j] - f[i])));
    ghost.position.set(
      (f[i + 1] + (f[j + 1] - f[i + 1]) * k) / 1e4,
      (f[i + 2] + (f[j + 2] - f[i + 2]) * k) / 1e4,
      (f[i + 3] + (f[j + 3] - f[i + 3]) * k) / 1e4);
    ghost.setEnabled(true);
  }

  const synchroniserBille = () => ball.position.set(bille.x, bille.y, bille.z);

  /* Repose la bille au départ sans toucher à l'inclinaison du plateau.
     Le compartiment sous le sol est clos (sol en noyer au-dessus, fond
     sombre en dessous, rebords sur les quatre côtés) : une bille qui y
     atterrit est invisible. On la remet donc à vue dès la fin de la chute,
     comme on repose la bille d'un vrai labyrinthe en bois. */
  function replacerBille() {
    bille = Physique.creerEtat(LV, CONFIG);
    synchroniserBille();
    fallSpeed = 0;
    fallHole = null;
    ball.material = ballMat;
    setBallShadow(true);
  }
  function resetBall() {
    replacerBille();
    ball.rotationQuaternion = null;
    ball.rotation.set(0, 0, 0);
    tiltX = tiltZ = targetX = targetZ = 0;
    landedAt = 0;
  }
  function applyBoardRotation() {
    boardRoot.rotation.set(tiltX, boardYaw, tiltZ);
  }

  function showMenu() {
    state = "menu";
    ghost.setEnabled(false);
    retirerReperes();
    updateTimerVisibility();
    resetBall();
    applyBoardRotation();
    const records = Progression.records();
    showPanel((LANGUE==="en"?"Labyrinth":LANGUE==="es"?"Laberinto":LANGUE==="eo"?"Labirinto":"Labyrinthe"), (LANGUE==="en"?"Choose a level.":LANGUE==="es"?"Elige un nivel.":LANGUE==="eo"?"Elektu nivelon.":"Choisis un niveau."), [
      { label: libelleAide(), option: true, action: () => { basculerAide(); showMenu(); } },
      ...LEVELS.map((lv, i) => itemNiveau(i, records)),
    ]);
    /* showMenu, c'est le choix du niveau : en casque il ouvre le menu 3D
       partagé, comme la carte HTML s'ouvre sur écran. */
    if (inXR) { majMenuXR(); uiXR.ouvrirMenu(); }
  }
  document.getElementById("btnNiveaux").addEventListener("click", () => {
    if (state !== "menu") showMenu();
  });

  /* Entrer dans un niveau : le construire, puis présenter ses mécaniques
     nouvelles s'il en a, et seulement ensuite lancer le chrono. */
  function startLevel(i) {
    requestGyro();        // mobile : demande d'accès au gyroscope (profite du geste utilisateur)
    gyroNeedCalib = true; // la position actuelle du téléphone devient la position neutre
    buildLevel(i);
    resetBall();
    applyBoardRotation();
    ghost.setEnabled(false);
    Retours.reveiller();
    introFile = mecaniquesNouvelles(LV);
    if (introFile.length) montrerIntro();
    else lancerPartie();
  }
  function montrerIntro() {
    state = "intro";
    const m = introFile[0];
    poserReperes(m);
    updateTimerVisibility();
    showPanel(m.titre, m.texte, [
      { label: introFile.length > 1 ? (LANGUE==="en"?"Next":LANGUE==="es"?"Siguiente":LANGUE==="eo"?"Sekva":"Suivant") : (LANGUE==="en"?"Play":LANGUE==="es"?"Jugar":LANGUE==="eo"?"Ludi":"Jouer"), accent: true, action: avancerIntro },
    ], null, { bas: true });
  }
  function avancerIntro() {
    if (state !== "intro") return;
    Progression.marquerVue(introFile.shift().id);
    retirerReperes();
    if (introFile.length) { montrerIntro(); return; }
    requestGyro();        // iOS : le bouton Jouer est le geste qui autorise le gyroscope
    gyroNeedCalib = true; // le téléphone tel qu'il est tenu en lisant devient le neutre
    lancerPartie();
  }
  function lancerPartie() {
    Progression.compterEssai(currentLevel);
    runAvecAide = modeAide;
    fantomeLu = CONFIG.FANTOME ? Progression.fantome(currentLevel) : null;
    fantomeCurseur = 0;
    enregistrement = [];
    prochainEchantillon = 0;
    runStart = performance.now();
    timerHud.textContent = "0,0 s";
    state = "playing";
    hidePanel();      // après le changement d'état : l'interface XR le lit
    updateTimerVisibility();
  }

  function shareScore() {
    const m = runAvecAide ? null : Progression.medaille(currentLevel, finalTime);
    const text = (LANGUE==="en"?`I finished level “${LV.name}” of Labyrinth in ${fmtTime(finalTime)}`:LANGUE==="es"?`He terminado el nivel «${LV.name}» de Laberinto en ${fmtTime(finalTime)}`:LANGUE==="eo"?`Mi finis la nivelon « ${LV.name} » de Labirinto en ${fmtTime(finalTime)}`:`J'ai terminé le niveau « ${LV.name} » du Labyrinthe en ${fmtTime(finalTime)}`) +
      (m ? (LANGUE==="en"?`, ${m.de} medal`:LANGUE==="es"?`, medalla ${m.de}`:LANGUE==="eo"?`, ${m.de} medalo`:`, médaille ${m.de}`) : "") + (LANGUE==="en"?`! Your turn: ${location.href}`:LANGUE==="es"?`! Te toca: ${location.href}`:LANGUE==="eo"?`! Via vico: ${location.href}`:` ! À toi de jouer : ${location.href}`);
    const fallbackCopy = () => {
      navigator.clipboard?.writeText(text)
        .then(() => { setPanelMsg((LANGUE==="en"?"Score and link copied, paste them wherever you like!":LANGUE==="es"?"¡Puntuación y enlace copiados, pégalos donde quieras!":LANGUE==="eo"?"Poentaro kaj ligilo kopiitaj, algluu ilin kie vi volas!":"Score et lien copiés, colle-les où tu veux !")); })
        .catch(() => { setPanelMsg(text); });
    };
    if (navigator.share) {
      navigator.share({ title: (LANGUE==="en"?"Labyrinth · Ludaro Lab":LANGUE==="es"?"Laberinto · Ludaro Lab":LANGUE==="eo"?"Labirinto · Ludaro Lab":"Labyrinthe · Ludaro Lab"), text, url: location.href }).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  }
  function onLost() {
    state = "lost";
    dragging = false;
    Retours.defaite();
    ghost.setEnabled(false);
    // Les statistiques retiennent quel trou a eu la bille : on le dit s'il récidive
    const piege = fallHole && fallHole.index >= 0
      ? Progression.compterChute(currentLevel, fallHole.index) : 0;
    replacerBille();   // sinon elle reste au fond de la boîte, invisible
    updateTimerVisibility();
    const msg = (LANGUE==="en"?"The ball fell into a hole.":LANGUE==="es"?"La bola ha caído en un agujero.":LANGUE==="eo"?"La globeto falis en truon.":"La bille est tombée dans un trou.") +
      (piege >= 2 ? (LANGUE==="en"?` This hole has already trapped your ball ${piege} times.`:LANGUE==="es"?` Este agujero ya ha atrapado tu bola ${piege} veces.`:LANGUE==="eo"?` Ĉi tiu truo jam kaptis vian globeton ${piege} fojojn.`:` Ce trou a déjà piégé ta bille ${piege} fois.`) : "");
    showPanel((LANGUE==="en"?"Lost!":LANGUE==="es"?"¡Perdido!":LANGUE==="eo"?"Malgajnite!":"Perdu !"), msg, [
      { label: (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":"Rejouer"), accent: true, action: () => startLevel(currentLevel) },
      { label: (LANGUE==="en"?"Levels":LANGUE==="es"?"Niveles":LANGUE==="eo"?"Niveloj":"Niveaux"), action: showMenu },
    ], "#ff6b6b");
  }
  function onWon() {
    /* Le son de victoire et les particules sont partis à la bascule dans le
       trou final (ticket 0036) : il ne reste ici que l'état, le score et le
       panneau, une fois la bille posée au fond de la boîte. */
    state = "won";
    dragging = false;
    ghost.setEnabled(false);
    updateTimerVisibility();
    const stats = Progression.compterVictoire(currentLevel);
    const phrases = [];
    if (runAvecAide) {
      phrases.push((LANGUE==="en"?`Finished in ${fmtTime(finalTime)} with help mode: this time does not count for records.`:LANGUE==="es"?`Terminado en ${fmtTime(finalTime)} con modo ayuda: este tiempo no cuenta para los récords.`:LANGUE==="eo"?`Finite en ${fmtTime(finalTime)} kun helpa reĝimo: ĉi tiu tempo ne validas por rekordoj.`:`Terminé en ${fmtTime(finalTime)} avec le mode aide : ce temps ne compte pas pour les records.`));
    } else {
      const ancien = Progression.records()[currentLevel];
      const isRecord = Progression.enregistrerTemps(currentLevel, finalTime);
      if (isRecord && CONFIG.FANTOME && finalTime <= CONFIG.FANTOME_MAX_S * 1000 && enregistrement.length >= 8) {
        Progression.enregistrerFantome(currentLevel, enregistrement);
      }
      phrases.push(isRecord
        ? (LANGUE==="en"?`Finished in ${fmtTime(finalTime)}, new record!`:LANGUE==="es"?`¡Terminado en ${fmtTime(finalTime)}, nuevo récord!`:LANGUE==="eo"?`Finite en ${fmtTime(finalTime)}, nova rekordo!`:`Terminé en ${fmtTime(finalTime)}, nouveau record !`)
        : (LANGUE==="en"?`Finished in ${fmtTime(finalTime)} (record: ${fmtTime(ancien)}).`:LANGUE==="es"?`Terminado en ${fmtTime(finalTime)} (récord: ${fmtTime(ancien)}).`:LANGUE==="eo"?`Finite en ${fmtTime(finalTime)} (rekordo: ${fmtTime(ancien)}).`:`Terminé en ${fmtTime(finalTime)} (record : ${fmtTime(ancien)}).`));
      // Médaille de ce parcours, saluée si elle est meilleure que la précédente
      const rang = (m) => (m ? Progression.MEDAILLES.indexOf(m) : 99);
      const m = Progression.medaille(currentLevel, finalTime);
      const avant = ancien != null ? Progression.medaille(currentLevel, ancien) : null;
      if (m) phrases.push(rang(m) < rang(avant) ? (LANGUE==="en"?`${m.de} medal earned!`:LANGUE==="es"?`¡Medalla ${m.de} conseguida!`:LANGUE==="eo"?`${m.de} medalo gajnita!`:`Médaille ${m.de} gagnée !`) : (LANGUE==="en"?`${m.de} medal.`:LANGUE==="es"?`Medalla ${m.de}.`:LANGUE==="eo"?`${m.de} medalo.`:`Médaille ${m.de}.`));
      const vise = Progression.prochaineMedaille(currentLevel, Progression.records()[currentLevel]);
      if (vise) phrases.push((LANGUE==="en"?`Next goal: ${vise.nom} under ${fmtTime(vise.seuil)}.`:LANGUE==="es"?`Próximo objetivo: ${vise.nom} en menos de ${fmtTime(vise.seuil)}.`:LANGUE==="eo"?`Sekva celo: ${vise.nom} sub ${fmtTime(vise.seuil)}.`:`Prochain objectif : ${vise.nom} sous ${fmtTime(vise.seuil)}.`));
    }
    if (stats.victoires === 1 && stats.essais > 1) phrases.push((LANGUE==="en"?`Done after ${stats.essais} tries.`:LANGUE==="es"?`Conseguido tras ${stats.essais} intentos.`:LANGUE==="eo"?`Sukceso post ${stats.essais} provoj.`:`Réussi au bout de ${stats.essais} essais.`));
    signalerProgressionAuParent();
    const next = currentLevel + 1 < LEVELS.length
      ? [{ label: (LANGUE==="en"?"Next level":LANGUE==="es"?"Siguiente nivel":LANGUE==="eo"?"Sekva nivelo":"Niveau suivant"), accent: true, action: () => startLevel(currentLevel + 1) }]
      : [];
    showPanel((LANGUE==="en"?"You won!":LANGUE==="es"?"¡Ganaste!":LANGUE==="eo"?"Gajnite!":"Gagné !"), phrases.join(" "), [
      ...next,
      { label: (LANGUE==="en"?"Share my score":LANGUE==="es"?"Compartir mi puntuación":LANGUE==="eo"?"Konigi mian poentaron":"Partager mon score"), action: shareScore },
      { label: (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":"Rejouer"), accent: next.length === 0, action: () => startLevel(currentLevel) },
      { label: (LANGUE==="en"?"Levels":LANGUE==="es"?"Niveles":LANGUE==="eo"?"Niveloj":"Niveaux"), action: showMenu },
    ], "#4ade80");
  }

  /* On arrive directement dans le niveau 1, sans la fenêtre de niveaux
     (le bouton Niveaux la rouvre). Le chrono ne part qu'une fois la scène
     prête, sinon le temps de chargement compterait dans le record. La
     toute première fois, la présentation du but du jeu passe avant. */
  buildLevel(0);
  resetBall();
  scene.executeWhenReady(() => startLevel(0));

  // ---------- Repli tactile (mobile, quand le gyroscope n'est pas disponible) ----------
  let dragging = false, lastX = 0, lastY = 0;
  scene.onPointerObservable.add((p) => {
    if (state !== "playing") return;
    if (p.type === BABYLON.PointerEventTypes.POINTERDOWN && p.event.button === 0) {
      if (gyroActive()) return; // gyroscope actif : tout passe par l'inclinaison du téléphone
      dragging = true; lastX = p.event.clientX; lastY = p.event.clientY;
    } else if (p.type === BABYLON.PointerEventTypes.POINTERUP) {
      dragging = false;
    } else if (p.type === BABYLON.PointerEventTypes.POINTERMOVE && dragging) {
      // Signes établis pour une caméra côté +Z (regard vers -Z)
      const sens = 0.0024;
      targetZ += (p.event.clientX - lastX) * sens;
      targetX -= (p.event.clientY - lastY) * sens;
      lastX = p.event.clientX; lastY = p.event.clientY;
    }
  });

  // ---------- Gyroscope (mobile uniquement — jamais actif sur Quest ni en session XR) ----------
  let gyroGranted = false, gyroLastEvent = 0, gyroNeedCalib = true, gyroHudLast = 0;
  let gyroBeta0 = 0, gyroGamma0 = 0, gyroBeta = 0, gyroGamma = 0;
  const GYRO_SENS = 0.45; // fraction de l'angle du téléphone transmise au plateau

  function requestGyro() {
    if (!IS_MOBILE || gyroGranted) return;
    const attach = () => {
      gyroGranted = true;
      const onOrient = (e) => {
        if (e.beta == null || e.gamma == null) return;
        gyroBeta = e.beta;
        gyroGamma = e.gamma;
        gyroLastEvent = performance.now();
        if (gyroNeedCalib) { gyroBeta0 = e.beta; gyroGamma0 = e.gamma; gyroNeedCalib = false; }
      };
      // Certains navigateurs Android n'émettent que la variante "absolute"
      window.addEventListener("deviceorientation", onOrient);
      window.addEventListener("deviceorientationabsolute", onOrient);
    };
    // iOS exige une demande de permission depuis un geste utilisateur (ici : le tap sur le bouton)
    if (typeof DeviceOrientationEvent !== "undefined" && DeviceOrientationEvent.requestPermission) {
      DeviceOrientationEvent.requestPermission()
        .then(p => { if (p === "granted") attach(); })
        .catch(() => {});
    } else {
      attach();
    }
  }
  const gyroActive = () => IS_MOBILE && !inXR && gyroGranted
    && (performance.now() - gyroLastEvent < 1000);

  /* Version lien Claude : le cadre de la page ne délivre les capteurs de
     mouvement qu'une fois la capacité « motion » accordée par le joueur (une
     seule demande ; s'il accepte, la page se recharge). Hors lien Claude,
     window.claude n'existe pas et rien ne change. */
  if (IS_MOBILE && window.claude && window.claude.use) {
    window.claude.use("permissions").then(async (perm) => {
      if (!perm) return;
      try {
        const etat = perm.state ? await perm.state("motion") : null;
        if (etat !== "granted" && etat !== "unavailable") await perm.request(["motion"]);
      } catch {}
    }).catch(() => {});
  }

  // Android : aucune permission requise → gyroscope actif dès le chargement, sans aucun clic
  if (IS_MOBILE && !(typeof DeviceOrientationEvent !== "undefined" && DeviceOrientationEvent.requestPermission)) {
    requestGyro();
  }
  // Filet de sécurité : certains navigateurs n'activent les capteurs qu'après un geste utilisateur
  if (IS_MOBILE) {
    window.addEventListener("pointerdown", () => requestGyro(), { passive: true });
  }

  /* Recalibrer : la façon dont le téléphone est tenu à cet instant devient
     la position neutre, sans relancer le niveau. Pour qui change de posture
     en cours de partie (s'asseoir, s'allonger). Le bouton n'apparaît que
     gyroscope actif (voir la boucle). */
  const btnCalib = document.getElementById("btnCalib");
  let calibMessageJusqua = 0;
  btnCalib.addEventListener("click", () => {
    gyroNeedCalib = true;
    targetX = targetZ = 0;
    calibMessageJusqua = performance.now() + 1500;
    gyroHudLast = 0;   // le message s'affiche tout de suite
  });

  // ---------- WebXR : AR (casque), saisie à une ou deux mains ----------
  // (inXR est déclaré plus haut : le menu HTML le lit dès le démarrage)
  const controllers = [];
  const grabs = [];
  /* Chaque main (gauche/droite, d'après WebXR `inputSource.handedness`) se
     voit attribuer une poignée précise, définitivement, dès sa toute
     première saisie : ensuite elle ne peut plus jamais saisir l'autre
     poignée. On ne code pas en dur "gauche = poignée d'index 0" (un mauvais
     pari sur l'orientation du monde inverserait tout) : c'est le premier
     empoignement réel de chaque main, via la poignée libre la plus proche,
     qui fixe la liaison pour le reste de la session. */
  const handSide = { left: -1, right: -1 };

  /* Les vibrations (retours.js) passent par les manettes qui tiennent le
     plateau ; à défaut, par toutes. Hors casque, aucune : le téléphone
     prend le relais. */
  Retours.setManettes(() => {
    if (!inXR) return [];
    const tenues = grabs.map(g => g.mc).filter(Boolean);
    return tenues.length ? tenues : controllers.map(c => c.motionController).filter(Boolean);
  });
  let gTiltX0 = 0, gTiltZ0 = 0, gYawBoard0 = 0;
  let gPosOffset = new BABYLON.Vector3();
  let gYawHands0 = 0, gRoll0 = 0;

  const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  function handsInfo() {
    /* Ordre FIXE gauche → droite d'après la poignée tenue (handleIndex 0 =
       flanc gauche, 1 = flanc droit), et NON l'ordre de saisie. Sinon, attraper
       la poignée droite avant la gauche inverse le vecteur p1→p2, donc le roulis
       (le fait de lever une main penche le plateau du mauvais côté). Les deux
       poignées sont forcément tenues ici (handsInfo n'est appelée qu'à deux
       mains), une par flanc, donc gL et gR existent toujours. */
    const gL = grabs[0].handleIndex === 0 ? grabs[0] : grabs[1];
    const gR = grabs[0].handleIndex === 0 ? grabs[1] : grabs[0];
    const p1 = gL.ctrl.grip.position; // main du flanc gauche
    const p2 = gR.ctrl.grip.position; // main du flanc droit
    const mid = p1.add(p2).scale(0.5);
    const yaw = Math.atan2(p2.x - p1.x, p2.z - p1.z) - Math.PI / 2;
    const horiz = Math.max(Math.hypot(p2.x - p1.x, p2.z - p1.z), 0.05);
    const roll = Math.atan2(p2.y - p1.y, horiz);
    return { mid, yaw, roll };
  }

  /* Le plateau ne bouge qu'à deux mains : avec une seule poignée tenue, le
     jeu attend la seconde (voir le clignotement d'invite dans la boucle de
     rendu) au lieu de pencher tout seul. Ça évite aussi un vrai piège : en
     rebasant TOUJOURS gYawBoard0/gTiltX0/gPosOffset au moment exact où la
     saisie passe à deux mains (quel que soit l'ordre gauche/droite), la
     poignée saisie en premier n'a plus aucun état résiduel à faire
     concorder avec la seconde. Avant, une saisie à une main avait déjà
     bougé le plateau ; passer à deux mains devait recaler l'écart sans
     à-coup, un recalage plus délicat à garder juste dans tous les ordres
     de saisie que de simplement ignorer la première main tant que la
     seconde n'est pas là. */
  function captureGrabState() {
    if (grabs.length !== 2) return;
    grabs.forEach(g => g.startQuat = g.ctrl.grip.rotationQuaternion.clone());
    gTiltX0 = targetX;
    gTiltZ0 = targetZ;
    gYawBoard0 = boardYaw;
    const h = handsInfo();
    gPosOffset = boardRoot.position.subtract(h.mid);
    gYawHands0 = h.yaw;
    gRoll0 = h.roll;
  }

  function deltaEulerLocal(g) {
    const qNow = g.ctrl.grip.rotationQuaternion;
    const delta = qNow.multiply(BABYLON.Quaternion.Inverse(g.startQuat));
    const yawQ = BABYLON.Quaternion.FromEulerAngles(0, gYawBoard0, 0);
    return BABYLON.Quaternion.Inverse(yawQ).multiply(delta).multiply(yawQ).toEulerAngles();
  }

  function updateGrab() {
    if (grabs.length < 2) return; // une seule poignée tenue : le plateau reste immobile
    if (grabs.some(g => !g.ctrl.grip || !g.ctrl.grip.rotationQuaternion)) return;

    const h = handsInfo();
    boardRoot.position.copyFrom(h.mid).addInPlace(gPosOffset);
    boardYaw = gYawBoard0 + wrapAngle(h.yaw - gYawHands0);
    targetZ = gTiltZ0 + (h.roll - gRoll0);
    const e1 = deltaEulerLocal(grabs[0]);
    const e2 = deltaEulerLocal(grabs[1]);
    targetX = gTiltX0 + (e1.x + e2.x) / 2;
  }

  const btnAR = document.getElementById("btnAR");

  scene.createDefaultXRExperienceAsync({
    disableDefaultUI: true,
    /* disableTeleportation, PAS floorMeshes: []. C'était probablement la
       vraie cause du scintillement : avec floorMeshes: [], la fonctionnalité
       de téléportation de Babylon reste ACTIVE mais sans aucune cible
       valide, un état bancal (rayon de visée / marqueur au sol qui tournent
       en boucle sans jamais rien trouver) qui semble perturber le rendu.
       chamboule-tout et Dominos, qui n'ont jamais eu ce problème, utilisent
       déjà disableTeleportation: true. */
    disableTeleportation: true,
    /* La session XR rend à l'échelle 1 (framebufferScaleFactor) par défaut,
       sans suréchantillonnage : sur Quest, les arêtes fines (le rebord du
       plateau) crénelent et scintillent en stéréo, la piste la plus citée
       par l'équipe et la communauté Babylon.js pour ce symptôme précis. On
       reprend explicitement les autres valeurs par défaut du moteur (elles
       ne sont PAS fusionnées avec les nôtres si on fournit cet objet : les
       omettre les désactiverait). */
    outputCanvasOptions: {
      canvasOptions: { antialias: true, depth: true, stencil: true, alpha: true, framebufferScaleFactor: 1.4 },
    },
  }).then(async (xr) => {
    /* La caméra WebXR hérite des plans de clipping génériques de Babylon
       (minZ 1 m, maxZ 10000) si on n'y touche pas : à 1 m, le plateau tenu
       en main (à ~0,3-0,5 m des yeux) se ferait couper net, et un maxZ
       aussi démesuré pour une scène de 2 m écrase la précision du depth
       buffer, ce qui scintille sur les arêtes fines (le rebord du plateau)
       dès que la tête bouge d'un poil en stéréo. Resserré à l'échelle réelle
       du jeu. */
    xr.baseExperience.camera.minZ = 0.01;
    xr.baseExperience.camera.maxZ = 8;
    pipeline.addCamera(xr.baseExperience.camera); // le FXAA ne suit pas la caméra XR tout seul

    // Bouton d'entrée en AR selon le support de l'appareil (la VR a été retirée)
    if (navigator.xr) {
      try { if (await navigator.xr.isSessionSupported("immersive-ar")) btnAR.classList.add("visible"); } catch {}
    }
    btnAR.addEventListener("click", () =>
      xr.baseExperience.enterXRAsync("immersive-ar", "local-floor").catch(console.warn));

    quitterXR = () => xr.baseExperience.exitXRAsync().catch(() => {});

    /* Recentrage : à l'entrée en session (et après un recentrage système du
       casque), on replace le JOUEUR debout face au plateau, du bon côté, plutôt
       que de laisser la pose physique du casque décider où il regarde. On ne
       réécrit pas l'orientation du casque : Babylon convertit l'écart entre la
       pose suivie et celle qu'on écrit en un décalage de l'espace de référence.
       On n'ajoute qu'un lacet autour de la verticale du monde, l'horizon reste
       horizontal. corr en premier dans le produit : le lacet s'applique dans le
       repère du monde et non dans celui de la tête (même ordre que la
       téléportation de Babylon, et que Dominos / chamboule-tout). */
    let recentrageFrames = 0;
    const YAW_CIBLE = Math.PI;   // face au plateau, regard vers -Z
    const Z_JOUEUR = BOARD_SIZE / 2 + 0.3; // le joueur se tient à 0,3 m du bord du plateau
    let espaceEcoute = null;
    function recentrerXR() {
      const cam = xr.baseExperience.camera;
      const avant = BABYLON.Vector3.Zero();
      BABYLON.Vector3.Forward().rotateByQuaternionToRef(cam.rotationQuaternion, avant);
      const lacet = Math.atan2(avant.x, avant.z);
      const corr = BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Y, YAW_CIBLE - lacet);
      cam.rotationQuaternion = corr.multiply(cam.rotationQuaternion);
      cam.position = new BABYLON.Vector3(0, cam.position.y, Z_JOUEUR);
      /* Le plateau reste au centre, face au joueur, à hauteur confortable sous
         les yeux (on le regarde de haut comme un vrai jeu d'adresse). On repart
         d'une pose neutre : un recentrage annule une inclinaison en cours. */
      boardRoot.position.set(0, Math.max(cam.position.y - 0.35, 0.65), 0);
      boardYaw = 0;
      tiltX = tiltZ = targetX = targetZ = 0;
      applyBoardRotation();
    }
    function ecouterResetEspace() {
      const rs = xr.baseExperience.sessionManager.referenceSpace;
      if (!rs || rs === espaceEcoute || !rs.addEventListener) return;
      espaceEcoute = rs;
      try {
        rs.addEventListener("reset", () => { recentrageFrames = 10; });
      } catch (e) { /* rien */ }
    }
    xr.baseExperience.sessionManager.onXRFrameObservable.add(() => {
      if (!inXR) return;
      ecouterResetEspace();
      if (recentrageFrames > 0 && --recentrageFrames === 0) recentrerXR();
    });

    xr.baseExperience.onStateChangedObservable.add((s) => {
      if (s === BABYLON.WebXRState.IN_XR) {
        inXR = true;
        /* pipeline.addCamera(xr.baseExperience.camera) (plus haut) enregistre
           le FXAA sur la caméra de RIG, mais Babylon rend chaque oeil via
           ses propres rigCameras[0]/[1] : le post-traitement attaché au
           parent ne s'applique pas forcément de façon identique aux deux
           sous-caméras (repéré sur fenetre-stereo : oeil droit plus sombre
           sur toute la scène). Elles n'existent qu'une fois en session,
           d'où l'ajout ici. addCamera ignore les doublons, donc rien de
           grave si ça tourne à chaque entrée en VR. */
        (xr.baseExperience.camera.rigCameras || []).forEach((c) => pipeline.addCamera(c));
        // En AR (passthrough), le fond doit être transparent pour voir la pièce
        const blend = xr.baseExperience.sessionManager.session?.environmentBlendMode;
        scene.clearColor = (blend === "additive" || blend === "alpha-blend")
          ? new BABYLON.Color4(0, 0, 0, 0)
          : DEFAULT_CLEAR;
        uiXR.fermerMenu();
        uiXR.setEnabled(true);
        /* Le plateau reprend sa pose de référence ; le joueur sera replacé face
           à lui quelques frames plus tard, une fois la pose du casque stabilisée
           (voir recentrerXR / recentrageFrames). */
        boardRoot.position.copyFrom(BOARD_BASE_POS);
        boardYaw = 0;
        applyBoardRotation();
        espaceEcoute = null;
        recentrageFrames = 10;
        updateTimerVisibility();
        majMenuXR();
        refreshPanelMedium(); // le menu HTML bascule sur l'interface 3D
        /* Si le joueur avait la fenêtre de niveaux ouverte sur écran, elle
           se rouvre sur le menu 3D partagé ; sinon on reste dans le jeu. */
        if (state === "menu") uiXR.ouvrirMenu();
      } else if (s === BABYLON.WebXRState.NOT_IN_XR) {
        inXR = false;
        uiXR.setEnabled(false);
        grabs.length = 0;
        scene.clearColor = DEFAULT_CLEAR;
        boardRoot.position.copyFrom(BOARD_BASE_POS);
        boardYaw = 0;
        applyBoardRotation();
        updateTimerVisibility();
        refreshPanelMedium(); // l'interface 3D redevient un menu HTML
      }
    });

    xr.input.onControllerAddedObservable.add((ctrl) => {
      controllers.push(ctrl);
      ctrl.onMotionControllerInitObservable.add((mc) => {
        // Boutons hauts (B ou Y) : sortie immédiate du mode immersif
        for (const id of ["b-button", "y-button"]) {
          const comp = mc.getComponent(id);
          if (!comp) continue;
          comp.onButtonStateChangedObservable.add(() => {
            if (comp.changes.pressed && comp.pressed) quitterXR();
          });
        }
        const squeeze = mc.getComponent("xr-standard-squeeze");
        if (!squeeze) return;
        squeeze.onButtonStateChangedObservable.add((comp) => {
          const already = grabs.find(g => g.ctrl === ctrl);
          if (comp.pressed && !already && grabs.length < 2 && ctrl.grip && ctrl.grip.rotationQuaternion) {
            // La saisie ne se fait qu'à l'une des deux poignées, pas n'importe où sur le plateau
            boardRoot.computeWorldMatrix(true);
            const handedness = ctrl.inputSource && ctrl.inputSource.handedness; // 'left' | 'right' | 'none'
            const bound = (handedness === "left" || handedness === "right") ? handSide[handedness] : -1;

            let handleIndex = -1, bestDist = Infinity;
            handles.forEach((h, i) => {
              if (grabs.find(g => g.handleIndex === i)) return;  // poignée déjà tenue par l'autre main
              if (bound >= 0 && i !== bound) return;             // cette main est déjà liée à l'autre poignée
              const d = BABYLON.Vector3.Distance(ctrl.grip.position, handleGrabPoint(h, ctrl.grip.position));
              if (d < bestDist) { bestDist = d; handleIndex = i; }
            });
            if (handleIndex === -1 || bestDist > GRAB_RANGE) return;

            if (bound < 0 && (handedness === "left" || handedness === "right")) {
              handSide[handedness] = handleIndex; // liaison définitive pour le reste de la session
            }
            grabs.push({ ctrl, mc, startQuat: null, handleIndex });
            captureGrabState();
            if (mc.pulse) mc.pulse(0.5, 60);
            majUIXR(); // aide à jour tout de suite (« saisis l'autre poignée »), pas au prochain tick
          } else if (!comp.pressed && already) {
            grabs.splice(grabs.indexOf(already), 1);
            if (grabs.length > 0) captureGrabState();
            if (mc.pulse) mc.pulse(0.2, 30);
            majUIXR();
          }
        });
      });
      ctrl.onDisposeObservable.add(() => {
        const i = controllers.indexOf(ctrl);
        if (i >= 0) controllers.splice(i, 1);
        const g = grabs.find(g => g.ctrl === ctrl);
        if (g) {
          grabs.splice(grabs.indexOf(g), 1);
          if (grabs.length > 0) captureGrabState();
        }
      });
    });
  }).catch(() => {
    console.log((LANGUE==="en"?"WebXR is not available on this device: screen mode only.":LANGUE==="es"?"WebXR no disponible en este dispositivo: solo modo pantalla.":LANGUE==="eo"?"WebXR ne disponeblas en ĉi tiu aparato: nur ekrana reĝimo.":"WebXR non disponible sur cet appareil — mode écran uniquement."));
  });

  // ---------- Boucle de jeu ----------
  const gWorld = new BABYLON.Vector3(0, -GRAVITY, 0);
  const gLocal = new BABYLON.Vector3();
  const boardRot = new BABYLON.Matrix();
  const invRot = new BABYLON.Matrix();
  const spinLocal = new BABYLON.Vector3();  // axe de rotation de la bille, repère du plateau
  const spinWorld = new BABYLON.Vector3();  // le même axe, repère du monde

  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.033);
    uiXR.update(dt);

    updateGrab();
    boardRoot.computeWorldMatrix(true); // position des poignées à jour après updateGrab()

    // Chaque poignée s'illumine pour sa propre main : on sait où saisir, et
    // laquelle est tenue, sans deviner sur un liseré unique pour tout le plateau
    let anyHandNear = false;
    handles.forEach((h, i) => {
      const heldBy = grabs.some(g => g.handleIndex === i);
      let near = false;
      if (!heldBy && inXR && grabs.length < 2) {
        for (const c of controllers) {
          if (grabs.find(g => g.ctrl === c)) continue;
          if (c.grip && BABYLON.Vector3.Distance(c.grip.position, handleGrabPoint(h, c.grip.position)) < GRAB_RANGE) { near = true; break; }
        }
      }
      if (near) anyHandNear = true;
      // Respiration douce commune aux deux poignées : 0 à 1, lente
      const breathe = 0.5 + 0.5 * Math.sin(performance.now() / 620);
      let g;
      if (heldBy) {
        g = 0.70; // saisie : vert franc et stable, « c'est bon, tenue »
      } else if (grabs.length === 1) {
        // Une seule poignée est tenue : l'autre pulse (rythme rapide) pour
        // appeler la deuxième main, il faut les deux pour bouger le plateau.
        g = 0.30 + 0.45 * (0.5 + 0.5 * Math.sin(performance.now() / 240));
      } else if (near) {
        g = 0.50; // une main s'approche : la barre répond nettement
      } else {
        // Au repos, un vert doux respire pour appeler la prise, la barre étant
        // déjà visible d'elle-même (pas de néon criard).
        g = 0.10 + 0.09 * breathe;
      }
      handleMats[i].emissiveColor.set(g * 0.33, g, g * 0.58); // vert néon #4ade80
    });
    // Liseré du rebord discret, simple écho de la saisie (le repère précis reste la poignée)
    const borderGlow = grabs.length ? 0.10 : (anyHandNear ? 0.07 : 0.04);
    borderMat.emissiveColor.set(borderGlow * 0.33, borderGlow, borderGlow * 0.58);

    // Présentation en cours : les anneaux repères pulsent doucement
    if (reperes.length) {
      const p = 0.5 + 0.5 * Math.sin(performance.now() / 260);
      reperes.forEach(r => { r.scaling.x = r.scaling.z = 1 + 0.10 * p; });
      repereMat.emissiveColor.set(0.05 + 0.1 * p, 0.35 + 0.35 * p, 0.12 + 0.2 * p);
    }

    const chrono = performance.now() - runStart;
    if (state === "playing") {
      let t = fmtTime(chrono);
      const boostReste = Physique.boostRestant(bille);
      if (boostReste > 0) { // compte à rebours de l'effet turbo
        t += "   ⚡ " + boostReste.toFixed(1).replace(".", window.LANGUE === "en" ? "." : ",");
      }
      if (runAvecAide) t += (LANGUE==="en"?" · help":LANGUE==="es"?" · ayuda":LANGUE==="eo"?" · helpo":" · aide");
      timerHud.textContent = t;
      if (inXR) majUIXR();   // en casque le chrono est une ligne du panneau partagé
    }
    if (IS_MOBILE && performance.now() - gyroHudLast > 600) {
      gyroHudLast = performance.now();
      const gs = document.getElementById("gyroState");
      if (gs) gs.textContent = performance.now() < calibMessageJusqua
        ? (LANGUE==="en"?"sensors: neutral position reset ✓":LANGUE==="es"?"sensores: posición neutra fijada ✓":LANGUE==="eo"?"sensiloj: neŭtra pozicio reprenita ✓":"capteurs : position neutre reprise ✓")
        : gyroActive()
          ? (LANGUE==="en"?"sensors: gyroscope active ✓":LANGUE==="es"?"sensores: giroscopio activo ✓":LANGUE==="eo"?"sensiloj: giroskopo aktiva ✓":"capteurs : gyroscope actif ✓")
          : (LANGUE==="en"?"sensors: inactive, swipe with your finger (the gyroscope needs an HTTPS page)":LANGUE==="es"?"sensores: inactivos, desliza el dedo (el giroscopio exige una página HTTPS)":LANGUE==="eo"?"sensiloj: neaktivaj, glitigu la fingron (la giroskopo postulas paĝon en HTTPS)":"capteurs : inactifs, glisse le doigt (le gyroscope exige une page en HTTPS)");
      btnCalib.hidden = !gyroActive();
    }

    // Fantôme : rejoué au même chrono que la partie, jusqu'à sa propre arrivée
    if (state === "playing" || state === "falling") majFantome(chrono);

    // Roulement : seulement quand la bille roule vraiment sur le plateau
    Retours.roulement(Math.hypot(bille.vx, bille.vz),
      state === "playing" && Physique.auSol(bille, CONFIG, 0.002));

    if (state === "falling") {
      applyBoardRotation();   // updateGrab fait tourner boardYaw : le plateau doit suivre
      // Le parcours gagnant se relève jusqu'au fond du trou : le fantôme y bascule aussi
      if (fallOutcome === "won") enregistrerPosition(chrono);
      fallSpeed += GRAVITY * dt;
      bille.y -= fallSpeed * dt;
      if (fallHole && bille.y > -FLOOR_H - BALL_R) {
        // La bille traverse l'épaisseur du plateau : elle reste centrée dans son trou
        const k = Math.min(12 * dt, 1);
        bille.x += (fallHole.x - bille.x) * k;
        bille.z += (fallHole.z - bille.z) * k;
        const amorti = Math.max(0, 1 - 6 * dt);
        bille.vx *= amorti; bille.vz *= amorti;
      } else {
        // Dans la boîte : elle roule un peu, mais la boîte est fermée sur ses bords
        bille.x += bille.vx * dt;
        bille.z += bille.vz * dt;
        const amorti = Math.max(0, 1 - 2.5 * dt);
        bille.vx *= amorti; bille.vz *= amorti;
        if (bille.x >  LIMIT) { bille.x =  LIMIT; bille.vx *= -RESTITUTION; }
        if (bille.x < -LIMIT) { bille.x = -LIMIT; bille.vx *= -RESTITUTION; }
        if (bille.z >  LIMIT) { bille.z =  LIMIT; bille.vz *= -RESTITUTION; }
        if (bille.z < -LIMIT) { bille.z = -LIMIT; bille.vz *= -RESTITUTION; }
      }
      if (bille.y <= TRAY_Y + BALL_R) {
        bille.y = TRAY_Y + BALL_R;
        fallSpeed = 0;
        if (!landedAt) landedAt = performance.now();
        const pose = fallOutcome === "won" ? POSE_GAGNE_MS : POSE_PERDU_MS;
        if (performance.now() - landedAt > pose) {
          landedAt = 0;
          synchroniserBille();
          fallOutcome === "won" ? onWon() : onLost();
          return;
        }
      }
      synchroniserBille();
      return;
    }
    if (state !== "playing") {
      // Hors partie, le plateau tenu à deux mains se penche quand même (sinon
      // il est rigide, ce qui n'est pas naturel) ; on lisse et on applique
      // l'inclinaison, mais on s'arrête là : pas de physique de bille tant que
      // la manche n'a pas commencé. À une seule main, le plateau ne bouge pas
      // du tout (voir updateGrab).
      if (grabs.length === 2) {
        targetX = BABYLON.Scalar.Clamp(targetX, -tiltMax(), tiltMax());
        targetZ = BABYLON.Scalar.Clamp(targetZ, -tiltMax(), tiltMax());
        tiltX += (targetX - tiltX) * 0.22;
        tiltZ += (targetZ - tiltZ) * 0.22;
      }
      applyBoardRotation();
      return;
    }

    if (grabs.length === 0) {
      if (gyroActive()) {
        // Mobile : l'inclinaison du téléphone pilote le plateau,
        // en tenant compte de l'orientation de l'écran (portrait / paysage)
        const b = gyroBeta - gyroBeta0;
        const g = gyroGamma - gyroGamma0;
        let a = 0;
        if (screen.orientation && typeof screen.orientation.angle === "number") a = screen.orientation.angle;
        else if (typeof window.orientation === "number") a = window.orientation;
        a = ((a % 360) + 360) % 360;
        let eb = b, eg = g;
        if (a === 90)  { eb = g;  eg = -b; }
        if (a === 180) { eb = -b; eg = -g; }
        if (a === 270) { eb = -g; eg = b; }
        // Signes établis pour une caméra côté +Z (regard vers -Z) : vu de
        // l'autre côté, chaque axe d'inclinaison du plateau s'inverse.
        targetX = eb * (Math.PI / 180) * GYRO_SENS;
        targetZ = eg * (Math.PI / 180) * GYRO_SENS;
      } else if (!dragging) {
        // Repli tactile : hors glissement, l'inclinaison revient au neutre.
        targetX *= 0.98; targetZ *= 0.98;
      }
    }
    targetX = BABYLON.Scalar.Clamp(targetX, -tiltMax(), tiltMax());
    targetZ = BABYLON.Scalar.Clamp(targetZ, -tiltMax(), tiltMax());

    tiltX += (targetX - tiltX) * 0.22;
    tiltZ += (targetZ - tiltZ) * 0.22;
    applyBoardRotation();

    boardRoot.computeWorldMatrix(true);
    boardRoot.getWorldMatrix().getRotationMatrixToRef(boardRot);
    boardRot.invertToRef(invRot);
    BABYLON.Vector3.TransformNormalToRef(gWorld, invRot, gLocal);

    // La bille avance d'un pas (physique.js), puis on traduit ce qui lui est arrivé
    evenements.length = 0;
    Physique.pas(bille, zones, gLocal, dt, CONFIG, evenements);
    enregistrerPosition(chrono);

    for (const ev of evenements) {
      if (ev.type === "impact") {
        Retours.impact(ev.force);
      } else if (ev.type === "tremplin") {
        trampoZones[ev.index].dip = 1; // le coussin s'écrase à l'impulsion
        Retours.tremplin();
      } else if (ev.type === "boost") {
        Retours.boost();
      } else if (ev.type === "chute") {
        fallOutcome = ev.gagne ? "won" : "lost";
        fallHole = { x: ev.x, z: ev.z, index: ev.index };
        state = "falling";
        setBallShadow(false);
        if (ev.gagne) {
          finalTime = chrono; // le chrono s'arrête à la bascule
          /* La récompense part à la bascule, pas au fond de la boîte. En
             casque le plateau est tenu dans les mains : la bille disparaît
             dessous, la boîte est hors de vue, et attendre l'atterrissage
             laissait trois quarts de seconde sans le moindre retour. Le trou
             final ne joue pas le son de chute (ticket 0027), rien ne vient
             donc recouvrir le son de succès. Voir ticket 0036. */
          Retours.victoire();
          winBurst();
        } else {
          // Trou perdant seulement : le son de chute précéderait sinon le son
          // de succès au trou final. Voir ticket 0027.
          Retours.chute();
        }
      }
    }

    // Effet turbo actif ? La bille devient dorée
    const wantedMat = Physique.enBoost(bille) ? ballBoostMat : ballMat;
    if (ball.material !== wantedMat) ball.material = wantedMat;

    const nowMs = performance.now();
    trampoZones.forEach(t => { // le coussin "respire" en continu et reprend sa forme après un rebond
      t.dip += (0 - t.dip) * Math.min(9 * dt, 1);
      const breathe = 0.36 + 0.05 * Math.sin(nowMs / 240 + t.phase);
      t.mesh.scaling.y = Math.max(0.10, breathe - 0.26 * t.dip);
      const spread = 1 + 0.18 * t.dip; // l'écrasement étale le dôme
      t.mesh.scaling.x = spread;
      t.mesh.scaling.z = spread;
    });

    // Dalles de vitesse : l'ambre pulse pour se signaler
    if (LV.speedPads && LV.speedPads.length) {
      const pulse = 0.55 + 0.30 * Math.sin(nowMs / 220);
      speedMat.emissiveColor.set(0.60 * pulse, 0.43 * pulse, 0.13 * pulse); // ambre #ffb74d
    }

    synchroniserBille();
    if (state !== "playing") return;   // bascule dans un trou : la chute prend le relais

    const speed = Math.hypot(bille.vx, bille.vz);
    if (speed > 0.0005) {
      // L'axe se déduit de la vitesse, qui est exprimée dans le repère du
      // plateau : il faut le repasser en repère monde avant de tourner la
      // bille, sinon la rotation part de travers dès que le plateau est penché.
      spinLocal.set(bille.vz, 0, -bille.vx);
      BABYLON.Vector3.TransformNormalToRef(spinLocal, boardRot, spinWorld);
      spinWorld.normalize();
      ball.rotate(spinWorld, (speed * dt) / BALL_R, BABYLON.Space.WORLD);
    }
  });

  return scene;
};

if (IS_DESKTOP) {
  // Ordinateur : le jeu ne s'y joue pas. On révèle l'invite à passer sur
  // mobile ou casque, et on masque l'écran de chargement (aucune scène à
  // construire, donc executeWhenReady ne le retirerait jamais).
  const invite = document.getElementById("desktopInvite");
  if (invite) invite.hidden = false;
  if (window.LudaroLoader) LudaroLoader.hide();
} else {
  const scene = createScene();

  // Écran de chargement Ludaro (shared/ludaro-loader.js) : on le masque dès que
  // la scène est prête (meshes et textures chargés). Sur Quest, la construction
  // prend quelques secondes ; sans cela l'utilisateur ne voit qu'un écran noir.
  scene.executeWhenReady(() => window.LudaroLoader && LudaroLoader.hide());

  engine.runRenderLoop(() => scene.render());
  window.addEventListener("resize", () => engine.resize());
}
