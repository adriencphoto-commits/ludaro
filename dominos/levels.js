/* Dominos — Ludaro Lab — niveaux
   Coordonnées locales à la table : origine au centre du plateau,
   x = largeur (gauche/droite), z = profondeur (vers le joueur = +z).
   rot en radians : 0 = face vers +z, PI/2 = face vers +x.

   Champs d'un niveau :
   - id        : identifiant stable, clé des records (ne jamais le changer :
                 l'ordre des niveaux peut bouger sans perdre les records)
   - cible     : l'arrivée rouge, ou cibles : [..] pour plusieurs arrivées
                 (toutes doivent tomber)

   Champs optionnels :
   - marches   : plateformes horizontales (support de pose)
   - rampes    : boîtes statiques inclinées (décor physique, pas de pose)
   - billes    : billes libérées par la chaîne (x, z, h = hauteur du support)
   - interdits : zones rectangulaires où la pose est refusée
   - guide     : liste de points [x, z] tracés en pointillé pour montrer le
                 trajet à combler (repère de pose, sur tous les niveaux)
   - guide2    : seconde ligne-guide (branche d'une fourche)
   - solution  : poses de référence { x, z, rot } qui réussissent le niveau.
                 Jamais affichées : elles servent aux tests automatiques
   - aide      : sous-titre affiché au début du niveau

   Repère de lecture : le vert (départ) est à gauche, le rouge (arrivée) à
   droite ; on lit le parcours de gauche à droite. On évite de terminer un
   parcours au centre-avant, là où se trouvent les boutons. */

function chaineDominos(x, z, angleDeg, n) {
  const a = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(a);
  const dz = Math.cos(a);
  const arr = [];
  for (let i = 0; i < n; i++) {
    arr.push({
      x: x + dx * CONFIG.ESPACEMENT * i,
      z: z + dz * CONFIG.ESPACEMENT * i,
      rot: a,
    });
  }
  return arr;
}

/* Tracé d'un parcours : on part de (x, z) cap aDeg et on enchaîne des
   segments, chacun rendant des dominos posés sur le chemin.
     { d: n }                 : n dominos en ligne droite (pas ESPACEMENT)
     { v: deg, r: rayon }     : virage de deg degrés (positif = le cap
                                augmente : vers -z quand on file vers +x),
                                pas un peu plus serré qu'en ligne droite
     joueur: true             : le segment est laissé vide, à poser par le
                                joueur (ses positions forment la solution de
                                référence, utilisée par les tests)
   Renvoie { depart, fin, fixes, solution, guide } : depart = premier point
   (cap initial), fin = dernier point posé, guide = tous les points. */
function trace(x, z, aDeg, segments) {
  const PAS_VIRAGE = CONFIG.ESPACEMENT * 0.9;
  let a = (aDeg * Math.PI) / 180;
  const depart = { x: x, z: z, rot: a };
  const fixes = [];
  const solution = [];
  const guide = [[x, z]];
  let dernier = depart;
  for (const s of segments) {
    const pts = [];
    if (s.d) {
      for (let i = 0; i < s.d; i++) {
        x += Math.sin(a) * CONFIG.ESPACEMENT;
        z += Math.cos(a) * CONFIG.ESPACEMENT;
        pts.push({ x: x, z: z, rot: a });
      }
    } else if (s.v) {
      const T = (s.v * Math.PI) / 180;
      const L = s.r * Math.abs(T);
      const m = Math.max(1, Math.round(L / PAS_VIRAGE));
      const k = Math.sign(T) / s.r;   // courbure signée
      for (let i = 1; i <= m; i++) {
        const a1 = a + (T * i) / m;
        const a0 = a + (T * (i - 1)) / m;
        /* arc exact de a0 à a1 (courbure constante) */
        x += (-Math.cos(a1) + Math.cos(a0)) / k;
        z += (Math.sin(a1) - Math.sin(a0)) / k;
        pts.push({ x: x, z: z, rot: a1 });
      }
      a += T;
    }
    for (const p of pts) {
      (s.joueur ? solution : fixes).push(p);
      guide.push([p.x, p.z]);
      dernier = p;
    }
  }
  return { depart: depart, fin: dernier, fixes: fixes, solution: solution, guide: guide };
}

/* Niveaux tracés : le dernier domino du tracé devient l'arrivée rouge */
function sansDernier(t) {
  const fixes = t.fixes.slice();
  if (fixes.length && fixes[fixes.length - 1] === t.fin) fixes.pop();
  return fixes;
}

