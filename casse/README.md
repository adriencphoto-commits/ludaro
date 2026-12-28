# Le Casse du Capybara (prototype)

Jeu à deux dans la même pièce. L'un s'infiltre en VR et se cache pour de vrai, l'autre sait tout sur son téléphone et le guide. Le téléphone sait, le casque fait.

Déroulé : trois salles de 6 m à traverser, puis à remonter en fuyant. Réserve (courant, trousseau), galerie (alarmes, coffre à énigmes, serrure tirée au sort entre crochetage et fils), rotonde (miroir et rayon, balance), fuite (circuit au téléphone, manivelle au casque, trappe). Cinq minutes, plus 45 secondes par nouvelle salle et 80 secondes au moins pour fuir.

Le garde circule vraiment dans le couloir. Le téléphone l'attire avec quatre téléphones (chacun une fois par salle, trois appels au plus) et verrouille une porte à la fois. Les erreurs et les bruits le font venir, et chaque erreur fait monter le soupçon.

Au casque : stick gauche pour marcher, stick droit pour tourner, gâchette ou poignée pour attraper.

- Modifier `source/`, puis `python3 construire.py`.
- Les réglages (garde, soupçon, durée, courant) sont au début de `source/03-regles.js`.
- `sons/` : voix du garde, ajoutée à la page par `construire.py`.
- `source/02-net.js` est la brique réseau commune, reprise de la Joute.
- Le bouton « Envoyer une invitation » et l'arrivée par lien (`#code`) sont dans `commun/inviter.js`, insérés par `construire.py`.
