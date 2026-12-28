# Le pilote a disparu (prototype)

Jeu à deux dans la même pièce. Le casque est le passager qui prend le manche, le téléphone est la tour de contrôle. Le téléphone sait, le casque fait.

Déroulé : régler la radio, suivre la vallée, sortir le train, se poser. En route, dans un ordre tiré au hasard : pannes de moteur, feu sur l'aile, porte ouverte, patrouille (le passager décrit l'insigne, la tour trouve la page du carnet), radio coupée, orages et givre. Au milieu de chaque vol, le manche casse : la tour pilote depuis le téléphone, sans carte, et le passager la guide vers trois faisceaux.

Style : affiche de voyage des années 30, aplats et dégradés à l'aérographe. Quatre lieux, chacun avec sa règle (vallée calme, canyon étroit et air chaud, fjords dans la brume, Alpes qui givrent dès 640 m), trois heures du jour, donc douze affiches à gagner. Dès le troisième vol, une panne peut tomber pendant une épreuve, et l'avion se tient de moins en moins bien tout seul.

- Modifier `source/`, puis `python3 construire.py`.
- Les réglages (durée, distance, dégâts, vitesses) sont au début de `source/03-regles.js`. Le relief change à chaque partie.
- Sons enregistrés (facultatifs) : déposer dans `sons/` les fichiers `moteur.mp3` (boucle), `panne.mp3`, `demarre.mp3`, `tonnerre.mp3`, `tole.mp3`, `cris.mp3`, `bravo.mp3`, `voix.mp3`, puis reconstruire. Ceux qui manquent restent synthétisés.
- `source/02-net.js` est la brique réseau commune, reprise du Casse. En plus, un relais MQTT public (EMQX, HiveMQ) prend la suite quand la liaison directe échoue, par exemple avec Firefox. Il n'y passe que l'état du jeu, sous un jeton tiré au hasard. `source/05-encre.js` est la brique de dessin, reprise du Casse et adoucie.
- Les épreuves du vol sont dans `source/08b-epreuves.js`, leurs écrans côté tour dans `source/09-page.js`.
