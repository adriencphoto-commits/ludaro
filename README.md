# Ludaro, les jeux

Page d'accueil des jeux AR et VR de Ludaro, à ouvrir dans le navigateur du Quest.

**Ouvrir : https://adriencphoto-commits.github.io/ludaro/**

Chaque jeu a son propre dépôt : `babyfoot` (avec l'air hockey), `echecs` (avec les dames, le quatre à la suite, la chicane et Le Mot juste), `shuffleboard`, `palet` (avec les quilles finlandaises), `flipper` et `joute` (le Triathlon médiéval). Les Fléchettes, Le Casse du Capybara, Le pilote a disparu et La Courte Échelle sont ici, dans `flechettes/`, `casse/`, `pilote/` et `echelle/`.

Pour ajouter un jeu, copie une ligne `<a>` dans `index.html`, dépose son image dans `img/` (16:9, format WebP, sujet à droite sur fond graphite) et remplis ses étiquettes. Les filtres, le tri et les étiquettes affichées en découlent.

| Attribut | Valeurs |
|---|---|
| `data-casque` | `ar`, `vr`, ou les deux séparés par une espace, vide pour un jeu à l'écran seulement |
| `data-joueurs` | `solo`, `ligne` (à deux en ligne), `ecran` (à deux sur le même écran), `piece` (à deux dans la même pièce, casque et téléphone) |
| `data-type` | une seule valeur : `plateau`, `adresse`, `coop` |
| `data-date` | première mise en ligne, par exemple `2026-12-26T22:36` |

Un nouveau type demande aussi un bouton dans `#types`.

La page reprend le style et les textes de l'accueil du thème WordPress Ludaro (polices dans `polices/`, illustration animée et ses clics dans `index.html`), pour pouvoir la reporter plus tard. Le nombre de jeux du haut de page est écrit en dur : le changer aussi dans `langue.json`.

## Installer Ludaro

`manifest.webmanifest` et `icones/` permettent d'installer Ludaro sur l'écran d'accueil. Sa portée est toute l'adresse `adriencphoto-commits.github.io` : les jeux des autres dépôts s'ouvrent dans la même appli. Un jeu ne doit donc pas avoir son propre manifeste. Pas de mode hors connexion.

## Interface commune

`commun/interface.css` est l'original de l'interface des menus, partagée par tous les jeux (modèle : le Babyfoot). `commun/polices.css` contient Abril Fatface et Jost. Les Fléchettes, Le Casse, Le pilote a disparu et La Courte Échelle les intègrent à la construction. Après un changement, recopier `interface.css` dans `echecs`, `shuffleboard`, `palet`, `joute` et `flipper`, puis reconstruire chaque jeu.

## Espagnol

Les sources restent en français. `langue.json` donne l'espagnol de chaque texte et `commun/langue.py` fabrique la page bilingue (mode d'emploi en tête du fichier). Les jeux passent par leur `construire.py`. Pour l'accueil : `python3 commun/langue.py index.html langue.json` après chaque changement.

## Labyrinthe, Dominos, Chamboule-tout

Ajoutés le 2 janvier 2027 à partir des prototypes. Pas de dossier source, on modifie directement leurs fichiers. Casque en AR seulement. Babylon.js 8.0.0 et Havok 1.3.12 depuis jsDelivr. Quatre langues, à régénérer après chaque changement avec `python3 commun/langue-fichiers.py labyrinthe dominos chamboule-tout shared`.

L’interface suit La Courte Échelle. La plaque des menus vient de `commun/interface.css`, le reste de `shared/` :

- `ludaro-ecran.js` et `.css` : accueil, niveaux, pause, règles, annonces et bandeau de jeu
- `ludaro-casque.js` : menu du casque (touche Menu du pupitre, B ou Y)
- `ludaro-xrui.js` : tableau, pupitre et liste des niveaux en AR

Chaque jeu ne règle que ses couleurs (`--ui-*`) dans son `index.html`, le casque les reprend. Augmenter les `?v=` après un changement.

Chamboule-tout : niveaux et allées dans `levels.js`, décor dans `decor.js`, confettis, verre, pétards et ralenti dans `effets.js`, peluches dans `lots.js`. Les réactions de la salle viennent de `flechettes/sons/`. Mode à plusieurs dans `multi.js` (ticket 0163), avec `shared/reseau.js`, fabriqué par `python3 commun/reseau.py` puis traduit par `langue-fichiers.py shared`.

Placement de la scène en AR : `shared/ludaro-place.js`, le système du Babyfoot, commun au Labyrinthe, aux Dominos et au Chamboule-tout.
