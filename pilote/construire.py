"""Fabrique index.html et version.json à partir de source/ : python3 construire.py"""
import json, pathlib, time
ici = pathlib.Path(__file__).parent
import sys; sys.dont_write_bytecode = True; sys.path.insert(0, str(ici.parent / 'commun')); import langue  # version espagnole, voir langue.py
page = ''.join(f.read_text(encoding='utf-8') for f in sorted((ici / 'source').iterdir()))
page = page.replace('/*@INTERFACE@*/', ''.join((ici.parent / 'commun' / f).read_text(encoding='utf-8') for f in ('polices.css', 'interface.css')))
assert page.count('/*@INVITER@*/') == 1
page = page.replace('/*@INVITER@*/', (ici.parent / 'commun' / 'inviter.js').read_text(encoding='utf-8'))
v = time.strftime('%Y%m%d%H%M', time.gmtime())
assert page.count("'@V@'") == 1
page = page.replace("'@V@'", "'" + v + "'")
sons = sorted(f.stem for f in (ici / 'sons').glob('*.mp3'))
assert page.count("'@SONS@'") == 1
page = page.replace("'@SONS@'", json.dumps(sons))
page = langue.traduire(page, ici / 'langue.json')
(ici / 'index.html').write_text(page, encoding='utf-8')
(ici / 'version.json').write_text(json.dumps({'v': int(v)}))
print(len(page) // 1024, 'Ko')
