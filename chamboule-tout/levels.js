/* ============================================================
   levels.js — Les trois allées de huit niveaux, la fête foraine
   et le défi du jour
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
     bocal       : verre, se brise au choc, ce qu'il porte tombe
     precieux    : bocal à couvercle rouge, à garder entier
     petard      : explose dès qu'on le touche et souffle autour de lui
                   (voir PETARD_RAYON), les pétards voisins suivent
     socle       : dans une pile, un bloc de bois de hauteur `y` dessous
   ============================================================ */
const NIVEAUX = [
  /* ---------- L’ALLÉE DES LAMPIONS ---------- */
  {
    id: 'pyramide',
    nom: (LANGUE==="en"?"The pyramid":LANGUE==="es"?"La pirámide":LANGUE==="eo"?"La piramido":'La pyramide'),
    info: (LANGUE==="en"?"Aim, throw, and knock down all the cans.":LANGUE==="es"?"Apunta, lanza y derriba todas las latas.":LANGUE==="eo"?"Celu, ĵetu kaj faligu ĉiujn skatolojn.":'Vise, lance, et fais tomber toutes les canettes.'),
    dist: 2.4,
    balles: 5,
    piles: [{ rangs: [3, 2, 1], x: 0 }],
  },
  {
    id: 'bocaux',
    nom: (LANGUE==="en"?"The jars":LANGUE==="es"?"Los tarros":LANGUE==="eo"?"La bokaloj":'Les bocaux'),
    info: (LANGUE==="en"?"Hit a jar and it shatters, and what it holds up collapses.":LANGUE==="es"?"Un tarro tocado se rompe, y lo que sostiene se derrumba.":LANGUE==="eo"?"Trafita bokalo rompiĝas, kaj tio, kion ĝi portas, falas.":'Un bocal touché se brise, et ce qu’il porte s’écroule.'),
    dist: 2.4,
    balles: 5,
    piles: [{ rangs: [3, 2, 1], x: 0, types: { 0: 'bocal', 1: 'bocal', 2: 'bocal' } }],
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
    id: 'obstacle-mur',
    nom: (LANGUE==="en"?"The obstacle":LANGUE==="es"?"El obstáculo":LANGUE==="eo"?"La obstaklo":'L\'obstacle'),
    info: (LANGUE==="en"?"A panel swings back and forth in front of the wall of cans.":LANGUE==="es"?"Un panel va y viene delante del muro de latas.":LANGUE==="eo"?"Panelo iras kaj revenas antaŭ la muro de skatoloj.":'Un panneau va et vient devant le mur de canettes.'),
    dist: 2.5,
    balles: 5,
    obstacle: true,
    piles: [{ forme: 'mur', l: 3, h: 2, x: 0 }],
  },
  {
    id: 'petard',
    nom: (LANGUE==="en"?"The firecracker":LANGUE==="es"?"El petardo":LANGUE==="eo"?"La petardo":'Le pétard'),
    info: (LANGUE==="en"?"The pink can explodes as soon as it is touched.":LANGUE==="es"?"La lata rosa explota en cuanto la tocan.":LANGUE==="eo"?"La rozkolora skatolo eksplodas tuj post tuŝo.":'La canette rose explose dès qu’on la touche.'),
    dist: 2.5,
    balles: 5,
    piles: [{ rangs: [4, 3, 2], x: 0, types: { 5: 'petard' } }],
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
    id: 'intruse',
    nom: (LANGUE==="en"?"The odd one out":LANGUE==="es"?"La intrusa":LANGUE==="eo"?"La entrudulo":'L\'intruse'),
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
    id: 'patron',
    nom: (LANGUE==="en"?"The boss’s stall":LANGUE==="es"?"La caseta del jefe":LANGUE==="eo"?"La budo de la mastro":'Le stand du patron'),
    info: (LANGUE==="en"?"Big stall: three stacks to clear, one golden can to grab.":LANGUE==="es"?"Caseta grande: tres pilas por vaciar y una lata dorada.":LANGUE==="eo"?"Granda budo: tri stakoj por faligi, unu ora skatolo.":'Grand stand : trois piles à vider, une canette dorée à cueillir.'),
    dist: 2.7,
    balles: 6,
    medailles: [3, 4],
    piles: [
      { rangs: [3, 2, 1], x: 0.4, types: { 1: 'petard' } },
      { forme: 'mur', l: 2, h: 3, x: 0, types: { 0: 'bocal', 1: 'bocal', 4: 'doree' } },
      { rangs: [3, 2, 1], x: -0.4, types: { 0: 'bocal', 2: 'bocal' } },
    ],
  },
  /* ---------- L’ALLÉE DES MANÈGES ---------- */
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
    id: 'ascenseur',
    nom: (LANGUE==="en"?"The lift":LANGUE==="es"?"El ascensor":LANGUE==="eo"?"La lifto":'L\'ascenseur'),
    info: (LANGUE==="en"?"The cans go up and down, aim at the right moment.":LANGUE==="es"?"Las latas suben y bajan, apunta en el momento justo.":LANGUE==="eo"?"La skatoloj supreniras kaj malsupreniras, celu ĝustamomente.":'Les canettes montent et descendent, vise au bon moment.'),
    dist: 2.6,
    balles: 5,
    ascenseur: true,
    piles: [{ rangs: [3, 2], x: 0, y: 0.02 }],
  },
  {
    id: 'etageres',
    nom: (LANGUE==="en"?"The shelves":LANGUE==="es"?"Las estanterías":LANGUE==="eo"?"La bretoj":'Les étagères'),
    info: (LANGUE==="en"?"The top plank is just resting there: send it flying!":LANGUE==="es"?"La tabla de arriba solo está apoyada: ¡hazla volar!":LANGUE==="eo"?"La supra tabulo estas nur metita: flugigu ĝin!":'La planche du haut est juste posée : fais-la valser !'),
    dist: 2.5,
    balles: 5,
    medailles: [3, 4],   // douze canettes sur deux étages
    etagere: true,
    piles: [
      { rangs: [4, 3], x: 0 },
      { rangs: [3, 2], x: 0, y: 0.515 },
    ],
  },
  {
    id: 'grand-mere',
    nom: (LANGUE==="en"?"Grandma’s jar":LANGUE==="es"?"El tarro de la abuela":LANGUE==="eo"?"La bokalo de avino":'Le bocal de grand-mère'),
    info: (LANGUE==="en"?"The jar with the red lid must not break.":LANGUE==="es"?"El tarro de tapa roja no debe romperse.":LANGUE==="eo"?"La bokalo kun ruĝa kovrilo ne rompiĝu.":'Le bocal à couvercle rouge ne doit pas se casser.'),
    dist: 2.6,
    balles: 6,
    medailles: [2, 3],
    piles: [
      { forme: 'tour', h: 1, x: 0, y: 0.15, socle: true, types: { 0: 'precieux' } },
      { forme: 'mur', l: 2, h: 3, x: 0.25, types: { 0: 'bocal', 1: 'bocal' } },
      { forme: 'mur', l: 2, h: 3, x: -0.25, types: { 0: 'bocal', 1: 'bocal' } },
    ],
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
    id: 'chaine',
    nom: (LANGUE==="en"?"Chain reaction":LANGUE==="es"?"Reacción en cadena":LANGUE==="eo"?"Ĉenreakcio":'Réaction en chaîne'),
    info: (LANGUE==="en"?"Four towers, four firecrackers: one may be enough.":LANGUE==="es"?"Cuatro torres, cuatro petardos: uno puede bastar.":LANGUE==="eo"?"Kvar turoj, kvar petardoj: unu povas sufiĉi.":'Quatre tours, quatre pétards : un seul peut suffire.'),
    dist: 3.0,
    balles: 5,
    piles: [0.42, 0.14, -0.14, -0.42].map(x => ({ forme: 'tour', h: 3, x, types: { 1: 'petard' } })),
  },
  {
    id: 'grand-manege',
    nom: (LANGUE==="en"?"The big carousel":LANGUE==="es"?"El gran tiovivo":LANGUE==="eo"?"La granda karuselo":'Le grand manège'),
    info: (LANGUE==="en"?"Big stall: it spins, and the ball stands guard.":LANGUE==="es"?"Caseta grande: todo gira y la bola hace guardia.":LANGUE==="eo"?"Granda budo: ĉio turniĝas, kaj la globo gardas.":'Grand stand : ça tourne, et la boule monte la garde.'),
    dist: 2.7,
    balles: 6,
    medailles: [2, 3],
    pendule: true,
    tourniquet: { r: 0.18, n: 8, types: { 0: 'petard', 2: 'bocal', 4: 'lestee', 6: 'bocal' } },
    piles: [],
  },
  /* ---------- LE GRAND SOIR ---------- */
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
    id: 'boulet',
    nom: (LANGUE==="en"?"The cannonball":LANGUE==="es"?"La bola de cañón":LANGUE==="eo"?"La kuglego":'Le boulet'),
    info: (LANGUE==="en"?"Two heavy balls, a thick wall: they drop fast.":LANGUE==="es"?"Dos bolas pesadas, un muro grueso: caen enseguida.":LANGUE==="eo"?"Du pezaj pilkoj, dika muro: ili falas rapide.":'Deux balles lourdes, un mur épais : elles retombent vite.'),
    dist: 2.6,
    balles: ['lourde', 'lourde', 'normale', 'normale', 'normale'],
    medailles: [2, 3],
    piles: [{ forme: 'mur', l: 4, h: 3, x: 0, types: { 1: 'lestee', 2: 'lestee' } }],
  },
  {
    id: 'balle-folle',
    nom: (LANGUE==="en"?"The crazy ball":LANGUE==="es"?"La bola loca":LANGUE==="eo"?"La freneza pilko":'La balle folle'),
    info: (LANGUE==="en"?"Bouncy balls: get around the screen off the sides.":LANGUE==="es"?"Bolas saltarinas: rodea la pantalla por las bandas.":LANGUE==="eo"?"Resaltemaj pilkoj: ĉirkaŭiru la ekranon per la bendoj.":'Balles rebondissantes : contourne l’écran par les bandes.'),
    dist: 2.4,
    balles: ['legere', 'legere', 'legere', 'legere', 'legere', 'legere'],
    medailles: [2, 3],
    rebond: true,
    piles: [{ forme: 'mur', l: 2, h: 2, x: 0 }],
  },
  {
    id: 'demineur',
    nom: (LANGUE==="en"?"The bomb squad":LANGUE==="es"?"El artificiero":LANGUE==="eo"?"La senminigisto":'Le démineur'),
    info: (LANGUE==="en"?"Set off the firecrackers without blowing away the red jar.":LANGUE==="es"?"Haz explotar los petardos sin tumbar el tarro rojo.":LANGUE==="eo"?"Eksplodigu la petardojn sen forblovi la ruĝan bokalon.":'Fais sauter les pétards sans souffler le bocal rouge.'),
    dist: 2.6,
    balles: 6,
    medailles: [2, 3],
    piles: [
      { forme: 'tour', h: 1, x: 0, y: 0.15, socle: true, types: { 0: 'precieux' } },
      { rangs: [3, 2], x: 0.42, types: { 0: 'petard' } },
      { rangs: [3, 2], x: -0.42, types: { 2: 'petard' } },
    ],
  },
  {
    id: 'vitrine',
    nom: (LANGUE==="en"?"The display case":LANGUE==="es"?"El escaparate":LANGUE==="eo"?"La montrofenestro":'La vitrine'),
    info: (LANGUE==="en"?"Nine jars on two levels: aim at the plank, it tips over.":LANGUE==="es"?"Nueve tarros en dos pisos: apunta a la tabla, que vuelca.":LANGUE==="eo"?"Naŭ bokaloj sur du etaĝoj: celu la tabulon, ĝi renversiĝas.":'Neuf bocaux sur deux étages : vise la planche, elle bascule.'),
    dist: 2.7,
    balles: 6,
    medailles: [3, 4],
    etagere: true,
    piles: [
      { forme: 'mur', l: 4, h: 1, x: 0, types: { 0: 'bocal', 1: 'bocal', 2: 'bocal', 3: 'bocal' } },
      { forme: 'mur', l: 5, h: 1, x: 0, y: 0.515, types: { 0: 'bocal', 1: 'bocal', 2: 'bocal', 3: 'bocal', 4: 'bocal' } },
    ],
  },
  {
    id: 'coffre',
    nom: (LANGUE==="en"?"The safe":LANGUE==="es"?"La caja fuerte":LANGUE==="eo"?"La monŝranko":'Le coffre-fort'),
    info: (LANGUE==="en"?"Everything is lead, except the firecracker in the middle.":LANGUE==="es"?"Todo es de plomo, menos el petardo del centro.":LANGUE==="eo"?"Ĉio estas plumba, krom la petardo en la mezo.":'Tout est en plomb, sauf le pétard du milieu.'),
    dist: 2.8,
    balles: 5,
    piles: [{ forme: 'mur', l: 3, h: 3, x: 0, types: { 0: 'lestee', 1: 'lestee', 2: 'lestee', 3: 'lestee', 4: 'petard', 5: 'lestee', 6: 'lestee', 7: 'lestee', 8: 'lestee' } }],
  },
  {
    id: 'monte-charge',
    nom: (LANGUE==="en"?"The goods lift":LANGUE==="es"?"El montacargas":LANGUE==="eo"?"La ŝarĝolifto":'Le monte-charge'),
    info: (LANGUE==="en"?"Up it goes, down it goes, and the panel passes in front.":LANGUE==="es"?"Sube, baja, y el panel pasa por delante.":LANGUE==="eo"?"Ĝi supreniras, malsupreniras, kaj la panelo pasas antaŭe.":'Ça monte, ça descend, et le panneau passe devant.'),
    dist: 2.8,
    balles: 6,
    medailles: [2, 3],
    ascenseur: true,
    obstacle: true,
    obstacleVitesse: 1.1,
    piles: [{ rangs: [4, 3], x: 0, y: 0.02, types: { 1: 'bocal', 2: 'bocal', 5: 'petard' } }],
  },
  {
    id: 'grand-final',
    nom: (LANGUE==="en"?"The big shake-up":LANGUE==="es"?"La gran revuelta":LANGUE==="eo"?"La granda renverso":'Le grand chambardement'),
    info: (LANGUE==="en"?"Wind, panel, firecrackers: golden cans give a ball back!":LANGUE==="es"?"Viento, panel, petardos: ¡las doradas devuelven una bola!":LANGUE==="eo"?"Vento, panelo, petardoj: la oraj redonas pilkon!":'Vent, panneau, pétards : les dorées rendent une balle !'),
    dist: 3.0,
    balles: 6,
    medailles: [4, 5],
    obstacle: true,
    obstacleVitesse: 1.9,
    vent: true,
    ventForce: 2.6,
    dorees: true,
    piles: [
      { rangs: [3, 2, 1], x: -0.4, types: { 1: 'petard' } },
      { forme: 'mur', l: 2, h: 2, x: 0, types: { 0: 'bocal', 1: 'bocal' } },
      { rangs: [3, 2, 1], x: 0.4, types: { 1: 'petard' } },
    ],
  },
];

