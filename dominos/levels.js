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
   - marches   : plateformes horizontales { x0, x1, h, zw, z } (z : milieu, 0 par défaut)
   - garde     : dominos à garder en stock pour la deuxième étoile
   - pieces    : pièces de bois ou de laiton qui bougent { x, y, z, w, h, d, m }
                 (y = dessous), `genre: 'poids'` en laiton, `pivot` pour la bascule,
                 `rz` pour l'incliner
   - cloches   : arrivées qui sonnent { x, z, rot }, rot = sens de la chaîne
   - obstacles : objets à contourner, { t: 'livres', x, z, w, d, rot, n } ou
                 { t: 'tasse', x, z, r }
   - solution2 : poses de référence qui gagnent les trois étoiles (tests)
   - rampes    : boîtes statiques inclinées (décor physique, pas de pose)
   - billes    : billes libérées par la chaîne (x, z, h = hauteur du support)
   - interdits : zones rectangulaires où la pose est refusée
   - guide     : liste de points [x, z] tracés en pointillé pour montrer le
                 trajet à combler (absent quand le chemin est à inventer)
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

/* Répartit des dominos à intervalle régulier le long d'une ligne brisée ou
   d'une courbe, en s'orientant dans le sens du chemin. Sert aux solutions. */
function semer(points, pas, marches) {
  const L = [0];
  for (let i = 1; i < points.length; i++) L.push(L[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = L[L.length - 1], n = Math.round(total / pas), r = [];
  for (let k = 1; k < n; k++) {
    let s = total * k / n;
    if (marches) while (aCheval(points, L, s, marches)) s -= 0.002;   // jamais sur l'arête d'une marche
    let i = 1;
    while (L[i] < s) i++;
    const t = (s - L[i - 1]) / (L[i] - L[i - 1]), a = points[i - 1], b = points[i];
    r.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, rot: Math.atan2(b[0] - a[0], b[1] - a[1]) });
  }
  return r;
}
function aCheval(points, L, s, marches) {
  let i = 1;
  while (L[i] < s) i++;
  const x = points[i - 1][0] + (points[i][0] - points[i - 1][0]) * (s - L[i - 1]) / (L[i] - L[i - 1]);
  return marches.some(m => Math.abs(x - m.x0) < 0.0115 || Math.abs(x - m.x1) < 0.0115);
}
/* Courbe souple qui passe par des points (Catmull-Rom), à donner à `semer` */
function courbe(P) {
  const r = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i - 1] || [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], b = P[i], c = P[i + 1];
    const d = P[i + 2] || [2 * c[0] - b[0], 2 * c[1] - b[1]];
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      r.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
    }
  }
  r.push(P[P.length - 1]);
  return r;
}

/* Pont debout au bord du vide : c'est un grand domino. Sa pointe retombe sur
   l'autre rive et frappe le premier domino. `sens` : 1 vers la droite, -1 vers
   la gauche. Le domino à frapper se met à PONT_PORTEE de son pied. */
const PONT_L = 0.28, PONT_PORTEE = 0.285;
function pont(x, z, h, sens) {
  return { x: x, y: h, z: z, w: 0.022, h: PONT_L, d: 0.11, m: 0.09, pivot: { x: x + 0.011 * (sens || 1), y: h }, charniere: true };
}

/* Bascule : la bille attend en bas à gauche, le poids tombe à droite, la
   planche se renverse et la bille part vers la droite. */
function bascule(x, z) {
  const H = 0.05, D = 0.21, a = Math.asin((H - 0.006) / D);
  return {
    piece: { x: x, y: H - 0.006, z: z, w: D * 2, h: 0.012, d: 0.17, m: 0.05, fr: 1.2, rz: a, pivot: { x: x, y: H }, charniere: true },
    poids: { x: x + 0.165, y: 0.13, z: z - 0.109, w: 0.05, h: 0.06, d: 0.045, m: 0.24, fr: 0.7, genre: 'poids' },
    /* la bille touche la planche et sa butée */
    bille: { x: x - 0.17, z: z + 0.048, h: H + 0.006 / Math.cos(a) - 0.17 * Math.tan(a) + 0.045 / Math.cos(a) - 0.045 },
    /* juste au-delà du bout de la planche : plus près, elle la coincerait */
    butee: { x: x - 0.221, y: 0.05, z: z + 0.048, w: 0.01, h: 0.1, d: 0.08 },
    /* retient le poids au bout de la planche, à côté du passage de la bille */
    cale: { x: x + 0.224, y: 0.045, z: z - 0.046, w: 0.01, h: 0.09, d: 0.078 },
    /* deux guides gardent la bille dans l'axe à la sortie */
    guideA: { x: x + 0.262, y: 0.02, z: z + 0.048 + 0.054, w: 0.085, h: 0.04, d: 0.008 },
    guideB: { x: x + 0.262, y: 0.02, z: z + 0.048 - 0.054, w: 0.085, h: 0.04, d: 0.008 },
    chevalet: { x: x, y: 0.0145, z: z, w: 0.026, h: 0.029, d: 0.15 },
  };
}

