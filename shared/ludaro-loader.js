/* ==========================================================================
   Écran de chargement Ludaro — commun à tous les jeux
   --------------------------------------------------------------------------
   Un seul fichier, source unique : l'écran est donc rigoureusement identique
   partout. À inclure dans le <head> de chaque jeu, AVANT Babylon :

       <script src="../shared/ludaro-loader.js"></script>

   Le script s'auto-injecte (styles + markup) dès son exécution, donc l'écran
   s'affiche instantanément, avant même le téléchargement de la scène 3D.
   Le nom du jeu est lu depuis le <title> (« Labyrinthe · Ludaro » → « Labyrinthe »).

   Pour le masquer quand la scène est prête (dans game.js) :
       scene.executeWhenReady(() => LudaroLoader.hide());
   Un filet de sécurité le retire de toute façon au bout de 12 s.

   Jalon facultatif, pour les jeux qui franchissent une attente longue et
   repérable (Havok compile son WASM pendant plusieurs secondes sur Quest) :
       LudaroLoader.jalon(76);            // fait avancer la barre
       LudaroLoader.jalon(76, "Texte");   // et change le libellé
   Plus il y a de jalons, moins la barre reste immobile : n'hésite pas à en
   poser un après chaque attente qui se voit.

   --- Comment la barre avance -----------------------------------------------
   La jauge ne bouge que sur des jalons réels, jamais sur une minuterie : elle
   ne raconte donc jamais une progression qui n'a pas eu lieu. Ce qui montre
   que ça travaille entre deux jalons, c'est l'onde qui balaie la piste en
   continu.

   Ce partage vient d'une contrainte : le thread principal est bloqué pendant
   le parsing de Babylon et la construction de la scène. Ni rAF, ni setTimeout,
   ni animation de couleur ne tournent à ce moment-là, et c'est exactement ce
   qui donnait à l'ancien écran (trois pastilles animées en `background`) son
   air figé, au pire moment. Jauge et onde n'utilisent donc que `transform`,
   animé par le compositeur : les deux continuent de tourner pendant que le
   thread principal est à genoux.

   On ne connaît jamais le total à télécharger : les <script> vendor sont
   insérés un par un par le parseur (chacun bloque le suivant), impossible de
   les compter d'avance. Chaque script chargé avance donc d'une fraction de ce
   qui reste, 55 * (1 - 0.58^n), qui bondit puis ralentit sans jamais dépasser
   55 %, quel qu'en soit le nombre.

   Pas de pourcentage affiché : il faudrait le redessiner en JS, donc il se
   figerait pendant les blocages et contredirait la barre.
   ========================================================================== */
