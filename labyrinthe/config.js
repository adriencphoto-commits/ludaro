/* ============================================================
   config.js — Réglages du jeu
   Modifie ici les constantes physiques et les chemins des
   ressources. Aucune logique : que des valeurs.
   ============================================================ */
/* Taille du plateau et de tout ce qu'il porte (bille, trous, murs), par
   rapport au plateau d'origine de 40 cm. 1,25 = 50 cm (ticket 0046) ; 1,125 =
   45 cm si les poignées sont trop écartées en casque. Les vitesses suivent la
   racine carrée de l'échelle : la bille garde exactement les mêmes
   trajectoires et les sauts retombent au même endroit du schéma, le jeu
   est seulement un peu plus lent. Changer l'échelle fausse les records et les
   fantômes déjà enregistrés : changer aussi SCORES_KEY. */
const ECHELLE = 1.25;
const ECHELLE_V = Math.sqrt(ECHELLE);

const CONFIG = {
  // Dimensions (en MÈTRES) et physique
  BOARD_SIZE: 0.40 * ECHELLE,
  FLOOR_H:    0.02,
  WALL_H:     0.035,
  WALL_T:     0.018,
  MAZE_WALL_H: 0.022 * ECHELLE,
  MAZE_WALL_T: 0.010 * ECHELLE,
  /* Bille et trous à l'échelle des schémas de référence (cellule de
     BOARD_SIZE / 12 = 42 mm). Le solveur y garde le tracé à 0,6 cellule
     (25 mm) au moins du centre de chaque trou : la zone où un trou aspire
     la bille (HOLE_R + 0,4 × BALL_R = 16,5 mm) doit rester en deçà, et le trou
     plus large que la bille pour qu'elle y tombe franchement. */
  BALL_R:     0.008 * ECHELLE,
  HOLE_R:     0.010 * ECHELLE,
  TILT_MAX:   0.13,
  GRAVITY:    9.81,
  RESTITUTION: 0.30,

  // Roulement d'une bille d'acier sur du bois (valeurs physiques réelles)
  ROLL_ACCEL:  0.714,  // 5/7 exactement : une bille pleine qui roule sans glisser n'exploite que 5/7 de la gravité de pente, le reste passant dans sa rotation
  ROLL_CRR:    0.004,  // coefficient de résistance au roulement (sans dimension), acier poli sur bois verni
  ROLL_DRAG:   0,      // amortissement visqueux (s⁻¹), sans réalité physique ici : la traînée de l'air vaut 0,0005 m/s² à 0,5 m/s, soit 80 fois moins que la résistance au roulement. À monter seulement pour assagir le jeu au prix du réalisme

  // Mécaniques
  JUMP_V:      0.90 * ECHELLE_V,   // impulsion verticale des trampolines (m/s)
  BOOST_MS:    5000,   // durée de l'effet turbo des dalles de vitesse (ms)
  BOOST_FACTOR: 2.0,   // multiplicateur de vitesse pendant le boost
  BOOST_VMAX:  0.80 * ECHELLE_V,   // vitesse plafond pendant le boost (m/s)

  FLECHE_ELAN: 0.12 * ECHELLE_V, // élan minimal à la sortie d'un aiguillage (m/s)
  TROU_ASPIRATION: 4.0 / ECHELLE, // force d'aspiration au bord d'un trou (s⁻²)

  /* Mode d'aide : le plateau penche moins, la bille va donc moins vite (la
     pente maximale passe de 7,4° à 4,3°). Un temps fait en mode d'aide ne
     compte ni pour les records, ni pour les médailles, ni pour le fantôme. */
  AIDE_TILT_MAX: 0.075,

  /* Médailles, déduites du parcours gagnant du solveur (trace de chaque
     niveau) : temps d'or = longueur / VITESSE + VIRAGE par virage serré
     (changement de cap de plus de ANGLE_VIRAGE degrés). Argent et bronze en
     sont des multiples. Estimations à affiner en jouant : monter VITESSE ou
     baisser VIRAGE rend l'or plus exigeant. */
  MEDAILLE_VITESSE: 0.16 * ECHELLE_V,      // allure moyenne d'un parcours maîtrisé (m/s)
  MEDAILLE_VIRAGE: 0.6 * ECHELLE_V,        // temps perdu à chaque virage serré (s)
  MEDAILLE_ANGLE_VIRAGE: 60,   // seuil d'un virage serré (degrés)
  MEDAILLE_ARGENT: 1.5,        // argent = or × 1,5
  MEDAILLE_BRONZE: 2.5,        // bronze = or × 2,5

  // Fantôme : le meilleur parcours rejoué en transparence
  FANTOME: true,               // false pour ne jamais l'afficher
  FANTOME_HZ: 30,              // échantillons enregistrés par seconde
  FANTOME_MAX_S: 180,          // au-delà, le parcours n'est pas gardé (stockage)

  // Retours : son de roulement et vibrations
  ROULEMENT_VOLUME: 0.16,      // volume du roulement à pleine vitesse (0 pour le couper)
  VIBRATIONS: true,            // manettes en casque, téléphone Android (iOS ne vibre pas)

  // AR / placement
  GRAB_RANGE:  0.11,   // distance main↔barre de poignée pour saisir (m) : saisie uniquement aux deux poignées, pas n'importe où sur le plateau
  TRAY_Y:     -0.055,  // fond de la boîte sous le plateau (m)

  // Divers
  /* Les temps sont rangés par NUMÉRO de niveau. Les niveaux ayant été allégés
     et le plateau agrandi (ticket 0046), les records d'avant se rapporteraient
     à des parcours qui n'existent plus : la clé change pour repartir à zéro plutôt
     que d'afficher un temps gagné ailleurs. */
  SCORES_KEY: "ludaroLabyrintheScores4",

  // Ressources externes — héberge-les en local pour une autonomie totale.
  // Mets une chaîne vide ("") pour désactiver proprement la ressource.
  ENV_TEXTURE:   "", // version lien Claude : ciel généré en code (game.js), pas de fichier binaire
  FLARE_TEXTURE: "assets/flare.png",               // particules de victoire (optionnel)
};
