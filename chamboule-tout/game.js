/* =====================================================================
   CHAMBOULE-TOUT  (v0.7) — Ludaro Lab
   config.js       réglages
   levels.js       allées, fête foraine, défi du jour
   progression.js  temps, médailles, meilleurs scores
   retours.js      sons et vibrations
   decor.js        lumière, baraque, nuit de fête
   effets.js       confettis, verre, pétards, ralenti
   lots.js         les peluches à gagner
   game.js         la scène, la physique et les règles
   Menus, pause et bandeau communs : shared/ludaro-ecran.js. Casque : AR
   seulement (le mode VR a été retiré le 2 janvier 2027).
   ===================================================================== */
'use strict';

const CAN_R = CONFIG.CAN_R;
const CAN_H = CONFIG.CAN_H;
const BALLE_R = CONFIG.BALLE_R;
const STAND_L = CONFIG.STAND_L;
const STAND_P = CONFIG.STAND_P;
const STAND_H = CONFIG.STAND_H;
const PLATEAU_EP = CONFIG.PLATEAU_EP;
const ESP_X = CONFIG.ESP_X;

/* ---------- État ---------- */
const etat = {
  niveau: 0,
  ballesRestantes: 0,
  ballesLancees: 0,
  file: [],              // types des balles restantes, dans l'ordre où on les joue
  score: 0,
  scoreDebut: 0,         // score à l'entrée du niveau : on y revient si on le rate
  foire: null,           // partie de fête foraine en cours
  defi: null,            // stand du défi du jour, s'il est en cours
  aFaire: [],            // verre brisé et mèches, traités hors du moteur physique
  ralenti: false,        // un seul ralenti par balle
  carton: null,          // canettes tombées d'affilée { n, t, pos }
  attenteVerdict: null,
  canettes: [],
  canettesTombees: 0,
  ballesActives: [],
  phase: 'chargement',
  obstacle: null,
  obstacleT: 0,
  // Mécanismes de niveau (décors avec ou sans physique, animés en boucle)
  decors: [],
  pendule: null,
  tourniquet: null,
  ascenseur: null,
  tableau: null,
  ventPs: null,
  animT: 0,
  vent: 0,
  enXR: false,
  dernierLanceur: null,  // manette qui a lancé : c'est elle qui vibre
  modeAR: false,
  sonActif: true,
};

/* ---------- Moteur / scène ---------- */
const canvas = document.getElementById('vue');
const engine = new BABYLON.Engine(canvas, true, { stencil: true });
const scene = new BABYLON.Scene(engine);
const COULEUR_FOND = BABYLON.Color4.FromHexString('#0a0a0fff');
scene.clearColor = COULEUR_FOND;

creerReflets(scene);

const camera = new BABYLON.UniversalCamera('cam', new BABYLON.Vector3(0, 1.6, 0), scene);
camera.setTarget(new BABYLON.Vector3(0, 1.1, -2.4));
camera.minZ = 0.05;
/* Le champ est vertical : sur un téléphone tenu debout, les bords du stand
   sortaient de l'écran. On l'ouvre juste assez pour garder 72 cm de part et
   d'autre du centre à la distance du stand le plus proche (2,4 m). */
function cadrer() {
  camera.fov = Math.max(0.8, 2 * Math.atan(0.72 / 2.4 / engine.getAspectRatio(camera)));
}
cadrer();

/* éclairage généreux : le stand doit rester chaleureux sur le fond navy */
const hemi = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0.2, 1, 0.3), scene);
hemi.intensity = 0.5;
hemi.diffuse = BABYLON.Color3.FromHexString('#c9cdd9');
hemi.groundColor = BABYLON.Color3.FromHexString('#1c1c28');
const dir = new BABYLON.DirectionalLight('dir', new BABYLON.Vector3(-0.3, -1, -0.55), scene);
dir.position = new BABYLON.Vector3(1.4, 3.4, 1.4);
dir.intensity = 1.9;
dir.diffuse = BABYLON.Color3.FromHexString('#f2ede2');
/* la lampe du stand : chaude, juste au-dessus des canettes. Les pétards la font bondir. */
const lampe = new BABYLON.PointLight('lampe', new BABYLON.Vector3(0, STAND_H + 0.95, -2.1), scene);
lampe.range = 5;
const LAMPE = 3.4;
/* Au casque, sans les retouches d'image de l'écran, tout paraît plus sombre */
function eclairer(casque) {
  hemi.intensity = casque ? 0.85 : 0.5;
  scene.environmentIntensity = casque ? 1.7 : 1.15;
}
lampe.intensity = LAMPE;
const shadow = new BABYLON.ShadowGenerator(2048, dir);
shadow.useBlurExponentialShadowMap = true;
shadow.blurScale = 2;
shadow.darkness = 0.25;

const glow = new BABYLON.GlowLayer('glow', scene);
glow.intensity = 0.4;

/* post-processing */
const pipeline = new BABYLON.DefaultRenderingPipeline('drp', true, scene, [camera]);
pipeline.fxaaEnabled = true;
pipeline.bloomEnabled = true;
pipeline.bloomThreshold = 0.82;
pipeline.bloomWeight = 0.25;
pipeline.bloomKernel = 48;
pipeline.imageProcessing.toneMappingEnabled = true;
pipeline.imageProcessing.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
pipeline.imageProcessing.exposure = 1.12;
pipeline.imageProcessing.contrast = 1.16;
pipeline.imageProcessing.vignetteEnabled = true;
pipeline.imageProcessing.vignetteWeight = 1.1;

/* ---------- Textures procédurales ---------- */
function texBois(nom, clair) {
  const dt = new BABYLON.DynamicTexture(nom, { width: 512, height: 512 }, scene, true);
  const ctx = dt.getContext();
  // Noyer moyen (foncé) et chêne doré (clair) : chaleureux mais pas criard
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  if (clair) {
    g.addColorStop(0, '#a4763f');
    g.addColorStop(1, '#875e30');
  } else {
    g.addColorStop(0, '#6e4c2c');
    g.addColorStop(1, '#54371f');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 80; i++) {
    const y0 = Math.random() * 512;
    const amp = 2 + Math.random() * 6;
    const f = 0.008 + Math.random() * 0.02;
    const ph = Math.random() * 6.28;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    for (let x = 8; x <= 512; x += 8) {
      ctx.lineTo(x, y0 + Math.sin(x * f + ph) * amp + (Math.random() - 0.5) * 1.5);
    }
    ctx.strokeStyle = Math.random() < 0.7
      ? 'rgba(40,22,10,' + (0.05 + Math.random() * 0.11).toFixed(2) + ')'
      : 'rgba(235,195,140,' + (0.03 + Math.random() * 0.06).toFixed(2) + ')';
    ctx.lineWidth = 0.5 + Math.random() * 2.2;
    ctx.stroke();
  }
  dt.update();
  return dt;
}

function texRayures(nom) {
  // Toile de fête foraine : vert profond et écru, douce et lumineuse
  const dt = new BABYLON.DynamicTexture(nom, { width: 512, height: 512 }, scene, true);
  const ctx = dt.getContext();
  const larg = 64;
  for (let x = 0; x < 512; x += larg) {
    ctx.fillStyle = (x / larg) % 2 === 0 ? '#2f6b4a' : '#e9e6db';
    ctx.fillRect(x, 0, larg, 512);
  }
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  dt.update();
  return dt;
}

/* Le sol de la foire : sable tassé, confettis et brins de paille oubliés */
function texSable(nom) {
  const dt = new BABYLON.DynamicTexture(nom, { width: 1024, height: 1024 }, scene, true);
  const ctx = dt.getContext();
  ctx.fillStyle = '#8b6f52';
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(40,26,16,' + (Math.random() * 0.16).toFixed(2) + ')' : 'rgba(255,230,190,' + (Math.random() * 0.12).toFixed(2) + ')';
    const r = Math.random() * 7;
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, r, r * 0.6);
  }
  const tons = ['#d9ad4c', '#49a884', '#c76386', '#e6dcc4'];
  for (let i = 0; i < 90; i++) {
    ctx.save();
    ctx.translate(Math.random() * 1024, Math.random() * 1024);
    ctx.rotate(Math.random() * 6);
    ctx.fillStyle = tons[i % 4];
    ctx.fillRect(0, 0, 7, 4);
    ctx.restore();
  }
  dt.update();
  return dt;
}

/* Bouille de capybara dessinée autour de (cx, cy), à l'échelle s.
   Sert de mascotte sur l'étiquette de bière. */
function dessinerCapy(ctx, cx, cy, s) {
  const fur = '#845932', furClair = '#9a6c40', furSombre = '#6a4526', noir = '#2a1a0f';
  const E = (x, y, rx, ry, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const d of [-1, 1]) { E(d * 60, -52, 20, 17, furSombre); E(d * 60, -50, 10, 9, noir); }
  E(0, 0, 84, 80, fur);          // tête
  E(0, -24, 62, 40, furClair);   // reflet du front
  E(0, 44, 62, 46, furSombre);   // museau
  E(0, 64, 30, 19, noir);        // truffe
  E(-12, 62, 5, 8, '#0f0a06'); E(12, 62, 5, 8, '#0f0a06'); // narines
  for (const d of [-1, 1]) {     // yeux + reflets
    E(d * 40, -14, 12, 14, noir);
    E(d * 40 - 4, -19, 3.5, 4, 'rgba(255,255,255,0.85)');
  }
}

/* Bouille de lapin, même style d'ellipses et EXACTEMENT la palette noyer du
   capybara (nez noir, reflet clair, pas de pastel) ; oreilles dressées,
   museau et deux incisives. */
function dessinerLapin(ctx, cx, cy, s) {
  const fur = '#845932', furClair = '#9a6c40', furSombre = '#6a4526', noir = '#2a1a0f';
  const E = (x, y, rx, ry, col, rot) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot || 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const d of [-1, 1]) {              // oreilles dressées, intérieur clair
    E(d * 30, -96, 19, 54, furSombre, d * 0.1);
    E(d * 30, -94, 9, 44, furClair, d * 0.1);
  }
  E(0, 2, 74, 66, fur);                   // tête
  E(0, -20, 54, 36, furClair);            // front clair
  for (const d of [-1, 1]) E(d * 38, 40, 30, 26, furClair); // joues claires
  E(0, 34, 22, 16, furSombre);            // museau plus sombre
  E(0, 24, 9, 6, noir);                   // truffe
  ctx.strokeStyle = 'rgba(40,25,12,0.3)';
  ctx.lineWidth = 1.2 * s;
  for (const d of [-1, 1]) for (const k of [0, 1, 2]) { // moustaches
    ctx.beginPath();
    ctx.moveTo(cx + d * 8 * s, cy + 26 * s);
    ctx.lineTo(cx + d * 66 * s, cy + (12 + k * 12) * s);
    ctx.stroke();
  }
  for (const d of [-1, 1]) {              // yeux + reflets
    E(d * 36, -4, 11, 13, noir);
    E(d * 36 - 4, -9, 3, 4, 'rgba(255,255,255,0.85)');
  }
  ctx.fillStyle = '#f2ede0';              // incisives
  ctx.fillRect(cx - 6 * s, cy + 30 * s, 12 * s, 13 * s);
  ctx.strokeStyle = 'rgba(120,90,50,0.5)';
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 30 * s);
  ctx.lineTo(cx, cy + 43 * s);
  ctx.stroke();
}

/* Bouille de girafe, même style d'ellipses et EXACTEMENT la palette noyer du
   capybara ; long visage, ossicônes, oreilles écartées, taches en noyer sombre. */
function dessinerGirafe(ctx, cx, cy, s) {
  const fur = '#845932', furClair = '#9a6c40', furSombre = '#6a4526', tache = '#4f331d', noir = '#2a1a0f';
  const E = (x, y, rx, ry, col, rot) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot || 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const d of [-1, 1]) {              // ossicônes : tige + pommeau
    ctx.strokeStyle = furSombre;
    ctx.lineWidth = 9 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + d * 24 * s, cy - 52 * s);
    ctx.lineTo(cx + d * 30 * s, cy - 92 * s);
    ctx.stroke();
    E(d * 31, -96, 12, 11, noir);
  }
  for (const d of [-1, 1]) E(d * 66, -42, 26, 15, furClair, d * -0.5); // oreilles
  E(0, -6, 60, 78, fur);                  // long visage
  E(0, -34, 42, 40, furClair);            // front clair
  for (const [x, y, r] of [[-38, -12, 13], [34, -18, 12], [-30, 20, 10], [34, 16, 10], [2, -50, 9]])
    E(x, y, r, r * 0.92, tache);          // taches
  E(0, 52, 40, 34, furClair);             // museau clair
  for (const d of [-1, 1]) E(d * 16, 64, 7, 9, noir); // naseaux
  for (const d of [-1, 1]) {              // yeux + reflets + cils
    E(d * 34, -20, 12, 14, noir);
    E(d * 34 - 4, -25, 3.2, 4, 'rgba(255,255,255,0.85)');
    ctx.strokeStyle = noir;
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(cx + d * 44 * s, cy - 30 * s);
    ctx.lineTo(cx + d * 50 * s, cy - 34 * s);
    ctx.stroke();
  }
}

/* Bouille de chien, même style d'ellipses et EXACTEMENT la palette noyer ;
   oreilles tombantes plus sombres, museau clair, truffe et sourire. */
function dessinerChien(ctx, cx, cy, s) {
  const fur = '#845932', furClair = '#9a6c40', furSombre = '#6a4526', noir = '#2a1a0f';
  const E = (x, y, rx, ry, col, rot) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot || 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const d of [-1, 1]) E(d * 66, 8, 24, 48, furSombre, d * 0.22); // oreilles tombantes
  E(0, -4, 76, 72, fur);                  // tête
  E(0, -28, 54, 34, furClair);            // front clair
  E(0, 40, 46, 38, furClair);             // museau clair
  E(0, 26, 15, 11, noir);                 // truffe
  ctx.strokeStyle = noir;                 // sourire
  ctx.lineWidth = 2.4 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 36 * s);
  ctx.lineTo(cx, cy + 50 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + 50 * s, 14 * s, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();
  for (const d of [-1, 1]) {              // yeux + reflets
    E(d * 34, -8, 12, 13, noir);
    E(d * 34 - 4, -13, 3.4, 4, 'rgba(255,255,255,0.85)');
  }
}

/* Bouille de pingouin, même palette noyer : tête et dos en noyer sombre,
   face crème, bec ambré (petit accent chaud). */
function dessinerPingouin(ctx, cx, cy, s) {
  const corps = '#6a4526', creme = '#e9e0cd', bec = '#c8912f', noir = '#2a1a0f';
  const E = (x, y, rx, ry, col, rot) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot || 0, 0, Math.PI * 2);
    ctx.fill();
  };
  E(0, 4, 80, 84, corps);                 // tête/dos sombre
  E(0, 14, 50, 62, creme);                // face crème
  ctx.fillStyle = bec;                    // bec
  ctx.beginPath();
  ctx.moveTo(cx - 14 * s, cy + 22 * s);
  ctx.lineTo(cx + 14 * s, cy + 22 * s);
  ctx.lineTo(cx, cy + 42 * s);
  ctx.closePath();
  ctx.fill();
  for (const d of [-1, 1]) {              // yeux + reflets
    E(d * 24, -8, 9, 11, noir);
    E(d * 24 - 3, -12, 2.6, 3.4, 'rgba(255,255,255,0.85)');
  }
}

/* Bouille de raton laveur, même palette noyer : masque sombre sur les yeux,
   bande claire au centre du front, museau crème et truffe noire. */
function dessinerRaton(ctx, cx, cy, s) {
  const fur = '#845932', furClair = '#9a6c40', furSombre = '#6a4526', creme = '#e9e0cd', noir = '#2a1a0f';
  const E = (x, y, rx, ry, col, rot) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot || 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const d of [-1, 1]) {              // oreilles arrondies
    E(d * 54, -58, 22, 24, furSombre);
    E(d * 54, -54, 11, 13, furClair);
  }
  E(0, 2, 80, 74, fur);                   // tête
  E(0, 36, 50, 40, creme);                // museau clair
  for (const d of [-1, 1]) E(d * 34, -6, 27, 21, furSombre, d * 0.14); // masque
  E(0, -22, 22, 40, creme);               // bande claire centrale
  E(0, 44, 20, 16, creme);                // pointe du museau
  E(0, 40, 12, 9, noir);                  // truffe
  for (const d of [-1, 1]) {              // yeux dans le masque
    E(d * 34, -6, 11, 12, noir);
    E(d * 34 - 4, -11, 3, 4, 'rgba(255,255,255,0.85)');
  }
}

/* Bouille d'éléphant, même palette noyer : grandes oreilles écartées, trompe
   qui pend, petites défenses crème. */
function dessinerElephant(ctx, cx, cy, s) {
  const fur = '#845932', furClair = '#9a6c40', furSombre = '#6a4526', creme = '#e9e0cd', noir = '#2a1a0f';
  const E = (x, y, rx, ry, col, rot) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot || 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const d of [-1, 1]) E(d * 80, 2, 40, 62, furSombre, d * 0.14); // grandes oreilles
  for (const d of [-1, 1]) E(d * 76, 6, 26, 46, furClair, d * 0.14);  // intérieur clair
  E(0, -12, 62, 64, fur);                 // tête
  E(0, -36, 44, 32, furClair);            // front clair
  ctx.strokeStyle = fur;                  // trompe
  ctx.lineWidth = 26 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 12 * s);
  ctx.quadraticCurveTo(cx + 8 * s, cy + 70 * s, cx - 12 * s, cy + 94 * s);
  ctx.stroke();
  ctx.strokeStyle = furSombre;            // anneaux de la trompe
  ctx.lineWidth = 2 * s;
  for (const t of [0.4, 0.6, 0.8]) {
    const y = 12 + t * 70;
    ctx.beginPath();
    ctx.moveTo(cx - 13 * s, cy + y * s);
    ctx.lineTo(cx + 13 * s, cy + y * s);
    ctx.stroke();
  }
  for (const d of [-1, 1]) {              // défenses crème
    ctx.fillStyle = creme;
    ctx.beginPath();
    ctx.moveTo(cx + d * 20 * s, cy + 34 * s);
    ctx.quadraticCurveTo(cx + d * 34 * s, cy + 60 * s, cx + d * 22 * s, cy + 70 * s);
    ctx.lineTo(cx + d * 12 * s, cy + 42 * s);
    ctx.closePath();
    ctx.fill();
  }
  for (const d of [-1, 1]) {              // yeux + reflets
    E(d * 36, -16, 11, 12, noir);
    E(d * 36 - 4, -21, 3, 4, 'rgba(255,255,255,0.85)');
  }
}

