/* ============================================================
   levels.js — Les 14 niveaux du chamboule-tout, et la fête foraine
   Chaque niveau introduit un nouveau mécanisme à partir du 2.

   Champs communs :
     id     : identifiant stable, c'est lui qui range les records. En
              changer remet à zéro les records du niveau : à faire quand
              on modifie ses canettes ou ses balles.
     nom, info (une phrase affichée au lancement, 60 signes au plus :
              au-delà elle est coupée sur le tableau en casque)
     dist   : distance du stand en mètres
     balles : un nombre (balles normales) ou la liste des balles dans
              l'ordre où on les joue ('normale', 'lourde', 'legere')
     medailles : [or, argent], nombre de balles à ne pas dépasser.
              Par défaut [1, 2] ; le bronze, c'est niveau réussi.
     piles  : les empilements de canettes, posés côte à côte
       { forme: 'pyramide', rangs: [3, 2, 1], x }   forme par défaut
       { forme: 'mur', l: 3, h: 2, x }              colonnes alignées
       { forme: 'tour', h: 3, x }                   une seule colonne
       { forme: 'pont', h: 2, dessus: [2, 1], x }   deux piliers, une
                                                    planche, une pyramide
       y (surélévation, ex. étagère) et types { rang: 'lestee' |
       'interdite' | 'doree' } sont facultatifs. Les canettes se
       comptent de bas en haut, en partant de 0.

   Mécanismes :
     obstacle    : panneau qui va et vient devant les canettes
     tableMobile : tout le stand se déplace latéralement
     rebond      : écran frontal + panneaux latéraux où faire
                   rebondir la balle (bandes vertes lumineuses)
     pendule     : une boule suspendue balance devant les canettes
     tourniquet  : canettes en cercle sur un plateau tournant
                   ({ r: rayon du cercle, n: canettes autour })
     vent        : rafales latérales qui dévient les balles en vol
                   (ventForce : intensité maxi des rafales, défaut 1.8)
     etagere     : planche surélevée, canettes sur deux étages
     ascenseur   : plateforme qui monte et descend avec les canettes
     dorees      : la canette au sommet de chaque pyramide est dorée,
                   la faire tomber rapporte 300 pts et une balle bonus
     lestee      : canette pleine de plomb, dure à renverser
     interdite   : canette à laisser debout, sinon le niveau est perdu
   ============================================================ */
