"""Peint la roche de la montagne : relief lu dans 04-plateau.js, puis fissures, strates, neige et mousse.
Écrit source/03c-roche.js. À relancer quand le relief ou le sentier change : python3 outils/roche.py"""
import base64, io, pathlib, subprocess, tempfile, numpy as np
from PIL import Image
from scipy import ndimage as nd
ici = pathlib.Path(__file__).resolve().parent.parent / 'source'; L, H = 1408, 1088
src = '\n'.join((ici / f).read_text() for f in ('01-regles.js', '02-briques.js')) + (ici / '04-plateau.js').read_text().split('function creerPlateau')[0]
t = pathlib.Path(tempfile.mkdtemp())
(t / 'a.js').write_text("const BABYLON={Color3:{FromHexString:h=>({toLinearSpace(){const v=i=>Math.pow(parseInt(h.slice(i,i+2),16)/255,2.2);return{r:v(1),g:v(3),b:v(5)}}})}};" + src + f"""
const L={L},HH={H},R=new Float32Array(L*HH*9);for(let j=0;j<HH;j++)for(let i=0;i<L;i++){{const x=-BORD.x+2*BORD.x*(i+.5)/L,z=ZM+(BORD.z1-ZM)*(j+.5)/HH,h=hauteur(x,z),s=sol(x,z,h);R.set([h,...s.herbe,s.part,s.v,...s.sentier].slice(0,9),(j*L+i)*9)}}
require('fs').writeFileSync({str(t / 'r.bin')!r},Buffer.from(R.buffer));""")
subprocess.run(['node', str(t / 'a.js')], check=True)
R = np.fromfile(t / 'r.bin', np.float32).reshape(H, L, 9); h = R[..., 0]; herbe = R[..., 1:4]; part = R[..., 4:5]; vase = R[..., 5:6]; sentier = R[..., 6:9]
dx, dz = .572 / L, .444 / H; x = np.broadcast_to((np.arange(L) + .5) * dx, (H, L)); z = np.broadcast_to(((np.arange(H) + .5) * dz)[:, None], (H, L))
g = nd.gaussian_filter; hs = g(h, 3); gz, gx = np.gradient(hs, dz, dx); n = np.sqrt(1 + gx**2 + gz**2); pente = 1 - 1 / n
li = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
rng = np.random.default_rng(5); TAB = rng.random((64, 64, 64))
def bruit(p):  # bruit 3D, sans étirement sur les parois
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + TAB[(i[..., 0] + a) % 64, (i[..., 1] + b) % 64, (i[..., 2] + c) % 64] * np.abs(1 - a - f[..., 0]) * np.abs(1 - b - f[..., 1]) * np.abs(1 - c - f[..., 2])
    return r
def fb(p, o=4): return sum(bruit(p * 2**k + 7.3 * k) * .5**k for k in range(o)) / sum(.5**k for k in range(o))
P = np.stack([x, hs, z], -1); tord = np.stack([fb(P * 45 + 3, 3), fb(P * 45 + 20, 3), fb(P * 45 + 40, 3)], -1) - .5
def blocs(p, k):  # cellules : [écart au bord, valeur du bloc, pente du bloc]
    i = np.floor(p).astype(int); m1 = np.full(p.shape[:2], 9.); m2 = m1.copy(); v = np.zeros_like(m1); q = np.zeros_like(m1)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                I = [(i[..., d] + e + k * 11) % 64 for d, e in enumerate((a, b, c))]; o = [TAB[I[0], I[1], I[2]], TAB[I[1], I[2], I[0]], TAB[I[2], I[0], I[1]]]
                D = [p[..., d] - i[..., d] - e - .1 - .8 * o[d] for d, e in enumerate((a, b, c))]; r = np.sqrt(D[0]**2 + D[1]**2 + D[2]**2); w = TAB[(I[0] + 9) % 64, I[1], I[2]]; u = TAB[I[0], (I[1] + 9) % 64, I[2]]
                near = r < m1; m2 = np.where(near, m1, np.minimum(m2, r)); v = np.where(near, w, v); q = np.where(near, D[0] * (w - .5) + D[1] * (u - .5) * 1.6 + D[2] * (o[0] - .5), q); m1 = np.where(near, r, m1)
    return m2 - m1, v, q
