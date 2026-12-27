# Le Casse du Capybara (prototype)

Jeu à deux dans la même pièce. L'un s'infiltre en VR et se cache pour de vrai, l'autre sait tout sur son téléphone et le guide. Le téléphone sait, le casque fait.

Déroulé : couper le courant, débrancher trois alarmes (les cinq minutes partent à la coupure), trois actions tirées au sort parmi cinq (coffre, fils, manivelle à laser, crochetage, trousseau), échanger le capybara contre un objet de même poids, fuir par la trappe. Un garde peut passer à tout moment.

- Modifier `source/`, puis `python3 construire.py`.
- Les réglages (garde, soupçon, durée, courant) sont au début de `source/03-regles.js`.
- `sons/` : voix du garde, ajoutée à la page par `construire.py`.
- `source/02-net.js` est la brique réseau commune, reprise de la Joute.