/* Bouille de hamster, même palette noyer : bajoues rondes et pleines, petites
   oreilles, museau clair et deux incisives. */
function dessinerHamster(ctx, cx, cy, s) {
  const fur = '#845932', furClair = '#9a6c40', furSombre = '#6a4526', noir = '#2a1a0f';
  const E = (x, y, rx, ry, col, rot) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot || 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const d of [-1, 1]) {              // petites oreilles rondes
    E(d * 46, -60, 20, 20, furSombre);
    E(d * 46, -58, 10, 11, furClair);
  }
  E(0, 4, 86, 74, fur);                   // tête large
  for (const d of [-1, 1]) E(d * 54, 36, 34, 30, furClair); // bajoues pleines
  E(0, -20, 56, 34, furClair);            // front clair
  E(0, 34, 24, 18, furClair);             // museau clair
  E(0, 22, 10, 7, noir);                  // truffe
  for (const d of [-1, 1]) {              // yeux + reflets
    E(d * 36, -4, 12, 13, noir);
    E(d * 36 - 4, -9, 3.4, 4, 'rgba(255,255,255,0.85)');
  }
  ctx.fillStyle = '#f2ede0';              // incisives
  ctx.fillRect(cx - 6 * s, cy + 28 * s, 12 * s, 12 * s);
  ctx.strokeStyle = 'rgba(120,90,50,0.5)';
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 28 * s);
  ctx.lineTo(cx, cy + 40 * s);
  ctx.stroke();
}

/* Bouille de poule, même palette noyer : crête et caroncule en accents chauds,
   bec ambré, joues claires. */
function dessinerPoule(ctx, cx, cy, s) {
  const fur = '#845932', furClair = '#9a6c40', furSombre = '#6a4526', creme = '#e9e0cd',
        bec = '#c8912f', rouge = '#a4432b', noir = '#2a1a0f';
  const E = (x, y, rx, ry, col, rot) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot || 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const [x, r] of [[-30, 15], [0, 19], [30, 15]]) E(x, -74, r, r, rouge); // crête
  E(0, 2, 78, 76, fur);                   // tête
  E(0, -20, 54, 36, furClair);            // front clair
  for (const d of [-1, 1]) E(d * 40, 30, 26, 24, creme); // joues claires
  ctx.fillStyle = bec;                    // bec
  ctx.beginPath();
  ctx.moveTo(cx - 12 * s, cy + 30 * s);
  ctx.lineTo(cx + 12 * s, cy + 30 * s);
  ctx.lineTo(cx, cy + 50 * s);
  ctx.closePath();
  ctx.fill();
  for (const d of [-1, 1]) E(d * 8, 54, 8, 12, rouge); // caroncule
  for (const d of [-1, 1]) {              // yeux + reflets
    E(d * 32, 0, 12, 13, noir);
    E(d * 32 - 4, -5, 3.4, 4, 'rgba(255,255,255,0.85)');
  }
}

/* Bouille de rhinocéros, même palette noyer : mufle large, deux cornes crème,
   petites oreilles et regard placé haut. */
function dessinerRhino(ctx, cx, cy, s) {
  const fur = '#845932', furClair = '#9a6c40', furSombre = '#6a4526', creme = '#e9e0cd', noir = '#2a1a0f';
  const E = (x, y, rx, ry, col, rot) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot || 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const d of [-1, 1]) {              // petites oreilles écartées
    E(d * 60, -50, 17, 22, furSombre, d * 0.2);
    E(d * 60, -48, 8, 12, furClair, d * 0.2);
  }
  E(0, -2, 70, 76, fur);                  // tête
  E(0, -28, 50, 30, furClair);            // front clair
  E(0, 50, 60, 34, furSombre);            // mufle large
  E(0, 46, 44, 24, furClair);             // haut du mufle éclairci
  for (const d of [-1, 1]) E(d * 22, 62, 8, 6, noir); // naseaux
  ctx.fillStyle = creme;                  // grande corne
  ctx.beginPath();
  ctx.moveTo(cx - 15 * s, cy + 28 * s);
  ctx.lineTo(cx + 15 * s, cy + 28 * s);
  ctx.quadraticCurveTo(cx + 6 * s, cy - 24 * s, cx, cy - 30 * s);
  ctx.quadraticCurveTo(cx - 6 * s, cy - 24 * s, cx - 15 * s, cy + 28 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = furClair;               // petite corne, ombrée
  ctx.beginPath();
  ctx.moveTo(cx - 12 * s, cy - 30 * s);
  ctx.lineTo(cx + 12 * s, cy - 30 * s);
  ctx.quadraticCurveTo(cx, cy - 56 * s, cx, cy - 58 * s);
  ctx.closePath();
  ctx.fill();
  for (const d of [-1, 1]) {              // yeux + reflets, placés haut
    E(d * 46, 2, 11, 12, noir);
    E(d * 46 - 4, -3, 3.2, 4, 'rgba(255,255,255,0.85)');
  }
}

function dessinerCouvercle(ctx, cx, cy, R) {
  // Couvercle d'aluminium vu de dessus : sertissage, cuvette, ligne de déchirure
  // et anneau rivé au centre. Occupe tout le carré, le capuchon n'en garde que
  // le disque inscrit (voir CAN_FACE_UV).
  ctx.save();
  ctx.fillStyle = '#8d939c';
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

  // Disque : aluminium éclairé du haut-gauche
  const g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  g.addColorStop(0, '#eef1f5');
  g.addColorStop(0.45, '#c3c9d2');
  g.addColorStop(1, '#969da8');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

  // Brossage circulaire, contenu dans le disque
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  for (let i = 0; i < 220; i++) {
    const r = R * (0.1 + Math.random() * 0.9), a0 = Math.random() * Math.PI * 2;
    ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(70,80,95,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, r, a0, a0 + 0.25 + Math.random() * 0.5); ctx.stroke();
  }

  // Sertissage puis cuvette : deux gradins concentriques
  const anneau = (r, col, w) => {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  };
  anneau(R * 0.955, 'rgba(60,68,82,0.55)', R * 0.09);
  anneau(R * 0.90, 'rgba(255,255,255,0.5)', R * 0.03);
  anneau(R * 0.80, 'rgba(70,78,92,0.45)', R * 0.05);
  anneau(R * 0.765, 'rgba(255,255,255,0.35)', R * 0.02);

  // Ligne de déchirure : goutte pointée vers le centre, large vers le bord
  const goutte = () => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + R * 0.16);
    ctx.bezierCurveTo(cx + R * 0.22, cy + R * 0.20, cx + R * 0.30, cy + R * 0.46, cx + R * 0.19, cy + R * 0.64);
    ctx.bezierCurveTo(cx + R * 0.09, cy + R * 0.78, cx - R * 0.09, cy + R * 0.78, cx - R * 0.19, cy + R * 0.64);
    ctx.bezierCurveTo(cx - R * 0.30, cy + R * 0.46, cx - R * 0.22, cy + R * 0.20, cx, cy + R * 0.16);
    ctx.closePath();
  };
  goutte();
  ctx.fillStyle = 'rgba(150,158,170,0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(52,60,74,0.8)'; ctx.lineWidth = R * 0.035; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = R * 0.012; ctx.stroke();

  // Anneau : ombre portée, corps, ajour pour le doigt, rivet
  ctx.fillStyle = 'rgba(40,48,60,0.3)';
  ctx.beginPath(); ctx.ellipse(cx + R * 0.03, cy - R * 0.22, R * 0.21, R * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  const gt = ctx.createLinearGradient(cx - R * 0.2, cy - R * 0.6, cx + R * 0.2, cy + R * 0.1);
  gt.addColorStop(0, '#f2f5f8');
  gt.addColorStop(1, '#a8b0bb');
  ctx.fillStyle = gt;
  ctx.beginPath(); ctx.ellipse(cx, cy - R * 0.26, R * 0.20, R * 0.40, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,68,82,0.65)'; ctx.lineWidth = R * 0.02; ctx.stroke();
  ctx.fillStyle = '#7d848f';
  ctx.beginPath(); ctx.ellipse(cx, cy - R * 0.34, R * 0.11, R * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = R * 0.012; ctx.stroke();
  ctx.fillStyle = '#b9c0ca';
  ctx.beginPath(); ctx.arc(cx, cy + R * 0.04, R * 0.085, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,68,82,0.7)'; ctx.lineWidth = R * 0.02; ctx.stroke();
  ctx.restore();
}

/* Poids de fonte, pour la canette lestée */
function dessinerPoids(ctx, cx, cy, s) {
  const fonte = '#3d4149', clair = '#5a606b';
  ctx.strokeStyle = fonte;
  ctx.lineWidth = 20 * s;
  ctx.beginPath();
  ctx.arc(cx, cy - 58 * s, 32 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = fonte;
  ctx.beginPath();
  ctx.moveTo(cx - 48 * s, cy - 34 * s);
  ctx.lineTo(cx + 48 * s, cy - 34 * s);
  ctx.lineTo(cx + 82 * s, cy + 92 * s);
  ctx.lineTo(cx - 82 * s, cy + 92 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = clair;
  ctx.fillRect(cx - 50 * s, cy + 22 * s, 100 * s, 14 * s);
  ctx.fillRect(cx - 56 * s, cy + 50 * s, 112 * s, 14 * s);
}

/* Étoile d'explosion, pour le pétard */
function dessinerPetard(ctx, cx, cy, s) {
  const etoile = (r, creux, col, n) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI) / n - Math.PI / 2, q = (i % 2 ? creux : 1) * r * (i % 4 ? 1 : 1.12);
      ctx.lineTo(cx + Math.cos(a) * q * s, cy + Math.sin(a) * q * s);
    }
    ctx.closePath();
    ctx.fill();
  };
  etoile(128, 0.62, '#a8264f', 11);
  etoile(106, 0.6, '#f0902f', 11);
  etoile(74, 0.58, '#ffe08a', 11);
  etoile(36, 0.6, '#fffaf0', 8);
}

