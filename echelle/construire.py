"""Fabrique index.html et version.json à partir de source/ : python3 construire.py"""
import json, pathlib, time
ici = pathlib.Path(__file__).resolve().parent
import sys; sys.dont_write_bytecode = True; sys.path.insert(0, str(ici.parent / 'commun')); import langue  # version espagnole, voir langue.py
lire = lambda f: f.read_text(encoding='utf-8')
page = lire(ici / 'source' / 'page.html')
v = time.strftime('%Y%m%d%H%M', time.gmtime())
commun = ici.parent / 'commun'
flechettes = ici.parent / 'flechettes' / 'source'
reseau = '\n'.join(lire(f) for f in (flechettes / '02-ami.js', flechettes / '03-voix.js', commun / 'salon.js'))
for marque, texte in (('/*@RESEAU@*/', reseau), ('/*@POLICES@*/', lire(ici.parent / 'commun' / 'polices.css')), ('/*@INTERFACE@*/', lire(ici.parent / 'commun' / 'interface.css')), ('@V@', v), ('/*@SRC@*/', '\n'.join(lire(f) for f in sorted((ici / 'source').glob('*.js'))))):
    assert page.count(marque) == 1, marque
    page = page.replace(marque, texte)
page = langue.traduire(page, ici / 'langue.json')
(ici / 'index.html').write_text(page, encoding='utf-8')
(ici / 'version.json').write_text(json.dumps({'v': int(v)}))
print(len(page) // 1024, 'Ko, version', v)
