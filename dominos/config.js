/* Dominos — Ludaro Lab — constantes de réglage */
const CONFIG = {
  /* Domino (ratio légèrement épaissi pour la stabilité Havok) */
  DOM_W: 0.044,        // largeur
  DOM_H: 0.088,        // hauteur
  DOM_T: 0.019,        // épaisseur
  ESPACEMENT: 0.055,   // ~62 % de la hauteur : espacement fiable en chaîne
  MASSE_DOM: 0.05,
  FRICTION_DOM: 0.35,
  IMPULSION: 0.06,     // impulsion de départ appliquée au domino étoile

  /* Bille (niveaux « La bille » et « La falaise ») */
  BILLE_D: 0.09,       // diamètre ≈ hauteur du domino : au sol, le contact se fait
                       //   à la hauteur du rayon (0.045), soit juste au-dessus du
                       //   centre de masse (DOM_H/2 = 0.044) → le domino bascule vers
                       //   l'avant (+x) au lieu de partir en arrière (frappé trop bas)
  BILLE_M: 0.09,       // masse (assez lourde pour renverser franchement vers +x)

  /* Table de jeu */
  TABLE_L: 1.5,
  TABLE_P: 0.9,
  TABLE_H: 0.78,
  TABLE_Z: -1.05,      // position monde (le joueur est en z=0)
  PLATEAU_EP: 0.04,

  /* Règles de placement / détection */
  DIST_MIN: 0.032,     // distance mini entre deux dominos posés
  ENFONCEMENT: 0.0003, // la base mord de 0,3 mm dans son support (voir ajouterDomino)
  SEUIL_CHUTE: 0.7,    // up.y sous ce seuil = domino tombé
  CALME_S: 1.4,        // durée de calme avant de conclure la chaîne

  /* Étoiles par niveau, et l'ancienne clé des records en points */
  ETOILES_KEY: 'ludaroDominosEtoiles',
  SCORES_KEY: 'ludaroDominosScores',
};
