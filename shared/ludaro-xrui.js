/* =====================================================================
   LUDARO — Interface immersive partagée (AR casque)
   ---------------------------------------------------------------------
   En casque, le HTML n'est pas composé dans la scène : l'interface doit
   vivre en 3D. Ce module fournit l'interface commune à tous les jeux,
   pour qu'ils partagent la même apparence et les mêmes gestes.

   Règle d'ensemble : session à plat -> DOM/HTML du jeu ; session
   immersive -> cette interface. Les libellés et couleurs viennent des
   tokens partagés (ludaro-tokens.js), jamais de valeurs écrites en dur.

   L'interface est du MOBILIER, pas un affichage collé au regard. Rien
   ne suit la tête : chaque pièce est posée dans le décor, orientée une
   fois par le jeu, et on la retrouve toujours au même endroit. Trois
   pièces, en menuiserie noyer :

     TABLEAU   plaque lisible dans un cadre noyer, portée par deux
               montants. Ce qu'on lit : titre, stats, score, message,
               légende, aide. Rien à toucher, donc non pickable.

     PUPITRE   plan incliné en noyer, à portée de main, dans lequel sont
               encastrées de vraies touches en bois qui s'enfoncent :
               Menu · Son à gauche, la touche d'action
               accentuée à droite. C'est le seul accent coloré.

     MENU      panneau qui se dresse à la demande, là où on peut le lire
               ET le pointer. Masqué tant qu'on n'appuie pas sur
               « Choisir un niveau » dans le menu du casque.

   On lit devant, on appuie sous les mains : jamais besoin de chercher où
   est passée une commande en changeant de jeu.

   LISIBILITÉ. Les plaques sont dessinées pour une lecture à 0,75 m
   (hauteur de capitale ~1,5 à 2° d'angle visuel). Une pièce posée plus
   loin doit être agrandie d'autant, sinon elle n'est plus lisible : c'est
   le rôle de `echelle`, qu'un jeu calcule depuis la distance réelle au
   joueur (voir `echellePour`). Ne jamais poser une pièce loin en gardant
   echelle: 1.

   MATIÈRE. Le bois est éclairé par la scène, les plaques et les légendes
   des touches sont en rendu non éclairé : lisibles pareil en VR sombre et
   en AR passthrough, insensibles à l'éclairage du jeu qui les accueille.

   Appuis : les touches sont de vrais meshes pickables, le rayon de la
   manette les actionne via leur ActionManager. Elles acceptent en plus
   l'appui à la main (voir `toucheSous` / `presserTouche`), pour les jeux
   qui se jouent sans manette. Les deux passent par le même verrou, il n'y
   a donc pas de double déclenchement.

   Dépendances : babylon.js, babylon.gui.min.js, ludaro-tokens.js.

   Utilisation :
     const ui = LudaroXRUI.creer(scene, {
       tableau: { position: new BABYLON.Vector3(0, 1.2, -1.5), echelle: 1.8,
                  poseSur: 0.78 },
       pupitre: { position: new BABYLON.Vector3(0, 0.78, -0.58) },
       menu:    { position: new BABYLON.Vector3(0, 1.05, -0.72) },
       onAction:   () => { ... },
       onMenu:     () => casque.ouvrir(),
       onSon:      () => { ... },
     });
     ui.setTitre('Dominos · Niveau 2');
     ui.setHUD([{ k: 'Stock', pips: { n: 5, on: 3 } }, { k: 'Score', v: '120' }]);
     ui.setLegende([{ c: '#2f9e57', t: 'Départ : le domino vert tombe en premier' }]);
     ui.setMessage('Réussi !', '+40 points');
     ui.setAide('Approche la main du plateau et serre la gâchette');
     ui.setAction({ label: 'Lancer', kind: 'go' });
     ui.setSon(true);
     ui.setMenu({ titre: 'Niveaux', msg: '…', items: [...] });
     ui.setEnabled(etat.enXR);
     ui.toucheSous(pointMonde) -> id|null   // survol d'une main
     ui.presserTouche(id)                   // appui d'une main
     ui.update(dt);                         // dans la boucle de rendu
   ===================================================================== */
