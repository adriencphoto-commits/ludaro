# Le pilote a disparu (prototype)

Jeu à deux dans la même pièce. Le casque est le passager qui prend le manche, le téléphone est la tour de contrôle. Le téléphone sait, le casque fait.

Déroulé : régler la radio (les cinq minutes d'essence partent ensuite), suivre la vallée jusqu'à la piste, se poser. En route : deux pannes de moteur (le pilote décrit le voyant, la tour lit le manuel), du givre à frotter à la main, quatre orages à contourner et une radio qui se coupe.

- Modifier `source/`, puis `python3 construire.py`.
- Les réglages (durée, distance, dégâts, vitesses) sont au début de `source/03-regles.js`. Le relief change à chaque partie.
- Sons enregistrés (facultatifs) : déposer dans `sons/` les fichiers `moteur.mp3` (boucle), `panne.mp3`, `demarre.mp3`, `tonnerre.mp3`, `tole.mp3`, `cris.mp3`, `bravo.mp3`, `voix.mp3`, puis reconstruire. Ceux qui manquent restent synthétisés.
- `source/02-net.js` est la brique réseau commune, reprise du Casse. `source/05-encre.js` est la brique de dessin BD, reprise du Casse aussi.