/* Château de dominos : des étages posés sur des planches, le rouge au sommet.
   x = premier domino de la base, la chaîne arrive par la gauche. */
function chateau(x, z, base) {
  const P = 0.062, E = 0.01, fixes = [], pieces = [];
  let cible = null;
  for (let e = 0; e < base; e++) {
    const n = base - e, x0 = x + e * P / 2, h = e * (CONFIG.DOM_H + E);
    for (let i = 0; i < n; i++) {
      const d = { x: x0 + i * P, z: z, rot: Math.PI / 2, h: h };
      if (n === 1) cible = d; else fixes.push(d);
    }
    if (n > 1) pieces.push({ x: x0 + (n - 1) * P / 2, y: h + CONFIG.DOM_H, z: z, w: (n - 1) * P + 0.03, h: E, d: 0.06, m: 0.03 });
  }
  return { fixes: fixes, pieces: pieces, cible: cible };
}

const MONDES = [(LANGUE==="en"?"The chain":LANGUE==="es"?"La cadena":LANGUE==="eo"?"La ĉeno":'La chaîne'), (LANGUE==="en"?"The heights":LANGUE==="es"?"Las alturas":LANGUE==="eo"?"La altaĵoj":'Les hauteurs'), (LANGUE==="en"?"The crossings":LANGUE==="es"?"Los pasos":LANGUE==="eo"?"La transirejoj":'Les passages'), (LANGUE==="en"?"The big crash":LANGUE==="es"?"El gran estruendo":LANGUE==="eo"?"La granda bruego":'Le grand fracas')];

const BASC = bascule(0, 0);
const BASC2 = bascule(-0.14, 0);
const CHATEAU4 = chateau(0.19, 0.03, 4);
const CHATEAU3 = chateau(0.36, BASC2.bille.z, 3);