const T_SLALOM = trace(-0.655, -0.28, 90, [
  { d: 6 },
  { v: -90, r: 0.12, joueur: true },   // 1er virage : au joueur
  { d: 4 },
  { v: 90, r: 0.12 },                  // 2e virage : déjà posé, il montre comment faire
  { d: 4 },
  { v: 90, r: 0.12, joueur: true },    // 3e virage : au joueur
  { d: 3 },
]);

/* La descente : l'étage à l'envers, trois marches de 3 cm. Le joueur fait
   franchir chaque bord de marche à la chaîne (2 dominos par bord). Les bords
   sont placés entre deux positions du pas de 5,5 cm : aucune pose de la
   solution n'est à cheval sur une arête. */
const T_DESCENTE = trace(-0.655, 0, 90, [
  { d: 7 },                 // sur la marche haute, jusqu'à x = -0.270
  { d: 2, joueur: true },   // -0.215 | bord à -0.1875 | -0.160
  { d: 1 },
  { d: 2, joueur: true },   // -0.050 | bord à -0.0225 | 0.005
  { d: 1 },
  { d: 2, joueur: true },   // 0.115 | bord à 0.1425 | 0.170
  { d: 5 },                 // au sol, le dernier (0.445) est le rouge
]);

/* La fourche : le tronc frappe deux dominos côte à côte, qui partent chacun
   vers leur arrivée rouge. Il faut renverser LES DEUX rouges. Les deux
   dominos de la fourche sont fixes (ils montrent l'idée), le joueur fait
   s'écarter chaque branche. ±0,024 : 4 mm d'écart entre eux, jamais au
   contact au repos (sinon Havok les réveille et ils vibrent). */
const FOURCHE_TRONC = chaineDominos(-0.60, 0, 90, 7);   // finit en x = -0.270
const T_FOURCHE_G = trace(-0.215, -0.024, 90, [
  { v: 60, r: 0.18, joueur: true },
  { v: -60, r: 0.18 },
  { d: 6 },
]);
const T_FOURCHE_D = trace(-0.215, 0.024, 90, [
  { v: -60, r: 0.18, joueur: true },
  { v: 60, r: 0.18 },
  { d: 6 },
]);