/* Couronne, pour la canette dorée */
function dessinerCouronne(ctx, cx, cy, s) {
  const P = [[-92, 62], [-104, -52], [-50, 2], [0, -84], [50, 2], [104, -52], [92, 62]];
  ctx.fillStyle = '#d3952a';
  ctx.beginPath();
  for (const [x, y] of P) ctx.lineTo(cx + x * s, cy + y * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a86c14';
  ctx.fillRect(cx - 92 * s, cy + 40 * s, 184 * s, 24 * s);
  for (const [x, y] of [[-104, -58], [0, -90], [104, -58]]) {
    ctx.fillStyle = '#c93f74';
    ctx.beginPath();
    ctx.arc(cx + x * s, cy + y * s, 15 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* Sens interdit, pour la canette à laisser debout : se comprend sans texte
   et sans distinguer les couleurs. */
function dessinerInterdit(ctx, cx, cy, s) {
  ctx.fillStyle = '#a4382b';
  ctx.beginPath();
  ctx.arc(cx, cy, 106 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2ede0';
  ctx.fillRect(cx - 70 * s, cy - 19 * s, 140 * s, 38 * s);
}

function texEtiquette(a) {
  // Étiquette « vert forain », sans texte : fond vert profond Ludaro (comme la
  // toile rayée du stand), bandeaux dorés, médaillon crème cerclé d'or, et le
  // portrait d'animal seul au centre. Les canettes se distinguent par le
  // portrait. Dix gabarits : capybara, lapin, girafe, chien, pingouin,
  // raton laveur, éléphant, hamster, poule, rhinocéros (voir ANIMAUX).
  // La texture fait 512x512 : l'étiquette occupe la bande du haut (512x256,
  // pour le tube), le carré en bas à gauche porte le couvercle (capuchon du
  // haut). Le reste n'est jamais échantillonné. Découpage : CAN_FACE_UV.
  const dt = new BABYLON.DynamicTexture('dtEtiquette_' + a.cle, { width: 512, height: 512 }, scene, true);
  const ctx = dt.getContext();
  const cx = 256, cy = 128;

  // Fond vert dégradé
  // (les canettes spéciales ont le leur)
  const fond = a.fond || ['#357a54', '#2f6b4a', '#245239'];
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, fond[0]);
  bg.addColorStop(0.5, fond[1]);
  bg.addColorStop(1, fond[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  // Grain d'impression
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(233,230,219,0.05)' : 'rgba(10,30,18,0.06)';
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
  }
  // Bandeaux : filet or et fin liseré crème, en haut et en bas
  ctx.strokeStyle = '#e6c65c';
  ctx.lineWidth = 3;
  for (const y of [16, 240]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(233,230,219,0.35)';
  ctx.lineWidth = 1;
  for (const y of [21, 235]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }

  // Médaillon ovale : or -> vert sombre -> crème
  const oval = (rx, ry, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  oval(90, 103, '#e6c65c');
  oval(85, 98, a.cerne || '#1f4a33');
  oval(81, 95, '#ede3cf');

  // Portrait de l'animal, seul et centré dans le médaillon
  a.dessin(ctx, cx, cy, 0.56);

  // Couvercle, dans le carré 256x256 en bas à gauche
  dessinerCouvercle(ctx, 128, 384, 128);

  dt.update();
  return dt;
}

/* ---------- Matériaux ---------- */
function matPBR(nom, hex, metal, rough) {
  const m = new BABYLON.PBRMaterial(nom, scene);
  m.albedoColor = BABYLON.Color3.FromHexString(hex);
  m.metallic = metal;
  m.roughness = rough;
  return m;
}

const matBois = new BABYLON.PBRMaterial('bois', scene);
matBois.albedoTexture = texBois('dtBois', false);
matBois.metallic = 0;
matBois.roughness = 0.45;
matBois.clearCoat.isEnabled = true;
matBois.clearCoat.intensity = 0.35;
const matBoisClair = new BABYLON.PBRMaterial('boisClair', scene);
matBoisClair.albedoTexture = texBois('dtBoisClair', true);
matBoisClair.metallic = 0;
matBoisClair.roughness = 0.42;
const matRayures = new BABYLON.PBRMaterial('rayures', scene);
matRayures.albedoTexture = texRayures('dtRayures');
matRayures.metallic = 0;
matRayures.roughness = 0.8;
// Dix gabarits d'étiquette, un portrait d'animal chacun, même style forain.
const ANIMAUX = [
  { cle: 'capybara', dessin: dessinerCapy },
  { cle: 'lapin', dessin: dessinerLapin },
  { cle: 'girafe', dessin: dessinerGirafe },
  { cle: 'chien', dessin: dessinerChien },
  { cle: 'pingouin', dessin: dessinerPingouin },
  { cle: 'raton', dessin: dessinerRaton },
  { cle: 'elephant', dessin: dessinerElephant },
  { cle: 'hamster', dessin: dessinerHamster },
  { cle: 'poule', dessin: dessinerPoule },
  { cle: 'rhino', dessin: dessinerRhino },
];
const matCanette = a => {
  const m = new BABYLON.PBRMaterial('canette_' + a.cle, scene);
  m.albedoTexture = texEtiquette(a);
  m.metallic = 0.35;
  m.roughness = 0.34;
  return m;
};
const matCanettes = ANIMAUX.map(matCanette);
const matLestee = matCanette({
  cle: 'lestee', dessin: dessinerPoids, fond: ['#7d838e', '#646a75', '#4b505a'], cerne: '#33373f',
});
const matInterdite = matCanette({
  cle: 'interdite', dessin: dessinerInterdit, fond: ['#b5513f', '#98402f', '#742e22'], cerne: '#5a2219',
});
const matPetard = matCanette({
  cle: 'petard', dessin: dessinerPetard, fond: ['#e0588a', '#c93f74', '#9c2b57'], cerne: '#7c1f43',
});
const matMeche = new BABYLON.StandardMaterial('meche', scene);
matMeche.emissiveColor = BABYLON.Color3.FromHexString('#ffb347');
matMeche.disableLighting = true;
/* Bocaux : verre clair, bonbons dedans, couvercle vert ou rouge */
const matVerre = new BABYLON.PBRMaterial('verre', scene);
matVerre.albedoColor = BABYLON.Color3.FromHexString('#dff5ec');
matVerre.metallic = 0;
matVerre.roughness = 0.06;
matVerre.alpha = 0.13;
matVerre.environmentIntensity = 0.55;
const matDedans = new BABYLON.PBRMaterial('bonbons', scene);
matDedans.metallic = 0;
matDedans.roughness = 0.35;
function modeleBocal(couvercle) {
  const L = [];
  const peindre = (m, hex) => {
    const c = BABYLON.Color3.FromHexString(hex).toLinearSpace();
    m.setVerticesData('color', new Float32Array(Array.from({ length: m.getTotalVertices() }, () => [c.r, c.g, c.b, 1]).flat()));
    L.push(m);
  };
  const tons = ['#f2c75c', '#49d6a4', '#e8739a', '#f4ecd8', '#5aa9e0', '#ef8a4a'];
  for (let i = 0; i < 46; i++) {
    const b = BABYLON.MeshBuilder.CreateSphere('b', { diameter: 0.019, segments: 4 }, scene);
    const a = i * 2.4, r = 0.026 * Math.sqrt((i % 7 + 0.6) / 7);
    b.position.set(Math.cos(a) * r, -0.056 + Math.floor(i / 7) * 0.0155, Math.sin(a) * r);
    peindre(b, tons[i % 6]);
  }
  const c = BABYLON.MeshBuilder.CreateCylinder('c', { height: 0.022, diameter: CAN_R * 1.9, tessellation: 24 }, scene);
  c.position.y = CAN_H / 2 - 0.0115;
  peindre(c, couvercle);
  const j = BABYLON.MeshBuilder.CreateTorus('j', { diameter: CAN_R * 1.86, thickness: 0.005, tessellation: 24 }, scene);
  j.position.y = CAN_H / 2 - 0.022;
  peindre(j, '#e6c65c');
  const m = BABYLON.Mesh.MergeMeshes(L, true, true);
  m.material = matDedans;
  m.setEnabled(false);
  return m;
}
const dedansBocal = modeleBocal('#2f7a53');
const dedansPrecieux = modeleBocal('#c9362c');

// Répartition cyclique des portraits sur les canettes, remise à zéro par niveau.
let compteurCanette = 0;
// Balles : cuir clair, fonte, caoutchouc ocre
const matBalles = {
  normale: matPBR('balle', '#e2e6ee', 0.05, 0.5),
  lourde: matPBR('balleLourde', '#5b606b', 0.75, 0.38),
  legere: matPBR('balleLegere', '#d1853f', 0, 0.75),
};
// Vitre du niveau « Par la bande » : on voit les canettes, la balle ne passe pas
const matVitre = new BABYLON.PBRMaterial('vitre', scene);
matVitre.albedoColor = BABYLON.Color3.FromHexString('#9fe8bd');
matVitre.metallic = 0;
matVitre.roughness = 0.15;
matVitre.alpha = 0.22;
// Canette dorée : ambre métallique, rapporte une balle bonus (niveau 10)
const matOr = matCanette({
  cle: 'doree', dessin: dessinerCouronne, fond: ['#f7d774', '#e0a83a', '#b57a1e'], cerne: '#8a5a12',
});
matOr.metallic = 0.6;
matOr.roughness = 0.24;
// Panneau de rebond : sombre avec lueur verte, signale la surface bondissante
const matRebond = new BABYLON.PBRMaterial('rebond', scene);
matRebond.albedoColor = BABYLON.Color3.FromHexString('#14231c');
matRebond.metallic = 0.1;
matRebond.roughness = 0.5;
matRebond.emissiveColor = BABYLON.Color3.FromHexString('#1d7a44');

/* ---------- Environnement desktop (masqué en AR) ---------- */
const envMeshes = [];
const solPiece = BABYLON.MeshBuilder.CreateGround('solPiece', { width: 44, height: 44 }, scene);
const matSol = new BABYLON.PBRMaterial('matSol', scene);
matSol.albedoTexture = texSable('dtSable');
matSol.albedoTexture.uScale = 10;
matSol.albedoTexture.vScale = 10;
matSol.metallic = 0;
matSol.roughness = 0.95;
solPiece.material = matSol;
solPiece.receiveShadows = true;
envMeshes.push(solPiece);
scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
scene.fogDensity = 0.045;
scene.fogColor = BABYLON.Color3.FromHexString('#0a0a0f');

/* ---------- Le stand forain ---------- */
const stand = new BABYLON.TransformNode('stand', scene);
const standMeshes = [];
function boite(nom, l, h, p, mat, phys) {
  const b = BABYLON.MeshBuilder.CreateBox(nom, { width: l, height: h, depth: p }, scene);
  b.material = mat;
  b.parent = stand;
  if (phys) standMeshes.push(b);
  return b;
}

const caisson = boite('caisson', STAND_L, STAND_H - PLATEAU_EP, STAND_P, matBois, true);
caisson.position.y = (STAND_H - PLATEAU_EP) / 2;
shadow.addShadowCaster(caisson);
const facade = boite('facade', STAND_L + 0.02, STAND_H - 0.2, 0.015, matRayures, false);
facade.position.set(0, (STAND_H - 0.2) / 2 + 0.02, STAND_P / 2 + 0.012);
const plateau = boite('plateau', STAND_L + 0.08, PLATEAU_EP, STAND_P + 0.08, matBoisClair, true);
plateau.position.y = STAND_H - PLATEAU_EP / 2;
plateau.receiveShadows = true;
/* L'arrière est ouvert : les canettes chutent librement derrière le plateau.
   Toit, enseigne, ampoules et rideau : decor.js. */
for (const s of [-1, 1]) {
  const poteau = boite('poteau', 0.06, STAND_H + 1.32, 0.06, matBois, true);
  poteau.position.set(s * (STAND_L / 2 + 0.09), (STAND_H + 1.32) / 2, -STAND_P / 2 - 0.14);
  shadow.addShadowCaster(poteau);
}
for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
  const pied = BABYLON.MeshBuilder.CreateCylinder('pied', { height: 0.05, diameterTop: 0.055, diameterBottom: 0.075, tessellation: 16 }, scene);
  pied.material = matBoisClair;
  pied.parent = stand;
  pied.position.set(sx * (STAND_L / 2 - 0.08), 0.025, sz * (STAND_P / 2 - 0.08));
}

const decor = creerDecor({ scene, stand, boite, matBois, matBoisClair, shadow, glow, env: envMeshes });
const peluches = creerPeluches(scene, stand, decor.planche, shadow);
const effets = creerEffets(scene, glow);

/* ---------- Physique ---------- */
const standStatics = [];
async function initPhysique() {
  const hk = await HavokPhysics();
  const plugin = new BABYLON.HavokPlugin(true, hk);
  scene.enablePhysics(new BABYLON.Vector3(0, -9.81, 0), plugin);
  const pe = scene.getPhysicsEngine();
  if (pe && pe.setSubTimeStep) pe.setSubTimeStep(1000 / 240);
  /* Le ralenti : on donne moins de temps au moteur, en tranches plus fines */
  const avancer = scene._advancePhysicsEngineStep;
  scene._advancePhysicsEngineStep = pas => {
    pe.setSubTimeStep(Temps.k < 0.99 ? 1000 / 480 : 1000 / 240);
    avancer.call(scene, pas * Temps.k);
  };
  // Havok est prêt : c'est la plus longue attente sur Quest (compilation du
  // WASM), on la matérialise par un vrai palier sur la barre de chargement.
  if (window.LudaroLoader) LudaroLoader.jalon(76);
}

function creerStatiquesStand() {
  for (const a of standStatics) a.dispose();
  standStatics.length = 0;
  stand.computeWorldMatrix(true);
  for (const mesh of standMeshes) {
    mesh.computeWorldMatrix(true);
    standStatics.push(new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, { mass: 0, friction: 0.7, restitution: 0.1 }, scene));
  }
  const solPhys = BABYLON.MeshBuilder.CreateBox('solPhys', { width: 16, height: 0.1, depth: 16 }, scene);
  solPhys.position.y = -0.05;
  solPhys.isVisible = false;
  const solA = new BABYLON.PhysicsAggregate(solPhys, BABYLON.PhysicsShapeType.BOX, { mass: 0, friction: 0.8, restitution: 0.1 }, scene);
  standStatics.push({ dispose: () => { solA.dispose(); solPhys.dispose(); } });
}

/* ---------- Canettes ---------- */
/* Découpage de la texture d'étiquette (512x512, voir texEtiquette), une zone par
   face — faceUV : [0] capuchon bas, [1] tube, [2] capuchon haut.
   - tube : la bande d'étiquette du haut (512x256) ;
   - capuchon haut : le carré du couvercle en bas à gauche, le disque du capuchon
     s'inscrit dedans, d'où l'anneau et la ligne de déchirure ;
   - capuchon bas : une petite zone qui n'a que le fond vert de l'étiquette (à
     gauche du médaillon, entre les deux bandeaux dorés), d'où un dessous vert uni. */
const CAN_FACE_UV = [
  new BABYLON.Vector4(0.08, 0.725, 0.16, 0.775),
  new BABYLON.Vector4(0, 0.5, 1, 1),
  new BABYLON.Vector4(0, 0, 0.5, 0.5),
];
/* opts : type ('doree', 'lestee', 'interdite' ; normale par défaut), eveille
   (pas de sommeil initial, pour les niveaux où le support bouge : table
   mobile, tourniquet, ascenseur) */
const CHOC_DEBUT = BABYLON.PhysicsEventType.COLLISION_STARTED;
function creerCanette(x, y, z, opts) {
  opts = opts || {};
  const type = opts.type || 'normale';
  const verre = enVerre(type);
  const c = BABYLON.MeshBuilder.CreateCylinder('canette', { height: CAN_H, diameter: CAN_R * 2, tessellation: 24, faceUV: CAN_FACE_UV }, scene);
  c.material = { doree: matOr, lestee: matLestee, interdite: matInterdite, petard: matPetard, bocal: matVerre, precieux: matVerre }[type]
    || matCanettes[compteurCanette++ % matCanettes.length];
  c.position.set(x, y, z);
  // Le portrait est centré sur la couture opposée (face -X) : on pivote la
  // canette d'un quart de tour pour qu'il regarde la caméra (+Z) au repos.
  c.rotation.y = Math.PI / 2;
  if (!verre) shadow.addShadowCaster(c);
  const agg = new BABYLON.PhysicsAggregate(c, BABYLON.PhysicsShapeType.CYLINDER, {
    mass: type === 'lestee' ? CONFIG.MASSE_LESTEE : CONFIG.MASSE_CANETTE,
    friction: 0.6, restitution: 0.05, startAsleep: !opts.eveille,
  }, scene);
  agg.body.setAngularDamping(0.2);
  agg.body.setCollisionCallbackEnabled(true);
  const ton = 0.85 + Math.random() * 0.4;   // chaque canette a sa note
  agg.body.getCollisionObservable().add(ev => {
    if (ev.type !== CHOC_DEBUT) return;
    const autre = ev.collidedAgainst && ev.collidedAgainst.transformNode;
    const balle = !!autre && autre.name === 'balle';
    if (type === 'petard' && (balle || ev.impulse > 0.5)) allumer(can);
    if (verre && ev.impulse > (balle ? CONFIG.BOCAL_CHOC_BALLE : CONFIG.BOCAL_CHOC)) etat.aFaire.push({ can, t: 0, f: briser });
    if (ev.impulse > 0.06) verre ? Retours.tinte(ev.impulse / 1.2, ton) : Retours.metal(ev.impulse / 1.6, ton, type === 'lestee');
  });
  // ajoutés après le corps physique, pour ne pas en changer la forme
  if (verre) {
    const d = (type === 'precieux' ? dedansPrecieux : dedansBocal).clone('dedans', c);
    d.position.setAll(0);
    d.setEnabled(true);
    shadow.addShadowCaster(d);
  } else if (type === 'petard') {
    const m = BABYLON.MeshBuilder.CreateTorus('meche', { diameter: 0.034, thickness: 0.006, tessellation: 14 }, scene);
    m.material = matMeche;
    m.parent = c;
    m.position.y = CAN_H / 2 + 0.002;
  }
  // refY : hauteur de repos, réévaluée tant que la canette reste debout
  // (voir verifierCanettes).
  const can = { mesh: c, agg, tombee: false, type, refY: y };
  return can;
}

const enVerre = type => type === 'bocal' || type === 'precieux';
/* Tout ce qui est rouge se garde : canette debout, bocal entier */
const aEpargner = c => c.type === 'interdite' || c.type === 'precieux';

/* ---------- Pétards et bocaux ----------
   Un choc est annoncé pendant le calcul physique, où l'on ne peut rien
   détruire : on le note, et l'image suivante s'en occupe. */
function allumer(c, delai) {
  if (c.allume || c.detruite) return;
  c.allume = true;
  c.foyer = c.mesh.position.clone();   // il explose là où on l'a touché
  etat.aFaire.push({ can: c, t: delai == null ? CONFIG.PETARD_MECHE : delai, f: exploser });
}
function traiterChocs(dt) {
  if (!etat.aFaire.length) return;
  const L = etat.aFaire;
  etat.aFaire = [];
  for (const a of L) {
    if (a.can.detruite) continue;
    if ((a.t -= dt) > 0) etat.aFaire.push(a);
    else a.f(a.can);
    if (etat.phase === 'chargement') return;
  }
}
/* Retire une canette du jeu, et réveille ce qui reposait dessus */
function detruire(c) {
  if (c.detruite) return;
  const p = c.mesh.position.clone();
  c.detruite = true;
  c.agg.dispose();
  c.mesh.dispose();
  for (const a of corpsMobiles()) {
    if (BABYLON.Vector3.Distance(a.mesh.position, p) < 0.45) reveiller(a);
  }
}
/* Une pile au repos dort : ni impulsion ni appui retiré ne la réveillent */
function reveiller(a) {
  const pl = scene.getPhysicsEngine().getPhysicsPlugin(), h = pl._hknp, d = a.agg.body._pluginData;
  if (h && h.HP_Body_SetActivationState && d) h.HP_Body_SetActivationState(d.hpBodyId, h.ActivationState.ACTIVE);
}
const corpsMobiles = () => etat.canettes.filter(c => !c.detruite).concat(etat.decors.filter(d => d.libre));
function briser(c) {
  const p = c.mesh.position.clone();
  effets.verre(p);
  Retours.verre();
  detruire(c);
  compterPerte(c, p);
}
function exploser(c) {
  const p = c.foyer || c.mesh.position.clone();
  effets.explosion(p);
  Retours.explosion();
  detruire(c);
  compterPerte(c, p);
  const R = CONFIG.PETARD_RAYON;
  for (const a of corpsMobiles()) {
    const e = a.mesh.position.subtract(p), d = e.length();
    if (a.libre ? d > R * 1.3 : d > R) continue;
    if (a.type === 'petard') allumer(a, 0.14);
    if (enVerre(a.type) && d < R * 0.8) { etat.aFaire.push({ can: a, t: 0.02, f: briser }); continue; }
    e.y = Math.abs(e.y) * 0.5 + 0.06;
    e.normalize();
    const m = a.libre ? 1.2 : a.type === 'lestee' ? CONFIG.MASSE_LESTEE : CONFIG.MASSE_CANETTE;
    // à masse égale tout part pareil ; le plomb part moins vite, mais il part
    const v = CONFIG.PETARD_SOUFFLE * (1.15 - 0.75 * d / R) * Math.pow(CONFIG.MASSE_CANETTE / m, 0.42);
    reveiller(a);
    a.agg.body.setLinearVelocity(a.agg.body.getLinearVelocity().add(e.scale(v)));
    a.agg.body.setAngularVelocity(new BABYLON.Vector3(e.z * 9 + Math.random() * 4 - 2, Math.random() * 4 - 2, -e.x * 9 + Math.random() * 4 - 2));
  }
}
/* Brisé ou explosé, c'est tombé. Une pièce à épargner fait perdre le niveau. */
function compterPerte(c, pos) {
  if (c.tombee) return;
  c.tombee = true;
  c.tChute = etat.animT;
  if (etat.phase !== 'jeu') return;
  if (aEpargner(c)) finNiveau(false, raisonEpargner(c));
  else compterChute(c, pos);
}
const raisonEpargner = c => (c.type === 'precieux' ? (LANGUE==="en"?"The red jar had to stay whole.":LANGUE==="es"?"El tarro rojo tenía que quedar entero.":LANGUE==="eo"?"La ruĝa bokalo devis resti tuta.":'Le bocal rouge devait rester entier.') : (LANGUE==="en"?"The red can had to stay standing.":LANGUE==="es"?"La lata roja tenía que quedar en pie.":LANGUE==="eo"?"La ruĝa skatolo devis resti staranta.":'La canette rouge devait rester debout.'));

/* Un étage de n canettes centré sur x, dont la base est à la hauteur y */
const etage = (n, x, y) => Array.from({ length: n }, (_, i) => ({ x: x + (i - (n - 1) / 2) * ESP_X, y }));

/* Construit une pile (voir levels.js) et rend ses canettes, qui restent à
   ranger dans etat.canettes. */
function construirePile(pile, dist, opts) {
  opts = opts || {};
  const base = STAND_H + (pile.y || 0);
  const places = [];
  if (pile.socle) {
    decorBoite(0.13, pile.y, 0.13, matBois, new BABYLON.Vector3(pile.x, STAND_H + pile.y / 2, -dist), 0, { friction: 0.7, restitution: 0.05 });
  }
  const empiler = (rangs, y0) => rangs.forEach((n, r) =>
    places.push(...etage(n, pile.x, y0 + r * CAN_H)));

  if (pile.forme === 'mur') {
    empiler(Array(pile.h).fill(pile.l), base);
  } else if (pile.forme === 'tour') {
    empiler(Array(pile.h).fill(1), base);
  } else if (pile.forme === 'pont') {
    for (let r = 0; r < pile.h; r++) {
      for (const s of [-1, 1]) places.push({ x: pile.x + s * 0.11, y: base + r * CAN_H });
    }
    const yPlanche = base + pile.h * CAN_H;
    decorBoite(0.34, 0.016, 0.1, matBoisClair, new BABYLON.Vector3(pile.x, yPlanche + 0.008, -dist), 0,
      { mass: 0.25, friction: 0.6, restitution: 0.05, startAsleep: true });
    empiler(pile.dessus, yPlanche + 0.016);
  } else {
    empiler(pile.rangs, base);
  }

  // Avec l'option dorees, la canette seule au sommet est dorée
  const sommet = places.length - 1;
  const types = Object.assign({}, opts.dorees ? { [sommet]: 'doree' } : null, pile.types);
  return places.map((p, i) => creerCanette(p.x, p.y + CAN_H / 2 + 0.0005, -dist,
    { type: types[i], eveille: opts.eveille }));
}

/* ---------- Obstacle mobile ---------- */
function creerObstacle(dist) {
  const p = BABYLON.MeshBuilder.CreateBox('obstacle', { width: 0.42, height: 0.38, depth: 0.03 }, scene);
  p.material = matBoisClair;
  const bande = BABYLON.MeshBuilder.CreateBox('obstacleBande', { width: 0.44, height: 0.05, depth: 0.035 }, scene);
  bande.material = matRayures;
  bande.parent = p;
  bande.position.y = 0.19;
  p.position.set(0, STAND_H + 0.26, -dist + 0.5);
  shadow.addShadowCaster(p);
  const agg = new BABYLON.PhysicsAggregate(p, BABYLON.PhysicsShapeType.BOX, { mass: 0, friction: 0.3, restitution: 0.5 }, scene);
  agg.body.setMotionType(BABYLON.PhysicsMotionType.ANIMATED);
  agg.body.disablePreStep = false;
  return { mesh: p, agg };
}

/* ---------- Mécanismes de niveau ---------- */
/* Boîte statique de décor, enregistrée pour être détruite avec le niveau */
function decorBoite(l, h, p, mat, pos, rotY, physOpts) {
  const b = BABYLON.MeshBuilder.CreateBox('decor', { width: l, height: h, depth: p }, scene);
  b.material = mat;
  b.position.copyFrom(pos);
  if (rotY) b.rotation.y = rotY;
  shadow.addShadowCaster(b);
  b.computeWorldMatrix(true);
  const agg = new BABYLON.PhysicsAggregate(b, BABYLON.PhysicsShapeType.BOX,
    Object.assign({ mass: 0, friction: 0.4, restitution: 0.2 }, physOpts || {}), scene);
  etat.decors.push({ mesh: b, agg, libre: !!(physOpts && physOpts.mass) });
  return b;
}

/* Niveau 4 : vitre devant les canettes + bandes de rebond sur le plateau,
   cadrées de bois comme des bandes de billard */
function creerRebond(dist) {
  // Vitre transparente : les canettes restent visibles, le tir direct est bloqué
  decorBoite(0.55, 0.6, 0.015, matVitre,
    new BABYLON.Vector3(0, STAND_H + 0.3, -dist + 0.3), 0, { restitution: 0.25 });
  // Montants en bois pour que la vitre se repère au premier coup d'œil
  for (const s of [-1, 1]) {
    decorBoite(0.035, 0.62, 0.035, matBois,
      new BABYLON.Vector3(s * 0.28, STAND_H + 0.31, -dist + 0.3), 0);
  }
  // Bandes de rebond : posées sur le plateau, inclinées vers les canettes
  for (const s of [-1, 1]) {
    const x = s * 0.52, z = -dist + 0.42, rotY = s * 0.25;
    decorBoite(0.03, 0.42, 0.6, matRebond,
      new BABYLON.Vector3(x, STAND_H + 0.23, z), rotY,
      { restitution: 0.92, friction: 0.05 });
    decorBoite(0.05, 0.045, 0.64, matBoisClair,
      new BABYLON.Vector3(x, STAND_H + 0.462, z), rotY);
    decorBoite(0.05, 0.045, 0.64, matBoisClair,
      new BABYLON.Vector3(x, STAND_H + 0.022, z), rotY);
  }
}

/* Niveau 3 : plateau coulissant qui promène les canettes.
   Le corps cinématique est piloté par sa VITESSE (pas par téléportation) :
   c'est ce qui permet à la friction d'entraîner réellement les canettes. */
function creerTableMobile(dist) {
  const tableau = BABYLON.MeshBuilder.CreateBox('tableMobile',
    { width: 1.0, height: 0.03, depth: 0.5 }, scene);
  tableau.material = matBoisClair;
  tableau.position.set(0, STAND_H + 0.015, -dist);
  shadow.addShadowCaster(tableau);
  const agg = new BABYLON.PhysicsAggregate(tableau, BABYLON.PhysicsShapeType.BOX,
    { mass: 0, friction: 0.9, restitution: 0.05 }, scene);
  agg.body.setMotionType(BABYLON.PhysicsMotionType.ANIMATED);
  etat.decors.push({ mesh: tableau, agg });
  etat.tableau = { mesh: tableau, agg };
}

/* Niveau 5 : boule suspendue qui balance devant les canettes.
   La boule n'est pas parentée au pivot : sa position est calculée
   chaque frame en coordonnées monde, la physique animée suit. */
function creerPendule(dist) {
  const L = 0.76;
  const pivot = new BABYLON.TransformNode('pendulePivot', scene);
  pivot.position.set(0, STAND_H + 0.32 + L, -dist + 0.45);
  const corde = BABYLON.MeshBuilder.CreateCylinder('penduleCorde', { height: L, diameter: 0.014 }, scene);
  corde.material = matBoisClair;
  corde.parent = pivot;
  corde.position.y = -L / 2;
  const boule = BABYLON.MeshBuilder.CreateSphere('penduleBoule', { diameter: 0.28, segments: 20 }, scene);
  boule.material = matRebond;
  boule.position.set(0, pivot.position.y - L, -dist + 0.45);
  shadow.addShadowCaster(boule);
  const agg = new BABYLON.PhysicsAggregate(boule, BABYLON.PhysicsShapeType.SPHERE,
    { mass: 0, restitution: 0.85, friction: 0.2 }, scene);
  agg.body.setMotionType(BABYLON.PhysicsMotionType.ANIMATED);
  agg.body.disablePreStep = false;
  etat.decors.push({ mesh: pivot, agg: null });
  etat.decors.push({ mesh: boule, agg });
  etat.pendule = { pivot, boule, L };
}

let secteurs = null;
function matiereSecteurs() {
  if (secteurs) return secteurs;
  const matSecteurs = new BABYLON.PBRMaterial('secteurs', scene);
  matSecteurs.albedoTexture = (function () {
    const dt = new BABYLON.DynamicTexture('dtSecteurs', { width: 256, height: 256 }, scene, true);
    const ctx = dt.getContext();
    ctx.fillStyle = '#e9e6db';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i += 2) {
      ctx.fillStyle = i % 4 === 0 ? '#2f6b4a' : '#875e30';
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.arc(128, 128, 180, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
      ctx.closePath();
      ctx.fill();
    }
    dt.update();
    return dt;
  })();
  matSecteurs.metallic = 0;
  matSecteurs.roughness = 0.55;
  return (secteurs = matSecteurs);
}
/* Niveau 6 : plateau tournant à secteurs colorés (rotation par vélocité,
   pour entraîner les canettes ET que la rotation se voie) */
function creerTourniquet(dist, cfg) {
  const disc = BABYLON.MeshBuilder.CreateCylinder('tourniquet',
    { height: 0.02, diameter: 0.58, tessellation: 48 }, scene);
  const matSecteurs = matiereSecteurs();
  disc.material = matSecteurs;
  disc.position.set(0, STAND_H + 0.01, -dist);
  shadow.addShadowCaster(disc);
  const agg = new BABYLON.PhysicsAggregate(disc, BABYLON.PhysicsShapeType.CYLINDER,
    { mass: 0, friction: 0.9, restitution: 0.05 }, scene);
  agg.body.setMotionType(BABYLON.PhysicsMotionType.ANIMATED);
  etat.decors.push({ mesh: disc, agg });
  etat.tourniquet = { mesh: disc, agg };
  const r = cfg.r || 0.17;
  const n = cfg.n || 6;
  const y = STAND_H + 0.02 + CAN_H / 2;
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n;
    etat.canettes.push(creerCanette(Math.cos(a) * r, y, -dist + Math.sin(a) * r, { eveille: true, type: (cfg.types || {})[i] }));
  }
  etat.canettes.push(creerCanette(0, y, -dist, { eveille: true }));
}

/* Niveau 8 : étagère RENVERSABLE. La planche est un corps dynamique
   simplement posé sur ses tréteaux : un bon tir la fait valser avec
   tout son étage de canettes. */
function creerEtagere(dist) {
  decorBoite(1.1, 0.03, 0.34, matBoisClair,
    new BABYLON.Vector3(0, STAND_H + 0.485, -dist), 0,
    { mass: 1.4, friction: 0.6, restitution: 0.05 });
  for (const s of [-1, 1]) {
    decorBoite(0.05, 0.47, 0.3, matBois,
      new BABYLON.Vector3(s * 0.5, STAND_H + 0.235, -dist), 0);
  }
}

/* Niveau 7 : le vent est matérialisé par un flux de particules qui
   traverse l'aire de jeu dans le sens des rafales */
function creerVent() {
  const dt = new BABYLON.DynamicTexture('dtPoint', { width: 64, height: 64 }, scene, true);
  const ctx = dt.getContext();
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  dt.update();
  dt.hasAlpha = true;
  const ps = new BABYLON.ParticleSystem('ventPs', 400, scene);
  ps.particleTexture = dt;
  ps.emitter = new BABYLON.Vector3(0, STAND_H + 0.35, -1.4);
  ps.minEmitBox = new BABYLON.Vector3(-1.6, -0.5, -1.0);
  ps.maxEmitBox = new BABYLON.Vector3(1.6, 0.7, 0.9);
  ps.color1 = new BABYLON.Color4(0.65, 0.94, 0.75, 0.35);
  ps.color2 = new BABYLON.Color4(1, 0.85, 0.55, 0.25);
  ps.colorDead = new BABYLON.Color4(0.6, 0.9, 0.7, 0);
  ps.minSize = 0.006;
  ps.maxSize = 0.016;
  ps.minLifeTime = 0.5;
  ps.maxLifeTime = 1.1;
  ps.emitRate = 260;
  ps.minEmitPower = 0.8;
  ps.maxEmitPower = 1.4;
  ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
  ps.gravity = BABYLON.Vector3.Zero();
  ps.direction1 = new BABYLON.Vector3(1, -0.05, 0);
  ps.direction2 = new BABYLON.Vector3(1, 0.05, 0);
  ps.start();
  etat.ventPs = ps;
}

/* Niveau 9 : plateforme qui monte et descend avec ses canettes.
   Pilotée par vélocité : en descente elle soutient les canettes au lieu
   de se téléporter sous elles (ce qui les faisait chuter toutes seules). */
function creerAscenseur(dist) {
  const plate = BABYLON.MeshBuilder.CreateBox('ascenseur',
    { width: 0.55, height: 0.02, depth: 0.42 }, scene);
  plate.material = matBoisClair;
  plate.position.set(0, STAND_H + 0.01, -dist);
  shadow.addShadowCaster(plate);
  const agg = new BABYLON.PhysicsAggregate(plate, BABYLON.PhysicsShapeType.BOX,
    { mass: 0, friction: 0.8, restitution: 0.05 }, scene);
  agg.body.setMotionType(BABYLON.PhysicsMotionType.ANIMATED);
  etat.decors.push({ mesh: plate, agg });
  etat.ascenseur = { mesh: plate, agg };
}

/* ---------- Balles ---------- */
function creerBalleMesh(type) {
  const b = BABYLON.MeshBuilder.CreateSphere('balle', { diameter: BALLE_R * 2, segments: 20 }, scene);
  habillerBalle(b, type || 'normale');
  shadow.addShadowCaster(b);
  return b;
}
function habillerBalle(b, type) {
  b.material = matBalles[type];
  b.scaling.setAll(CONFIG.BALLES[type].r / BALLE_R);
}

/* Type de la prochaine balle à jouer */
const balleSuivante = () => etat.file[0] || 'normale';

/* Retire la balle qu'on vient de jouer ; en foire, la première lance le chrono */
function consommerBalle() {
  etat.ballesLancees++;
  if (etat.foire) {
    if (!etat.foire.parti) demarrerFoire();
    return;
  }
  etat.file.shift();
  etat.ballesRestantes--;
}

function lancerBalle(position, vitesse, type) {
  const modele = CONFIG.BALLES[type];
  const b = creerBalleMesh(type);
  b.position.copyFrom(position);
  const agg = new BABYLON.PhysicsAggregate(b, BABYLON.PhysicsShapeType.SPHERE,
    { mass: modele.masse, friction: 0.5, restitution: modele.rebond }, scene);
  agg.body.setCollisionCallbackEnabled(true);
  let aTouche = false;
  agg.body.getCollisionObservable().add(ev => {
    if (ev.type !== CHOC_DEBUT) return;
    const autre = ev.collidedAgainst && ev.collidedAgainst.transformNode;
    if (autre && autre.name === 'canette') {
      // Le son vient de la canette ; la main, elle, sent le premier contact
      if (!aTouche) Retours.touche(ev.impulse / 2);
      aTouche = true;
    } else if (ev.impulse > 0.15) {
      Retours.bois(ev.impulse / 3);
    }
  });
  agg.body.setLinearVelocity(vitesse.scale(modele.vitesse));
  agg.body.setAngularVelocity(new BABYLON.Vector3(Math.random() * 4 - 2, Math.random() * 4 - 2, Math.random() * 4 - 2));
  etat.ralenti = false;
  etat.ballesActives.push({ mesh: b, agg, naissance: performance.now() });
  Retours.lancer(vitesse.length() / 14);
}

// Une balle retombée sous le plateau et qui ne remonte plus ne peut plus rien
// dégommer : la manche est jouée, inutile d'attendre qu'elle finisse de rouler
// pour annoncer le résultat. Elle reste visible et physique jusqu'au nettoyage
// habituel, seul le verdict est avancé.
// Avec vy < 0,5 m/s la balle ne peut regagner que ~1 cm de hauteur : depuis
// 5 cm sous le plateau elle n'atteindra jamais une canette, rebonds compris
// (ils ne rendent jamais plus d'énergie qu'ils n'en reçoivent).
function balleInoffensive(b) {
  if (b.finie) return true;
  const y = b.mesh.position.y;
  const vy = b.agg.body.getLinearVelocity().y;
  if (y < STAND_H - 0.05 && vy < 0.5) b.finie = true;
  return b.finie;
}

function nettoyerBalles(force) {
  const maintenant = performance.now();
  etat.ballesActives = etat.ballesActives.filter(b => {
    const v = b.agg.body.getLinearVelocity();
    const immobile = v.length() < 0.08 && (maintenant - b.naissance) > 1500;
    const perdue = b.mesh.position.y < -2 || b.mesh.position.length() > 18;
    const vieille = (maintenant - b.naissance) > 9000;
    if (force || immobile || perdue || vieille) {
      b.agg.dispose();
      b.mesh.dispose();
      return false;
    }
    return true;
  });
}

/* ---------- Points affichés là où la canette tombe ----------
   Petites plaques non éclairées, tournées une fois vers le joueur, qui
   montent et s'effacent. Elles sont prises dans une réserve : on ne crée rien
   en pleine partie, sauf le dessin d'un texte encore jamais vu. */
const POINTS_DUREE = 1.1;
const pointsMats = new Map();
const pointsReserve = Array.from({ length: 16 }, (_, i) => {
  const m = BABYLON.MeshBuilder.CreatePlane('points' + i, { width: 0.36, height: 0.09 }, scene);
  m.isPickable = false;
  m.applyFog = false;
  m.setEnabled(false);
  glow.addExcludedMesh(m);
  return { mesh: m, t: POINTS_DUREE, y0: 0 };
});
function matPoints(texte, couleur) {
  const cle = texte + couleur;
  if (pointsMats.has(cle)) return pointsMats.get(cle);
  const dt = new BABYLON.DynamicTexture('dtPoints', { width: 512, height: 128 }, scene, true);
  const ctx = dt.getContext();
  ctx.clearRect(0, 0, 512, 128);
  ctx.font = '700 ' + (texte.length > 7 ? 54 : 84) + 'px Jost, Futura, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(16,12,8,0.85)';
  ctx.strokeText(texte, 256, 66);
  ctx.fillStyle = couleur;
  ctx.fillText(texte, 256, 66);
  dt.hasAlpha = true;
  dt.update();
  const m = new BABYLON.StandardMaterial('matPoints', scene);
  m.emissiveTexture = dt;
  m.opacityTexture = dt;
  m.diffuseColor = BABYLON.Color3.Black();
  m.specularColor = BABYLON.Color3.Black();
  m.disableLighting = true;
  pointsMats.set(cle, m);
  return m;
}
const COULEUR_PTS = '#f4f0e2', COULEUR_BONUS = '#ffb74d';
// Préparés au chargement : compilé au premier impact, le shader ferait arriver
// les premiers points en retard.
for (const [pts, couleur] of [[CONFIG.PTS_CANETTE, COULEUR_PTS], [CONFIG.PTS_LESTEE, COULEUR_PTS], [CONFIG.PTS_PETARD, COULEUR_PTS], [CONFIG.PTS_BOCAL, COULEUR_PTS], [CONFIG.PTS_DOREE, COULEUR_BONUS]]) {
  matPoints('+' + pts, couleur).forceCompilation(pointsReserve[0].mesh);
}
function afficherPoints(texte, pos, couleur, hausse, echelle) {
  // La plus ancienne de la réserve : libre presque toujours
  const p = pointsReserve.reduce((a, b) => (b.t > a.t ? b : a));
  const oeil = scene.activeCamera.globalPosition;
  p.mesh.material = matPoints(texte, couleur || COULEUR_PTS);
  // Jamais derrière le stand : les poteaux cacheraient les points
  const z = Math.max(pos.z, stand.position.z);
  p.mesh.position.set(pos.x, Math.max(pos.y, STAND_H) + 0.1 + (hausse || 0), z);
  // L'avant d'un plan regarde -Z : son +Z pointe donc à l'opposé du joueur
  p.mesh.rotation.y = Math.atan2(pos.x - oeil.x, z - oeil.z);
  p.mesh.scaling.setAll(echelle || 1);
  p.y0 = p.mesh.position.y;
  p.t = 0;
  p.mesh.visibility = 1;
  p.mesh.setEnabled(true);
}
function animerPoints(dt) {
  for (const p of pointsReserve) {
    if (p.t >= POINTS_DUREE) continue;
    p.t += dt;
    const k = Math.min(1, p.t / POINTS_DUREE);
    p.mesh.position.y = p.y0 + 0.14 * (1 - (1 - k) * (1 - k));
    p.mesh.visibility = k < 0.6 ? 1 : (1 - k) / 0.4;
    if (k >= 1) p.mesh.setEnabled(false);
  }
}

/* ---------- Chrono ---------- */
const elChrono = document.getElementById('timerHud');
const fmtTemps = ms => (ms / 1000).toFixed(1).replace('.', window.LANGUE === 'en' ? '.' : ',') + ' s';
const fmtScore = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
let chronoDebut = 0;
let chronoTexte = '';

/* En VR/AR le chrono n'a pas de cadran à lui : c'est une ligne du panneau
   d'info partagé, au même endroit que le score et les canettes. */
function majChrono() {
  const enJeu = etat.phase === 'jeu';
  if (enJeu) {
    const txt = fmtTemps(etat.foire ? etat.foire.reste * 1000 : performance.now() - chronoDebut);
    if (txt !== chronoTexte) {
      chronoTexte = txt;
      elChrono.textContent = txt;
      if (etat.enXR) majUIXR();
    }
  }
  const htmlVisible = enJeu && !etat.enXR ? 'block' : 'none';
  if (elChrono.style.display !== htmlVisible) elChrono.style.display = htmlVisible;
}

/* ---------- Niveaux ---------- */
function detruireNiveau() {
  for (const c of etat.canettes) {
    if (c.detruite) continue;
    c.agg.dispose();
    c.mesh.dispose();
  }
  etat.canettes = [];
  etat.aFaire = [];
  etat.ralenti = false;
  Temps.net();
  compteurCanette = 0;
  nettoyerBalles(true);
  // La balle posée sur le socle (ou tenue) est celle du niveau quitté
  retirerBalleXR();
  if (etat.obstacle) {
    etat.obstacle.agg.dispose();
    etat.obstacle.mesh.dispose();
    etat.obstacle = null;
  }
  for (const d of etat.decors) {
    if (d.agg) d.agg.dispose();
    if (d.mesh) d.mesh.dispose();
  }
  etat.decors = [];
  etat.pendule = null;
  etat.tourniquet = null;
  etat.ascenseur = null;
  etat.tableau = null;
  if (etat.ventPs) {
    etat.ventPs.dispose();
    etat.ventPs = null;
  }
  etat.animT = 0;
  etat.vent = 0;
  elVent.style.display = 'none';
}

/* Le niveau ou la foire en cours : tout ce qui lit sa configuration passe ici */
const cfgCourante = () => (etat.foire ? FOIRE : etat.defi || NIVEAUX[etat.niveau]);
const titreCourant = () => (etat.foire || etat.defi ? cfgCourante().nom : (etat.niveau + 1) + '. ' + cfgCourante().nom);

let suiteTimer = null;   // enchaînement programmé après une manche
function programmerSuite(f, ms) {
  clearTimeout(suiteTimer);
  // en pause, l'enchaînement attend la reprise
  suiteTimer = setTimeout(() => (enPause() ? programmerSuite(f, 300) : f()), ms);
}

function chargerNiveau(n) {
  etat.niveau = n;
  etat.foire = null;
  etat.defi = null;
  installer(NIVEAUX[n]);
  message(titreCourant(), NIVEAUX[n].info || '', 3200);
}

/* ---------- Défi du jour ---------- */
function lancerDefi() {
  const jour = jourDe(new Date());
  etat.score = 0;
  etat.foire = null;
  etat.defi = Object.assign(defiDuJour(jour), { jour });
  installer(etat.defi);
  message(titreCourant(), etat.defi.info, 3600);
}

function installer(cfg) {
  clearTimeout(suiteTimer);   // un niveau choisi au menu annule la suite prévue
  detruireNiveau();
  etat.file = Array.isArray(cfg.balles) ? cfg.balles.slice() : Array(cfg.balles).fill('normale');
  etat.ballesRestantes = cfg.foire ? Infinity : etat.file.length;
  etat.ballesLancees = 0;
  etat.canettesTombees = 0;
  etat.scoreDebut = etat.score;
  etat.carton = null;
  etat.attenteVerdict = null;
  stand.position.z = -cfg.dist;
  lampe.position.z = -cfg.dist + 0.45;
  lampe.diffuse = BABYLON.Color3.FromHexString(decor.ambiance(cfg.allee != null ? cfg.allee : cfg.foire ? 1 : alleeDe(etat.niveau)).lampe);
  effets.scene(-cfg.dist);
  reculerMire();
  creerStatiquesStand();
  if (cfg.tableMobile) creerTableMobile(cfg.dist);
  const eveille = !!(cfg.tableMobile || cfg.ascenseur);
  for (const p of cfg.piles || []) {
    etat.canettes.push(...construirePile(p, cfg.dist, { eveille, dorees: cfg.dorees }));
  }
  if (cfg.obstacle) etat.obstacle = creerObstacle(cfg.dist);
  if (cfg.rebond) creerRebond(cfg.dist);
  if (cfg.pendule) creerPendule(cfg.dist);
  if (cfg.tourniquet) creerTourniquet(cfg.dist, cfg.tourniquet);
  if (cfg.etagere) creerEtagere(cfg.dist);
  if (cfg.ascenseur) creerAscenseur(cfg.dist);
  if (cfg.vent) {
    creerVent();
    elVent.style.display = 'block';
  }
  etat.phase = 'jeu';
  chronoDebut = performance.now();
  chronoTexte = '';
  majHUD();
  if (rearmTimer) {
    clearTimeout(rearmTimer);
    rearmTimer = null;
  }
  afficherBalleMain(true);
}

/* ---------- Fête foraine ----------
   Soixante secondes, balles à volonté, des piles qui se remontent. Le chrono
   attend le premier lancer : on peut se passer le casque ou le téléphone sans
   perdre une seconde. */
function lancerFoire() {
  etat.score = 0;
  etat.defi = null;
  etat.foire = {
    parti: false,
    reste: CONFIG.FOIRE_DUREE,
    emplacements: FOIRE.emplacements.map(x => ({ x, canettes: [] })),
  };
  installer(FOIRE);
  for (const e of etat.foire.emplacements) remonterPile(e);
  majHUD();
  message(FOIRE.nom, FOIRE.info, 0);
}
function demarrerFoire() {
  etat.foire.parti = true;
  effacerMessage();
}
function remonterPile(e) {
  const modele = FOIRE.tirage[Math.floor(Math.random() * FOIRE.tirage.length)];
  const sommetSeul = modele.rangs && modele.rangs[modele.rangs.length - 1] === 1;
  e.canettes = construirePile(Object.assign({}, modele, { x: e.x }), FOIRE.dist,
    { dorees: sommetSeul && Math.random() < 0.3 });
  etat.canettes.push(...e.canettes);
}
/* L'emplacement est-il libre ? Une balle ou une canette voisine restée là
   ferait exploser la pile qu'on y pose. */
function emplacementLibre(e) {
  const dedans = m => !m.isDisposed() && Math.abs(m.position.x - e.x) < 0.2 && m.position.y > STAND_H - 0.02
    && Math.abs(m.position.z + FOIRE.dist) < 0.16;
  return !etat.canettes.some(c => dedans(c.mesh)) && !etat.ballesActives.some(b => dedans(b.mesh));
}
function animerFoire(dt) {
  const f = etat.foire;
  if (!f || etat.phase !== 'jeu' || !f.parti) return;
  const avant = Math.ceil(f.reste);
  f.reste = Math.max(0, f.reste - dt);
  if (f.reste > 0 && avant <= 6 && Math.ceil(f.reste) < avant) Retours.seconde();
  if (f.reste === 0 && etat.ballesRestantes > 0) {
    // Plus de lancer, mais la balle déjà partie compte encore
    etat.ballesRestantes = 0;
    Retours.gong();
    annulerGeste();
    afficherBalleMain(false);
    retirerBalleXR();
  }
  // Les canettes à terre sont ramassées, puis la pile est remontée
  etat.canettes = etat.canettes.filter(c => {
    if (!c.tombee || etat.animT - c.tChute < CONFIG.FOIRE_DEBARRAS) return true;
    if (!c.detruite) {
      c.agg.dispose();
      c.mesh.dispose();
      c.detruite = true;
    }
    c.ramassee = true;
    return false;
  });
  if (f.reste === 0) return;
  for (const e of f.emplacements) {
    if (e.canettes.every(c => c.ramassee) && emplacementLibre(e)) {
      remonterPile(e);
      Retours.nouvellePile();
    }
  }
}
function finFoire() {
  cloreCarton();
  etat.phase = 'fin';
  const record = Progression.enregistrerScore('foire', etat.score);
  majHUD();
  Retours.victoire();
  acclamer(record ? 2 : 1);
  message((LANGUE==="en"?"Time's up!":LANGUE==="es"?"¡Tiempo!":LANGUE==="eo"?"La tempo finiĝis!":'Temps écoulé !'), fmtScore(etat.score) + (LANGUE==="en"?" points · ":LANGUE==="es"?" puntos · ":LANGUE==="eo"?" poentoj · ":' points · ') + etat.canettesTombees + (LANGUE==="en"?" cans":LANGUE==="es"?" latas":LANGUE==="eo"?" skatoloj":' canettes')
    + (record ? (LANGUE==="en"?" · record!":LANGUE==="es"?" · ¡récord!":LANGUE==="eo"?" · rekordo!":' · record !') : (LANGUE==="en"?" · record: ":LANGUE==="es"?" · récord: ":LANGUE==="eo"?" · rekordo: ":' · record : ') + fmtScore(Progression.score('foire'))), 0);
  finir();
}

/* ---------- Détection des canettes tombées ---------- */
const HAUT = new BABYLON.Vector3(0, 1, 0);
function verifierCanettes() {
  if (etat.phase !== 'jeu') return;
  let toutes = true;
  let interdite = false;
  for (const c of etat.canettes) {
    if (c.tombee) continue;
    const up = BABYLON.Vector3.TransformNormal(HAUT, c.mesh.getWorldMatrix()).normalize();
    const debout = BABYLON.Vector3.Dot(up, HAUT) >= 0.55;
    // La hauteur de repos suit la canette tant qu'elle est debout ET se
    // déplace lentement : elle épouse ainsi les supports mobiles (ascenseur,
    // étagère qui s'affaisse, tassement au chargement) sans jamais compter
    // « tombée » une canette encore droite que son support a fait descendre.
    // Le seuil de vitesse (0,4 m/s) englobe l'ascenseur (~0,14) mais pas une
    // canette réellement dégommée, qui décroche bien plus vite.
    const vy = c.agg.body.getLinearVelocity().y;
    if (debout && Math.abs(vy) < 0.4) c.refY = c.mesh.position.y;
    // Chute mesurée par rapport à cette hauteur de repos (étagère, ascenseur…)
    const chue = c.mesh.position.y < c.refY - 0.12;
    if (!debout || chue) {
      c.tombee = true;
      c.tChute = etat.animT;
      if (c.type === 'petard') allumer(c);
      if (aEpargner(c)) {
        finNiveau(false, raisonEpargner(c));
        return;
      }
      compterChute(c);
    } else if (aEpargner(c)) {
      interdite = true;
    } else {
      toutes = false;
    }
  }
  if (etat.foire || !toutes || !etat.canettes.length) return;
  if (etat.aFaire.length) return;   // une mèche brûle encore
  // S'il y a une canette à épargner, elle doit encore être debout une fois le
  // calme revenu : sinon on gagnerait pendant qu'elle bascule.
  if (interdite && !calmeRevenu()) return;
  finNiveau(true);
}

function compterChute(c, pos) {
  pos = pos || c.mesh.position;
  const pts = { doree: CONFIG.PTS_DOREE, lestee: CONFIG.PTS_LESTEE, petard: CONFIG.PTS_PETARD, bocal: CONFIG.PTS_BOCAL }[c.type] || CONFIG.PTS_CANETTE;
  etat.canettesTombees++;
  etat.score += pts;
  if (!etat.carton) etat.carton = { n: 0 };
  etat.carton.n++;
  etat.carton.t = etat.animT;
  etat.carton.pos = pos.clone();
  afficherPoints('+' + pts, pos, c.type === 'doree' ? COULEUR_BONUS : COULEUR_PTS);
  if (c.type === 'doree') {
    Retours.doree();
    if (!etat.foire) {
      etat.file.push('normale');
      etat.ballesRestantes++;
      message((LANGUE==="en"?"Golden can!":LANGUE==="es"?"¡Lata dorada!":LANGUE==="eo"?"Ora skatolo!":'Canette dorée !'), (LANGUE==="en"?"Bonus ball":LANGUE==="es"?"Bola extra":LANGUE==="eo"?"Kroma pilko":'Balle bonus'), 1200);
      afficherBalleMain(true);
    }
  } else {
    Retours.chute(etat.carton.n);
  }
  majHUD();
}

/* Plusieurs canettes tombées dans la foulée font un carton, compté quand plus
   rien ne tombe. */
function cloreCarton() {
  const k = etat.carton;
  etat.carton = null;
  if (!k || k.n < CONFIG.CARTON_MIN) return;
  const bonus = (k.n - 1) * CONFIG.CARTON_PTS;
  etat.score += bonus;
  afficherPoints((LANGUE==="en"?"Bull's-eye ×":LANGUE==="es"?"Pleno ×":LANGUE==="eo"?"Trafego ×":'Carton ×') + k.n + ' +' + bonus, k.pos, COULEUR_BONUS, 0.1, 1.7);
  Retours.carton();
  if (k.n >= 5) peluches.sauter(0.6);
  majHUD();
}

/* Une canette encore debout mais pas tirée d'affaire : elle oscille, ou glisse
   (sauf sur un support mobile, où bouger est normal). */
function canetteInstable(c) {
  const w = c.agg.body.getAngularVelocity();
  if (Math.hypot(w.x, w.z) > 0.3) return true;
  return !(etat.tableau || etat.tourniquet || etat.ascenseur)
    && c.agg.body.getLinearVelocity().length() > 0.06;
}

/* Vrai quand la balle jouée ne peut plus rien changer ET que les canettes
   encore debout ont fini de bouger (ou après VERDICT_MAX, pour ne jamais
   rester bloqué). */
function calmeRevenu() {
  if (etat.aFaire.length || etat.ballesActives.some(b => !balleInoffensive(b))) {
    etat.attenteVerdict = null;
    return false;
  }
  if (etat.attenteVerdict == null) etat.attenteVerdict = etat.animT;
  const attente = etat.animT - etat.attenteVerdict;
  if (attente < CONFIG.VERDICT_MIN) return false;
  return attente >= CONFIG.VERDICT_MAX || !etat.canettes.some(c => !c.tombee && canetteInstable(c));
}

function verifierFin() {
  if (etat.phase !== 'jeu' || etat.ballesRestantes > 0 || !calmeRevenu()) return;
  if (etat.foire) finFoire();
  else finNiveau(false);
}

/* ---------- Fin de niveau / de partie ---------- */
function finNiveau(gagne, raison) {
  if (etat.phase !== 'jeu') return;
  const temps = performance.now() - chronoDebut;
  if (!gagne) {
    // Les points du niveau raté sont rendus : sinon rater ferait monter le score
    etat.phase = 'transition';
    etat.carton = null;
    etat.score = etat.scoreDebut;
    Retours.defaite();
    Retours.public('oh');
    peluches.bouder();
    majHUD();
    message(tirer('rate'), raison || (LANGUE==="en"?"Putting the cans back!":LANGUE==="es"?"¡Volvemos a montar las latas!":LANGUE==="eo"?"Ni remetas la skatolojn!":'On remet les canettes !'), raison ? 2200 : 1400);
    programmerSuite(() => (etat.defi ? lancerDefi() : chargerNiveau(etat.niveau)), raison ? 2300 : 1500);
    return;
  }
  cloreCarton();
  etat.phase = 'transition';
  const cfg = cfgCourante();
  if (etat.defi) return finDefi(temps);
  const n = etat.ballesLancees;
  const lotsAvant = Progression.lots(), ouvertes = ALLEES.filter((_, a) => Progression.alleeOuverte(a)).length;
  const medaille = Progression.medaille(cfg, n);
  const avant = Progression.medaille(cfg, Progression.balles(cfg.id));
  Progression.enregistrerBalles(cfg.id, n);
  const gagnee = Progression.medaille(cfg, Progression.balles(cfg.id)) !== avant;
  const record = Progression.enregistrerTemps(cfg.id, temps);
  etat.score += etat.ballesRestantes * CONFIG.PTS_BALLE_RESTANTE;
  const meilleur = Progression.enregistrerScore('niveaux', etat.score);
  Retours.victoire();
  const rang = 2 - Progression.MEDAILLES.indexOf(medaille);
  acclamer(rang);
  const detail = (LANGUE==="en"?"Medal: ":LANGUE==="es"?"Medalla ":LANGUE==="eo"?"Medalo: ":'Médaille ') + medaille.de + (gagnee ? (LANGUE==="en"?" earned":LANGUE==="es"?" conseguida":LANGUE==="eo"?" gajnita":' gagnée') : '') + (LANGUE==="en"?" in ":LANGUE==="es"?" en ":LANGUE==="eo"?" per ":' en ') + n + (n > 1 ? (LANGUE==="en"?" balls":LANGUE==="es"?" bolas":LANGUE==="eo"?" pilkoj":' balles') : (LANGUE==="en"?" ball":LANGUE==="es"?" bola":LANGUE==="eo"?" pilko":' balle'))
    + ' · ' + fmtTemps(temps) + (record ? (LANGUE==="en"?", record!":LANGUE==="es"?", ¡récord!":LANGUE==="eo"?", rekordo!":', record !') : '');
  majHUD();
  const annonces = [[tirer(medaille.id), detail]];
  const lots = Progression.lots();
  if (lots > lotsAvant) annonces.push([(LANGUE==="en"?"New plush!":LANGUE==="es"?"¡Peluche nuevo!":LANGUE==="eo"?"Nova plua besto!":'Nouvelle peluche !'), (LANGUE==="en"?"You win ":LANGUE==="es"?"Ganas ":LANGUE==="eo"?"Vi gajnas ":'Tu gagnes ') + LOTS[lots - 1].nom + '.', () => {
    peluches.montrer(lots, true);
    Retours.doree();
    effets.confettis(60);
  }]);
  ALLEES.forEach((a, k) => {
    if (k >= ouvertes && Progression.alleeOuverte(k)) annonces.push([a.nom, (LANGUE==="en"?"Eight new stalls are waiting for you.":LANGUE==="es"?"Ocho casetas nuevas te esperan.":LANGUE==="eo"?"Ok novaj budoj atendas vin.":'Huit nouveaux stands t’attendent.'), () => Retours.carton()]);
  });
  if (etat.niveau + 1 < NIVEAUX.length) {
    const suite = Progression.ouvert(etat.niveau + 1) ? etat.niveau + 1 : Progression.prochain();
    annoncer(annonces, () => chargerNiveau(suite));
  } else {
    etat.phase = 'fin';
    annoncer(annonces, () => {
      const t = Progression.tickets();
      message((LANGUE==="en"?"Everything is down!":LANGUE==="es"?"¡Todo al suelo!":LANGUE==="eo"?"Ĉio falis!":'Tout est tombé !'), (LANGUE==="en"?"Final score: ":LANGUE==="es"?"Puntuación final: ":LANGUE==="eo"?"Fina poentaro: ":'Score final : ') + fmtScore(etat.score)
        + (meilleur ? (LANGUE==="en"?", your best!":LANGUE==="es"?", ¡tu mejor!":LANGUE==="eo"?", via plej bona!":', ton meilleur !') : (LANGUE==="en"?" (best: ":LANGUE==="es"?" (mejor: ":LANGUE==="eo"?" (plej bona: ":' (meilleur : ') + fmtScore(Progression.score('niveaux')) + ')')
        + ' · ' + t + (LANGUE==="en"?" tickets":LANGUE==="es"?" tickets":LANGUE==="eo"?" biletoj":' tickets'), 0);
      finir();
    });
  }
}
/* Les annonces d'une victoire, l'une après l'autre : [titre, texte, effet] */
function annoncer(L, suite) {
  const [t, x, f] = L[0];
  if (f) f();
  message(t, x, 2800);
  programmerSuite(() => (L.length > 1 ? annoncer(L.slice(1), suite) : suite()), 3000);
}
function finDefi() {
  const jour = etat.defi.jour, neuf = !Progression.defi(jour), lotsAvant = Progression.lots();
  etat.score += etat.ballesRestantes * CONFIG.PTS_BALLE_RESTANTE;
  const record = Progression.enregistrerDefi(jour, etat.score), serie = Progression.serie(), lots = Progression.lots();
  etat.phase = 'fin';
  majHUD();
  Retours.victoire();
  acclamer(record ? 2 : 1);
  if (lots > lotsAvant) peluches.montrer(lots, true);
  message((LANGUE==="en"?"Challenge complete!":LANGUE==="es"?"¡Reto superado!":LANGUE==="eo"?"Defio plenumita!":'Défi relevé !'), fmtScore(etat.score) + (LANGUE==="en"?" points":LANGUE==="es"?" puntos":LANGUE==="eo"?" poentoj":' points')
    + (record ? (neuf ? '' : (LANGUE==="en"?", today’s best!":LANGUE==="es"?", ¡récord del día!":LANGUE==="eo"?", rekordo de la tago!":', record du jour !')) : (LANGUE==="en"?" · today’s best: ":LANGUE==="es"?" · récord del día: ":LANGUE==="eo"?" · rekordo de la tago: ":' · record du jour : ') + fmtScore(Progression.defi(jour)))
    + (neuf ? (LANGUE==="en"?" · 1 ticket earned":LANGUE==="es"?" · 1 ticket ganado":LANGUE==="eo"?" · 1 bileto gajnita":' · 1 ticket gagné') : '') + (serie > 1 ? ' · ' + serie + (LANGUE==="en"?" days in a row":LANGUE==="es"?" días seguidos":LANGUE==="eo"?" tagojn sinsekve":' jours de suite') : '')
    + (lots > lotsAvant ? (LANGUE==="en"?" · You win ":LANGUE==="es"?" · Ganas ":LANGUE==="eo"?" · Vi gajnas ":' · Tu gagnes ') + LOTS[lots - 1].nom + '.' : ''), 0);
  finir();
}

/* Le public, c'est la salle et les peluches : 0 bronze, 1 argent, 2 or ou record */
function acclamer(force) {
  decor.feter(1.6 + force);
  effets.confettis([50, 110, 220][force]);
  peluches.sauter([0.5, 0.8, 1.2][force]);
  Retours.public(force > 1 ? 'explose' : 'bravo', 0.5 + force * 0.25);
}
/* Un titre au hasard, jamais deux fois le même de suite */
const TITRES = {
  or: [(LANGUE==="en"?"What an arm!":LANGUE==="es"?"¡Menudo brazo!":LANGUE==="eo"?"Kia brako!":'Quel bras !'), (LANGUE==="en"?"A work of art!":LANGUE==="es"?"¡Puro arte!":LANGUE==="eo"?"Vera arto!":'Du grand art !'), (LANGUE==="en"?"The boss is ruined!":LANGUE==="es"?"¡El jefe está arruinado!":LANGUE==="eo"?"La mastro bankrotis!":'Le patron est ruiné !'), (LANGUE==="en"?"Masterstroke!":LANGUE==="es"?"¡Golpe maestro!":LANGUE==="eo"?"Majstra ĵeto!":'Coup de maître !')],
  argent: [(LANGUE==="en"?"Good aim!":LANGUE==="es"?"¡Buena puntería!":LANGUE==="eo"?"Bone celite!":'Bien visé !'), (LANGUE==="en"?"Cleared!":LANGUE==="es"?"¡Limpio!":LANGUE==="eo"?"Purigite!":'Nettoyé !'), (LANGUE==="en"?"Nice shot!":LANGUE==="es"?"¡Buen tiro!":LANGUE==="eo"?"Bela ĵeto!":'Joli coup !')],
  bronze: [(LANGUE==="en"?"Not one left!":LANGUE==="es"?"¡No queda ni una!":LANGUE==="eo"?"Nenio restas!":'Tout y est passé !'), (LANGUE==="en"?"Down they go!":LANGUE==="es"?"¡Todas abajo!":LANGUE==="eo"?"Ili falas!":'Ça tombe !'), (LANGUE==="en"?"Cleared!":LANGUE==="es"?"¡Limpio!":LANGUE==="eo"?"Purigite!":'Nettoyé !')],
  rate: [(LANGUE==="en"?"Missed…":LANGUE==="es"?"Fallo…":LANGUE==="eo"?"Maltrafe…":'Raté…'), (LANGUE==="en"?"So close…":LANGUE==="es"?"Casi…":LANGUE==="eo"?"Preskaŭ…":'Presque…'), (LANGUE==="en"?"One more try!":LANGUE==="es"?"¡Otra vez!":LANGUE==="eo"?"Ankoraŭ provu!":'Encore une !')],
};
const dernierTitre = {};
function tirer(genre) {
  const L = TITRES[genre].filter(t => t !== dernierTitre[genre]);
  return (dernierTitre[genre] = L[Math.floor(Math.random() * L.length)]);
}

/* ---------- Ralenti de la dernière canette ----------
   Quand tout ce qui restait debout est en train de tomber, on ralentit
   jusqu'à ce que ce soit couché. */
function surveillerRalenti() {
  if (etat.foire || etat.phase !== 'jeu' || etat.ralenti || !etat.ballesLancees) return;
  const reste = etat.canettes.filter(c => !c.tombee && !aEpargner(c));
  if (!reste.length || !reste.every(enChute)) return;
  etat.ralenti = true;
  Temps.ralentir(1.5);
  Retours.souffleCoupe();
}
function enChute(c) {
  const up = BABYLON.Vector3.TransformNormal(HAUT, c.mesh.getWorldMatrix()).normalize();
  return up.y < 0.86 || c.mesh.position.y < c.refY - 0.05 || c.allume;
}

/* Fin du parcours ou de la foire : à l'écran, la plaque reprend l'annonce.
   Au casque, c'est le tableau et la touche du pupitre. */
function finir() {
  if (etat.enXR) return;
  const titre = document.getElementById('msgGrand').textContent, texte = document.getElementById('msgPetit').textContent;
  setTimeout(() => {
    if (etat.phase !== 'fin' || ecran.ouvert || etat.enXR) return;
    effacerMessage();
    ecran.info({ titre, texte, boutons: [
      { t: (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":'Rejouer'), f: () => { ecran.fermer(); rejouer(); } },
      { t: (LANGUE==="en"?"Choose a level":LANGUE==="es"?"Elegir un nivel":LANGUE==="eo"?"Elekti nivelon":'Choisir un niveau'), f: () => ecran.aller('niveaux') },
      { t: (LANGUE==="en"?"Back to home":LANGUE==="es"?"Volver al inicio":LANGUE==="eo"?"Reen al la hejmpaĝo":'Retour à l’accueil'), f: accueillir }] });
  }, 900);
}

function nouvellePartie() {
  etat.score = 0;
  chargerNiveau(Progression.prochain());
}
/* « Rejouer » reprend ce qu'on vient de finir : la foire ou le parcours */
function rejouer() {
  if (etat.foire) lancerFoire();
  else if (etat.defi) lancerDefi();
  else nouvellePartie();
}

/* ---------- Interface ---------- */
const elNiveau = document.getElementById('nomNiveau');
const elBalles = document.getElementById('balles');
const elCanettes = document.getElementById('canettes');
const elScore = document.getElementById('valScore');
const elVent = document.getElementById('vent');
const elVentFleches = document.getElementById('ventFleches');
const elObjectif = document.getElementById('objectif');
/* Ce qu'il reste à viser : { k, v }, ou null s'il n'y a rien à dire */
function objectifCourant() {
  if (etat.foire) {
    const r = Progression.score('foire');
    return r ? { k: (LANGUE==="en"?"Record":LANGUE==="es"?"Récord":LANGUE==="eo"?"Rekordo":'Record'), v: fmtScore(r) } : null;
  }
  if (etat.defi) {
    const r = Progression.defi(etat.defi.jour);
    return r ? { k: (LANGUE==="en"?"Record":LANGUE==="es"?"Récord":LANGUE==="eo"?"Rekordo":'Record'), v: fmtScore(r) } : null;
  }
  const o = Progression.objectif(cfgCourante());
  return o ? { k: (LANGUE==="en"?"Goal":LANGUE==="es"?"Objetivo":LANGUE==="eo"?"Celo":'Objectif'), v: o.nom + (LANGUE==="en"?" in ":LANGUE==="es"?" en ":LANGUE==="eo"?" per ":' en ') + o.balles + (o.balles > 1 ? (LANGUE==="en"?" balls":LANGUE==="es"?" bolas":LANGUE==="eo"?" pilkoj":' balles') : (LANGUE==="en"?" ball":LANGUE==="es"?" bola":LANGUE==="eo"?" pilko":' balle')) }
    : { k: (LANGUE==="en"?"Medal":LANGUE==="es"?"Medalla":LANGUE==="eo"?"Medalo":'Médaille'), v: { en: 'gold', es: 'oro', eo: 'oro' }[window.LANGUE] || 'or' };
}
/* Canettes à faire tomber : celle à épargner n'en est pas */
const nbCibles = () => etat.canettes.filter(c => !aEpargner(c)).length;
/* Nom de la prochaine balle, seulement dans les niveaux qui en ont de spéciales */
const nomBalle = () => (Array.isArray(cfgCourante().balles) && etat.file.length
  ? CONFIG.BALLES[balleSuivante()].nom : '');
function majHUD() {
  elNiveau.textContent = titreCourant();
  if (etat.foire) {
    elBalles.textContent = (LANGUE==="en"?"unlimited":LANGUE==="es"?"sin límite":LANGUE==="eo"?"senlime":'à volonté');
    elCanettes.textContent = etat.canettesTombees;
  } else {
    // Les balles restantes dans leur ordre de jeu, puis celles déjà lancées
    elBalles.innerHTML = etat.file.map(t =>
      '<span style="color:' + CONFIG.BALLES[t].hud + '">●</span>').join('')
      + '<span class="off">●</span>'.repeat(etat.ballesLancees);
    elCanettes.textContent = etat.canettesTombees + '/' + nbCibles();
  }
  elScore.textContent = fmtScore(etat.score);
  const o = objectifCourant();
  elObjectif.textContent = [nomBalle() && (LANGUE==="en"?"Ball: ":LANGUE==="es"?"Bola: ":LANGUE==="eo"?"Pilko: ":'Balle : ') + nomBalle().toLowerCase(), o && o.k + ' : ' + o.v]
    .filter(Boolean).join(' · ');
  elObjectif.hidden = !elObjectif.textContent;
  majUIXR();
}
let msgTimer = null;
function message(grand, petit, duree) {
  const el = document.getElementById('msg');
  document.getElementById('msgGrand').textContent = grand;
  document.getElementById('msgPetit').textContent = petit;
  el.classList.add('on');
  uiXR.setMessage(grand, petit);
  if (msgTimer) clearTimeout(msgTimer);
  if (duree) msgTimer = setTimeout(() => {
    el.classList.remove('on');
    uiXR.setMessage('');
  }, duree);
}

function effacerMessage() {
  clearTimeout(msgTimer);
  document.getElementById('msg').classList.remove('on');
  uiXR.setMessage('');
}

/* ---------- Lancer à l'écran ----------
   Une mire reste sur le stand. Au doigt, on la déplace en glissant ou en
   touchant un endroit ; à la souris, elle suit le pointeur. Un balayage vers le
   haut lance dessus : sa force donne la hauteur, sa direction le côté. Même
   geste que les Fléchettes. */
const viseur = document.getElementById('viseur');
const jaugeFill = document.getElementById('jaugeFill');
const elConseil = document.getElementById('conseil');
const G = CONFIG.GESTE;
const geste = { id: null, L: [], L0: null, doigt: matchMedia('(pointer: coarse)').matches };
const mire = { x: 0, y: STAND_H + 0.2 };
const borner = (v, a, b) => Math.max(a, Math.min(b, v));
let rearmTimer = null;

/* Réarme la balle du joueur dans le mode courant : à l'écran celle qui suit la
   caméra, en casque celle qui repose sur le socle. Les deux modes passent par
   ici (chargement de niveau, balle bonus des dorées) : sans ça, le socle XR
   resterait vide dès qu'on a vidé le compteur de balles. */
function afficherBalleMain(visible) {
  if (!balleMain) return;
  habillerBalle(balleMain, balleSuivante());
  balleMain.setEnabled(visible && !etat.enXR && etat.phase === 'jeu' && etat.ballesRestantes > 0);
  if (visible && etat.enXR && !balleXR) reposerBalleXR();
}

function programmerRearmBalleMain() {
  if (rearmTimer) clearTimeout(rearmTimer);
  rearmTimer = setTimeout(() => {
    rearmTimer = null;
    afficherBalleMain(true);
  }, etat.foire ? CONFIG.FOIRE_REARM : 700);
}

const balleMain = creerBalleMesh();
balleMain.parent = camera;
/* La balle se tient au bas de l'écran : au milieu sur un téléphone, à droite
   sur un grand écran. */
function placerBalleMain() {
  const h = Math.tan(camera.fov / 2) * 0.55, portrait = innerWidth < innerHeight;
  balleMain.position.set(portrait ? 0 : 0.13, -h * (portrait ? 0.52 : 0.68), 0.55);
}
placerBalleMain();

/* Point du stand sous un point de l'écran, dans le plan des canettes */
function surStand(x, y) {
  const r = scene.createPickingRay(x, y, BABYLON.Matrix.IdentityReadOnly, camera), t = (stand.position.z - r.origin.z) / r.direction.z;
  return { x: r.origin.x + r.direction.x * t, y: r.origin.y + r.direction.y * t };
}
function poserMire(p) {
  mire.x = borner(p.x, -0.85, 0.85);
  mire.y = borner(p.y, STAND_H - 0.1, STAND_H + 1);
}
function reculerMire() { if (geste.doigt) poserMire({ x: 0, y: STAND_H + 0.2 }); }
/* La mire suit le doigt de façon relative : on vise le pouce en bas, sans
   cacher les canettes. */
function mireGlissee(q) {
  const k = 2 * Math.tan(camera.fov / 2) * -stand.position.z / innerHeight, m = geste.m0;
  return { x: m.x - (q.x - geste.L0.x) * k, y: m.y - (q.y - geste.L0.y) * k };
}
const vueFenetre = new BABYLON.Viewport(0, 0, 1, 1);
function placerViseur() {
  const l = innerWidth, h = innerHeight;
  const p = BABYLON.Vector3.Project(new BABYLON.Vector3(mire.x, mire.y, stand.position.z), BABYLON.Matrix.IdentityReadOnly, scene.getTransformMatrix(), vueFenetre.toGlobal(l, h));
  viseur.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`;
  viseur.classList.toggle('pret', balleMain.isEnabled());
}

/* L'élan le plus vif des derniers instants, et l'endroit d'où il est parti */
const allure = (a, b) => Math.hypot(b.x - a.x, b.y - a.y) / Math.max(8, b.t - a.t) * 1000;
function balayage(L, fin) {
  let m = null;
  for (let j = L.length - 1; j > 0 && fin - L[j].t < 210; j--) {
    let i = j - 1;
    while (i > 0 && L[j].t - L[i].t < 28) i--;
    const v = allure(L[i], L[j]);
    if (L[i].y > L[j].y && (!m || v > m.v)) m = { v, i, j };
  }
  if (!m || m.v < G.MIN) return null;
  let k = m.j;
  const lent = Math.max(200, m.v * 0.35);
  while (k > 0 && L[k - 1].y >= L[k].y && allure(L[k - 1], L[k]) > lent) k--;
  return { v: m.v, a: Math.atan2(L[m.j].x - L[m.i].x, L[m.i].y - L[m.j].y), de: L[k] };
}

/* Vitesse qui mène la balle de `o` au point visé, à l'allure donnée */
function vitesseVers(o, cible, S) {
  const g = 9.81, e = cible.subtract(o), d = Math.hypot(e.x, e.z), a = g * d * d / (2 * S * S);
  const t = (d - Math.sqrt(Math.max(0, d * d - 4 * a * (a + e.y)))) / (2 * a), c = S / Math.sqrt(1 + t * t);
  return new BABYLON.Vector3(e.x / d * c, t * c, e.z / d * c);
}
function lancerEcran(g) {
  const bon = geste.doigt ? G.BON : G.BON_SOURIS;
  const cote = Math.sign(g.a) * Math.max(0, Math.abs(g.a) - G.MOU);
  const o = balleMain.getAbsolutePosition().clone();
  // la droite de l'écran est du côté des x négatifs
  const cible = new BABYLON.Vector3(mire.x - Math.tan(cote) * G.COTE, mire.y, stand.position.z);
  const v = vitesseVers(o, cible, G.VITESSE).normalize().scaleInPlace(borner(G.VITESSE * Math.pow(g.v / bon, G.FORCE), G.VMIN, G.VMAX));
  const type = balleSuivante();
  consommerBalle();
  lancerBalle(o, v, type);
  majHUD();
  afficherBalleMain(false);
  programmerRearmBalleMain();
  const f = g.v / bon;
  jaugeFill.style.width = borner(50 + 36 * Math.log2(f), 4, 100).toFixed(0) + '%';
  elConseil.textContent = Math.abs(cote) > 0.24 ? (LANGUE==="en"?"Swipe straighter":LANGUE==="es"?"Barre más recto":LANGUE==="eo"?"Glitu pli rekte":'Balaie plus droit') : f > 1.5 ? (LANGUE==="en"?"A little too hard":LANGUE==="es"?"Un poco demasiado fuerte":LANGUE==="eo"?"Iom tro forte":'Un peu trop fort') : f < 0.68 ? (LANGUE==="en"?"A little too soft":LANGUE==="es"?"Un poco demasiado suave":LANGUE==="eo"?"Iom tro milde":'Un peu trop doux') : '';
}

const peutLancer = () => !etat.enXR && etat.phase === 'jeu' && etat.ballesRestantes > 0 && balleMain.isEnabled();
function annulerGeste() { geste.id = null; }
canvas.addEventListener('pointerdown', e => {
  if (etat.enXR || geste.id != null || etat.phase !== 'jeu') return;
  Retours.reveiller();
  geste.doigt = e.pointerType !== 'mouse';
  if (!geste.doigt) poserMire(surStand(e.clientX, e.clientY));
  geste.id = e.pointerId;
  geste.L0 = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  geste.m0 = { x: mire.x, y: mire.y };
  geste.L = [geste.L0];
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
});
canvas.addEventListener('pointermove', e => {
  if (geste.id == null) {
    if (e.pointerType === 'mouse' && !etat.enXR) { geste.doigt = false; poserMire(surStand(e.clientX, e.clientY)); }
    return;
  }
  if (e.pointerId !== geste.id) return;
  const q = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  geste.L.push(q);
  if (geste.L.length > 90) geste.L.shift();
  // pendant l'élan, la mire reste où il a commencé
  if (geste.doigt) { const g = balayage(geste.L, e.timeStamp); poserMire(mireGlissee(g ? g.de : q)); }
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => {
  if (e.pointerId !== geste.id) return;
  geste.id = null;
  if (n !== 'pointerup' || etat.enXR || etat.phase !== 'jeu') return;
  const g = balayage(geste.L, e.timeStamp), z = geste.L[geste.L.length - 1];
  if (!g || Math.abs(g.a) > 1.1) {   // pas un lancer : on a visé
    if (geste.doigt) poserMire(Math.hypot(z.x - geste.L0.x, z.y - geste.L0.y) < 10 ? surStand(z.x, z.y) : mireGlissee(z));
    elConseil.textContent = (LANGUE==="en"?"Swipe up to throw.":LANGUE==="es"?"Barre hacia arriba para lanzar.":LANGUE==="eo"?"Glitu supren por ĵeti.":'Balaie vers le haut pour lancer.');
    return;
  }
  if (geste.doigt) poserMire(mireGlissee(g.de));
  if (peutLancer()) lancerEcran(g);
});

const AIDE_PLAT = geste.doigt
  ? (LANGUE==="en"?"Drag to aim, swipe up to throw.":LANGUE==="es"?"Desliza para apuntar, barre hacia arriba para lanzar.":LANGUE==="eo"?"Ŝovu por celi, glitu supren por ĵeti.":'Glisse pour viser, balaie vers le haut pour lancer.')
  : (LANGUE==="en"?"Aim with the mouse, hold the button and flick up to throw.":LANGUE==="es"?"Apunta con el ratón, mantén el clic y barre hacia arriba para lanzar.":LANGUE==="eo"?"Celu per la muso, tenu la butonon kaj glitu supren por ĵeti.":'Vise à la souris, clique et balaie vers le haut pour lancer.');
elConseil.textContent = AIDE_PLAT;

/* ---------- WebXR : VR et AR (passthrough), lancer au geste de la main ---------- */
let xr = null;
const pedestal = new BABYLON.TransformNode('pedestal', scene);
let balleXR = null;
let mainQuiTient = null;
const historique = [];

/* Lancer au geste en casque (ticket 0043).
   Sans poids dans la main, on lance mollement et on lâche la gâchette quand
   le bras ralentit déjà : une moyenne sur la fin du geste sous-estime nettement
   la vitesse. On garde donc la vitesse de POINTE de la main sur la fin du geste,
   lissée sur quelques images, puis on l'amplifie comme le font les jeux VR. */
const LANCER_XR = {
  FENETRE: 160,    // ms avant le lâcher où chercher la pointe
  LISSAGE: 40,     // ms sur lesquels chaque vitesse est mesurée (anti-tremblement)
  GAIN: 1.25,      // amplification du geste (1.7 jugé beaucoup trop fort à l'essai, 1.15 sur une moyenne trop faible)
  MAX: 10,         // m/s, plafond : un lancer appuyé reste crédible
  MIN: 1.2,        // m/s mesurés sous lesquels la balle est reposée (simple clic)
};

/* Vitesse de pointe de la main sur la fin du geste, ou null si trop peu de mesures */
function vitesseDePointe() {
  if (historique.length < 2) return null;
  const tFin = historique[historique.length - 1].t;
  let meilleure = null;
  let j = 0;
  for (let i = 0; i < historique.length; i++) {
    const b = historique[i];
    if (tFin - b.t > LANCER_XR.FENETRE) continue;
    // Échantillon le plus récent au moins LISSAGE ms avant b
    while (j < i && b.t - historique[j + 1].t >= LANCER_XR.LISSAGE) j++;
    const a = historique[j];
    // Intervalle trop court (début de saisie) : une seule image, trop bruitée
    if (b.t - a.t < LANCER_XR.LISSAGE / 2) continue;
    const dt = (b.t - a.t) / 1000;
    const v = b.p.subtract(a.p).scale(1 / dt);
    if (!meilleure || v.lengthSquared() > meilleure.lengthSquared()) meilleure = v;
  }
  return meilleure;
}

function creerPedestal() {
  const colonne = BABYLON.MeshBuilder.CreateCylinder('colonne', { height: 0.9, diameterTop: 0.05, diameterBottom: 0.09, tessellation: 16 }, scene);
  colonne.material = matBoisClair;
  colonne.parent = pedestal;
  colonne.position.y = 0.45;
  const coupe = BABYLON.MeshBuilder.CreateCylinder('coupe', { height: 0.03, diameter: 0.15 }, scene);
  coupe.material = matBois;
  coupe.parent = pedestal;
  coupe.position.y = 0.915;
  pedestal.position.set(0.32, 0, -0.45);
  pedestal.setEnabled(false);
}
creerPedestal();

/* Le comptoir du poste de lancer : c'est lui qui porte l'interface en casque.
   Même bois et même toile rayée que le stand, pour qu'il appartienne à la fête
   foraine et pas au navigateur. Il occupe le côté opposé au socle à balles, on
   ne le traverse donc pas en lançant. Comme le socle, il n'existe qu'en casque
   (l'écran, lui, a son DOM).

   C'est LE meuble de référence de l'interface : le tableau, le pupitre et le
   menu lui sont parentés et se placent dans SON repère (voir plus bas). Le
   comptoir est donc la seule pièce posée en coordonnées monde, et c'est lui
   qui porte le lacet vers le joueur. Déplacer le poste de lancer se fait ici,
   en un seul endroit, sans avoir à réorienter chaque pièce.

   Il se tient franchement sur la droite du joueur (qui regarde vers -Z, donc
   sa droite est en -X : Babylon est main gauche). Ce qui dégage la vue, c'est
   l'ANGLE du poste, pas son éloignement : à 50° de l'axe, le bord du tableau
   le plus intérieur se tient à 30° du regard, quand le stand n'occupe que
   ±16° du champ à 2,4 m. Il en tenait 19° avant, soit presque rien.
   L'éloigner en plus ne dégagerait rien de plus et mettrait le pupitre hors
   de portée de bras, en agrandissant le tableau (échelle de lisibilité) juste
   pour le rendre à nouveau encombrant. Le poste reste donc à 0,62 m, à peine
   plus loin qu'avant, mais bien plus de côté. */
const P_COMPTOIR = new BABYLON.Vector3(-0.47, 0, -0.40);
/* Lacet qui tourne le comptoir vers le joueur resté à l'origine : tout le
   poste lui fait face en bloc, comme un vrai comptoir de fête foraine tourné
   vers son client. */
const YAW_COMPTOIR = Math.atan2(-P_COMPTOIR.x, -P_COMPTOIR.z);
const comptoir = new BABYLON.TransformNode('comptoir', scene);
function creerComptoir() {
  /* Assez large pour porter le pupitre ET les deux montants du tableau, qui
     retombent à ~0,25 m de part et d'autre de son axe. La profondeur laisse
     le pupitre devant (jusqu'à z = +0,14) et les montants derrière (z =
     -0,14) sans qu'aucun ne déborde du plateau, qui va jusqu'à ±0,18. */
  const dessus = BABYLON.MeshBuilder.CreateBox('comptoirDessus',
    { width: 0.88, height: 0.05, depth: 0.36 }, scene);
  dessus.material = matBoisClair;
  dessus.parent = comptoir;
  dessus.position.y = 0.925;
  shadow.addShadowCaster(dessus);

  const facade = BABYLON.MeshBuilder.CreateBox('comptoirFacade',
    { width: 0.88, height: 0.90, depth: 0.02 }, scene);
  facade.material = matRayures;
  facade.parent = comptoir;
  facade.position.set(0, 0.45, 0.18);

  for (const sx of [-1, 1]) {
    const pied = BABYLON.MeshBuilder.CreateBox('comptoirPied',
      { width: 0.05, height: 0.90, depth: 0.05 }, scene);
    pied.material = matBois;
    pied.parent = comptoir;
    pied.position.set(sx * 0.40, 0.45, -0.15);
  }
  comptoir.position.copyFrom(P_COMPTOIR);
  comptoir.rotation.y = YAW_COMPTOIR;
  comptoir.setEnabled(false);
}
creerComptoir();

function retirerBalleXR() {
  mainQuiTient = null;
  if (balleXR) balleXR.dispose();
  balleXR = null;
}

function reposerBalleXR() {
  if (etat.ballesRestantes <= 0 || !etat.enXR) return;
  // Balle déjà en main : on ne la lui arrache pas pour la remettre sur le socle
  if (mainQuiTient) return;
  if (balleXR) balleXR.dispose();
  const type = balleSuivante();
  balleXR = creerBalleMesh(type);
  balleXR.position.set(pedestal.position.x, 0.93 + CONFIG.BALLES[type].r, pedestal.position.z);
  mainQuiTient = null;
}

/* ---------- Interface immersive ----------
   Le HUD HTML n'existe pas en AR/VR : mobilier 3D partagé (voir
   shared/ludaro-xrui.js), mêmes libellés et mêmes gestes que dans les autres
   jeux Ludaro. Tout est monté sur le comptoir du poste de lancer, qui est fixe
   à l'origine quel que soit le niveau.

   LE STAND NE PORTE RIEN. Il recule jusqu'à `-cfg.dist` selon le niveau :
   c'est le seul jeu Ludaro dont le décor de jeu s'éloigne. Un tableau posé sur
   son fronton serait à 6 m au dernier niveau, donc six fois trop petit pour se
   lire. Tout ce qui se lit ou se touche reste donc au comptoir, à portée
   constante, et le fronton garde son enseigne, qui est du décor.

   TOUT EST PARENTÉ AU COMPTOIR, et posé dans son repère : x = 0 est son axe,
   z > 0 le côté du joueur, et chaque pièce garde un lacet nul puisque c'est le
   meuble entier qui est tourné vers lui. Poser le tableau en coordonnées monde
   avec son propre lacet, comme c'était fait, faisait partir ses deux montants
   en biais : l'un d'eux retombait 14 cm derrière le plateau et descendait dans
   le vide. Dans le repère du comptoir, les montants restent alignés sur le
   meuble, donc sur le plateau, quoi qu'on change ensuite.

   Le tableau se tient derrière (z < 0), le pupitre devant sous les mains, le
   menu au-dessus : on lit au fond, on appuie devant. Sa hauteur est celle qui
   le pose au plus bas sans enterrer le cadre dans le plateau : il faut laisser
   passer la demi-hauteur du cadre mise à l'échelle, plus des montants assez
   longs pour se voir (12,6 cm ici). Son sommet passe ainsi de 1,565 m à
   1,444 m : une quinzaine de centimètres sous la ligne des yeux, au lieu des
   trois centimètres qui le mettaient en plein dans l'axe du regard. */
const TETE = new BABYLON.Vector3(0, 1.6, 0);
const P_TABLEAU = new BABYLON.Vector3(0, 1.26, -0.13);
const P_MENU = new BABYLON.Vector3(0, 1.32, -0.06);

/* Distance réelle entre le joueur et une pièce posée dans le repère du
   comptoir : c'est elle qui commande l'échelle de lisibilité, et elle ne se
   lit pas sur les coordonnées locales. */
comptoir.computeWorldMatrix(true);
function distTete(pLocal) {
  return BABYLON.Vector3.Distance(
    BABYLON.Vector3.TransformCoordinates(pLocal, comptoir.getWorldMatrix()), TETE);
}

const uiXR = LudaroXRUI.creer(scene, {
  couleursExactes: true,
  parent: comptoir,
  tableau: {
    position: P_TABLEAU,
    echelle: LudaroXRUI.echellePour(distTete(P_TABLEAU)),
    poseSur: 0.95,   // les montants descendent sur le dessus du comptoir
  },
  pupitre: { position: new BABYLON.Vector3(0, 0.95, 0.06) },
  menu: { position: P_MENU, echelle: LudaroXRUI.echellePour(distTete(P_MENU)) },
  onAction: rejouer,
  onMenu: () => casque && casque.ouvrir(),
  onSon: basculerSon,
});
for (const m of uiXR.meshes) glow.addExcludedMesh(m);

function majUIXR() {
  const cfg = cfgCourante();
  uiXR.setTitre(titreCourant());

  const lignes = [];
  if (etat.foire) {
    lignes.push({ k: (LANGUE==="en"?"Cans":LANGUE==="es"?"Latas":LANGUE==="eo"?"Skatoloj":'Canettes'), v: etat.canettesTombees });
  } else {
    /* balles bonus des dorées : la jauge s'allonge plutôt que de déborder */
    lignes.push({ k: (LANGUE==="en"?"Balls":LANGUE==="es"?"Bolas":LANGUE==="eo"?"Pilkoj":'Balles'), pips: { n: etat.ballesRestantes + etat.ballesLancees, on: etat.ballesRestantes } });
    if (nomBalle()) lignes.push({ k: (LANGUE==="en"?"Ball":LANGUE==="es"?"Bola":LANGUE==="eo"?"Pilko":'Balle'), v: nomBalle() });
    lignes.push({ k: (LANGUE==="en"?"Cans":LANGUE==="es"?"Latas":LANGUE==="eo"?"Skatoloj":'Canettes'), v: etat.canettesTombees + '/' + nbCibles() });
  }
  lignes.push({ k: (LANGUE==="en"?"Score":LANGUE==="es"?"Puntuación":LANGUE==="eo"?"Poentaro":'Score'), v: fmtScore(etat.score) });
  const objectif = objectifCourant();
  if (objectif) lignes.push(objectif);
  if (etat.phase === 'jeu' && chronoTexte) lignes.push({ k: (LANGUE==="en"?"Timer":LANGUE==="es"?"Crono":LANGUE==="eo"?"Tempo":'Chrono'), v: chronoTexte });
  if (cfg.vent && etat.phase === 'jeu') {
    const cran = (cfg.ventForce || 1.8) / 3;
    const n = Math.min(3, Math.max(1, Math.ceil(Math.abs(etat.vent) / cran)));
    lignes.push({ k: (LANGUE==="en"?"Wind":LANGUE==="es"?"Viento":LANGUE==="eo"?"Vento":'Vent'), v: (etat.vent < 0 ? '→' : '←').repeat(n) });
  }
  uiXR.setHUD(lignes);

  /* « Rejouer » repart du début : il ne s'active qu'une fois la partie
     finie, sinon un appui malheureux effacerait la manche en cours. */
  uiXR.setAction(etat.phase === 'fin'
    ? { label: (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":'Rejouer'), kind: 'next' }
    : { label: (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":'Rejouer'), kind: 'wait' });
  uiXR.setSon(etat.sonActif);
}

/* Les lignes communes aux deux menus (écran et casque) : la foire, puis les
   niveaux avec leur médaille et leur temps. */
function itemsMenu() {
  const recordFoire = Progression.score('foire'), jour = Progression.defi(jourDe(new Date()));
  const L = [
    { label: (LANGUE==="en"?"Daily challenge":LANGUE==="es"?"Reto del día":LANGUE==="eo"?"Defio de la tago":'Défi du jour'), temps: jour ? fmtScore(jour) : '', accent: !!etat.defi, action: lancerDefi },
    { label: (LANGUE==="en"?"Funfair":LANGUE==="es"?"Feria":LANGUE==="eo"?"Foiro":'Fête foraine'), temps: recordFoire ? fmtScore(recordFoire) : '', accent: !!etat.foire, action: lancerFoire },
  ];
  NIVEAUX.forEach((cfg, i) => {
    if (i % PAR_ALLEE === 0) {
      const a = ALLEES[alleeDe(i)], manque = a.seuil - Progression.medailles();
      L.push({ titre: a.nom, temps: manque > 0 ? manque + (manque > 1 ? (LANGUE==="en"?" medals to go":LANGUE==="es"?" medallas más":LANGUE==="eo"?" medaloj mankas":' médailles manquent') : (LANGUE==="en"?" medal to go":LANGUE==="es"?" medalla más":LANGUE==="eo"?" medalo mankas":' médaille manque')) : '' });
    }
    const m = Progression.medaille(cfg, Progression.balles(cfg.id));
    const t = Progression.temps(cfg.id);
    const ouvert = Progression.ouvert(i);
    L.push({
      label: (i + 1) + '. ' + cfg.nom,
      temps: ouvert ? [m && m.nom, t != null && fmtTemps(t)].filter(Boolean).join(' · ') : (LANGUE==="en"?"closed":LANGUE==="es"?"cerrado":LANGUE==="eo"?"fermita":'fermé'),
      couleurTemps: m ? m.couleur : null,
      accent: !etat.foire && !etat.defi && i === etat.niveau,
      ferme: !ouvert,
      action: () => {
        if (!ouvert) return;
        etat.score = 0;
        chargerNiveau(i);
      },
    });
  });
  return L;
}
function texteMedailles() {
  const m = Progression.medailles();
  return m + (m > 1 ? (LANGUE==="en"?" medals out of ":LANGUE==="es"?" medallas de ":LANGUE==="eo"?" medaloj el ":' médailles sur ') : (LANGUE==="en"?" medals out of ":LANGUE==="es"?" medalla de ":LANGUE==="eo"?" medalo el ":' médaille sur ')) + NIVEAUX.length + '.';
}
const texteMenu = () => texteMedailles() + ' ' + texteLots();
/* « 14 tickets, 3 peluches sur 8. Encore 7 tickets pour le chien. » */
function texteLots() {
  const t = Progression.tickets(), n = Progression.lots(), suivant = LOTS[n];
  return t + (t > 1 ? (LANGUE==="en"?" tickets, ":LANGUE==="es"?" tickets, ":LANGUE==="eo"?" biletoj, ":' tickets, ') : (LANGUE==="en"?" ticket, ":LANGUE==="es"?" ticket, ":LANGUE==="eo"?" bileto, ":' ticket, ')) + n + (n > 1 ? (LANGUE==="en"?" plushes out of ":LANGUE==="es"?" peluches de ":LANGUE==="eo"?" pluaj bestoj el ":' peluches sur ') : (LANGUE==="en"?" plush out of ":LANGUE==="es"?" peluche de ":LANGUE==="eo"?" plua besto el ":' peluche sur ')) + LOTS.length + '.'
    + (suivant ? (LANGUE==="en"?" Next one in ":LANGUE==="es"?" El próximo en ":LANGUE==="eo"?" La sekva post ":' Prochaine dans ') + (suivant.tickets - t) + (suivant.tickets - t > 1 ? (LANGUE==="en"?" tickets.":LANGUE==="es"?" tickets.":LANGUE==="eo"?" biletoj.":' tickets.') : (LANGUE==="en"?" ticket.":LANGUE==="es"?" ticket.":LANGUE==="eo"?" bileto.":' ticket.')) : '');
}

/* Le menu 3D reprend les niveaux et les records du menu HTML : en casque
   on doit pouvoir changer de niveau sans retirer le casque. */
function majMenuXR() {
  uiXR.setMenu({
    titre: (LANGUE==="en"?"Levels":LANGUE==="es"?"Niveles":LANGUE==="eo"?"Niveloj":'Niveaux'),
    msg: texteMedailles(),   // une seule ligne sur le panneau du casque
    items: itemsMenu().filter(x => !x.titre),
  });
}

/* Appelé au clic : le navigateur exige un geste pour ouvrir l'AR */
async function entrerAR(depuisAccueil) {
  if (!xr) return;
  ecran.erreur('');
  Retours.reveiller();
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
    infos: () => titreCourant() + (LANGUE==="en"?". Score ":LANGUE==="es"?". Puntuación ":LANGUE==="eo"?". Poentaro ":'. Score ') + fmtScore(etat.score) + '.',
    regles: (LANGUE==="en"?"Knock down all the cans with as few balls as possible. Grab the ball on the stand with the trigger and throw it with a real arm swing. A golden can gives you a ball, a pink one explodes, a jar shatters. Leave everything red alone. The stick turns the scene.":LANGUE==="es"?"Derriba todas las latas con el menor número de bolas. Coge la bola del pedestal con el gatillo y lánzala con un gesto real del brazo. Una lata dorada te da una bola, una rosa explota, un tarro se rompe. Todo lo rojo se respeta. El stick gira la escena.":LANGUE==="eo"?"Faligu ĉiujn skatolojn per kiel eble plej malmultaj pilkoj. Prenu la pilkon sur la soklo per la ellasilo kaj ĵetu ĝin per vera braka gesto. Ora skatolo donas pilkon, rozkolora eksplodas, bokalo rompiĝas. Ĉio ruĝa restu netuŝita. La stango turnas la scenon.":'Fais tomber toutes les canettes avec le moins de balles possible. Attrape la balle sur le socle avec la gâchette et lance-la d’un vrai geste du bras. Une canette dorée rapporte une balle, une rose explose, un bocal se brise. Tout ce qui est rouge se garde. Le stick tourne la scène.'),
    niveaux: () => { majMenuXR(); uiXR.ouvrirMenu(); },
    recommencer, son: () => etat.sonActif, basculerSon,
  });
  for (const m of casque.meshes) glow.addExcludedMesh(m);

  /* Recentrage : la position initiale en XR dépend de la pose physique du
     casque, le stand pouvait donc apparaître n'importe où (voire derrière).
     On replace la caméra XR debout au poste de lancer, face au stand ;
     Babylon ajuste l'espace de référence en conséquence. Le poste est fixe à
     l'origine quel que soit le niveau : c'est le stand qui recule (stand.z =
     -dist), et le socle à balles comme la barre y sont ancrés. Relancé
     quelques frames après l'entrée en session et après un recentrage système
     du casque. */
  let recentrageFrames = 0;
  const YAW_CIBLE = Math.PI;   // face au stand, regard vers -Z
  function recentrerXR() {
    const cam = xr.baseExperience.camera;
    /* On ne réécrit pas l'orientation du casque : Babylon ne déplace pas la
       caméra, il convertit l'écart entre la pose suivie et celle qu'on écrit
       en décalage d'espace de référence. Imposer un lacet pur pendant que la
       tête est penchée vers le stand embarque donc l'inverse de ce tangage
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
    cam.position = new BABYLON.Vector3(0, cam.position.y, 0);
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
      eclairer(true);
      annulerGeste();
      // En AR (passthrough), le fond doit être transparent pour voir la pièce
      const session = xr.baseExperience.sessionManager.session;
      const blend = session && session.environmentBlendMode;
      etat.modeAR = blend === 'additive' || blend === 'alpha-blend';
      espaceEcoute = null;
      recentrageFrames = 10;
      if (etat.modeAR) {
        for (const m of envMeshes) m.setEnabled(false);
        scene.fogMode = BABYLON.Scene.FOGMODE_NONE;
        scene.clearColor = new BABYLON.Color4(0, 0, 0, 0);
      }
      afficherBalleMain(false);
      pedestal.setEnabled(true);
      comptoir.setEnabled(true);
      reposerBalleXR();
      ecran.fermer();
      uiXR.fermerMenu();
      uiXR.setEnabled(true);
      majMenuXR();
      majUIXR();
      uiXR.setAide((LANGUE==="en"?"Grab the ball on the stand (trigger) and throw it with your arm. Stick: turn the scene.":LANGUE==="es"?"Coge la bola del pedestal (gatillo) y lánzala con el brazo. Stick: girar la escena.":LANGUE==="eo"?"Kaptu la pilkon sur la soklo (ellasilo) kaj ĵetu ĝin per braka gesto. Stango: turni la scenon.":'Attrape la balle sur le socle (gâchette) et lance-la d’un geste du bras. Stick : tourner la scène.'));
      document.getElementById('conseil').textContent = (LANGUE==="en"?"Grab the ball on the stand (trigger) and throw it with your arm!":LANGUE==="es"?"¡Coge la bola del pedestal (gatillo) y lánzala con el brazo!":LANGUE==="eo"?"Kaptu la pilkon sur la soklo (ellasilo) kaj ĵetu ĝin per braka gesto!":'Attrape la balle sur le socle (gâchette) et lance-la d’un geste du bras !');
    } else if (s === BABYLON.WebXRState.NOT_IN_XR) {
      etat.enXR = false;
      eclairer(false);
      etat.modeAR = false;
      for (const m of envMeshes) m.setEnabled(true);
      scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
      scene.clearColor = COULEUR_FOND;
      pedestal.setEnabled(false);
      comptoir.setEnabled(false);
      uiXR.setEnabled(false);
      if (balleXR) {
        balleXR.dispose();
        balleXR = null;
      }
      if (etat.ballesRestantes > 0 && etat.phase === 'jeu') afficherBalleMain(true);
      document.getElementById('conseil').textContent = AIDE_PLAT;
      casque.ranger();
      ecran.aller(etat.phase === 'fin' ? 'accueil' : 'pause');
    }
  });

  xr.input.onControllerAddedObservable.add(ctrl => {
    ctrl.stickX = 0;
    ctrl.onMotionControllerInitObservable.add(mc => {
      ctrl.mc = mc;
      for (const id of ['xr-standard-trigger', 'xr-standard-squeeze']) {
        const comp = mc.getComponent(id);
        if (!comp) continue;
        comp.onButtonStateChangedObservable.add(() => {
          if (comp.changes.pressed) {
            if (comp.pressed) saisirBalle(ctrl);
            else relacherBalle(ctrl);
          }
        });
      }
      // Stick (ou pavé tactile) : rotation de la scène autour du joueur
      const stick = mc.getComponent('xr-standard-thumbstick') || mc.getComponent('xr-standard-touchpad');
      if (stick) {
        stick.onAxisValueChangedObservable.add(ax => { ctrl.stickX = ax.x; });
      }
    });
  });

}

function saisirBalle(ctrl) {
  if (!balleXR || mainQuiTient || casque.occupe || uiXR.menuEstOuvert() || etat.phase !== 'jeu' || etat.ballesRestantes <= 0) return;
  const grip = ctrl.grip || ctrl.pointer;
  if (!grip) return;
  if (BABYLON.Vector3.Distance(grip.absolutePosition, balleXR.absolutePosition) > 0.28) return;
  mainQuiTient = ctrl;
  historique.length = 0;
  etat.dernierLanceur = ctrl;
  Retours.saisie();
}

function relacherBalle(ctrl) {
  if (mainQuiTient !== ctrl || !balleXR) return;
  mainQuiTient = null;
  /* Le lancer vient du GESTE : la vitesse est celle mesurée sur la main.
     Main quasi immobile (simple clic) : la balle est reposée sur le socle,
     rien n'est consommé. */
  let vitesse = vitesseDePointe();
  if (!vitesse || vitesse.length() < LANCER_XR.MIN) {
    reposerBalleXR();
    Retours.repose();
    return;
  }
  vitesse.scaleInPlace(LANCER_XR.GAIN);
  if (vitesse.length() > LANCER_XR.MAX) vitesse.normalize().scaleInPlace(LANCER_XR.MAX);
  const pos = balleXR.position.clone();
  balleXR.dispose();
  balleXR = null;
  const type = balleSuivante();
  consommerBalle();
  lancerBalle(pos, vitesse, type);
  majHUD();
  // Un niveau chargé entre-temps a déjà posé sa balle : ne pas la refaire
  setTimeout(() => { if (!balleXR) reposerBalleXR(); }, etat.foire ? CONFIG.FOIRE_REARM : 900);
}

/* Seule la main qui lance vibre. À plat, la liste est vide : c'est le
   téléphone qui prend le relais. */
Retours.setManettes(() => {
  const mc = etat.enXR && etat.dernierLanceur && etat.dernierLanceur.mc;
  return mc ? [mc] : [];
});

/* ---------- Menus à l'écran (shared/ludaro-ecran.js) ---------- */
function choisirNiveau(i) { etat.score = 0; chargerNiveau(i); }
function recommencer() {
  if (etat.foire) lancerFoire();
  else if (etat.defi) lancerDefi();
  else choisirNiveau(etat.niveau);
}
function accueillir() { choisirNiveau(etat.niveau); ecran.aller('accueil'); }
function basculerSon() {
  etat.sonActif = !etat.sonActif;
  Retours.setSon(etat.sonActif);
  uiXR.setSon(etat.sonActif);
}
const ecran = LudaroEcran({
  jouer: () => choisirNiveau(etat.niveau),
  recommencer,
  quitter: () => choisirNiveau(Progression.prochain()),
  niveau: () => (etat.niveau + 1) + '. ' + NIVEAUX[etat.niveau].nom,
  niveaux: itemsMenu,
  msgNiveaux: texteMenu,
  son: () => etat.sonActif, basculerSon,
  entrerAR,
  change: p => {
    if (p) annulerGeste();
    if (p === 'accueil') {
      peluches.montrer(Progression.lots());
      const d = Progression.defi(jourDe(new Date())), suite = Progression.serie();
      document.getElementById('defiS').textContent = (d ? (LANGUE==="en"?"Your score: ":LANGUE==="es"?"Tu puntuación: ":LANGUE==="eo"?"Via poentaro: ":'Ton score : ') + fmtScore(d) : (LANGUE==="en"?"A new stall every day":LANGUE==="es"?"Una caseta nueva cada día":LANGUE==="eo"?"Nova budo ĉiutage":'Un stand neuf chaque jour')) + (suite > 1 ? '. ' + suite + (LANGUE==="en"?" days in a row":LANGUE==="es"?" días seguidos":LANGUE==="eo"?" tagojn sinsekve":' jours de suite') : '');
      document.getElementById('lots').textContent = texteLots();
      const r = Progression.score('foire');
      document.getElementById('foireS').textContent = (LANGUE==="en"?"One minute, unlimited balls":LANGUE==="es"?"Un minuto, bolas sin límite":LANGUE==="eo"?"Unu minuto, senlimaj pilkoj":'Une minute, balles à volonté') + (r ? (LANGUE==="en"?". Record ":LANGUE==="es"?". Récord ":LANGUE==="eo"?". Rekordo ":'. Record ') + fmtScore(r) : '');
    }
  },
});
document.getElementById('defi').onclick = () => { ecran.fermer(); lancerDefi(); };
document.getElementById('foire').onclick = () => { ecran.fermer(); lancerFoire(); };
let casque = null;   // menu du casque, créé avec la session
/* Un menu ouvert, à l'écran ou au casque, met la partie en pause */
function enPause() {
  return etat.enXR ? uiXR.menuEstOuvert() || !!(casque && casque.ouvert) : ecran.ouvert;
}

/* ---------- Boucle principale ---------- */
let tVerif = 0;
scene.onBeforeRenderObservable.add(() => {
  const reel = engine.getDeltaTime() / 1000;
  let dt = reel;
  if (casque) casque.image();
  decor.animer(Math.min(0.1, reel));
  peluches.image(Math.min(0.05, reel));
  const pause = enPause();
  scene.physicsEnabled = !pause;
  if (pause) {
    chronoDebut += dt * 1000;   // le chrono ne tourne pas
    if (etat.enXR) uiXR.update(dt);
    return;
  }

  Temps.image(reel);
  dt = reel * Temps.k;
  chronoDebut += (reel - dt) * 1000;   // le ralenti ne coûte rien au chrono
  traiterChocs(dt);
  surveillerRalenti();
  effets.image(Math.min(0.05, dt));
  lampe.intensity = LAMPE * (1 + 3.5 * effets.secousse * effets.secousse);
  if (!etat.enXR) {
    const k = effets.secousse * 0.012;
    camera.position.set((Math.random() - 0.5) * k, 1.6 + (Math.random() - 0.5) * k, 0);
    placerViseur();
  }

  if (etat.obstacle) {
    etat.obstacleT += dt;
    const vitesse = cfgCourante().obstacleVitesse || 1.5;
    etat.obstacle.mesh.position.x = Math.sin(etat.obstacleT * vitesse) * 0.34;
  }

  /* Mécanismes de niveau. Les supports (plateau, tourniquet, ascenseur)
     sont pilotés par leur vitesse cinématique : la physique entraîne
     alors réellement les canettes posées dessus. */
  if (etat.phase === 'jeu' || etat.phase === 'transition') {
    const cfg = cfgCourante();
    etat.animT += dt;
    if (etat.carton && etat.animT - etat.carton.t > CONFIG.CARTON_DELAI) cloreCarton();
    animerFoire(dt);
    if (etat.tableau) {
      etat.tableau.agg.body.setLinearVelocity(
        new BABYLON.Vector3(0.22 * 0.7 * Math.cos(etat.animT * 0.7), 0, 0));
    }
    if (etat.pendule) {
      const theta = Math.sin(etat.animT * 2.0) * 1.0;
      const p = etat.pendule;
      p.pivot.rotation.z = theta;
      p.boule.position.set(
        p.pivot.position.x + Math.sin(theta) * p.L,
        p.pivot.position.y - Math.cos(theta) * p.L,
        p.pivot.position.z);
    }
    if (etat.tourniquet) {
      etat.tourniquet.agg.body.setAngularVelocity(new BABYLON.Vector3(0, 0.8, 0));
    }
    if (etat.ascenseur) {
      etat.ascenseur.agg.body.setLinearVelocity(
        new BABYLON.Vector3(0, 0.16 * 0.9 * Math.sin(etat.animT * 0.9), 0));
    }
    if (cfg.vent) {
      etat.vent = Math.sin(etat.animT * 0.35) * (cfg.ventForce || 1.8);
      const force = new BABYLON.Vector3(etat.vent, 0, 0);
      for (const b of etat.ballesActives) b.agg.body.applyForce(force, b.mesh.position);
      if (etat.ventPs) {
        const d = etat.vent * 1.2;
        etat.ventPs.direction1.set(d, -0.05, 0);
        etat.ventPs.direction2.set(d, 0.05, 0);
      }
    }
  }

  majChrono();
  animerPoints(dt);

  /* Rotation de la vue au stick en AR/VR : tourner la tête ne suffit pas
     toujours (câble, fauteuil), le stick fait pivoter la scène autour
     du joueur. Babylon répercute la rotation sur l'espace de référence. */
  if (etat.enXR && xr) {
    let sx = 0;
    for (const c of xr.input.controllers) sx += c.stickX || 0;
    sx = Math.max(-1, Math.min(1, sx));
    if (Math.abs(sx) > 0.25) {
      xr.baseExperience.camera.rotationQuaternion.multiplyInPlace(
        BABYLON.Quaternion.FromEulerAngles(0, sx * 1.7 * dt, 0));
    }
  }

  if (mainQuiTient && balleXR) {
    const grip = mainQuiTient.grip || mainQuiTient.pointer;
    if (grip) {
      balleXR.position.copyFrom(grip.absolutePosition);
      historique.push({ p: grip.absolutePosition.clone(), t: performance.now() });
      if (historique.length > 20) historique.shift();
    }
  }

  tVerif += dt;
  if (tVerif > 0.25) {
    tVerif = 0;
    verifierCanettes();
    nettoyerBalles(false);
    verifierFin();
    if (cfgCourante().vent && etat.phase === 'jeu') {
      const cran = (cfgCourante().ventForce || 1.8) / 3;
      const n = Math.min(3, Math.max(1, Math.ceil(Math.abs(etat.vent) / cran)));
      elVentFleches.textContent = (etat.vent < 0 ? '→' : '←').repeat(n);
      if (etat.enXR) majUIXR();
    }
  }
  if (etat.enXR) uiXR.update(dt);
});

/* ---------- Démarrage ---------- */
(async function () {
  await initPhysique();
  await initXR();
  peluches.montrer(Progression.lots());
  nouvellePartie();
  ecran.aller('accueil');
  engine.runRenderLoop(() => scene.render());
  scene.executeWhenReady(() => window.LudaroLoader && LudaroLoader.hide());
})();
addEventListener('resize', () => {
  engine.resize();
  cadrer();
  placerBalleMain();
});
