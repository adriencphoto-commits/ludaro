# Le pilote a disparu (prototype)

Jeu à deux dans la même pièce. Le casque est le passager qui prend le manche, le téléphone est la tour de contrôle. Le téléphone sait, le casque fait.

Déroulé : régler la radio, suivre la vallée, sortir le train, se poser. En route, dans un ordre tiré au hasard : pannes de moteur, feu sur l'aile (extincteur), porte ouverte (tirer entre les rafales), patrouille (gestes à mimer), radio coupée, orages et givre.

Chaque vol est tiré au hasard : lieu (vallée verte, canyon rouge, fjords, volcans), heure, relief, orages, ordre des épreuves, codes. Le niveau monte à chaque atterrissage réussi et reste mémorisé dans le casque.

- Modifier `source/`, puis `python3 construire.py`.
- Les réglages (durée, distance, dégâts, vitesses) sont au début de `source/03-regles.js`. Le relief change à chaque partie.
- Sons enregistrés (facultatifs) : déposer dans `sons/` les fichiers `moteur.mp3` (boucle), `panne.mp3`, `demarre.mp3`, `tonnerre.mp3`, `tole.mp3`, `cris.mp3`, `bravo.mp3`, `voix.mp3`, puis reconstruire. Ceux qui manquent restent synthétisés.
- `source/02-net.js` est la brique réseau commune, reprise du Casse. En plus, un relais MQTT public (EMQX, HiveMQ) prend la suite quand la liaison directe échoue, par exemple avec Firefox. Il n'y passe que l'état du jeu, sous un jeton tiré au hasard. `source/05-encre.js` est la brique de dessin BD, reprise du Casse aussi.
- Les épreuves du vol sont dans `source/08b-epreuves.js`, leurs écrans côté tour dans `source/09-page.js`.