(function () {
  if (window.LudaroLoader) return; // déjà chargé

  var moi = document.currentScript; // pour ignorer notre propre event « load »

  // Nom du jeu : partie avant le « · » du titre de l'onglet.
  var titre = (document.title || "").split("·")[0].trim();

  var MOTEUR_MAX = 55; // ce que les scripts vendor peuvent remplir à eux seuls
  var TXT_MOTEUR = (LANGUE==="en"?"Loading the 3D engine":LANGUE==="es"?"Cargando el motor 3D":LANGUE==="eo"?"Ŝargado de la 3D-motoro":"Chargement du moteur 3D");
  var TXT_SCENE = (LANGUE==="en"?"Building the scene":LANGUE==="es"?"Construyendo la escena":LANGUE==="eo"?"Konstruado de la sceno":"Construction de la scène");

  var CSS =
    "#ludaro-loader{position:fixed;inset:0;z-index:9999;display:flex;" +
    "flex-direction:column;align-items:center;justify-content:center;gap:26px;" +
    "background:#0a0a0f;color:#c7c7d6;" +
    "font-family:'Geist Mono',ui-monospace,'Cascadia Mono',Menlo,Consolas,monospace;" +
    "transition:opacity .45s ease}" +
    "#ludaro-loader.ll-gone{opacity:0;pointer-events:none}" +
    "#ludaro-loader .ll-logo{width:66px;height:66px;filter:drop-shadow(0 8px 22px rgba(74,222,128,.28));" +
    "animation:ll-flotte 2.6s ease-in-out infinite}" +
    "#ludaro-loader .ll-titre{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}" +
    "#ludaro-loader .ll-jeu{font-size:30px;font-weight:700;letter-spacing:.02em;color:#f4f4fa}" +
    "#ludaro-loader .ll-mark{font-family:'Inter',system-ui,sans-serif;font-size:14px;" +
    "letter-spacing:.28em;text-transform:uppercase;color:#4ade80}" +
    "#ludaro-loader .ll-progres{display:flex;flex-direction:column;align-items:center;gap:13px}" +
    "#ludaro-loader .ll-piste{position:relative;width:min(280px,62vw);height:4px;" +
    "border-radius:999px;background:#1c1c28;box-shadow:inset 0 0 0 1px #262633;overflow:hidden}" +
    "#ludaro-loader .ll-jauge{height:100%;border-radius:999px;background:#4ade80;" +
    "transform:scaleX(0);transform-origin:left center;will-change:transform;" +
    "transition:transform .52s cubic-bezier(.22,1,.36,1)}" +
    // L'onde : seule chose qui bouge entre deux jalons. Elle passe sur le
    // rempli (léger reflet) comme sur le vide (fantôme vert de ce qui reste).
    "#ludaro-loader .ll-onde{position:absolute;top:0;bottom:0;left:0;width:38%;border-radius:999px;" +
    "background:linear-gradient(90deg,transparent,rgba(74,222,128,.42),transparent);" +
    "will-change:transform;animation:ll-onde 1.7s linear infinite}" +
    "@keyframes ll-onde{0%{transform:translateX(-105%)}100%{transform:translateX(368%)}}" +
    "#ludaro-loader .ll-sub{font-family:'Inter',system-ui,sans-serif;font-size:13px;" +
    "letter-spacing:.14em;text-transform:uppercase;color:#7d7d8c}" +
    "@keyframes ll-flotte{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-7px) rotate(3deg)}}" +
    // La jauge garde sa transition : elle porte une information, elle n'est pas
    // décorative. Le flottement du logo tombe, et l'onde ralentit fortement au
    // lieu de disparaître : sans elle, plus rien n'indiquerait l'attente.
    "@media (prefers-reduced-motion:reduce){#ludaro-loader .ll-logo{animation:none}" +
    "#ludaro-loader .ll-onde{animation-duration:4.5s}}";

  var style = document.createElement("style");
  style.textContent = CSS;
  (document.head || document.documentElement).appendChild(style);

  var el = document.createElement("div");
  el.id = "ludaro-loader";
  // La barre et son libellé vivent dans la région annoncée : seuls les
  // changements d'étape sont vocalisés, la jauge reste muette (aria-hidden),
  // sinon chaque avancée serait annoncée.
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  el.innerHTML =
    '<svg class="ll-logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" aria-hidden="true">' +
      '<g transform="rotate(-12 60 60)">' +
        '<rect x="22" y="22" width="76" height="76" rx="20" fill="#4ade80"></rect>' +
        '<circle cx="94" cy="94" r="13" fill="#ffffff"></circle>' +
        '<circle cx="89" cy="89" r="4" fill="#ffffff" opacity="0.85"></circle>' +
      "</g>" +
    "</svg>" +
    '<div class="ll-titre">' +
      (titre ? '<div class="ll-jeu">' + titre + "</div>" : "") +
      '<div class="ll-mark">Ludaro</div>' +
    "</div>" +
    '<div class="ll-progres">' +
      '<div class="ll-piste" aria-hidden="true">' +
        '<div class="ll-jauge"></div><div class="ll-onde"></div>' +
      "</div>" +
      '<div class="ll-sub">' + TXT_MOTEUR + "</div>" +
    "</div>";
  // Ajouté à <html> : fonctionne même si <body> n'est pas encore analysé.
  document.documentElement.appendChild(el);

  var jauge = el.querySelector(".ll-jauge");
  var libelle = el.querySelector(".ll-sub");

  var atteint = 0; // dernier jalon réellement atteint
  var retire = false;

  /* Fait avancer la barre jusqu'à `valeur` (0-100). Jamais de retour en
     arrière : un jalon plus bas que ce qui est déjà atteint est ignoré.
     `texte` change le libellé de l'étape. */
  function jalon(valeur, texte) {
    if (retire) return;
    if (texte) libelle.textContent = texte;
    if (!(valeur > atteint)) return;
    atteint = valeur;
    jauge.style.transform = "scaleX(" + valeur / 100 + ")";
  }

  // Le reflow forcé donne au navigateur un style de départ (scaleX(0)) à
  // animer : sans lui, insertion et premier jalon tombent dans la même tâche
  // et la transition ne se déclencherait pas.
  void jauge.offsetWidth;

  // Amorce : le document et ce script sont arrivés, c'est peu mais c'est vrai.
  // Évite une piste entièrement vide tant que le premier vendor n'a pas atterri.
  jalon(4);

  /* Jalons réels ---------------------------------------------------------- */

  // Les events « load » des ressources ne remontent pas, mais ils descendent :
  // en phase de capture on voit passer chaque <script> vendor téléchargé.
  var scripts = 0;
  window.addEventListener("load", function (e) {
    var n = e.target;
    if (!n || n.tagName !== "SCRIPT" || n === moi) return;
    scripts++;
    jalon(MOTEUR_MAX * (1 - Math.pow(0.58, scripts)));
  }, true);

  // Tous les scripts sont chargés et exécutés : reste l'asynchrone (Havok) et
  // la construction de la scène.
  document.addEventListener("DOMContentLoaded", function () {
    jalon(62, TXT_SCENE);
  });

  function hide() {
    if (retire) return;
    var n = document.getElementById("ludaro-loader");
    if (!n) return;
    // On termine toujours la barre avant de partir : une jauge qui disparaît à
    // mi-course laisse penser que quelque chose a échoué.
    jalon(100, (LANGUE==="en"?"Ready":LANGUE==="es"?"Listo":LANGUE==="eo"?"Preta":"Prêt"));
    retire = true;
    setTimeout(function () {
      n.classList.add("ll-gone");
      setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 500);
    }, 420);
  }

  // Filet de sécurité : jamais bloqué sur l'écran de chargement.
  setTimeout(hide, 12000);

  window.LudaroLoader = { hide: hide, jalon: jalon };
})();
