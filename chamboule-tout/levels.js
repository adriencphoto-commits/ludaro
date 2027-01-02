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
    nom: (LANGUE==="en"?"The pyramid":LANGUE==="es"?"La pirámide":LANGUE==="eo"?"La piramido":'La pyramide'),
    info: (LANGUE==="en"?"Aim, charge, throw: knock down all the cans.":LANGUE==="es"?"Apunta, carga, lanza: derriba todas las latas.":LANGUE==="eo"?"Celu, ŝargu, ĵetu: faligu ĉiujn skatolojn.":'Vise, charge, lance : fais tomber toutes les canettes.'),
    dist: 2.4,
    balles: 5,
    piles: [{ rangs: [3, 2, 1], x: 0 }],
  },
  {
    id: 'obstacle-mur',
    nom: "L'obstacle",
    info: (LANGUE==="en"?"A panel swings back and forth in front of the wall of cans.":LANGUE==="es"?"Un panel va y viene delante del muro de latas.":LANGUE==="eo"?"Panelo iras kaj revenas antaŭ la muro de skatoloj.":'Un panneau va et vient devant le mur de canettes.'),
    dist: 2.5,
    balles: 5,
    obstacle: true,
    piles: [{ forme: 'mur', l: 3, h: 2, x: 0 }],
  },
  {
    id: 'table-tours',
    nom: (LANGUE==="en"?"The wandering table":LANGUE==="es"?"La mesa andante":LANGUE==="eo"?"La vaganta tablo":'La table baladeuse'),
    info: (LANGUE==="en"?"The two towers move around, anticipate!":LANGUE==="es"?"¡Las dos torres se mueven, anticípate!":LANGUE==="eo"?"La du turoj moviĝas, antaŭvidu ilian movon!":'Les deux tours se baladent, anticipe leur mouvement !'),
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
    nom: (LANGUE==="en"?"Off the side":LANGUE==="es"?"Por la banda":LANGUE==="eo"?"Per la bendo":'Par la bande'),
    info: (LANGUE==="en"?"The screen blocks direct shots: go off the green side walls.":LANGUE==="es"?"La pantalla bloquea los tiros directos: usa las bandas verdes.":LANGUE==="eo"?"La ekrano blokas rektajn ĵetojn: uzu la verdajn bendojn.":'L’écran bloque les tirs directs : passe par les bandes vertes.'),
    dist: 2.4,
    balles: 5,
    rebond: true,
    piles: [{ rangs: [3, 2], x: 0 }],
  },
  {
    id: 'pendule-pont',
    nom: (LANGUE==="en"?"The pendulum":LANGUE==="es"?"El péndulo":LANGUE==="eo"?"La pendolo":'Le pendule'),
    info: (LANGUE==="en"?"A ball swings in front of the bridge, find the right timing.":LANGUE==="es"?"Una bola oscila delante del puente, encuentra el ritmo.":LANGUE==="eo"?"Globo balanciĝas antaŭ la ponto, trovu la ĝustan ritmon.":'Une boule balance devant le pont, trouve le bon tempo.'),
    dist: 2.6,
    balles: 5,
    pendule: true,
    piles: [{ forme: 'pont', h: 2, dessus: [2, 1], x: 0 }],
  },
  {
    id: 'tourniquet',
    nom: (LANGUE==="en"?"The turntable":LANGUE==="es"?"El torniquete":LANGUE==="eo"?"La turnplato":'Le tourniquet'),
    info: (LANGUE==="en"?"The cans parade on a spinning tray.":LANGUE==="es"?"Las latas desfilan sobre un plato giratorio.":LANGUE==="eo"?"La skatoloj defilas sur turniĝanta plato.":'Les canettes défilent sur un plateau tournant.'),
    dist: 2.6,
    balles: 5,
    tourniquet: { r: 0.17, n: 6 },
    piles: [],
  },
  {
    id: 'vent-large',
    nom: (LANGUE==="en"?"Gust of wind":LANGUE==="es"?"Ráfaga de viento":LANGUE==="eo"?"Ventopuŝo":'Coup de vent'),
    info: (LANGUE==="en"?"A distant stall, strong gusts: your balls drift in flight.":LANGUE==="es"?"Puesto lejano, fuertes rachas: tus bolas se desvían en vuelo.":LANGUE==="eo"?"Fora budo, fortaj ventopuŝoj: viaj pilkoj devojiĝas dumfluge.":'Stand éloigné, fortes rafales : tes balles dérivent en vol.'),
    dist: 3.4,
    balles: 5,
    vent: true,
    ventForce: 4.0,
    piles: [{ rangs: [4, 3], x: 0 }],
  },
  {
    id: 'etageres',
    nom: (LANGUE==="en"?"The shelves":LANGUE==="es"?"Las estanterías":LANGUE==="eo"?"La bretoj":'Les étagères'),
    info: (LANGUE==="en"?"The top plank is just resting there: send it flying!":LANGUE==="es"?"La tabla de arriba solo está apoyada: ¡hazla volar!":LANGUE==="eo"?"La supra tabulo estas nur metita: flugigu ĝin!":'La planche du haut est juste posée : fais-la valser !'),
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
    info: (LANGUE==="en"?"The cans go up and down, aim at the right moment.":LANGUE==="es"?"Las latas suben y bajan, apunta en el momento justo.":LANGUE==="eo"?"La skatoloj supreniras kaj malsupreniras, celu ĝustamomente.":'Les canettes montent et descendent, vise au bon moment.'),
    dist: 2.6,
    balles: 5,
    ascenseur: true,
    piles: [{ rangs: [3, 2], x: 0, y: 0.02 }],
  },
  {
    id: 'lestees',
    nom: (LANGUE==="en"?"Lead in the can":LANGUE==="es"?"Plomo en la lata":LANGUE==="eo"?"Plumbo en la skatolo":'Du plomb dans la canette'),
    info: (LANGUE==="en"?"The grey cans are weighted: aim high and hard.":LANGUE==="es"?"Las latas grises están lastradas: apunta alto y fuerte.":LANGUE==="eo"?"La grizaj skatoloj estas ŝarĝitaj: celu alte kaj forte.":'Les canettes grises sont lestées : vise haut et fort.'),
    dist: 2.4,
    balles: 5,
    piles: [{ rangs: [3, 2, 1], x: 0, types: { 1: 'lestee' } }],
  },
  {
    id: 'boulet',
    nom: (LANGUE==="en"?"The cannonball":LANGUE==="es"?"La bola de cañón":LANGUE==="eo"?"La kuglego":'Le boulet'),
    info: (LANGUE==="en"?"Two heavy balls, a thick wall: they drop fast.":LANGUE==="es"?"Dos bolas pesadas, un muro grueso: caen enseguida.":LANGUE==="eo"?"Du pezaj pilkoj, dika muro: ili falas rapide.":'Deux balles lourdes, un mur épais : elles retombent vite.'),
    dist: 2.6,
    balles: ['lourde', 'lourde', 'normale', 'normale', 'normale'],
    piles: [{ forme: 'mur', l: 4, h: 3, x: 0, types: { 1: 'lestee', 2: 'lestee' } }],
  },
  {
    id: 'balle-folle',
    nom: (LANGUE==="en"?"The crazy ball":LANGUE==="es"?"La bola loca":LANGUE==="eo"?"La freneza pilko":'La balle folle'),
    info: (LANGUE==="en"?"Bouncy balls: get around the screen off the sides.":LANGUE==="es"?"Bolas saltarinas: rodea la pantalla por las bandas.":LANGUE==="eo"?"Resaltemaj pilkoj: ĉirkaŭiru la ekranon per la bendoj.":'Balles rebondissantes : contourne l’écran par les bandes.'),
    dist: 2.4,
    balles: ['legere', 'legere', 'legere', 'legere', 'legere', 'legere'],
    rebond: true,
    piles: [{ forme: 'mur', l: 2, h: 2, x: 0 }],
  },
  {
    id: 'intruse',
    nom: "L'intruse",
    info: (LANGUE==="en"?"Knock everything down except the red can in the middle.":LANGUE==="es"?"Derríbalo todo salvo la lata roja del centro.":LANGUE==="eo"?"Faligu ĉion krom la ruĝa skatolo en la mezo.":'Fais tout tomber, sauf la canette rouge du milieu.'),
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
    nom: (LANGUE==="en"?"The big shake-up":LANGUE==="es"?"La gran revuelta":LANGUE==="eo"?"La granda renverso":'Le grand chambardement'),
    info: (LANGUE==="en"?"Wind and obstacle: golden cans give a ball back!":LANGUE==="es"?"Viento y obstáculo: ¡las latas doradas devuelven una bola!":LANGUE==="eo"?"Vento kaj obstaklo: la oraj skatoloj redonas pilkon!":'Vent et obstacle : les canettes dorées rendent une balle !'),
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
  nom: (LANGUE==="en"?"Funfair":LANGUE==="es"?"Feria":LANGUE==="eo"?"Foiro":'Fête foraine'),
  info: (LANGUE==="en"?"Unlimited balls. The clock starts with your first throw.":LANGUE==="es"?"Bolas sin límite. El crono arranca con tu primer lanzamiento.":LANGUE==="eo"?"Pilkoj senlime. La kronometro startas ĉe via unua ĵeto.":'Balles à volonté. Le chrono part à ton premier lancer.'),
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
