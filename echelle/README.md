# La Courte Échelle

Jeu de plateau, sur écran ou en AR sur Quest. Deux clans de trois nains traversent la forêt et grimpent à la mine. Le premier qui y met ses trois nains gagne. Deux à quatre clans : contre un à trois bots, en ligne, ou à deux sur le même écran. En AR, contre les bots ou en ligne.

- Une carte par tour au maximum, avant le dé, jamais obligatoire (`peutLancer`). Cinq cartes en main au plus : main pleine, pas de pioche. `APRES_DE` (Élan, Relance, Quitte ou double) se joue après le lancer.
- Modifier `source/`, puis `python3 construire.py`.
- `01-regles.js` : cases (`PLAN`), chantiers, 16 cartes (`CARTES`), déplacements, bots.
- `04-plateau.js` : `LIEUX` (place des cases), `hauteur` (relief), décor, pièces, figurines. `05b-humour.js` : répliques. `06-jeu.js` : déroulé et caméra. `05c-menu.js` : menu du casque, copié de `pilote/source/05b-menu.js` (avec un `t.update()` en plus, sinon le chargement attend la texture). `07-ar.js` : mode AR (placement, panneau, cartes, nains pris à la main).
- `03-nains.js` est cuit. Pour changer un nain : `outils/nains.sculpture.js`, puis `node outils/cuire.js 0.95`.
- Chaque clan a les trois mêmes nains : hache, pioche, chope.
- `03b-cartes.js` contient les illustrations, photographiées sur le plateau.
- `outils/trace.py` dessine le parcours : `python3 trace.py ecrire` met à jour les cases dans `01-regles.js` et donne `LIEUX` dans `lieux.txt`, à coller dans `04-plateau.js`.
- `03c-roche.js` : image de la roche, peinte par `python3 outils/roche.py` (numpy, scipy, Pillow, node). À relancer si `hauteur`, le sentier ou `sol` changent, avant `construire.py`.
- `03b-cartes.js` : les 24 emblèmes dorés et les trois cuirs, dessinés par `python3 outils/cartes.py`.
- `sons/intro_fr.mp3` et `sons/intro_es.mp3` : voix ElevenLabs du début de partie (`Sons.intro`). Fichier absent : silence.
- `sons/perdu_<langue>.mp3` : voix ElevenLabs de la partie perdue (`RALE`, `raler`), dans les quatre langues.

Relances du conteur (`RELANCES` dans `05b-humour.js`) : joueur qui traîne (25 s puis 45 s), gros pépin, arrivée à la mine. Voix facultative dans `sons/<groupe><rang>_<langue>.mp3` (par exemple `traine1_fr.mp3`), silence sinon.
