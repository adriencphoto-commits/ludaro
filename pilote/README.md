# Le pilote a disparu (prototype)

Jeu à deux dans la même pièce. Le casque est le passager qui prend le manche, le téléphone est la tour de contrôle. Le téléphone sait, le casque fait.

Colombie, 1932, avion postal. Déroulé : retrouver le poste de la tour à l'oreille (indicatif court et long), suivre la vallée, sortir le train, se poser, freiner. En route, dans un ordre tiré au hasard : pannes de moteur, feu sur l'aile, porte ouverte, patrouille, radio coupée, orages et givre. Au milieu de chaque vol, le manche casse : la tour pilote depuis le téléphone, sans carte, et le passager la guide vers trois faisceaux.

Quatre lieux, chacun avec sa règle : vallée de Cocora (calme), canyon du Chicamocha (étroit, air chaud), forêt des nuages (brume), sierra du Cocuy (givre dès 640 m). Trois heures du jour, donc douze affiches à gagner. La difficulté est dans `DUR` et `NIVEAUX` (`03-regles.js`).

Style : affiche de voyage des années 30. Nuages en volume (grappes de boules), cockpit fermé et vitré, tableau de vol complet. Au casque, B ou Y ouvre le menu commun de Ludaro (`05b-menu.js`, copie de celui des Fléchettes, rendue indépendante du sens du repère).

- Modifier `source/`, puis `python3 construire.py`.
- Les réglages (durée, distance, dégâts, vitesses) sont au début de `source/03-regles.js`. Le relief change à chaque partie.
- Sons enregistrés (facultatifs) : déposer un fichier du même nom dans `sons/` (voir la liste dans `source/04-son.js`), puis reconstruire. Ceux qui manquent restent synthétisés.
- `source/02-net.js` est la brique réseau commune, reprise du Casse. En plus, un relais MQTT public (EMQX, HiveMQ) prend la suite quand la liaison directe échoue, par exemple avec Firefox. Il n'y passe que l'état du jeu, sous un jeton tiré au hasard. `source/05-encre.js` est la brique de dessin, reprise du Casse et adoucie.
- Les épreuves du vol sont dans `source/08b-epreuves.js`, leurs écrans côté tour dans `source/09-page.js`.
- Le bouton « Envoyer une invitation » et l'arrivée par lien (`#code`) sont dans `commun/inviter.js`, insérés par `construire.py`.