const NIVEAUX = [
  {
    id: 'pyramide',
    nom: 'La pyramide',
    info: 'Vise, charge, lance : fais tomber toutes les canettes.',
    dist: 2.4,
    balles: 5,
    piles: [{ rangs: [3, 2, 1], x: 0 }],
  },
  {
    id: 'obstacle-mur',
    nom: "L'obstacle",
    info: 'Un panneau va et vient devant le mur de canettes.',
    dist: 2.5,
    balles: 5,
    obstacle: true,
    piles: [{ forme: 'mur', l: 3, h: 2, x: 0 }],
  },
  {
    id: 'table-tours',
    nom: 'La table baladeuse',
    info: 'Les deux tours se baladent, anticipe leur mouvement !',
    dist: 2.5,
    balles: 5,
    tableMobile: true,
    piles: [
      { forme: 'tour', h: 3, x: -0.055, y: 0.03 },
      { forme: 'tour', h: 3, x: 0.055, y: 0.03 },
    ],
  },
  {
    id: 'bande',
    nom: 'Par la bande',
    info: 'L’écran bloque les tirs directs : passe par les bandes vertes.',
    dist: 2.4,
    balles: 5,
    rebond: true,
    piles: [{ rangs: [3, 2], x: 0 }],
  },
  {
    id: 'pendule-pont',
    nom: 'Le pendule',
    info: 'Une boule balance devant le pont, trouve le bon tempo.',
    dist: 2.6,
    balles: 5,
    pendule: true,
    piles: [{ forme: 'pont', h: 2, dessus: [2, 1], x: 0 }],
  },
  {
    id: 'tourniquet',
    nom: 'Le tourniquet',
    info: 'Les canettes défilent sur un plateau tournant.',
    dist: 2.6,
    balles: 5,
    tourniquet: { r: 0.17, n: 6 },
    piles: [],
  },
  {
    id: 'vent-large',
    nom: 'Coup de vent',
    info: 'Stand éloigné, fortes rafales : tes balles dérivent en vol.',
    dist: 3.4,
    balles: 5,
    vent: true,
    ventForce: 4.0,
    piles: [{ rangs: [4, 3], x: 0 }],
  },
  {
    id: 'etageres',
    nom: 'Les étagères',
    info: 'La planche du haut est juste posée : fais-la valser !',
    dist: 2.5,
    balles: 5,
    medailles: [2, 3],   // douze canettes sur deux étages : irréaliste en une balle
    etagere: true,
    piles: [
      { rangs: [4, 3], x: 0 },
      { rangs: [3, 2], x: 0, y: 0.515 },
    ],
  },
  {
    id: 'ascenseur',
    nom: "L'ascenseur",
    info: 'Les canettes montent et descendent, vise au bon moment.',
    dist: 2.6,
    balles: 5,
    ascenseur: true,
    piles: [{ rangs: [3, 2], x: 0, y: 0.02 }],
  },
  {
    id: 'lestees',
    nom: 'Du plomb dans la canette',
    info: 'Les canettes grises sont lestées : vise haut et fort.',
    dist: 2.4,
    balles: 5,
    piles: [{ rangs: [3, 2, 1], x: 0, types: { 1: 'lestee' } }],
  },
  {
    id: 'boulet',
    nom: 'Le boulet',
    info: 'Deux balles lourdes, un mur épais : elles retombent vite.',
    dist: 2.6,
    balles: ['lourde', 'lourde', 'normale', 'normale', 'normale'],
    piles: [{ forme: 'mur', l: 4, h: 3, x: 0, types: { 1: 'lestee', 2: 'lestee' } }],
  },
  {
    id: 'balle-folle',
    nom: 'La balle folle',
    info: 'Balles rebondissantes : contourne l’écran par les bandes.',
    dist: 2.4,
    balles: ['legere', 'legere', 'legere', 'legere', 'legere', 'legere'],
    rebond: true,
    piles: [{ forme: 'mur', l: 2, h: 2, x: 0 }],
  },
  {
    id: 'intruse',
    nom: "L'intruse",
    info: 'Fais tout tomber, sauf la canette rouge du milieu.',
    dist: 2.4,
    balles: 6,
    medailles: [2, 3],
    piles: [
      { rangs: [2, 1], x: 0.27 },
      { forme: 'tour', h: 1, x: 0, types: { 0: 'interdite' } },
      { rangs: [2, 1], x: -0.27 },
    ],
  },
  {
    id: 'chambardement',
    nom: 'Le grand chambardement',
    info: 'Vent et obstacle : les canettes dorées rendent une balle !',
    dist: 3.0,
    balles: 5,
    medailles: [2, 3],
    obstacle: true,
    obstacleVitesse: 2.3,
    vent: true,
    ventForce: 2.6,
    dorees: true,
    piles: [
      { rangs: [3, 2, 1], x: -0.34 },
      { rangs: [3, 2, 1], x: 0.34 },
    ],
  },
];

/* La fête foraine : 60 secondes, balles à volonté. Chaque emplacement
   tire une pile au hasard, et une nouvelle dès que la sienne est à terre. */
const FOIRE = {
  id: 'foire',
  foire: true,
  nom: 'Fête foraine',
  info: 'Balles à volonté. Le chrono part à ton premier lancer.',
  dist: 2.4,
  balles: 0,
  emplacements: [0.43, 0, -0.43],
  tirage: [
    { rangs: [3, 2, 1] },
    { rangs: [2, 1] },
    { rangs: [3, 2] },
    { forme: 'mur', l: 2, h: 3 },
    { forme: 'mur', l: 3, h: 2 },
    { forme: 'tour', h: 3 },
  ],
};