(function (glob) {
  'use strict';

  var T = glob.LudaroTokens;

  /* Géométrie, en mètres. Les plaques sont pensées pour être lues à
     DIST_LISIBLE ; `echelle` les agrandit quand le jeu les pose plus loin. */
  var DIST_LISIBLE = 0.75;
  var PAN_L = 0.44, PAN_H = 0.30;   // plaque du tableau
  var MEN_L = 0.42, MEN_H = 0.54;   // plaque du menu
  var PPM = 2200;                   // pixels par mètre (résolution des plaques)
  var BORD = 0.018;                 // largeur du cadre noyer autour d'une plaque
  var EP_CADRE = 0.022;             // épaisseur de la caisse derrière la plaque

  /* Pupitre : plan incliné vers le joueur, touches encastrées dedans. */
  var PUP_L = 0.52;                 // largeur du plan de touches
  var PUP_P = 0.13;                 // profondeur du plan de touches
  var PUP_INCL = 30 * Math.PI / 180;
  var PUP_EP = 0.018;               // épaisseur de la planche inclinée
  var TOU_EP = 0.016;               // hauteur d'une touche hors de la planche
  var ENFONCE = 0.005;              // course d'enfoncement d'une touche
  var RAYON_APPUI = 0.055;          // tolérance d'appui à la main autour d'une touche
  var VERROU = 0.25;                // s : anti double déclenchement rayon/main

  /* La touche d'action : pleine quand elle lance, éteinte pendant l'attente.
     Mêmes couleurs que le bouton plein des menus. */
  var PLEIN = { bg: T.color.fort, bgHaut: T.color.accent, ink: T.color.surFort };
  var KINDS = { go: PLEIN, retry: PLEIN, next: PLEIN, wait: { bg: T.color.fond2, bgHaut: T.color.fond2, ink: T.color.doux } };


  /* Fond des touches sobres : le noyer le plus clair des tokens, pour que la
     touche se détache de la planche du pupitre qui est d'un cran plus sombre.
     Sans cet écart, « Niveaux » se lit comme une gravure et pas comme une
     touche qu'on peut enfoncer. */
  var TOU_BOIS = T.color.walnut[1];

  /* Échelle à donner à une pièce posée à `dist` du joueur pour qu'elle reste
     lue sous le même angle qu'à 0,75 m. Réduit autant qu'elle agrandit : le
     plateau du labyrinthe se tient à 0,5 m et ne fait que 0,40 m de côté, une
     pièce à l'échelle 1 y serait plus grande que le jeu lui-même. Bornée des
     deux côtés : au-delà un tableau devient un panneau publicitaire au milieu
     du jeu, en deçà les libellés passent sous la résolution du casque. */
  function echellePour(dist, min, max) {
    return Math.min(Math.max(dist / DIST_LISIBLE, min || 0.55), max || 2.4);
  }

  /* ---------------------------------------------------------------
     Fabriques de bas niveau
     --------------------------------------------------------------- */

  /* Plaque GUI en rendu non éclairé : lisible pareil en VR sombre et en
     AR passthrough, et insensible à l'éclairage du jeu qui l'accueille.

     L'AVANT d'un CreatePlane regarde -Z (vérifié sur page de test : à lacet
     nul, un plan ne montre que sa face arrière, texte en miroir). Le demi-tour
     le remet face à +Z, qui est la convention de tout ce module : le jeu pose
     ensuite chaque pièce par le lacet de son pivot, sans avoir à connaître ce
     détail. Du temps du billboard la question ne se posait pas, Babylon
     orientait la plaque lui-même. */
  /* Dans un jeu dont la caméra du casque ne passe pas par le rendu de la
     scène (`couleursExactes`), une matière ordinaire sort beaucoup trop sombre. */
  var exactes = false;
  function couleurs(m) { if (exactes) m.imageProcessingConfiguration = new BABYLON.ImageProcessingConfiguration(); }

  function plaque(scene, nom, l, h, pickable) {
    var mesh = BABYLON.MeshBuilder.CreatePlane(nom, { width: l, height: h }, scene);
    mesh.rotation.y = Math.PI;
    mesh.isPickable = !!pickable;
    var adt = BABYLON.GUI.AdvancedDynamicTexture.CreateForMesh(
      mesh, Math.round(l * PPM), Math.round(h * PPM), !!pickable);

    /* Repeindre TOUTE la plaque à chaque changement, et pas seulement le
       rectangle que Babylon croit sali.

       Par défaut, la GUI n'efface que la zone des contrôles qu'elle sait avoir
       bougé. Le calcul suppose que la taille d'un contrôle est connue avant de
       le dessiner, ce qui est faux pour un texte qui se met à la hauteur de son
       contenu (l'aide du bas) : sa vraie hauteur ne sort qu'APRÈS la mise en
       page. Le rectangle à effacer était donc calculé sur la hauteur de l'état
       précédent, et le bas de l'ancien texte survivait au repeint : on lisait
       l'écran d'avant en dessous du nouveau, tranché net à la limite de la zone
       effacée. Ça ne se voyait qu'au changement d'état (une ligne de chrono qui
       disparaît décale toute la colonne), d'où le « parfois » du symptôme.

       Effacer tout coûte un remplissage de canvas, et seulement quand une
       valeur change vraiment : tous les setteurs plus bas comparent avant
       d'écrire. */
    adt.useInvalidateRectOptimization = false;

    var m = mesh.material;
    m.emissiveTexture = adt;
    m.opacityTexture = adt;
    m.diffuseColor = new BABYLON.Color3(0, 0, 0);
    m.specularColor = new BABYLON.Color3(0, 0, 0);
    m.disableLighting = true;
    m.backFaceCulling = false;
    couleurs(m);
    return { mesh: mesh, adt: adt };
  }

  /* Cadre noyer autour d'une plaque : caisse pleine posée juste derrière,
     débordant de BORD sur tout le pourtour. C'est ce qui fait la différence
     entre « une plaque qui flotte » et « un tableau accroché quelque part ». */
  function cadre(scene, nom, l, h, parent) {
    var c = BABYLON.MeshBuilder.CreateBox(nom, {
      width: l + BORD * 2, height: h + BORD * 2, depth: EP_CADRE
    }, scene);
    c.material = T.matNoyer(scene, nom + (LANGUE==="en"?"Walnut":LANGUE==="es"?"Nogal":LANGUE==="eo"?"Juglando":'Noyer'));
    c.isPickable = false;
    c.parent = parent;
    /* la plaque regarde +Z, la caisse se range donc derrière, en -Z */
    c.position.z = -(EP_CADRE / 2) - 0.0012;
    return c;
  }

  var EP_CARTE = 2;                 // trait du cadre de la carte, en pixels de plaque

  function carte(adt, nom) {
    var r = new BABYLON.GUI.Rectangle(nom);
    r.width = '100%';
    r.height = '100%';
    r.cornerRadius = 26;
    r.thickness = EP_CARTE;
    r.color = T.color.filet;
    r.background = T.color.fond;
    adt.addControl(r);
    return r;
  }

  /* Largeur utile d'une colonne posée dans une carte, en pixels de plaque.

     À calculer, et surtout pas à obtenir avec un padding sur la colonne : dans
     la GUI de Babylon, une marge posée sur un contrôle en largeur 100 % le
     DÉCALE sans le rétrécir. La colonne du tableau faisait ainsi 964 px de large
     en partant de x = 36 sur une plaque de 968 : elle débordait de 32 px dans le
     vide à droite, et le texte qui se replie était mis en page sur cette largeur
     fantôme. Résultat, chaque ligne repliée était tranchée en plein mot au bord
     de la plaque (« Il faut les deux ma » au lieu de « les deux mains »). Une
     largeur explicite, elle, est la même pour la mise en page et pour le rendu. */
  function largeurColonne(l, marge) {
    return Math.round(l * PPM) - EP_CARTE * 2 - marge * 2;
  }

  function texte(nom, txt, taille, couleur, police) {
    var t = new BABYLON.GUI.TextBlock(nom, txt || '');
    t.fontSize = taille;
    t.color = couleur;
    t.fontFamily = police || T.font.sans;
    t.textHorizontalAlignment = BABYLON.GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;
    t.textVerticalAlignment = BABYLON.GUI.Control.VERTICAL_ALIGNMENT_CENTER;
    return t;
  }

  function coinsArrondis(ctx, x, y, l, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + l, y, x + l, y + h, r);
    ctx.arcTo(x + l, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + l, y, r);
    ctx.closePath();
  }

  /* ---------------------------------------------------------------
     Touche : un vrai volume de bois qu'on enfonce
     ---------------------------------------------------------------
     Corps en noyer éclairé par la scène, légende en rendu non éclairé sur
     la face du dessus. L'appui la fait descendre de 5 mm : le retour est
     dans l'objet, pas dans un halo. */
  function touche(scene, nom, o) {
    var root = new BABYLON.TransformNode('tou_' + nom, scene);

    var corps = BABYLON.MeshBuilder.CreateBox('touCorps_' + nom, {
      width: o.l, height: TOU_EP, depth: o.p
    }, scene);
    corps.parent = root;
    corps.isPickable = true;
    var mat = T.matNoyer(scene, 'touNoyer_' + nom);
    corps.material = mat;

    /* Légende : plaque fine posée sur la face du dessus. L'avant d'un plan
       regarde -Z, c'est donc rotation.x = +90° qui l'envoie regarder le ciel
       (avec -90° elle regarde le sol et le back-face culling l'efface). Mais
       ce même quart de tour couche le haut du canvas du côté du joueur, ce qui
       met la légende la tête en bas : wAng la retourne d'un demi-tour dans le
       plan, autour de son centre. Les deux ont été vérifiés sur page de test.
       On la lit alors à l'endroit en baissant les yeux sur le pupitre. */
    var lFace = o.l - 0.005, pFace = o.p - 0.005;
    var face = BABYLON.MeshBuilder.CreatePlane('touFace_' + nom, {
      width: lFace, height: pFace
    }, scene);
    face.parent = corps;
    face.rotation.x = Math.PI / 2;
    face.position.y = TOU_EP / 2 + 0.0007;
    face.isPickable = false;

    var W = Math.max(64, Math.round(lFace * PPM));
    var H = Math.max(64, Math.round(pFace * PPM));
    var dt = new BABYLON.DynamicTexture('touDT_' + nom, { width: W, height: H }, scene, true);
    dt.wAng = Math.PI;
    var matFace = new BABYLON.StandardMaterial('touFaceMat_' + nom, scene);
    matFace.emissiveTexture = dt;
    matFace.diffuseColor = new BABYLON.Color3(0, 0, 0);
    matFace.specularColor = new BABYLON.Color3(0, 0, 0);
    matFace.disableLighting = true;
    couleurs(matFace);
    face.material = matFace;

    var etat = {
      label: o.label || '',
      bg: o.bg || TOU_BOIS,
      ink: o.ink || T.color.texte,
      taille: o.taille || 0.4,   // fraction de la hauteur de la face
      police: o.police || T.font.sans,
      graisse: o.graisse || '600'
    };

    function dessiner() {
      var ctx = dt.getContext();
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = etat.bg;
      coinsArrondis(ctx, 0, 0, W, H, Math.min(W, H) * 0.18);
      ctx.fill();
      ctx.fillStyle = etat.ink;
      ctx.font = etat.graisse + ' ' + Math.round(H * etat.taille) + 'px ' + etat.police;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(etat.label, W / 2, H / 2, W * 0.88);   // un libellé long se resserre
      /* Sans ce premier update(), la texture n'est jamais poussée au GPU :
         scene.isReady() reste faux et le chargement s'éternise. */
      dt.update();
    }
    dessiner();

    var pressionT = 0;

    return {
      id: nom,
      root: root,
      corps: corps,
      meshes: [corps, face],
      redessiner: dessiner,

      setLabel: function (v) {
        if (v == null || v === etat.label) return;
        etat.label = v;
        dessiner();
      },

      setCouleurs: function (bg, ink) {
        if (bg === etat.bg && ink === etat.ink) return;
        etat.bg = bg;
        etat.ink = ink;
        dessiner();
      },

      enfoncer: function () { pressionT = 0.14; },

      setEnabled: function (v) {
        root.setEnabled(v);
      },

      update: function (dt_) {
        if (pressionT > 0) {
          pressionT = Math.max(0, pressionT - dt_);
          corps.position.y = -ENFONCE;
        } else if (corps.position.y !== 0) {
          corps.position.y = 0;
        }
      },

      dispose: function () {
        dt.dispose(); matFace.dispose(); mat.dispose();
        face.dispose(); corps.dispose(); root.dispose();
      }
    };
  }

  /* ---------------------------------------------------------------
     Interface complète
     --------------------------------------------------------------- */
  function creer(scene, opts) {
    opts = opts || {};
    exactes = !!opts.couleursExactes;
    var GUI = BABYLON.GUI;
    var meshes = [];   // exposés : les jeux à glow doivent les exclure
    var touches = [];

    var oTab = opts.tableau || {};
    var oPup = opts.pupitre || {};
    var oMen = opts.menu || {};

    /* Racine commune : un jeu dont le décor bouge (le plateau du labyrinthe
       qu'on saisit à la main) la parente à son décor. L'interface fait alors
       corps avec l'objet au lieu de le suivre en flottant. */
    var racine = new BABYLON.TransformNode('ludaroUI', scene);
    if (opts.parent) racine.parent = opts.parent;

    /* Pose une pièce : position, lacet, tangage. Aucun billboard nulle part,
       c'est tout l'objet de ce module. */
    function poser(node, o) {
      if (o.position) node.position.copyFrom(o.position);
      node.rotation.set(o.pitch || 0, o.yaw || 0, 0);
      if (o.echelle) node.scaling.setAll(o.echelle);
    }

    /* ===== TABLEAU (lecture seule, dans le décor, face au joueur) ===== */
    var tabPivot = new BABYLON.TransformNode('ludaroTableau', scene);
    tabPivot.parent = racine;
    var pan = plaque(scene, 'ludaroTableauPlaque', PAN_L, PAN_H, false);
    pan.mesh.parent = tabPivot;
    meshes.push(pan.mesh);
    meshes.push(cadre(scene, 'ludaroTableauCadre', PAN_L, PAN_H, tabPivot));
    poser(tabPivot, oTab);

    /* Montants : deux poteaux noyer qui descendent du bas du cadre jusqu'au
       support sur lequel le tableau est planté (`poseSur` = son altitude
       monde : le plateau de la table, le comptoir…). C'est ce qui pose le
       tableau dans le décor au lieu de le suspendre en l'air. Omettre
       `poseSur` pour un jeu qui l'encastre dans son propre mobilier (le cadre
       du plateau du labyrinthe).

       Tout est calculé en mètres monde puis ramené dans le repère du pivot,
       qui est mis à l'échelle : sans cette division, un tableau agrandi 2x
       pour rester lisible se retrouverait sur des échasses deux fois trop
       longues. */
    var ech = oTab.echelle || 1;
    if (oTab.poseSur != null && oTab.position) {
      var basCadre = oTab.position.y - (PAN_H / 2 + BORD) * ech;
      var hMont = (basCadre - oTab.poseSur) / ech;
      for (var s = -1; s <= 1; s += 2) {
        var mont = BABYLON.MeshBuilder.CreateBox('ludaroTableauMontant', {
          width: 0.024, height: Math.max(hMont, 0.01), depth: 0.024
        }, scene);
        mont.material = T.matNoyer(scene, 'ludaroMontantNoyer');
        mont.isPickable = false;
        mont.parent = tabPivot;
        mont.position.set(s * (PAN_L / 2 + BORD - 0.012),
          -(PAN_H / 2 + BORD) - hMont / 2, -EP_CADRE / 2);
        meshes.push(mont);
      }
    }

    var kT = oTab.texte || 1;   // grossit les lettres du tableau
    function px(n) { return Math.round(n * kT) + 'px'; }
    var panFond = carte(pan.adt, 'tableauFond');
    /* Colonne centrée : le contenu varie (message présent ou non, 2 à 5
       lignes de HUD, légende ou pas). Centrée, elle garde des marges
       équilibrées haut/bas au lieu de laisser un grand vide en bas. */
    var col = new GUI.StackPanel('tableauCol');
    col.isVertical = true;
    col.width = largeurColonne(PAN_L, 34) + 'px';
    col.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_CENTER;
    panFond.addControl(col);

    var titreTxt = texte('titre', '', 46 * kT, T.color.texte);
    titreTxt.height = px(66);
    titreTxt.fontFamily = T.font.titre;
    col.addControl(titreTxt);

    var colHUD = new GUI.StackPanel('hud');
    colHUD.isVertical = true;
    colHUD.adaptHeightToChildren = true;
    col.addControl(colHUD);

    /* Zone de message : n'occupe de la place que quand il y a un message,
       sinon les stats et la légende remonteraient dans le vide. */
    var zoneMsg = new GUI.StackPanel('message');
    zoneMsg.isVertical = true;
    zoneMsg.adaptHeightToChildren = true;
    zoneMsg.paddingTop = '10px';
    zoneMsg.isVisible = false;
    col.addControl(zoneMsg);

    var msgGrandTxt = texte('msgGrand', '', 48 * kT, T.color.texte);
    msgGrandTxt.height = px(62);
    msgGrandTxt.fontFamily = T.font.titre;
    zoneMsg.addControl(msgGrandTxt);

    var msgPetitTxt = texte('msgPetit', '', 30 * kT, T.color.accent, T.font.sans);
    msgPetitTxt.textWrapping = true;
    msgPetitTxt.resizeToFit = true;
    zoneMsg.addControl(msgPetitTxt);

    var colLeg = new GUI.StackPanel('legende');
    colLeg.isVertical = true;
    colLeg.adaptHeightToChildren = true;
    colLeg.paddingTop = '12px';
    col.addControl(colLeg);

    var aideTxt = texte('aide', '', (kT > 1 ? 31 : 24) * kT, kT > 1 ? T.color.texte : T.color.doux, T.font.sans);
    aideTxt.textWrapping = true;
    aideTxt.resizeToFit = true;
    aideTxt.paddingTop = '14px';
    aideTxt.textVerticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP;
    col.addControl(aideTxt);

    /* ===== PUPITRE (les touches, à portée de main) ===== */
    var pupPivot = new BABYLON.TransformNode('ludaroPupitre', scene);
    pupPivot.parent = racine;
    poser(pupPivot, oPup);

    /* Le socle donne l'assise : sans lui, la planche inclinée a l'air
       posée sur rien. */
    var socle = BABYLON.MeshBuilder.CreateBox('ludaroPupitreSocle', {
      width: PUP_L + 0.03, height: 0.026, depth: PUP_P * Math.cos(PUP_INCL) + 0.04
    }, scene);
    socle.material = T.matNoyer(scene, 'ludaroPupitreNoyer');
    socle.isPickable = false;
    socle.parent = pupPivot;
    socle.position.y = 0.013;
    meshes.push(socle);

    /* Planche inclinée : elle bascule vers +Z, donc sa face du dessus se
       relève vers le joueur. Les touches y sont posées à plat, dans son
       repère : elles suivent l'inclinaison sans calcul. */
    var planchePivot = new BABYLON.TransformNode('ludaroPupitrePlan', scene);
    planchePivot.parent = pupPivot;
    planchePivot.position.y = 0.026;
    planchePivot.rotation.x = PUP_INCL;

    var planche = BABYLON.MeshBuilder.CreateBox('ludaroPupitrePlanche', {
      width: PUP_L, height: PUP_EP, depth: PUP_P
    }, scene);
    planche.material = T.matNoyer(scene, 'ludaroPlancheNoyer');
    planche.isPickable = false;
    planche.parent = planchePivot;
    planche.position.y = PUP_EP / 2;
    meshes.push(planche);

    var yTouches = PUP_EP + TOU_EP / 2;

    var verrouT = 0;   // temps restant avant qu'un nouvel appui compte
    var actif = false;
    var bloque = false;   // le menu du casque est ouvert : le pupitre ne répond plus

    function declencher(fn) {
      if (verrouT > 0 || !actif || bloque) return;
      verrouT = VERROU;
      if (fn) fn();
    }

    /* Une touche du pupitre : posée sur la planche, encastrée dans son plan,
       branchée au rayon de la manette par son ActionManager.

       Les touches sont disposées dans un axe `u` orienté comme le joueur,
       u > 0 = sa droite. Il regarde vers -Z (c'est la convention du module :
       chaque pièce lui fait face en +Z), et Babylon est main gauche, donc sa
       droite est en -X : d'où la conversion ici, au seul endroit qui pose. Sans
       cet axe, « l'action à droite » s'écrirait avec un x négatif et toute la
       rangée se lirait à l'envers de ce qu'on croit poser. */
    function poserTouche(nom, o, onPress) {
      var t = touche(scene, nom, o);
      t.root.parent = planchePivot;
      t.root.position.set(-o.u, yTouches, o.z || 0);
      t.corps.actionManager = new BABYLON.ActionManager(scene);
      t.corps.actionManager.registerAction(new BABYLON.ExecuteCodeAction(
        BABYLON.ActionManager.OnPickUpTrigger, function () { onPress(); }));
      touches.push(t);
      meshes.push(t.corps, t.meshes[1]);
      return t;
    }

    /* secondaires à gauche : sobres, jamais accentués */
    var uG = -PUP_L / 2 + 0.045;

    var touMenu = poserTouche('menu', {
      l: 0.115, p: 0.05, label: (LANGUE==="en"?"Menu":LANGUE==="es"?"Menú":LANGUE==="eo"?"Menuo":'Menu'), taille: 0.5, u: uG + 0.0575
    }, function () {
      declencher(function () { touMenu.enfoncer(); if (opts.onMenu) opts.onMenu(); });
    });
    uG += 0.115 + 0.012;

    /* avecSon: false pour un jeu muet (le labyrinthe) : mieux vaut pas de
       touche qu'une touche qui ne fait rien. */
    var touSon = null;
    if (opts.avecSon !== false) {
      touSon = poserTouche('son', {
        l: 0.045, p: 0.05, label: '♪', taille: 0.62, ink: T.color.accent, u: uG + 0.0225
      }, function () {
        declencher(function () { touSon.enfoncer(); if (opts.onSon) opts.onSon(); });
      });
    }

    /* action à droite : la seule touche colorée de toute l'interface. Le vide
       qui la sépare des sobres n'est pas du remplissage : c'est ce qui empêche
       de lancer la partie en visant une autre touche. */
    var touAction = poserTouche('action', {
      l: 0.15, p: 0.062, label: (LANGUE==="en"?"Throw":LANGUE==="es"?"Lanzar":LANGUE==="eo"?"Ĵeti":'Lancer'), taille: 0.42, graisse: '600',
      bg: KINDS.go.bg, ink: KINDS.go.ink, u: PUP_L / 2 - 0.095
    }, function () { actionner(); });

    /* « wait » n'est pas qu'une couleur éteinte : la touche ne répond pas.
       Pendant la chaîne qui tombe ou la manche en cours, un appui au rayon
       ou du coude ne doit pas relancer la partie. */
    function actionner() {
      if (kindCourant === 'wait') return;
      declencher(function () { touAction.enfoncer(); if (opts.onAction) opts.onAction(); });
    }

    /* Touche secondaire optionnelle, sobre, posée juste à gauche de l'action :
       un jeu peut y mettre une commande de plus (ex. bascule d'un mode). Absente
       si `onAction2` n'est pas fourni : les autres jeux ne la voient donc pas. */
    var touAction2 = null;
    if (opts.onAction2) {
      var l2 = opts.action2Width || 0.08;
      /* Posée juste à gauche de l'action, avec un VIDE entre les deux : on part
         du bord gauche de l'action (u_action - demi-largeur = PUP_L/2 - 0.095 -
         0.075), on retire un jeu de 0.022, puis la demi-largeur de cette touche.
         Sans ce calcul, une touche plus large que 0.08 mordait sur l'action. */
      touAction2 = poserTouche('action2', {
        l: l2, p: 0.05, label: opts.action2Label || '·', taille: opts.action2Taille || 0.42,
        u: PUP_L / 2 - 0.095 - 0.075 - 0.022 - l2 / 2
      }, function () {
        declencher(function () { touAction2.enfoncer(); opts.onAction2(); });
      });
    }

    /* ===== MENU (à la demande, là où on le lit et on le pointe) ===== */
    var menPivot = new BABYLON.TransformNode('ludaroMenu', scene);
    menPivot.parent = racine;
    var men = plaque(scene, 'ludaroMenuPlaque', MEN_L, MEN_H, true);
    men.mesh.parent = menPivot;
    meshes.push(men.mesh);
    meshes.push(cadre(scene, 'ludaroMenuCadre', MEN_L, MEN_H, menPivot));
    poser(menPivot, oMen.position ? oMen : oPup);

    var menFond = carte(men.adt, 'menuFond');
    /* Centrée aussi : la liste fait 4 niveaux dans un jeu et 10 dans un
       autre, la carte reste équilibrée dans les deux cas. */
    var menCol = new GUI.StackPanel('menuCol');
    menCol.isVertical = true;
    menCol.width = largeurColonne(MEN_L, 30) + 'px';
    menCol.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_CENTER;
    menFond.addControl(menCol);

    var menTitre = texte('menuTitre', (LANGUE==="en"?"Levels":LANGUE==="es"?"Niveles":LANGUE==="eo"?"Niveloj":'Niveaux'), 52, T.color.texte);
    menTitre.height = '74px';
    menTitre.fontFamily = T.font.titre;
    menCol.addControl(menTitre);

    var menMsg = texte('menuMsg', '', 30, T.color.texte, T.font.sans);
    menMsg.height = '46px';
    menCol.addControl(menMsg);

    /* Pas de liste défilante : en casque on vise au rayon, sans molette, et
       la barre de défilement est presque impossible à attraper. Les niveaux
       au-delà du bas de la plaque devenaient inaccessibles. Une liste longue
       se découpe donc en pages, feuilletées par deux boutons. */
    var menItems = new GUI.StackPanel('menuItems');
    menItems.isVertical = true;
    menItems.width = '860px';
    menItems.adaptHeightToChildren = true;
    menCol.addControl(menItems);

    var menNav = new GUI.StackPanel('menuNav');
    menNav.isVertical = false;
    menNav.height = '96px';
    menNav.paddingTop = '8px';
    menCol.addControl(menNav);

    /* Le menu est la seule pièce qui garde des boutons GUI : c'est une liste
       qu'on lit et qu'on pointe au rayon, pas un geste de la main. Des touches
       de bois pour dix niveaux feraient un clavier illisible. */
    var BORD_BOUTON = T.color.filet;
    function boutonListe(nom, label, o) {
      o = o || {};
      var b = GUI.Button.CreateSimpleButton(nom, label);
      b.cornerRadius = 12;
      b.thickness = o.accent ? 5 : 2;
      b.color = o.accent ? T.color.accent : BORD_BOUTON;
      b.background = T.color.fond2;
      b.textBlock.color = T.color.texte;
      b.textBlock.fontFamily = T.font.sans;
      b.textBlock.fontSize = o.taille || 32;
      b.textBlock.fontWeight = '600';
      return b;
    }

    /* Lecture de gauche à droite : on recule à gauche, on avance à droite. */
    var btnPrec = boutonListe('btnPrec', (LANGUE==="en"?"‹ Previous":LANGUE==="es"?"‹ Anteriores":LANGUE==="eo"?"‹ Antaŭaj":'‹ Précédents'), { taille: 28 });
    btnPrec.width = '260px';
    btnPrec.height = '88px';
    menNav.addControl(btnPrec);

    var menPage = texte('menuPage', '', 28, T.color.doux, T.font.sans);
    menPage.width = '260px';
    menNav.addControl(menPage);

    var btnSuiv = boutonListe('btnSuiv', (LANGUE==="en"?"Next ›":LANGUE==="es"?"Siguientes ›":LANGUE==="eo"?"Sekvaj ›":'Suivants ›'), { taille: 28 });
    btnSuiv.width = '260px';
    btnSuiv.height = '88px';
    menNav.addControl(btnSuiv);

    var btnFermer = boutonListe('btnFermer', (LANGUE==="en"?"Close":LANGUE==="es"?"Cerrar":LANGUE==="eo"?"Fermi":'Fermer'), { taille: 30 });
    btnFermer.width = '260px';
    btnFermer.height = '96px';
    btnFermer.paddingTop = '18px';
    btnFermer.onPointerUpObservable.add(function () { declencher(api.fermerMenu); });
    menCol.addControl(btnFermer);

    /* 8 lignes tiennent sur la plaque ; au-delà, 7 par page pour laisser
       la place aux boutons de page. */
    var MENU_MAX_SANS_PAGE = 8, MENU_PAR_PAGE = 7;
    var menuListe = [];
    var menuPageN = 0;
    var menuParPage = 0, menuTitrePage = null;   // facultatifs, voir setMenu

    function nbPagesMenu() {
      if (menuParPage) return Math.ceil(menuListe.length / menuParPage);
      return menuListe.length <= MENU_MAX_SANS_PAGE
        ? 1 : Math.ceil(menuListe.length / MENU_PAR_PAGE);
    }

    function afficherPageMenu(p) {
      var nb = nbPagesMenu();
      menuPageN = Math.max(0, Math.min(p, nb - 1));
      var parPage = menuParPage || (nb > 1 ? MENU_PAR_PAGE : MENU_MAX_SANS_PAGE);
      if (menuTitrePage) menTitre.text = menuTitrePage(menuPageN);
      var debut = menuPageN * parPage;
      menItems.clearControls();
      menuListe.slice(debut, debut + parPage).forEach(function (it, k) {
        var i = debut + k;
        var b = boutonListe('m' + i, it.label, { accent: it.accent });
        b.width = '780px';
        b.height = '92px';
        b.paddingBottom = '10px';
        /* Nom toujours à gauche, record toujours à droite : les niveaux
           sans record ne doivent pas se recentrer et casser la colonne. */
        b.textBlock.textHorizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;
        b.textBlock.paddingLeft = '22px';
        if (it.temps) {
          /* `couleurTemps` (facultatif) : teinte propre au temps, comme la
             médaille du labyrinthe. */
          var rec = texte('rec' + i, it.temps, 28,
            it.couleurTemps || T.color.doux);
          rec.textHorizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_RIGHT;
          rec.paddingRight = '22px';
          b.addControl(rec);
        }
        b.onPointerUpObservable.add(function () {
          declencher(function () {
            api.fermerMenu();
            if (it.action) it.action();
          });
        });
        menItems.addControl(b);
      });
      menNav.isVisible = nb > 1;
      menPage.text = (LANGUE==="en"?"Page ":LANGUE==="es"?"Página ":LANGUE==="eo"?"Paĝo ":'Page ') + (menuPageN + 1) + ' / ' + nb;
      /* Un bouton sans effet reste en place (la ligne ne bouge pas) mais
         s'efface presque. */
      btnPrec.alpha = menuPageN > 0 ? 1 : 0.3;
      btnSuiv.alpha = menuPageN < nb - 1 ? 1 : 0.3;
    }

    btnPrec.onPointerUpObservable.add(function () {
      if (menuPageN > 0) declencher(function () { afficherPageMenu(menuPageN - 1); });
    });
    btnSuiv.onPointerUpObservable.add(function () {
      if (menuPageN < nbPagesMenu() - 1) {
        declencher(function () { afficherPageMenu(menuPageN + 1); });
      }
    });

    /* ===== état interne ===== */
    var rows = {};            // lignes HUD, par clé
    var kindCourant = 'go';
    var survol = false;
    var menuOuvert = false;

    function couleurAction() {
      var k = KINDS[kindCourant] || KINDS.go;
      return survol ? k.bgHaut : k.bg;   // survol : éclairci, sans halo criard
    }

    /* Une ligne de HUD : clé terne à gauche, valeur nette à droite.
       Créée une fois, puis seule la valeur change (pas de redraw complet). */
    function ligneHUD(cle) {
      if (rows[cle]) return rows[cle];
      var l = new GUI.StackPanel('l_' + cle);
      l.isVertical = false;
      l.height = px(46);
      l.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;

      var k = texte('k_' + cle, cle, 28 * kT, T.color.doux);
      k.width = px(190);
      l.addControl(k);

      var v = texte('v_' + cle, '', 34 * kT, T.color.texte);
      v.resizeToFit = true;
      l.addControl(v);

      var pips = new GUI.StackPanel('p_' + cle);
      pips.isVertical = false;
      pips.height = '46px';
      pips.width = '360px';
      pips.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;
      pips.isVisible = false;
      l.addControl(pips);

      colHUD.addControl(l);
      rows[cle] = { panel: l, val: v, pips: pips, carres: [], n: -1 };
      return rows[cle];
    }

    /* Jauge en carrés (stock de dominos, balles restantes…) : allumés en
       vert, éteints en gris. Les carrés sont recréés seulement si leur
       nombre change ; sinon on ne fait que les recolorer. */
    function majPips(r, n, on) {
      r.val.isVisible = false;
      r.pips.isVisible = true;
      if (r.n !== n) {
        r.pips.clearControls();
        r.carres = [];
        for (var i = 0; i < n; i++) {
          var c = new GUI.Rectangle('pip' + i);
          c.width = '26px';
          c.height = '32px';
          c.cornerRadius = 5;
          c.thickness = 0;
          c.paddingRight = '8px';
          r.pips.addControl(c);
          r.carres.push(c);
        }
        r.n = n;
      }
      for (var j = 0; j < r.carres.length; j++) {
        var voulu = j < on ? T.color.accent : T.color.filet;
        if (r.carres[j].background !== voulu) r.carres[j].background = voulu;
      }
    }

    var api = {
      /* meshes : à exclure du glow layer par les jeux qui en ont un */
      meshes: meshes,
      racine: racine,
      nodeTableau: tabPivot,
      nodePupitre: pupPivot,
      nodeMenu: menPivot,

      setTitre: function (t) {
        if (titreTxt.text !== t) titreTxt.text = t;
        return api;
      },

      /* HUD : [{ k:'Score', v:'120' }, { k:'Stock', pips:{ n:5, on:3 } }]
         Une ligne absente de la liste est masquée, pas supprimée : le vent
         du chamboule-tout n'existe qu'à certains niveaux, et sa valeur ne
         doit pas rester affichée au niveau suivant. */
      setHUD: function (items) {
        var vus = {};
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          var r = ligneHUD(it.k);
          vus[it.k] = true;
          r.panel.isVisible = true;
          if (it.pips) {
            majPips(r, it.pips.n, it.pips.on);
          } else {
            r.pips.isVisible = false;
            r.val.isVisible = true;
            var t = String(it.v);
            if (r.val.text !== t) r.val.text = t;   // n'écrit que si ça change
          }
        }
        for (var cle in rows) {
          if (!vus[cle]) rows[cle].panel.isVisible = false;
        }
        return api;
      },

      /* Légende : [{ c:'#2f9e57', t:'Départ : …' }]. Reconstruite seulement
         quand elle change vraiment (elle ne bouge qu'au changement de niveau). */
      setLegende: function (items) {
        items = items || [];
        var sig = items.map(function (i) { return i.c + i.t; }).join('|');
        if (sig === api._sigLeg) return api;
        api._sigLeg = sig;
        colLeg.clearControls();
        for (var i = 0; i < items.length; i++) {
          var l = new GUI.StackPanel('leg' + i);
          l.isVertical = false;
          l.height = '34px';
          l.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;

          var p = new GUI.Rectangle('legp' + i);
          p.width = '20px';
          p.height = '20px';
          p.cornerRadius = 5;
          p.thickness = 0;
          p.background = items[i].c;
          p.paddingRight = '12px';
          l.addControl(p);

          var t = texte('legt' + i, items[i].t, 26, T.color.texte, T.font.sans);
          t.resizeToFit = true;
          l.addControl(t);

          colLeg.addControl(l);
        }
        return api;
      },

      /* Message : setMessage('') efface et rend la place aux autres blocs. */
      setMessage: function (grand, petit) {
        var g = grand || '';
        var p = petit || '';
        if (msgGrandTxt.text !== g) msgGrandTxt.text = g;
        if (msgPetitTxt.text !== p) msgPetitTxt.text = p;
        msgPetitTxt.isVisible = !!p;
        zoneMsg.isVisible = !!g;
        return api;
      },

      setAide: function (t) {
        t = t || '';
        if (aideTxt.text !== t) aideTxt.text = t;
        aideTxt.isVisible = !!t;
        return api;
      },

      /* Action : { label, kind: 'go'|'retry'|'next'|'wait' } */
      setAction: function (a) {
        if (a.kind && a.kind !== kindCourant) kindCourant = a.kind;
        touAction.setLabel(a.label);
        touAction.setCouleurs(couleurAction(), (KINDS[kindCourant] || KINDS.go).ink);
        return api;
      },

      /* Libellé de la touche secondaire (si le jeu l'a demandée via onAction2). */
      setAction2: function (label) {
        if (touAction2 && label != null) touAction2.setLabel(label);
        return api;
      },

      /* Son : le ♪ est vert quand le son est actif, terne quand il est coupé. */
      setSon: function (on) {
        if (touSon) touSon.setCouleurs(TOU_BOIS, on ? T.color.accent : T.color.doux);
        return api;
      },

      /* Menu : { titre, msg, items:[{ label, temps, couleurTemps?, accent, action }] }
         et, au choix, parPage (lignes par page) et titrePage(i). */
      setMenu: function (m) {
        m = m || {};
        if (m.titre != null) menTitre.text = m.titre;
        if (m.msg != null) menMsg.text = m.msg;
        menuListe = m.items || [];
        /* On ouvre sur la page du niveau en cours (l'élément accentué). */
        var courant = -1;
        menuListe.forEach(function (it, i) { if (it.accent) courant = i; });
        menuParPage = m.parPage || 0;
        menuTitrePage = m.titrePage || null;
        var parPage = menuParPage || (nbPagesMenu() > 1 ? MENU_PAR_PAGE : MENU_MAX_SANS_PAGE);
        afficherPageMenu(courant >= 0 ? Math.floor(courant / parPage) : 0);
        return api;
      },

      ouvrirMenu: function () {
        menuOuvert = true;
        menPivot.setEnabled(actif);
        tabPivot.setEnabled(false);   // le menu remplace la lecture courante
        return api;
      },

      fermerMenu: function () {
        menuOuvert = false;
        menPivot.setEnabled(false);
        tabPivot.setEnabled(actif);
        return api;
      },

      menuEstOuvert: function () { return menuOuvert; },

      setHover: function (v) {
        if (v === survol) return api;
        survol = v;
        touAction.setCouleurs(couleurAction(), (KINDS[kindCourant] || KINDS.go).ink);
        return api;
      },

      /* Touche sous un point du monde (une main), ou null. Le menu ouvert
         masque le pupitre du geste : on n'appuie pas à l'aveugle dessous. */
      toucheSous: function (p) {
        if (!actif || bloque || menuOuvert) return null;
        var meilleure = null, dMin = RAYON_APPUI;
        for (var i = 0; i < touches.length; i++) {
          var d = BABYLON.Vector3.Distance(p, touches[i].root.absolutePosition);
          if (d < dMin) { dMin = d; meilleure = touches[i]; }
        }
        return meilleure ? meilleure.id : null;
      },

      /* Appui d'une main sur une touche : même chemin que le rayon, donc même
         verrou, même inertie en « wait » et même retour visuel. */
      presserTouche: function (id) {
        if (id === 'action') { actionner(); return api; }
        for (var i = 0; i < touches.length; i++) {
          if (touches[i].id !== id) continue;
          var fn = { menu: opts.onMenu, son: opts.onSon, action2: opts.onAction2 }[id];
          var t = touches[i];
          declencher(function () {
            t.enfoncer();
            if (fn) fn();
          });
          return api;
        }
        return api;
      },

      /* Vrai si un point du monde touche la touche d'action. Gardé pour les
         jeux qui n'écoutent que celle-là. */
      hitAction: function (p) {
        return api.toucheSous(p) === 'action';
      },

      presserAction: function () { actionner(); return api; },

      /* Centre de la touche d'action dans le monde. */
      centreAction: function () { return touAction.root.absolutePosition; },

      setEnabled: function (v) {
        actif = v;
        racine.setEnabled(v);
        tabPivot.setEnabled(v && !menuOuvert);
        pupPivot.setEnabled(v);
        menPivot.setEnabled(v && menuOuvert);
        return api;
      },

      isEnabled: function () { return actif; },

      bloquer: function (v) { bloque = !!v; return api; },

      update: function (dt) {
        if (verrouT > 0) verrouT = Math.max(0, verrouT - dt);
        if (!actif) return;
        for (var i = 0; i < touches.length; i++) touches[i].update(dt);
        return api;
      },

      /* Repose une pièce : { position, yaw, pitch, echelle }. Un jeu dont le
         décor bouge d'un niveau à l'autre s'en sert au chargement, pas dans
         la boucle de rendu : l'interface est du mobilier, elle se pose une
         fois. */
      poserTableau: function (o) { poser(tabPivot, o); return api; },
      poserPupitre: function (o) { poser(pupPivot, o); return api; },
      poserMenu: function (o) { poser(menPivot, o); return api; },

      dispose: function () {
        pan.adt.dispose(); men.adt.dispose();
        for (var i = 0; i < touches.length; i++) touches[i].dispose();
        for (var j = 0; j < meshes.length; j++) {
          if (!meshes[j].isDisposed()) meshes[j].dispose();
        }
        racine.dispose();
      }
    };

    /* Polices arrivées après coup : on redessine ce qui a été peint sans elles. */
    if (document.fonts && document.fonts.load) {
      Promise.all(['40px "Abril Fatface"', '400 30px Jost', '600 30px Jost'].map(function (f) { return document.fonts.load(f); })).then(function () {
        touches.forEach(function (t) { t.redessiner(); });
        [pan.adt, men.adt].forEach(function (a) { a.getDescendants().forEach(function (c) { if (c._resetFontCache) c._resetFontCache(); }); a.markAsDirty(); });
      }).catch(function () { });
    }

    api.fermerMenu();
    api.setEnabled(false);
    return api;
  }

  glob.LudaroXRUI = { creer: creer, echellePour: echellePour, DIST_LISIBLE: DIST_LISIBLE };
})(typeof window !== 'undefined' ? window : this);