/* Une allée s'ouvre avec le nombre de médailles déjà gagnées (`seuil`, une par
   niveau réussi, quel que soit le métal). Son dernier niveau est un grand stand. */
const PAR_ALLEE = 8;
const ALLEES = [
  { nom: (LANGUE==="en"?"Lantern alley":LANGUE==="es"?"El paseo de los farolillos":LANGUE==="eo"?"La aleo de la lampionoj":'L’allée des lampions'), seuil: 0 },
  { nom: (LANGUE==="en"?"Carousel alley":LANGUE==="es"?"El paseo de los tiovivos":LANGUE==="eo"?"La aleo de la karuseloj":'L’allée des manèges'), seuil: 5 },
  { nom: (LANGUE==="en"?"The big night":LANGUE==="es"?"La gran noche":LANGUE==="eo"?"La granda vespero":'Le grand soir'), seuil: 12 },
];
const alleeDe = i => Math.floor(i / PAR_ALLEE);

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
    { rangs: [3, 2, 1], types: { 1: 'petard' } },
    { rangs: [3, 2], types: { 0: 'bocal', 2: 'bocal' } },
    { forme: 'mur', l: 2, h: 2, types: { 0: 'bocal', 1: 'bocal' } },
  ],
};

/* Le défi du jour : un stand tiré de la date, le même pour tout le monde.
   Trois piles, une difficulté, six balles ou huit. On le refait autant qu'on veut, le
   meilleur score du jour compte. */