const NIVEAUX = [
  /* ===== Monde 1 : la chaîne ===== */
  {
    id: 'ligne',
    chemin: [[-0.16, 0], [0.06, 0]],
    nom: (LANGUE==="en"?"The straight line":LANGUE==="es"?"La línea recta":LANGUE==="eo"?"La rekta linio":'La ligne droite'),
    stock: 3,
    garde: 1,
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
    chemin: [[-0.14, -0.25], [-0.02, -0.25], [0.14, -0.235], [0.25, -0.17], [0.295, -0.07], [0.30, 0.02]],
    nom: (LANGUE==="en"?"The bend":LANGUE==="es"?"La curva":LANGUE==="eo"?"La kurbo":'Le virage'),
    stock: 9,
    garde: 2,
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
    guide: [[-0.58, -0.25], ...courbe([[-0.14, -0.25], [-0.02, -0.25], [0.14, -0.235], [0.25, -0.17], [0.295, -0.07], [0.30, 0.02]]), [0.30, 0.24]],
    aide: (LANGUE==="en"?"Build the left-to-right bend to link green to red":LANGUE==="es"?"Construye la curva de izquierda a derecha para unir el verde con el rojo":LANGUE==="eo"?"Konstruu la kurbon de maldekstre dekstren por ligi verdon al ruĝo":'Construis le virage de gauche à droite pour relier le vert au rouge'),
  },
  {
    id: 'slalom',
    chemin: [[-0.325, -0.28], [-0.279, -0.271], [-0.24, -0.245], [-0.214, -0.206], [-0.205, -0.16], [-0.205, -0.105]],
    chemin2: [[0.135, 0.18], [0.181, 0.171], [0.22, 0.145], [0.246, 0.106], [0.255, 0.06], [0.255, 0.005]],
    nom: (LANGUE==="en"?"The slalom":LANGUE==="es"?"El eslalon":LANGUE==="eo"?"La slalomo":'Le slalom'),
    stock: 8,
    garde: 2,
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
    id: 'fourche',
    chemin: [[-0.215, -0.024], [-0.168, -0.03], [-0.125, -0.048], [-0.088, -0.077], [-0.059, -0.114], [-0.031, -0.151]],
    chemin2: [[-0.215, 0.024], [-0.168, 0.03], [-0.125, 0.048], [-0.088, 0.077], [-0.059, 0.114], [-0.031, 0.151]],
    nom: (LANGUE==="en"?"The fork":LANGUE==="es"?"La horquilla":LANGUE==="eo"?"La forko":'La fourche'),
    stock: 8,
    garde: 2,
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

  /* ===== Monde 2 : les hauteurs ===== */
  {
    id: 'etage',
    chemin: [[-0.325, 0], [0.275, 0]],
    nom: (LANGUE==="en"?"The step":LANGUE==="es"?"El escalón":LANGUE==="eo"?"La etaĝo":"L'étage"),
    stock: 9,
    garde: 1,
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
    chemin: [[-0.27, 0], [-0.105, 0]],
    chemin2: [[-0.105, 0], [0.06, 0]],
    chemin3: [[0.06, 0], [0.225, 0]],
    nom: (LANGUE==="en"?"The descent":LANGUE==="es"?"La bajada":LANGUE==="eo"?"La malsupreniro":'La descente'),
    stock: 7,
    garde: 1,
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
    id: 'bille',
    chemin: [[-0.55, 0], [-0.41, 0]],
    chemin2: [[0.18, 0], [0.345, 0]],
    nom: (LANGUE==="en"?"The marble":LANGUE==="es"?"La canica":LANGUE==="eo"?"La globeto":'La bille'),
    stock: 3,
    garde: 1,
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
    chemin: [[-0.585, 0], [-0.415, 0]],
    chemin2: [[-0.22, 0], [-0.065, 0]],
    chemin3: [[0.47, 0], [0.58, 0]],
    bord: { x: -0.36, z: 0, rot: Math.PI / 2 },
    nom: (LANGUE==="en"?"The cliff":LANGUE==="es"?"El acantilado":LANGUE==="eo"?"La klifo":'La falaise'),
    stock: 6,
    garde: 2,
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

  /* ===== Monde 3 : les passages ===== */
  {
    id: 'detour',
    nom: (LANGUE==="en"?"The detour":LANGUE==="es"?"El rodeo":LANGUE==="eo"?"La ĉirkaŭiro":'Le détour'),
    stock: 12,
    garde: 3,
    fixes: [...chaineDominos(-0.60, 0.02, 90, 3), ...chaineDominos(0.22, 0.02, 90, 5)],
    starter: { x: -0.655, z: 0.02, rot: Math.PI / 2 },
    cible: { x: 0.495, z: 0.02, rot: Math.PI / 2 },
    marches: [],
    obstacles: [
      { t: 'livres', x: -0.13, z: -0.05, w: 0.15, d: 0.24, rot: 0.15, n: 3 },
      { t: 'tasse', x: -0.17, z: 0.29, r: 0.07, rot: 2.4 },
    ],
    chemin: [[-0.49, 0.02], [-0.38, 0.04], [-0.26, 0.13], [-0.13, 0.165], [0.0, 0.13], [0.11, 0.04], [0.22, 0.02]],
    aide: (LANGUE==="en"?"No more line to follow. Find your way between the books and the cup":LANGUE==="es"?"Ya no hay línea que seguir. Busca tu camino entre los libros y la taza":LANGUE==="eo"?"Ne plu estas linio por sekvi. Trovu vian vojon inter la libroj kaj la taso":'Plus de ligne à suivre. Trouve ton chemin entre les livres et la tasse'),
  },
  {
    id: 'pont',
    nom: (LANGUE==="en"?"The bridge":LANGUE==="es"?"El puente":LANGUE==="eo"?"La ponto":'Le pont'),
    stock: 12,
    garde: 2,
    fixes: [
      ...chaineDominos(-0.60, -0.16, 90, 2),
      { x: -0.10 + PONT_PORTEE, z: 0.10, rot: Math.PI / 2 }, ...chaineDominos(-0.10 + PONT_PORTEE + 0.055, 0.10, 90, 1),
    ],
    starter: { x: -0.655, z: -0.16, rot: Math.PI / 2 },
    cible: { x: 0.50, z: 0.10, rot: Math.PI / 2 },
    marches: [{ x0: -0.72, x1: -0.085, h: 0.12, zw: 0.56 }, { x0: 0.135, x1: 0.60, h: 0.12, zw: 0.56 }],
    pieces: [pont(-0.10, 0.10, 0.12)],
    interdits: [{ x0: -0.09, x1: 0.14, z0: -0.45, z1: 0.45 }],
    chemin: [[-0.545, -0.16], [-0.44, -0.145], [-0.34, -0.04], [-0.25, 0.08], [-0.10, 0.10]],
    chemin2: [[0.24, 0.10], [0.50, 0.10]],
    aide: (LANGUE==="en"?"Drop the bridge across the gap, then carry on along the other side":LANGUE==="es"?"Haz caer el puente sobre el vacío y sigue por la otra orilla":LANGUE==="eo"?"Faligu la ponton trans la breĉon, poste daŭrigu sur la alia flanko":'Fais tomber le pont en travers du vide, puis continue sur l’autre rive'),
  },
  {
    id: 'bascule',
    miroir: true,
    nom: (LANGUE==="en"?"The seesaw":LANGUE==="es"?"El balancín":LANGUE==="eo"?"La baskulo":'La bascule'),
    stock: 9,
    garde: 2,
    fixes: [...chaineDominos(-0.60, -0.33, 90, 9), ...chaineDominos(BASC.piece.x + 0.31, BASC.bille.z, 90, 2)],
    starter: { x: -0.655, z: -0.33, rot: Math.PI / 2 },
    cible: { x: 0.56, z: BASC.bille.z, rot: Math.PI / 2 },
    marches: [{ x0: -0.72, x1: 0.34, h: 0.13, zw: 0.345, z: -0.2715 }],
    pieces: [BASC.piece, BASC.poids],
    billes: [BASC.bille],
    rampes: [BASC.butee, BASC.cale, BASC.guideA, BASC.guideB, BASC.chevalet],
    interdits: [{ x0: -0.26, x1: 0.36, z0: -0.09, z1: 0.13 }],
    chemin: [[-0.16, -0.33], [-0.03, -0.325], [0.06, -0.285], [0.13, -0.21], [BASC.poids.x, BASC.poids.z + 0.01]],
    chemin2: [[BASC.piece.x + 0.365, BASC.bille.z], [0.56, BASC.bille.z]],
    aide: (LANGUE==="en"?"Push the brass weight onto the plank, it tips over and releases the marble":LANGUE==="es"?"Empuja la pesa de latón sobre la tabla, se inclina y suelta la canica":LANGUE==="eo"?"Puŝu la latunan pezilon sur la tabulon, ĝi kliniĝas kaj liberigas la globeton":'Pousse le poids de laiton sur la planche, elle se renverse et lâche la bille'),
  },
  {
    id: 'deuxponts',
    nom: (LANGUE==="en"?"The two bridges":LANGUE==="es"?"Los dos puentes":LANGUE==="eo"?"La du pontoj":'Les deux ponts'),
    stock: 17,
    garde: 3,
    fixes: [
      ...chaineDominos(-0.60, -0.24, 90, 7),
      { x: -0.10 + PONT_PORTEE, z: -0.24, rot: Math.PI / 2 }, { x: -0.10 + PONT_PORTEE + 0.055, z: -0.24, rot: Math.PI / 2 },
      { x: 0.15 - PONT_PORTEE, z: 0.24, rot: -Math.PI / 2 }, ...chaineDominos(0.15 - PONT_PORTEE - 0.055, 0.24, -90, 3),
    ],
    starter: { x: -0.655, z: -0.24, rot: Math.PI / 2 },
    cible: { x: -0.50, z: 0.24, rot: -Math.PI / 2 },
    marches: [{ x0: -0.72, x1: -0.085, h: 0.12, zw: 0.74 }, { x0: 0.135, x1: 0.60, h: 0.12, zw: 0.74 }],
    pieces: [pont(-0.10, -0.24, 0.12), pont(0.15, 0.24, 0.12, -1)],
    interdits: [{ x0: -0.09, x1: 0.14, z0: -0.45, z1: 0.45 }],
    chemin: [[-0.27, -0.24], [-0.10, -0.24]],
    chemin2: [[0.24, -0.24], [0.36, -0.215], [0.45, -0.12], [0.475, 0.0], [0.45, 0.12], [0.36, 0.215], [0.27, 0.24], [0.15, 0.24]],
    chemin3: [[-0.30, 0.24], [-0.50, 0.24]],
    aide: (LANGUE==="en"?"One bridge out, one bridge back":LANGUE==="es"?"Un puente para ir, otro para volver":LANGUE==="eo"?"Unu ponto por iri, unu ponto por reveni":'Un pont pour aller, un pont pour revenir'),
  },

  /* ===== Monde 4 : le grand fracas ===== */
  {
    id: 'cloche',
    miroir: true,
    nom: (LANGUE==="en"?"The bell":LANGUE==="es"?"La campana":LANGUE==="eo"?"La sonorilo":'La cloche'),
    stock: 15,
    garde: 2,
    fixes: [...chaineDominos(-0.60, 0.24, 90, 3), ...chaineDominos(0.29, -0.20, 90, 2)],
    starter: { x: -0.655, z: 0.24, rot: Math.PI / 2 },
    cloches: [{ x: 0.40, z: -0.20, rot: Math.PI / 2 }],
    marches: [{ x0: 0.18, x1: 0.56, h: 0.02, zw: 0.34, z: -0.20 }],
    obstacles: [
      { t: 'tasse', x: -0.22, z: 0.20, r: 0.07, rot: 0.6 },
      { t: 'livres', x: 0.03, z: 0.17, w: 0.20, d: 0.14, rot: -0.2, n: 2, c: 1 },
      { t: 'livres', x: -0.34, z: -0.27, w: 0.16, d: 0.22, rot: 0.1, n: 4, c: 2 },
    ],
    chemin: [[-0.49, 0.24], [-0.40, 0.21], [-0.31, 0.08], [-0.20, -0.06], [-0.06, -0.165], [0.08, -0.20], [0.29, -0.20]],
    aide: (LANGUE==="en"?"Ring the bell, up there behind the books":LANGUE==="es"?"Haz sonar la campana, allí arriba tras los libros":LANGUE==="eo"?"Sonigu la sonorilon, tie supre malantaŭ la libroj":'Fais sonner la cloche, là-haut derrière les livres'),
  },
  {
    id: 'chateau',
    nom: (LANGUE==="en"?"The castle":LANGUE==="es"?"El castillo":LANGUE==="eo"?"La kastelo":'Le château'),
    stock: 11,
    garde: 2,
    fixes: [...chaineDominos(-0.60, -0.26, 90, 4), ...CHATEAU4.fixes],
    starter: { x: -0.655, z: -0.26, rot: Math.PI / 2 },
    cible: CHATEAU4.cible,
    pieces: CHATEAU4.pieces,
    marches: [],
    obstacles: [{ t: 'livres', x: -0.10, z: -0.24, w: 0.22, d: 0.15, rot: -0.1, n: 3, c: 1 }],
    chemin: [[-0.435, -0.26], [-0.33, -0.235], [-0.25, -0.13], [-0.16, -0.02], [-0.04, 0.03], [CHATEAU4.fixes[0].x, 0.03]],
    aide: (LANGUE==="en"?"Ten balanced dominoes. Hit the base head-on to bring it all down":LANGUE==="es"?"Diez fichas en equilibrio. Golpea la base de frente para derribarlo todo":LANGUE==="eo"?"Dek domenoj en ekvilibro. Trafu la bazon rekte por faligi ĉion":'Dix dominos en équilibre. Frappe la base bien en face pour tout abattre'),
  },
  {
    id: 'clochers',
    nom: (LANGUE==="en"?"The two bell towers":LANGUE==="es"?"Los dos campanarios":LANGUE==="eo"?"La du sonorilturoj":'Les deux clochers'),
    stock: 15,
    garde: 3,
    fixes: [...chaineDominos(-0.60, 0, 90, 5), { x: -0.325, z: -0.024, rot: Math.PI / 2 }, { x: -0.325, z: 0.024, rot: Math.PI / 2 },
      ...chaineDominos(0.085, -0.27, 90, 5), ...chaineDominos(0.085, 0.27, 90, 5)],
    starter: { x: -0.655, z: 0, rot: Math.PI / 2 },
    cloches: [{ x: 0.36, z: -0.27, rot: Math.PI / 2 }, { x: 0.36, z: 0.27, rot: Math.PI / 2 }],
    marches: [],
    obstacles: [{ t: 'livres', x: 0.02, z: 0, w: 0.20, d: 0.26, rot: 0, n: 3, c: 2 }],
    chemin: [[-0.325, -0.024], [-0.23, -0.06], [-0.15, -0.165], [-0.04, -0.25], [0.085, -0.27]],
    chemin2: [[-0.325, 0.024], [-0.23, 0.06], [-0.15, 0.165], [-0.04, 0.25], [0.085, 0.27]],
    aide: (LANGUE==="en"?"One chain, two bells. Both must ring":LANGUE==="es"?"Una sola cadena, dos campanas. Deben sonar las dos":LANGUE==="eo"?"Unu sola ĉeno, du sonoriloj. Ambaŭ devas soni":'Une seule chaîne, deux cloches. Les deux doivent sonner'),
  },
  {
    id: 'fracas',
    miroir: true,
    nom: (LANGUE==="en"?"The big crash":LANGUE==="es"?"El gran estruendo":LANGUE==="eo"?"La granda bruego":'Le grand fracas'),
    stock: 9,
    garde: 2,
    fixes: [
      ...chaineDominos(-0.64, -0.29, 90, 1),
      { x: -0.43 + PONT_PORTEE, z: -0.29, rot: Math.PI / 2 }, { x: -0.43 + PONT_PORTEE + 0.055, z: -0.29, rot: Math.PI / 2 },
      ...CHATEAU3.fixes,
    ],
    starter: { x: -0.695, z: -0.29, rot: Math.PI / 2 },
    cible: CHATEAU3.cible,
    marches: [{ x0: -0.72, x1: -0.415, h: 0.13, zw: 0.30, z: -0.25 }, { x0: -0.195, x1: 0.21, h: 0.13, zw: 0.345, z: -0.2715 }],
    pieces: [pont(-0.43, -0.29, 0.13), BASC2.piece, BASC2.poids, ...CHATEAU3.pieces],
    billes: [BASC2.bille],
    rampes: [BASC2.butee, BASC2.cale, BASC2.guideA, BASC2.guideB, BASC2.chevalet],
    interdits: [{ x0: -0.42, x1: -0.19, z0: -0.45, z1: -0.09 }, { x0: -0.38, x1: 0.20, z0: -0.09, z1: 0.13 }],
    chemin: [[-0.64, -0.29], [-0.43, -0.29]],
    chemin2: [[-0.09, -0.29], [-0.03, -0.27], [0.01, -0.22], [BASC2.poids.x, BASC2.poids.z]],
    chemin3: [[0.17, BASC2.bille.z], [CHATEAU3.fixes[0].x, CHATEAU3.fixes[0].z]],
    aide: (LANGUE==="en"?"The bridge, the seesaw, the marble, the castle. All in one chain":LANGUE==="es"?"El puente, el balancín, la canica, el castillo. Todo en la misma cadena":LANGUE==="eo"?"La ponto, la baskulo, la globeto, la kastelo. Ĉio en la sama ĉeno":'Le pont, la bascule, la bille, le château. Tout dans la même chaîne'),
  },
];

/* `miroir` : le niveau est écrit vu de l'autre côté de la table. On le retourne
   pour que les hautes plateformes soient au fond et ne cachent rien. */
function retourner(n) {
  const z = o => { o.z = -(o.z || 0); }, d = o => { z(o); if (o.rot !== undefined) o.rot = Math.PI - o.rot; };
  const fait = new Set(), une = (o, f) => { if (o && !fait.has(o)) { fait.add(o); f(o); } };
  for (const o of [n.starter, n.cible, ...(n.cibles || []), ...n.fixes, ...(n.cloches || [])]) une(o, d);
  for (const o of [...n.marches, ...(n.pieces || []), ...(n.billes || []), ...(n.rampes || [])]) une(o, z);
  for (const o of n.obstacles || []) une(o, q => { z(q); q.rot = -(q.rot || 0); });
  n.interdits = (n.interdits || []).map(i => ({ x0: i.x0, x1: i.x1, z0: -i.z1, z1: -i.z0 }));
  for (const c of [n.chemin, n.chemin2, n.chemin3]) if (c) for (const p of c) p[1] = -p[1];
}
for (const n of NIVEAUX) if (n.miroir) retourner(n);

/* Solutions de référence, calculées une fois : jamais affichées */
for (const n of NIVEAUX) {
  if (!n.chemin) continue;
  const c = [n.chemin, n.chemin2, n.chemin3].filter(Boolean).map(courbe), bord = n.bord ? [n.bord] : [];
  const tenir = max => { let r, pas = 0.054; do { r = c.flatMap(p => semer(p, pas, n.marches)).concat(bord); pas += 0.002; } while (r.length > max); return r; };
  n.solution = tenir(n.stock);
  n.solution2 = tenir(n.stock - n.garde);
}
