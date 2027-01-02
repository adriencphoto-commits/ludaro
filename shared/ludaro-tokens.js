/* =====================================================================
   LUDARO — Tokens de design partagés
   Source unique de vérité pour couleurs, polices et matière noyer,
   utilisée par tous les jeux (rendu DOM à plat ET barre GUI 3D en XR).
   Chargé avant babylon si on veut la matière ; sinon les couleurs sont
   de simples chaînes hex réutilisables partout.
   ===================================================================== */
(function (glob) {
  'use strict';

  /* Les couleurs de l'interface sont celles de la page (--ui-*) : le menu du
     casque et celui de l'écran ne peuvent pas diverger. */
  var css = getComputedStyle(document.documentElement);
  function ui(nom, secours) { return css.getPropertyValue('--ui-' + nom).trim() || secours; }

  var Tokens = {
    color: {
      fond:      ui('fond', '#133a2b'),
      fond2:     ui('fond2', '#1c4c39'),
      texte:     ui('texte', '#f4ecd8'),
      doux:      ui('doux', '#b9c9ba'),
      filet:     ui('filet', 'rgba(244,236,216,.32)'),
      accent:    ui('accent', '#f2c75c'),
      voile:     ui('voile', 'rgba(242,199,92,.14)'),
      fort:      ui('fort', '#f4ecd8'),
      surFort:   ui('surfort', '#12281e'),



      green:     '#4ade80',

      amber:     '#ffb74d',

      red:       '#d24438',
      ivory:     '#efe4cb',

      /* noyer moyen chaud, du plus clair au plus sombre */
      walnut:    ['#a9793f', '#8a6134', '#6e4c2c', '#3a2818', '#2a1c10']
    },

    font: {
      titre: '"Abril Fatface", Didot, Georgia, serif',
      sans: 'Jost, Futura, "Century Gothic", system-ui, sans-serif'
    },

    /* Matière noyer chaude et bien éclairée pour un mesh Babylon.
       N'est disponible que si BABYLON est chargé.

       La teinte part du BAS de la rampe, pas du milieu : les jeux éclairent à
       ~1,9 au total (hémisphérique + directionnelle) et passent en tone mapping
       ACES. Une face tournée vers le ciel reçoit donc presque deux fois la
       diffuse, et walnut[2] y vire à l'orange vif au lieu du noyer. walnut[3]
       ressort à ce moment-là en noyer moyen chaud, ce qu'on veut. Les hex de la
       rampe restent les valeurs à plat, pour le DOM : ce sont deux usages
       différents de la même couleur.

       L'émissive est un plancher, pas une lueur : elle évite que le bois tombe
       en noir dans une scène VR sombre ou en AR passthrough. */
    matNoyer: function (scene, nom) {
      if (typeof BABYLON === 'undefined') return null;
      var m = new BABYLON.StandardMaterial(nom || 'ludaroNoyer', scene);
      m.diffuseColor = BABYLON.Color3.FromHexString(Tokens.color.walnut[3]);
      m.specularColor = new BABYLON.Color3(0.10, 0.08, 0.06);
      m.specularPower = 40;
      m.emissiveColor = BABYLON.Color3.FromHexString(Tokens.color.walnut[4]).scale(0.3);
      return m;
    }
  };

  glob.LudaroTokens = Tokens;
})(typeof window !== 'undefined' ? window : this);