W = P + tord * .012; b1, v1, q1 = blocs(W * np.array([56, 44, 56]), 0); b2, v2, q2 = blocs(W * np.array([150, 105, 150]), 1); b3, v3, q3 = blocs(W * np.array([330, 420, 330]), 2)
f = fb(P * 260, 4); fis = li(.09, 0, b1) * li(.46, .66, fb(P * 60, 2)); fis2 = li(.10, 0, b2) * li(.52, .70, fb(P * 100 + 9, 2)); lit = np.sin((hs + tord[..., 1] * .010) * 6.283 / .0125)
detail = q1 * .0052 + v1 * .0012 + q2 * .0030 + v2 * .0008 + q3 * .0011 + (f - .5) * .0011 - fis * .0022 - fis2 * .0009 + np.minimum(lit, .2) * .00035  # mètres, vers l'extérieur
mont = li(.032, .046, hs + (fb(P * 90, 3) - .5) * .040) * li(.012, .046, z + (fb(P * 70 + 5, 2) - .5) * .02) * li(.012, .055, pente + (f - .5) * .05); mont = np.maximum(mont, li(.12, .24, pente)); mont = np.maximum(mont, li(.12, .17, hs))
p0 = part[..., 0] / .85; roc = mont * (1 - p0 * .92); detail = detail * roc + (1 - roc) * (f - .5) * .0007
# neige : sur ce qui regarde vers le haut, de plus en plus en montant
dzx = np.gradient(g(detail, 1.2), dx, axis=1) , np.gradient(g(detail, 1.2), dz, axis=0) * n**-1; plat = 1 / np.sqrt(1 + (gx + dzx[0] * .8)**2 + (gz + dzx[1] * .8)**2)
nei = li(.30, .52, plat + li(.15, .31, hs) * .30 - .24 + (fb(P * 60 + 11, 3) - .5) * .30) * li(.165, .235, hs + (fb(P * 40, 2) - .5) * .05); nei = nei * (1 - p0 * .55)
detail = detail * (1 - nei * .8) + nei * .0016; gd = g(detail, .7)
# image de relief
nu = -np.gradient(gd, axis=1) / (dx * np.sqrt(1 + gx**2)); nv = -np.gradient(gd, axis=0) / (dz * np.sqrt(1 + gz**2)); nl = np.sqrt(1 + nu**2 + nv**2); N = np.stack([nu, nv, np.ones_like(nu)], -1) / nl[..., None]
# couleurs
lin = lambda c: ((np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) / 255 + .055) / 1.055)**2.4; mix = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
c = mix(lin('#5b5d61'), lin('#8b8a87'), li(.25, .75, v1 * .5 + v2 * .25 + fb(P * 34, 3) * .5 - .12)); c = mix(c, lin('#8a735a'), li(.52, .74, fb(P * np.array([14, 46, 14]) + 30, 3)) * .60); c = mix(c, lin('#45484f'), li(.55, .75, fb(P * np.array([60, 9, 60]) + 50, 3)) * .55)  # veines ocre, coulures sombres
c = mix(c, lin('#a9a69d'), li(.6, .9, v3) * .25); c = mix(c, lin('#5f7038'), li(.50, .66, fb(P * 55 + 70, 3) + (plat - .7) * .35) * li(.17, .06, hs) * .80)
creux = g(detail, 9) - g(detail, 1); ar = np.clip(1 - np.clip(creux, 0, None) * 260 + np.clip(-creux, 0, None) * 210, .40, 1.45); gros = g(h, 26) - g(h, 2); ar *= np.clip(1 - np.clip(gros, 0, None) * 26, .55, 1.0); c = c * (ar * (1 - .55 * fis - .30 * fis2) * (.90 + .2 * f))[..., None]
sol = herbe * (1 - part) + sentier * part; sol = sol * (.86 + .28 * f)[..., None] * np.clip(1 - np.clip(gros, 0, None) * 18, .7, 1)[..., None]
c = sol * (1 - roc[..., None]) + c * roc[..., None]; c = mix(c, lin('#e3ebf1') * 1.0, nei * .95) ; c = c * (1 - (nei * np.clip(creux * 120, 0, .22)))[..., None]; c = c * (1 - vase) + lin('#4a3a28') * vase
def webp(a, q): b = io.BytesIO(); im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1]); im.save(b, 'WEBP', quality=q, method=6); return im, 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
s = np.clip(c, 0, 1); s = np.where(s < .0031308, s * 12.92, 1.055 * s**(1 / 2.4) - .055); ia, A = webp(s, 72); ib, B = webp(N * .5 + .5, 62)
(ici / '03c-roche.js').write_text(f"/* ROCHE de la montagne, peinte par outils/roche.py : couleur et relief. */\nconst ROCHE = '{A}',\n  ROCHE_N = '{B}';\n"); print(len(A) // 1024, len(B) // 1024, 'Ko'); ia.save('/tmp/roche.png'); ib.save('/tmp/roche_n.png')
