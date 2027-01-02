"""Fabrique shared/reseau.js, le jeu en ligne des jeux sans construction (Chamboule-tout, bientôt Dominos).
   python3 commun/reseau.py, puis python3 commun/langue-fichiers.py shared
   Identité et voix viennent des Fléchettes, le salon de commun/salon.js. Ne pas modifier shared/reseau.js à la main.
   La page définit PROTO et VERSION avant de le charger."""
import pathlib
ici = pathlib.Path(__file__).resolve().parent; racine = ici.parent
L = [racine / 'flechettes/source/02-ami.js', racine / 'flechettes/source/03-voix.js', ici / 'salon.js']
(racine / 'shared/reseau.js').write_text('/* Fichier fabriqué par commun/reseau.py, ne pas le modifier ici. */\n' + '\n'.join(f.read_text(encoding='utf-8') for f in L), encoding='utf-8')
