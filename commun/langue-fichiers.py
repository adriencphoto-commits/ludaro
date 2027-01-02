"""Langues pour un jeu dont le code est dans des fichiers .js à part (sans construire.py).
   python3 commun/langue-fichiers.py labyrinthe dominos chamboule-tout shared
   Chaque dossier a ses dictionnaires langue.json (es), langue.en.json, langue.eo.json."""
import pathlib, sys
sys.dont_write_bytecode = True
ICI = pathlib.Path(__file__).parent; sys.path.insert(0, str(ICI)); import langue

for nom in sys.argv[1:]:
    d = ICI.parent / nom
    textes = {l: v.get('textes', {}) for l, v in langue.lire_langues(d / 'langue.json').items()}
    code = langue.Code(textes)
    for f in sorted(d.glob('*.js')):
        s = f.read_text(encoding='utf-8'); t = code.bloc(langue.defaire(s), 0)[0]
        if t != s: f.write_text(t, encoding='utf-8')
    print(nom, ':', len(code.vus), 'textes de code')
    for l in langue.AUTRES:
        if code.manque[l]: print(f'  manquent en {l} :', sorted(code.manque[l]))
    if (d / 'index.html').exists():
        p = d / 'index.html'; p.write_text(langue.traduire(p.read_text(encoding='utf-8'), d / 'langue.json'), encoding='utf-8')
