/* ============================================================
   levels.js — Traduction des niveaux du solveur

   Les niveaux ne se saisissent plus ici : ils vivent dans niveaux.js,
   copie conforme de labyrinthe-niveaux.json (Ludaro Lab), en cellules
   de la grille 12 × 12 des schémas. Ce fichier les traduit en objets
   du moteur, en mètres, sans les trous superflus listés dans
   allegement.js et avec les corrections de retouches.js (ticket 0046). Rien n'est arrondi ni ajusté au passage : un
   écart entre le schéma et le jeu est un bug d'ici, jamais une
   retouche à faire sur les coordonnées.

   Un niveau du moteur :
     name   : nom affiché
     desc   : courte description
     start  : { x, z }  position de départ de la bille
     goal   : { x, z }  trou d'arrivée
     walls  : [ { x1, z1, x2, z2 } ]  murs, posés sur un segment d'angle
                quelconque et épais de CONFIG.MAZE_WALL_T
     holes  : [ { x, z } ]  trous pièges
     trace  : [ { x, z, vol } ]  parcours gagnant du solveur (médailles)
     speedPads (option)  : [ { x, z, w, d, ang } ]  dalles de vitesse
                (w en travers, d dans la longueur, ang en degrés)
     trampolines (option): [ { x, z, r } ]          coussins bondissants
     arrows (option)     : [ { x, z, dir, s } ]     aiguillages (dir en
                degrés : 0 = +z, 90 = +x, sens des aiguilles d'une montre)
   Le plateau va de -BOARD_SIZE / 2 à +BOARD_SIZE / 2 sur X et Z.
   ============================================================ */

/* --- Grille des schémas de référence ---------------------------------------
   Les parcours sont dessinés sur une grille de 12 × 12 cellules : colonnes
   A à L (x de 0 à 12), lignes 1 à 12 (y de 0 à 12), origine au coin
   haut-gauche. Les aides ci-dessous traduisent ces coordonnées en mètres en
   gardant l'orientation du schéma VUE PAR LE JOUEUR : la colonne A à sa
   gauche, la ligne 1 au bord le plus éloigné de lui. Le joueur se tient côté
   +Z et regarde vers -Z (en casque, voir recentrerXR ; sur mobile, la caméra
   est placée au même endroit), c'est pourquoi la colonne A tombe en +x et la
   ligne 1 en -z. Tout se déduit de CONFIG.BOARD_SIZE, jamais d'une valeur en
   dur.
   ---------------------------------------------------------------------- */
const CELL = CONFIG.BOARD_SIZE / 12;          // côté d'une cellule (m)
const gx = (col) => (6 - col) * CELL;         // colonne → x (A à gauche du joueur)
const gz = (ligne) => (ligne - 6) * CELL;     // ligne → z (ligne 1 au loin)
const gp = (col, ligne) => ({ x: gx(col), z: gz(ligne) });

/* Les angles changent de sens en chemin. Le schéma compte 0 = vers la ligne 1
   et tourne dans le sens des aiguilles d'une montre ; le jeu compte 0 = +z
   (vers le joueur), avec dx = sin(dir) et dz = cos(dir). Comme la colonne A
   tombe en +x et la ligne 1 en -z, les deux axes du schéma s'inversent, ce qui
   revient exactement à un demi-tour : dir_jeu = dir_schéma + 180. */
const dirJeu = (dirSchema) => ((dirSchema % 360) + 540) % 360;

// Un mur : son segment d'axe, en mètres. L'épaisseur est la même partout.
const mur = (c1, l1, c2, l2) =>
  ({ x1: gx(c1), z1: gz(l1), x2: gx(c2), z2: gz(l2) });

/* Un arc devient une chaîne de segments. Au pas de 6°, la corde s'écarte de
   l'arc de moins d'un dixième de millimètre aux rayons du jeu : la facette ne
   se voit pas et la bille ne la sent pas. Le schéma trace l'arc dans le sens
   des aiguilles d'une montre, de angleDebut à angleFin, 0 pointant vers la
   ligne 1. Un arc dont les deux angles sont égaux est un cercle entier. */
const PAS_ARC = 6;
function arcEnSegments(a) {
  const etendue = (((a.angleFin - a.angleDebut) % 360) + 360) % 360 || 360;
  const n = Math.max(2, Math.ceil(etendue / PAS_ARC));
  const point = (deg) => {
    const rad = (deg * Math.PI) / 180;
    // repère du schéma : 0 pointe vers les lignes décroissantes
    return { c: a.cx + a.r * Math.sin(rad), l: a.cy - a.r * Math.cos(rad) };
  };
  const murs = [];
  let p = point(a.angleDebut);
  for (let i = 1; i <= n; i++) {
    const q = point(a.angleDebut + (etendue * i) / n);
    murs.push(mur(p.c, p.l, q.c, q.l));
    p = q;
  }
  return murs;
}

// Vrai si le jeu garde ce trou du solveur (voir allegement.js)
const trouGarde = (n) => (t) =>
  !(TROUS_RETIRES[n.numero] || []).some(([x, y]) => x === t.x && y === t.y);

function depuisSchema(brut) {
  // Les retouches de Ludaro passent avant le solveur (voir retouches.js)
  const { remplace = {}, trousAjoutes = [] } = RETOUCHES[brut.numero] || {};
  const n = { ...brut, ...remplace };
  const trous = [
    ...(remplace.trous || (n.trous || []).filter(trouGarde(n))),
    ...trousAjoutes,
  ];
  const niveau = {
    name: n.nom,
    desc: n.description,
    start: gp(n.depart.x, n.depart.y),
    goal: gp(n.arrivee.x, n.arrivee.y),
    walls: (n.murs || []).flatMap(m => {
      if (m.type === "segment") return [mur(m.x1, m.y1, m.x2, m.y2)];
      if (m.type === "arc") return arcEnSegments(m);
      console.warn(`Niveau ${n.numero} : mur « ${m.type} » inconnu, ignoré`, m);
      return [];
    }),
    holes: trous.map(t => gp(t.x, t.y)),
    /* Le parcours gagnant tracé par le solveur. Le jeu ne le dessine pas :
       il sert à calculer les temps des médailles (progression.js). */
    trace: (n.trace || []).map(p => ({ ...gp(p.x, p.y), vol: !!p.vol })),
  };

  /* Une dalle est un rectangle orienté : `largeur` en travers de la marche,
     `profondeur` dans sa longueur. Son angle est celui de cette longueur,
     soit le sens de passage moins 90° : la dalle barre le chemin, elle ne le
     suit pas. Elle n'oriente pas la bille, elle l'accélère, quel que soit le
     sens dans lequel on la traverse. */
  const dalles = (n.dalles || []).map(d => ({
    ...gp(d.x, d.y),
    w: d.largeur * CELL,
    d: d.profondeur * CELL,
    ang: dirJeu(d.angle),
  }));
  if (dalles.length) niveau.speedPads = dalles;

  const tremplins = (n.tremplins || []).map(t => ({ ...gp(t.x, t.y), r: t.r * CELL }));
  if (tremplins.length) niveau.trampolines = tremplins;

  const fleches = (n.aiguillages || []).map(a =>
    ({ ...gp(a.x, a.y), dir: dirJeu(a.dir), s: a.s * CELL }));
  if (fleches.length) niveau.arrows = fleches;

  return niveau;
}

const LEVELS = NIVEAUX_SCHEMA.niveaux.map(depuisSchema);