const jourDe = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function defiDuJour(jour) {
  let g = 2166136261;
  for (const c of jour) g = Math.imul(g ^ c.charCodeAt(0), 16777619);
  const hasard = () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const prendre = L => L.splice(Math.floor(hasard() * L.length), 1)[0];
  const piles = [
    { rangs: [3, 2, 1], types: { 1: 'petard', 5: 'doree' } },
    { rangs: [3, 2, 1], types: { 0: 'bocal', 2: 'bocal' } },
    { forme: 'mur', l: 2, h: 3, types: { 0: 'bocal', 1: 'bocal' } },
    { forme: 'mur', l: 3, h: 2, types: { 4: 'petard' } },
    { rangs: [3, 2], types: { 1: 'lestee', 3: 'bocal' } },
    { forme: 'tour', h: 3, types: { 1: 'petard' } },
    { rangs: [2, 1], types: { 2: 'doree' } },
  ];
  const genes = [{}, { obstacle: true, obstacleVitesse: 1.1, balles: 8 }, { pendule: true }, { vent: true, ventForce: 2.4 }, { balles: ['lourde', 'normale', 'lourde', 'normale', 'lourde', 'normale'] }];
  return Object.assign({
    id: 'defi',
    nom: (LANGUE==="en"?"Daily challenge":LANGUE==="es"?"Reto del día":LANGUE==="eo"?"Defio de la tago":'Défi du jour'),
    info: (LANGUE==="en"?"The same stall all day. Get the best score.":LANGUE==="es"?"La misma caseta todo el día. Consigue la mejor puntuación.":LANGUE==="eo"?"La sama budo la tutan tagon. Atingu la plej bonan poentaron.":'Le même stand toute la journée. Fais le meilleur score.'),
    dist: 2.5 + Math.round(hasard() * 4) / 10,
    balles: 6,
    allee: Math.floor(hasard() * 3),
    piles: [0.4, 0, -0.4].map(x => Object.assign({ x }, prendre(piles))),
  }, prendre(genes));
}