const NIVEAUX = [
  {
    id: 'ligne',
    nom: (LANGUE==="en"?"The straight line":LANGUE==="es"?"La línea recta":LANGUE==="eo"?"La rekta linio":'La ligne droite'),
    stock: 3,
    /* niveau d'apprentissage : trou de 3 dominos, pastilles d'aide */
    fixes: [
      ...chaineDominos(-0.60, 0, 90, 9),   // se termine en x = -0.160
      ...chaineDominos(0.060, 0, 90, 8),   // reprend en x = 0.060
    ],
    starter: { x: -0.655, z: 0, rot: Math.PI / 2 },
    cible: { x: 0.500, z: 0, rot: Math.PI / 2 },
    marches: [],
    /* positions suggérées (pastilles d'aide, niveau tutoriel uniquement) */
    indices: chaineDominos(-0.105, 0, 90, 3),
    solution: chaineDominos(-0.105, 0, 90, 3),
    guide: [[-0.62, 0], [0.5, 0]],
    aide: (LANGUE==="en"?"Place 3 dominoes on the markers to link green to red":LANGUE==="es"?"Coloca 3 fichas en las marcas para unir el verde con el rojo":LANGUE==="eo"?"Metu 3 domenojn sur la markojn por ligi verdon al ruĝo":'Pose 3 dominos sur les pastilles pour relier le vert au rouge'),
  },
  {
    id: 'virage',
    nom: (LANGUE==="en"?"The bend":LANGUE==="es"?"La curva":LANGUE==="eo"?"La kurbo":'Le virage'),
    stock: 7,
    /* le parcours file vers la droite le long du fond, puis remonte vers
       l'avant à droite : l'arrivée rouge est à droite, jamais au centre-avant
       (où se trouvent les boutons) */
    fixes: [
      ...chaineDominos(-0.58, -0.25, 90, 9), // le long du fond, finit en (-0.14, -0.25)
      ...chaineDominos(0.30, 0.02, 0, 4),    // remonte vers l'avant à droite
    ],
    starter: { x: -0.635, z: -0.25, rot: Math.PI / 2 },
    cible: { x: 0.30, z: 0.24, rot: 0 },
    marches: [],
    indices: null,
    guide: [[-0.58, -0.25], [0.16, -0.25], [0.30, -0.04], [0.30, 0.24]],
    aide: (LANGUE==="en"?"Build the left-to-right bend to link green to red":LANGUE==="es"?"Construye la curva de izquierda a derecha para unir el verde con el rojo":LANGUE==="eo"?"Konstruu la kurbon de maldekstre dekstren por ligi verdon al ruĝo":'Construis le virage de gauche à droite pour relier le vert au rouge'),
  },
  {
    id: 'slalom',
    nom: (LANGUE==="en"?"The slalom":LANGUE==="es"?"El eslalon":LANGUE==="eo"?"La slalomo":'Le slalom'),
    stock: T_SLALOM.solution.length + 1,
    /* deux virages à poser, celui du milieu sert de modèle */
    fixes: sansDernier(T_SLALOM),
    starter: T_SLALOM.depart,
    cible: T_SLALOM.fin,
    solution: T_SLALOM.solution,
    marches: [],
    indices: null,
    guide: T_SLALOM.guide,
    aide: (LANGUE==="en"?"Place both bends along the line. The middle one shows you how":LANGUE==="es"?"Coloca las dos curvas siguiendo la línea. La del medio enseña cómo":LANGUE==="eo"?"Metu la du kurbojn laŭ la linio. La meza montras kiel fari":'Pose les deux virages en suivant la ligne. Celui du milieu montre comment faire'),
  },
  {
    id: 'etage',
    nom: (LANGUE==="en"?"The step":LANGUE==="es"?"El escalón":LANGUE==="eo"?"La etaĝo":"L'étage"),
    stock: 7,
    /* la chaîne doit gravir trois marches ; les fixes reprennent tout en haut */
    fixes: [
      ...chaineDominos(-0.60, 0, 90, 6),   // au sol, se termine en x = -0.325
      ...chaineDominos(0.275, 0, 90, 2),   // sur la marche haute
    ],
    starter: { x: -0.655, z: 0, rot: Math.PI / 2 },
    cible: { x: 0.385, z: 0, rot: Math.PI / 2 },
    marches: [
      { x0: -0.10, x1: 0.04, h: 0.02, zw: 0.36 },
      { x0: 0.04, x1: 0.18, h: 0.04, zw: 0.36 },
      { x0: 0.18, x1: 0.56, h: 0.06, zw: 0.36 },
    ],
    indices: null,
    guide: [[-0.60, 0], [-0.12, 0], [-0.03, 0], [0.11, 0], [0.30, 0], [0.42, 0]],
    aide: (LANGUE==="en"?"Make the chain climb the steps up to the red one":LANGUE==="es"?"Haz subir la cadena por los escalones hasta el rojo":LANGUE==="eo"?"Grimpigu la ĉenon sur la ŝtupoj ĝis la ruĝa":'Fais grimper la chaîne sur les marches jusqu’au rouge'),
  },
  {
    id: 'descente',
    nom: (LANGUE==="en"?"The descent":LANGUE==="es"?"La bajada":LANGUE==="eo"?"La malsupreniro":'La descente'),
    stock: T_DESCENTE.solution.length + 1,
    fixes: sansDernier(T_DESCENTE),
    starter: T_DESCENTE.depart,
    cible: T_DESCENTE.fin,
    solution: T_DESCENTE.solution,
    marches: [
      { x0: -0.72, x1: -0.1875, h: 0.09, zw: 0.36 },
      { x0: -0.1875, x1: -0.0225, h: 0.06, zw: 0.36 },
      { x0: -0.0225, x1: 0.1425, h: 0.03, zw: 0.36 },
    ],
    indices: null,
    guide: T_DESCENTE.guide,
    aide: (LANGUE==="en"?"Make the chain go down step by step to the red one":LANGUE==="es"?"Haz bajar la cadena escalón a escalón hasta el rojo":LANGUE==="eo"?"Malsuprenigu la ĉenon ŝtupon post ŝtupo ĝis la ruĝa":'Fais descendre la chaîne marche après marche jusqu’au rouge'),
  },
  {
    id: 'fourche',
    nom: (LANGUE==="en"?"The fork":LANGUE==="es"?"La horquilla":LANGUE==="eo"?"La forko":'La fourche'),
    stock: T_FOURCHE_G.solution.length + T_FOURCHE_D.solution.length + 1,
    fixes: [
      ...FOURCHE_TRONC,
      T_FOURCHE_G.depart, ...sansDernier(T_FOURCHE_G),
      T_FOURCHE_D.depart, ...sansDernier(T_FOURCHE_D),
    ],
    starter: { x: -0.655, z: 0, rot: Math.PI / 2 },
    /* deux arrivées : la victoire demande de renverser les deux */
    cibles: [T_FOURCHE_G.fin, T_FOURCHE_D.fin],
    solution: [...T_FOURCHE_G.solution, ...T_FOURCHE_D.solution],
    marches: [],
    indices: null,
    guide: [[-0.655, 0], [-0.215, 0], ...T_FOURCHE_G.guide.slice(1)],
    guide2: [[-0.215, 0], ...T_FOURCHE_D.guide.slice(1)],
    aide: (LANGUE==="en"?"The chain splits in two: spread both branches to knock over both reds":LANGUE==="es"?"La cadena se divide en dos: abre las ramas para derribar los dos rojos":LANGUE==="eo"?"La ĉeno disiĝas en du: disigu la branĉojn por renversi ambaŭ ruĝajn":'La chaîne se sépare en deux : écarte les deux branches pour renverser les deux rouges'),
  },
  {
    id: 'bille',
    nom: (LANGUE==="en"?"The marble":LANGUE==="es"?"La canica":LANGUE==="eo"?"La globeto":'La bille'),
    stock: 2,
    /* la chaîne du haut pousse une bille qui descend la rampe
       et déclenche la chaîne du bas jusqu'au domino rouge */
    fixes: [
      ...chaineDominos(-0.605, 0, 90, 2),  // sur la plateforme, après le vert
      ...chaineDominos(-0.41, 0, 90, 2),   // le dernier pousse la bille (jeu ~1 cm : pas de contact au repos)
      ...chaineDominos(0.07, 0, 90, 3),    // au sol, réceptionne la bille
      ...chaineDominos(0.345, 0, 90, 2),   // dernier segment avant le rouge
    ],
    starter: { x: -0.66, z: 0, rot: Math.PI / 2 },
    cible: { x: 0.455, z: 0, rot: Math.PI / 2 },
    marches: [
      { x0: -0.72, x1: -0.245, h: 0.10, zw: 0.30 },
    ],
    rampes: [
      /* plan incliné de la plateforme vers le sol (élargi pour la grosse bille) */
      { x: -0.12, y: 0.043, z: 0, w: 0.28, h: 0.012, d: 0.12, rz: -0.387 },
      /* garde-fous de la rampe : canal ±0.055 pour laisser passer la bille (rayon 0.045) */
      { x: -0.128, y: 0.063, z: 0.055, w: 0.30, h: 0.03, d: 0.008, rz: -0.387 },
      { x: -0.128, y: 0.063, z: -0.055, w: 0.30, h: 0.03, d: 0.008, rz: -0.387 },
      /* guides au sol pour garder la bille dans l'axe (élargis et rehaussés) */
      { x: 0.03, y: 0.02, z: 0.055, w: 0.14, h: 0.04, d: 0.008 },
      { x: 0.03, y: 0.02, z: -0.055, w: 0.14, h: 0.04, d: 0.008 },
    ],
    billes: [
      /* proche du dernier pousseur pour un départ franc, mais SANS le toucher
         au repos : sa surface gauche (x - 0.045 = -0.335) doit rester à droite
         de la face droite du domino (-0.355 + 0.0095 = -0.3455), sinon Havok
         réveille les deux corps au 1er pas et le domino bascule tout seul */
      { x: -0.29, z: 0, h: 0.10 },
    ],
    interdits: [
      { x0: -0.32, x1: 0.055, z0: -0.07, z1: 0.07 },
    ],
    indices: null,
    guide: [[-0.66, 0], [-0.30, 0], [0.0, 0], [0.07, 0], [0.455, 0]],
    aide: (LANGUE==="en"?"The chain releases a marble that starts the next part below":LANGUE==="es"?"La cadena suelta una canica que activa lo que sigue abajo":LANGUE==="eo"?"La ĉeno liberigas globeton, kiu ekigas la sekvon malsupre":'La chaîne libère une bille qui déclenche la suite en bas'),
  },
  {
    id: 'falaise',
    nom: (LANGUE==="en"?"The cliff":LANGUE==="es"?"El acantilado":LANGUE==="eo"?"La klifo":'La falaise'),
    stock: 6,
    /* Le niveau le plus long : trois mécanismes à la suite.
       1. la chaîne file sur la falaise (0.26) et le dernier domino — posé par
          le joueur, au bord — bascule dans le vide ;
       2. il retombe sur le premier domino de la terrasse (0.10), qui relance
          une chaîne jusqu'au pousseur ;
       3. le pousseur libère la bille, qui descend la rampe et réveille la
          chaîne du sol jusqu'au rouge, à droite.
       Les deux terrasses sont accolées (la falaise finit là où la terrasse
       commence) : sans ça le domino qui bascule tomberait dans le trou au lieu
       d'atterrir sur celui du bas.

       Hauteur de falaise et position de la terrasse se règlent ENSEMBLE : plus
       la falaise est haute, plus le domino part loin du bord. Mesuré en jouant
       le niveau, sur la profondeur de basculement du 1er domino de terrasse
       (up.y final, tombé sous 0.7) :
         falaise 0.26 + terrasse à -0.295 → up.y 1.00 : rate, il vole au-dessus
         falaise 0.28 + terrasse à -0.275 → up.y 0.58 : passe de justesse
         falaise 0.26 + terrasse à -0.275 → up.y 0.19 : franc, retenu */
    fixes: [
      /* sur la falaise, après le vert */
      ...chaineDominos(-0.640, 0, 90, 2),
      /* dernier fixe avant le bord : le domino du bord (-0.360) est au joueur.
         C'est la seule pose possible au bord — au-delà de -0.3495 l'empreinte
         mord sur le vide et infoPose() refuse (support non plat) */
      ...chaineDominos(-0.415, 0, 90, 1),
      /* terrasse : le premier reçoit le domino qui tombe. Il est en retrait du
         bord (-0.275, et non -0.295) car de 0.26 le domino ne pivote plus
         simplement par-dessus l'arête : il la quitte et retombe 2 cm plus loin.
         Il le percute par le haut, bien au-dessus de son centre de masse → il
         part vers +x */
      ...chaineDominos(-0.275, 0, 90, 2),
      /* pousseur de bille (jeu ~1 cm : pas de contact au repos) */
      ...chaineDominos(-0.065, 0, 90, 2),
      /* au sol, réceptionne la bille */
      ...chaineDominos(0.415, 0, 90, 2),
    ],
    starter: { x: -0.695, z: 0, rot: Math.PI / 2 },
    cible: { x: 0.580, z: 0, rot: Math.PI / 2 },
    marches: [
      { x0: -0.72, x1: -0.34, h: 0.26, zw: 0.30 },  // la falaise
      { x0: -0.34, x1: 0.10, h: 0.10, zw: 0.30 },   // la terrasse
    ],
    rampes: [
      /* même profil de rampe qu'au niveau 4, recalé sur le bord de la terrasse */
      { x: 0.225, y: 0.043, z: 0, w: 0.28, h: 0.012, d: 0.12, rz: -0.387 },
      /* garde-fous : canal ±0.055 pour laisser passer la bille (rayon 0.045) */
      { x: 0.217, y: 0.063, z: 0.055, w: 0.30, h: 0.03, d: 0.008, rz: -0.387 },
      { x: 0.217, y: 0.063, z: -0.055, w: 0.30, h: 0.03, d: 0.008, rz: -0.387 },
      /* guides au sol pour garder la bille dans l'axe */
      { x: 0.375, y: 0.02, z: 0.055, w: 0.14, h: 0.04, d: 0.008 },
      { x: 0.375, y: 0.02, z: -0.055, w: 0.14, h: 0.04, d: 0.008 },
    ],
    billes: [
      /* posée au bord de la terrasse (surface droite en 0.100 = bord) : elle
         part dès la poussée. Surface gauche en 0.010, face droite du pousseur
         en -0.0005 : ~1 cm de jeu, sinon Havok réveille les deux corps au 1er pas */
      { x: 0.055, z: 0, h: 0.10 },
    ],
    interdits: [
      /* zone de chute : rien ne doit gêner le domino qui tombe de la falaise */
      { x0: -0.345, x1: -0.245, z0: -0.09, z1: 0.09 },
      /* trajet de la bille : bord de terrasse, rampe et sol */
      { x0: 0.0, x1: 0.40, z0: -0.07, z1: 0.07 },
    ],
    indices: null,
    guide: [[-0.695, 0], [-0.36, 0], [-0.275, 0], [0.10, 0], [0.415, 0], [0.58, 0]],
    aide: (LANGUE==="en"?"Place the domino right at the cliff edge: its fall wakes the terrace, which releases the marble":LANGUE==="es"?"Pon la ficha al borde del acantilado: su caída despierta la terraza, que suelta la canica":LANGUE==="eo"?"Metu la domenon ĉe la rando de la klifo: ĝia falo vekas la terason, kiu liberigas la globeton":'Pose le domino tout au bord de la falaise : sa chute réveille la terrasse, qui libère la bille'),
  },
];
