# Fléchettes

301 et 501 dans un bistrot parisien. En AR, la cible s'accroche au vrai mur. Contre un bot, de deux à quatre en ligne ou sur le même écran, ou à l'entraînement.

- Modifier `source/`, puis `python3 construire.py`.
- `07-regles.js` : cible, score, conseils, niveau des bots (`FORCE`), aide au lancer (`AIDES`).
- `12-jeu.js` : déroulé, jeu en ligne, visée à l'écran (`CERCLE`) et lancer en AR.
- En ligne, chaque appareil envoie ses fléchettes. Le journal `P.J` de l'hôte suffit à rejouer la manche après une coupure. Un « x » dans le journal veut dire que le joueur du tour est parti.
- `02-ami`, `03-voix`, `05-menu`, `06-verdict` viennent du palet, `04-net` insère `../commun/salon.js` (le salon de deux à quatre, commun aux jeux), `08-formes` et `09-mains` du Shuffleboard.
