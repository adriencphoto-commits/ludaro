/* ============================================================
   retouches.js : ce que Ludaro change aux niveaux du solveur

   Les niveaux jugés trop faciles, ou qui piégeaient la bille dans une zone
   sans issue, sont corrigés ici (ticket 0046) et non dans niveaux.js, qui
   reste la copie conforme du solveur. Mêmes coordonnées que lui : grille
   12 × 12, x vers la droite, y vers le bas, origine au coin haut-gauche.

   Pour chaque numéro de niveau :
     remplace     : champs du niveau écrits à la place de ceux du solveur
                    (si « trous » en fait partie, allegement.js est ignoré)
     trousAjoutes : trous ajoutés à ceux que le niveau garde

   Après toute modification, lancer « node outils/verifier-parcours.js » :
   il contrôle que chaque niveau retouché se gagne et qu'aucune zone où la
   bille peut retomber n'est sans issue.

   Chargé entre allegement.js et levels.js.
   ============================================================ */
const RETOUCHES = {
  /* Le colimaçon : longer un mur suffisait pour gagner. Chaque couloir porte
     maintenant des trous collés tantôt au mur extérieur, tantôt au mur
     intérieur : il faut quitter l'un avant d'être pris par l'autre. Là où un
     trou serait caché au joueur par le mur ou le rebord situé devant lui, un
     épi (bout de mur en travers) joue ce rôle. Le tracé du
     solveur est gardé tel quel : il ne sert qu'à estimer les médailles. */
  10: {
    remplace: {
      murs: [
        // la spirale du solveur
        { type: "segment", x1: 0, y1: 2.4, x2: 9.6, y2: 2.4 },
        { type: "segment", x1: 9.6, y1: 2.4, x2: 9.6, y2: 9.6 },
        { type: "segment", x1: 2.4, y1: 9.6, x2: 9.6, y2: 9.6 },
        { type: "segment", x1: 2.4, y1: 4.8, x2: 2.4, y2: 9.6 },
        { type: "segment", x1: 2.4, y1: 4.8, x2: 7.2, y2: 4.8 },
        { type: "segment", x1: 7.2, y1: 4.8, x2: 7.2, y2: 7.2 },
        { type: "segment", x1: 4.8, y1: 7.2, x2: 7.2, y2: 7.2 },
        // les épis
        { type: "segment", x1: 4.6, y1: 1.6, x2: 4.6, y2: 2.4 },
        { type: "segment", x1: 9, y1: 1.6, x2: 9, y2: 2.4 },
        { type: "segment", x1: 8.8, y1: 11.2, x2: 8.8, y2: 12 },
        { type: "segment", x1: 4.6, y1: 11.2, x2: 4.6, y2: 12 },
        { type: "segment", x1: 4.2, y1: 4, x2: 4.2, y2: 4.8 },
        { type: "segment", x1: 7, y1: 4, x2: 7, y2: 4.8 },
        { type: "segment", x1: 7.4, y1: 8.8, x2: 7.4, y2: 9.6 },
        { type: "segment", x1: 4.5, y1: 8.8, x2: 4.5, y2: 9.6 },
      ],
      trous: [
        // haut, vers la droite
        { x: 3, y: 0.38 }, { x: 7.4, y: 0.38 },
        // droite, vers le bas
        { x: 11.62, y: 3.2 }, { x: 10.1, y: 4.7 }, { x: 11.62, y: 7.4 }, { x: 10.1, y: 9 },
        // bas, vers la gauche
        { x: 7.3, y: 10.1 }, { x: 3.1, y: 10.1 },
        // gauche, vers le haut
        { x: 0.38, y: 8.7 }, { x: 1.9, y: 5.8 }, { x: 0.38, y: 4.2 },
        // deuxième tour
        { x: 2.8, y: 2.9 }, { x: 5.6, y: 2.9 },
        { x: 9.1, y: 4.2 }, { x: 7.7, y: 6.6 }, { x: 9.1, y: 7.8 },
        { x: 5.9, y: 7.7 },
        // entrée du coeur
        { x: 2.9, y: 7.2 }, { x: 4.4, y: 5.3 },
      ],
    },
  },

  /* Les cellules : le couloir en L qui entoure l'arrivée n'avait ni trou ni
     tremplin, une bille qui y retombait était bloquée. */
  15: { trousAjoutes: [{ x: 11.1, y: 9.2 }, { x: 11.1, y: 10.9 }, { x: 9.2, y: 10.8 }] },

  /* Les rebonds (remplace « Le renvoi », dont tous les pièges s'évitaient) :
     deux couloirs dans l'axe du regard, des tremplins tous les trois carreaux.
     Entre deux tremplins, une rangée de trous ou un muret : la bille au sol ne
     passe pas, la bille qui saute passe. Bien lancée, elle enchaîne les sauts
     sans retoucher le plancher. On remonte à gauche, on saute la fosse au
     fond, on redescend à droite. La fosse, fermée de deux murs, est trop large
     pour être sautée ailleurs. Les murs suivent le regard du joueur : ils ne
     cachent aucun trou. */
  17: {
    remplace: {
      nom: (LANGUE==="en"?"Bounces":LANGUE==="es"?"Los rebotes":LANGUE==="eo"?"La resaltoj":"Les rebonds"),
      description: (LANGUE==="en"?"Two corridors of springboards to chain, between rows of holes and low walls":LANGUE==="es"?"Dos pasillos de trampolines encadenados, entre filas de agujeros y muretes":LANGUE==="eo"?"Du koridoroj de saltiloj en ĉeno, inter vicoj de truoj kaj muretoj":"Deux couloirs de tremplins à enchaîner, entre rangées de trous et murets"),
      depart: { x: 2, y: 11.5 },
      arrivee: { x: 10, y: 10.6 },
      murs: [
        // la fosse
        { type: "segment", x1: 5.2, y1: 2.4, x2: 5.2, y2: 12 },
        { type: "segment", x1: 6.8, y1: 2.4, x2: 6.8, y2: 12 },
        // les murets
        { type: "segment", x1: 0, y1: 5.55, x2: 5.2, y2: 5.55 },
        { type: "segment", x1: 6.8, y1: 6.75, x2: 12, y2: 6.75 },
      ],
      tremplins: [
        { x: 2, y: 9.3, r: 0.7 },
        { x: 2, y: 6.8, r: 0.7 },
        { x: 2, y: 4.3, r: 0.7 },
        { x: 4.6, y: 1.2, r: 0.7 },
        { x: 10, y: 3, r: 0.7 },
        { x: 10, y: 5.5, r: 0.7 },
        { x: 10, y: 8, r: 0.7 },
      ],
      dalles: [],
      aiguillages: [],
      /* Les trous d'une rangée sont à 0,7 carreau : la languette de bois qui
         les sépare est trop étroite pour porter la bille (voir les ponts de
         physique.js). */
      trous: [
        // rangée du couloir de gauche
        { x: 0.45, y: 8.05 }, { x: 1.13, y: 8.05 }, { x: 1.82, y: 8.05 }, { x: 2.5, y: 8.05 }, { x: 3.18, y: 8.05 }, { x: 3.87, y: 8.05 }, { x: 4.55, y: 8.05 },
        // la fosse : son entrée au fond, puis son lit
        { x: 5.8, y: 0.45 }, { x: 5.8, y: 1.1 }, { x: 5.8, y: 1.75 }, { x: 5.8, y: 2.4 },
        { x: 6, y: 4 }, { x: 6, y: 6.5 }, { x: 6, y: 9 }, { x: 6, y: 10.8 },
        // rangée du couloir de droite
        { x: 7.25, y: 4.25 }, { x: 7.97, y: 4.25 }, { x: 8.68, y: 4.25 }, { x: 9.4, y: 4.25 }, { x: 10.12, y: 4.25 }, { x: 10.83, y: 4.25 }, { x: 11.55, y: 4.25 },
      ],
      // De tremplin en tremplin : sert à estimer les médailles
      trace: [
        { x: 2, y: 11.5 }, { x: 2, y: 9.3 }, { x: 2, y: 6.8 }, { x: 2, y: 4.3 }, { x: 4.6, y: 1.2 }, { x: 10, y: 3 }, { x: 10, y: 5.5 }, { x: 10, y: 8 }, { x: 10, y: 10.6 },
      ],
    },
  },

  /* Le sourire : le quart en bas à gauche, où un saut trop long peut envoyer
     la bille, n'avait plus de trou. */
  20: { trousAjoutes: [{ x: 0.9, y: 8.2 }, { x: 1.9, y: 10.1 }, { x: 3.8, y: 11.1 }] },
};
