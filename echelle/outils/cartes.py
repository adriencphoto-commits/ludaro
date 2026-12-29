"""Dessine les 24 cartes, emblèmes dorés sur cuir sombre, et écrit source/03b-cartes.js : python3 outils/cartes.py
Vocabulaire : flèche = déplacement, écu = abri, dalle = case, tête pleine = ton nain, tête en contour = nain adverse."""
import math, json, pathlib, urllib.parse
CUIR = {'pas': ('#2c5a41', '#1a3a29', '#0c1f16'), 'coup': ('#74272a', '#4a1719', '#270b0d'), 'aide': ('#6b4c1f', '#42300f', '#1e1506')}
O = 'url(#o)'
def P(d, f='none', w=0, s=O, x=''): return f'<path d="{d}" fill="{f}"' + (f' stroke="{s}" stroke-width="{w}"' if w else '') + f'{x}/>'
L = lambda d, w=8, x='': P(d, 'none', w, O, x)
G = lambda t, c: f'<g transform="{t}">{c}</g>'
def cercle(x, y, r, f='none', w=0): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}"' + (f' stroke="{O}" stroke-width="{w}"' if w else '') + '/>'
def fl(x, y, a, s=1): return G(f'translate({x},{y}) rotate({a}) scale({s})', P('M-4,-19 L25,0 L-4,19Z', O))  # pointe de flèche
def ecu(x, y, s, plein=0, N='#000'): return G(f'translate({x},{y}) scale({s})', P('M0,-40 C14,-32 24,-30 36,-30 C38,8 26,32 0,46 C-26,32 -38,8 -36,-30 C-24,-30 -14,-32 0,-40Z', O if plein else N, 8) + P('M0,-26 C9,-21 16,-19 23,-19 C23,6 15,22 0,31Z', N if plein else O))
def tete(x, y, s, N, plein=1, dort=0):  # nain de face : casque, visage, grosse barbe
    a = O if plein else N; b = N if plein else O
    c = P('M-37,4 C-52,34 -26,48 -17,66 L-8,56 L0,76 L8,56 L17,66 C26,48 52,34 37,4Z', a, 6) + P('M-30,-10 H30 V8 C30,20 14,14 0,22 C-14,14 -30,20 -30,8Z', N, 6)
    c += (P('M-21,3 q6,6 12,0 M9,3 q6,6 12,0', 'none', 5) if dort else cercle(-14, 2, 4.6, O) + cercle(14, 2, 4.6, O)) + f'<ellipse cx="0" cy="12" rx="8.5" ry="8" fill="{O}"/>'
    c += P('M-26,27 C-18,18 -6,20 0,27 C6,20 18,18 26,27 C18,35 6,36 0,30 C-6,36 -18,35 -26,27Z', b) + P('M-14,42 L-11,52 M14,42 L11,52 M0,42 V58', 'none', 4.5, b)
    c += P('M-36,-14 C-36,-44 -19,-55 0,-55 C19,-55 36,-44 36,-14Z', a, 6) + P('M-42,-14 H42', 'none', 11) + P('M-5,-55 L0,-73 L5,-55Z', O, 4) + (P('M0,-48 V-22 M-20,-42 V-22 M20,-42 V-22', 'none', 4, b))
    return G(f'translate({x},{y}) scale({s})', c)
def flocon(x, y, r, w): return G(f'translate({x},{y})', ''.join(G(f'rotate({a})', L(f'M0,0 V{-r} M0,{-r*.48:.1f} L{-r*.27:.1f},{-r*.76:.1f} M0,{-r*.48:.1f} L{r*.27:.1f},{-r*.76:.1f}', w)) for a in range(0, 360, 60)))
def dalle(x, y, r, f='none'): return f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*.32:.1f}" fill="{f}" stroke="{O}" stroke-width="7"/>'
def de(x, y, c, n, a, N, plein=1): d = c * .27; p = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}.get(n, []); return G(f'translate({x},{y}) rotate({a})', f'<rect x="{-c/2}" y="{-c/2}" width="{c}" height="{c}" rx="{c*.19:.1f}" fill="{O if plein else N}" stroke="{O}" stroke-width="6"/>' + ''.join(f'<circle cx="{i*d:.1f}" cy="{j*d:.1f}" r="{c*.095:.1f}" fill="{N if plein else O}"/>' for i, j in p))
def carte(x, y, a, s, N, plein=0): return G(f'translate({x},{y}) rotate({a}) scale({s})', f'<rect x="-27" y="-38" width="54" height="76" rx="7" fill="{O if plein else N}" stroke="{O}" stroke-width="7"/>' + P('M0,-17 L12,0 L0,17 L-12,0Z', N if plein else O))
def chiffre(t, x, y, h, w=11):  # + 2 × 0 tracés, pour ne dépendre d'aucune police
    S = {'2': 'M-13,-14 C-13,-32 14,-32 14,-13 C14,2 -12,12 -14,28 H16', '+': 'M-13,4 H13 M0,-9 V17', 'x': 'M-10,-6 L10,14 M10,-6 L-10,14', '0': 'M0,-28 C-20,-28 -20,28 0,28 C20,28 20,-28 0,-28Z'}
    return G(f'translate({x},{y}) scale({h})', ''.join(G(f'translate({i*34},0)', L(S[c], w)) for i, c in enumerate(t)))
def dessins(k, N):
    if k == 'echelle': return L('M96,248 L130,62 M160,248 L194,62', 11) + ''.join(L(f'M{101+i*7.1:.0f},{221-i*39} h{64}', 9) for i in range(4)) + L('M222,216 V136', 13) + fl(222, 128, -90, 1.25)
    if k == 'pont': return L('M74,170 C116,132 204,132 246,170', 11) + L('M74,198 C116,160 204,160 246,198', 8) + ''.join(L(f'M{x},{a} v28', 7) for x, a in [(74, 170), (108, 150), (143, 141), (177, 141), (212, 150), (246, 170)]) + ''.join(L(f'M{x},{y} q11,-12 22,0 t22,0 t22,0 t22,0', 7) for x, y in [(116, 212), (98, 238)]) + L('M96,112 C126,74 186,70 216,96', 11) + fl(219, 99, 44, 1.05)
    if k == 'corde': return L('M150,66 C114,76 76,84 100,108 C114,122 110,128 108,134', 13) + ''.join(L(d, 4.5).replace(O, N) for d in ['M128,62 l6,14', 'M108,71 l9,12', 'M88,88 l14,2', 'M96,108 l12,-8']) + cercle(108, 146, 12, N, 8) + L('M108,160 V226 M108,226 C80,226 66,208 68,188 M108,226 C136,226 150,208 148,188', 11) + fl(68, 190, -88, .85) + fl(148, 190, -92, .85) + cercle(214, 172, 44, N, 8) + flocon(214, 172, 29, 6) + L('M190,92 L206,108 L236,74', 12)
    if k == 'galerie':
        g = lambda x, y, s: G(f'translate({x},{y}) scale({s})', P('M-44,36 V-2 C-44,-52 44,-52 44,-2 V36Z', N, 9) + P('M-24,36 V4 C-24,-24 24,-24 24,4 V36Z', O)); return g(108, 206, .95) + g(214, 112, .95) + L('M86,140 C92,96 116,80 148,78', 10) + fl(150, 78, -3, 1)
    if k == 'rocher': return P('M92,200 L104,136 L142,94 L190,96 L226,138 L230,200 L196,222 L124,222Z', N, 10) + L('M142,94 L156,142 L104,136 M156,142 L206,152 L226,138 M156,142 L142,196 L92,200 M206,152 L200,204 L230,200 M142,196 L200,204', 6) + L('M70,214 C76,240 118,250 160,250 C202,250 244,240 250,214', 8)
    if k == 'ronces':
        ep = lambda pts: ''.join(G(f'translate({x},{y}) rotate({a})', P('M-8,0 L0,-24 L8,0Z', O)) for x, y, a in pts); return L('M76,226 C104,128 178,250 194,150 C202,96 146,86 142,128 C140,152 168,156 172,138', 11) + L('M80,122 C116,176 214,164 244,226', 11) + ep([(84, 200, -62), (102, 172, -20), (134, 190, 32), (166, 206, 18), (190, 180, -60), (194, 134, 80), (172, 100, 20), (146, 108, -40), (104, 144, 40), (134, 160, 200), (212, 178, 30), (228, 200, 212), (238, 206, 50)])
    if k == 'trappe': return f'<ellipse cx="160" cy="206" rx="80" ry="30" fill="{O}"/><ellipse cx="160" cy="209" rx="62" ry="20" fill="{N}"/>' + P('M74,190 L50,132 L96,114 L118,172Z', N, 8) + L('M73,123 L96,181', 5) + P('M246,190 L270,132 L224,114 L202,172Z', N, 8) + L('M247,123 L224,181', 5) + L('M160,62 V146', 15) + fl(160, 158, 90, 1.5) + L('M118,244 H202', 6)
    if k == 'neige': return cercle(178, 144, 60, N, 10) + flocon(178, 144, 42, 7) + L('M62,176 L104,164 M66,206 L118,188 M92,232 L138,211', 9)
    if k == 'pied': return G('rotate(-22 108 104)', L('M88,140 V74 M132,132 V74 M88,92 H132 M88,118 H132', 10)) + G('rotate(8 100 210)', L('M72,240 V184 M114,240 V184 M72,212 H114', 10)) + G('translate(190,150) rotate(26)', P('M0,96 V-52 C0,-88 44,-88 44,-52 V-46', 'none', 30, N) + L('M0,94 V-52 C0,-88 44,-88 44,-52 V-46', 17) + P('M34,-50 H54 L50,-22 L44,-36 L38,-22Z', O) + P('M-10,90 H10 L15,114 H-15Z', O))
    if k == 'passe': return tete(110, 148, .74, N, 1) + tete(210, 148, .74, N, 0) + L('M118,80 C136,58 182,56 200,72', 10) + fl(202, 75, 48, .9) + L('M202,226 C184,248 138,250 120,235', 10) + fl(118, 232, 226, .9)
    if k == 'avalanche': return P('M62,232 L126,82 L152,122 L170,104 L252,232', N, 10) + P('M126,82 L152,122 L142,140 L128,126 L112,146 L101,140Z', O) + cercle(176, 160, 20, O) + cercle(208, 196, 26, O) + cercle(160, 208, 16, O) + cercle(238, 158, 9, O) + cercle(204, 134, 8, O) + L('M112,176 L128,200 M92,206 L104,224', 7)
    if k == 'elan': return P('M118,98 H166 L168,172 C186,184 224,188 232,202 V222 H118 L121,196 C127,168 122,136 118,98Z', N, 10) + L('M118,202 H232 M118,118 H166 M158,140 h12 M160,158 h12', 7) + L('M114,166 C82,166 62,146 56,114 C78,130 94,132 112,128 M112,182 C88,188 70,180 60,162', 8) + chiffre('+2', 204, 110, 1.12, 11)
    if k == 'relance': return de(160, 152, 74, 5, -12, N) + L('M226,118 A76,76 0 0 0 96,110', 11) + fl(92, 117, 122, 1.1) + L('M94,186 A76,76 0 0 0 224,194', 11) + fl(228, 187, -58, 1.1)
    if k == 'pipe': return de(148, 152, 96, 6, 0, N) + P('M228,84 L254,122 H202Z', O) + P('M228,220 L254,182 H202Z', O) + L('M214,152 H242', 8)
    if k == 'deux': return tete(116, 134, .84, N) + tete(204, 134, .84, N) + L('M76,226 H214', 13) + fl(216, 226, 0, 1.3)
    if k == 'lanterne': return L('M138,88 C138,58 182,58 182,88', 8) + P('M124,112 L140,88 H180 L196,112Z', O, 6) + P('M126,116 H194 L200,206 H120Z', N, 9) + P('M118,206 H202 L208,226 H112Z', O, 5) + P('M160,130 C184,160 180,192 160,194 C140,192 136,162 160,130Z', O) + L('M96,140 L70,130 M92,172 H62 M98,202 L74,216 M224,140 L250,130 M228,172 H258 M222,202 L246,216', 8)
    if k == 'vol': return carte(116, 168, -24, 1, N) + carte(154, 158, -6, 1, N) + carte(206, 130, 14, 1.2, N, 1) + L('M196,204 C220,222 244,212 250,184', 9) + fl(251, 182, -76, .95) + L('M118,102 C126,88 136,82 150,78', 6)
    if k == 'sieste': return tete(136, 160, 1.15, N, 0, 1) + L('M194,150 H218 L194,178 H220', 8) + L('M206,104 H238 L206,138 H240', 9) + L('M186,66 H208 L186,90 H210', 7)
    if k == 'charge': return tete(110, 146, .9, N) + L('M54,112 H72 M46,146 H66 M54,180 H72', 8) + L('M88,228 H222', 13) + fl(224, 228, 0, 1.2) + G('rotate(38 196 116)', tete(196, 112, .54, N, 0)) + G('rotate(72 234 172)', tete(234, 176, .5, N, 0)) + L('M160,96 L148,84 M172,150 L158,152', 6)
    if k == 'flair': return ecu(204, 136, 1.12, 1, N) + ''.join(cercle(x, y, 6.5, O) for x, y in [(72, 222), (92, 232), (115, 235), (138, 231)]) + L('M66,190 C66,120 88,92 120,88', 11) + fl(124, 88, 0, 1.15)
    if k == 'cafe': return P('M98,150 H196 L188,206 C186,216 178,220 170,220 H124 C116,220 108,216 106,206Z', O, 6) + L('M196,160 C232,154 232,200 190,196', 9) + L('M82,238 H212', 9) + L('M182,124 A40,34 0 1 0 122,122', 10) + fl(184, 122, 118, .95) + L('M152,134 C142,120 162,112 152,96', 7)
    if k == 'casque': return P('M84,160 V206 C92,222 106,230 124,234 L128,196 L138,180 H182 L192,196 L196,234 C214,230 228,222 236,206 V160Z', O, 6) + P('M88,158 C88,104 120,82 160,82 C200,82 232,104 232,158Z', O, 6) + P('M78,162 H242', 'none', 24, N) + L('M80,162 H240', 13) + P('M149,164 H171 V206 L160,218 L149,206Z', O, 5, N) + P('M160,92 V146 M124,104 C115,118 112,132 112,146 M196,104 C205,118 208,132 208,146', 'none', 6, N) + P('M151,82 L160,58 L169,82Z', O) + cercle(238, 84, 16, N, 7) + L('M212,100 L202,108 M222,110 L217,122 M206,84 L192,82', 7)
    if k == 'menage': return carte(98, 200, -20, .72, N) + carte(136, 222, 14, .72, N) + G('translate(184,162) rotate(34)', L('M0,-104 V6', 12) + P('M-22,8 H22 L34,66 H-34Z', O, 6) + P('M-24,20 H24 M-14,34 L-18,64 M0,34 V64 M14,34 L18,64', 'none', 5, N)) + L('M70,150 C80,134 92,128 108,126 M60,176 C62,168 66,162 70,158', 7)
    if k == 'double': return cercle(196, 178, 54, N, 9) + chiffre('0', 204, 180, .95, 11) + cercle(126, 128, 60, O) + cercle(126, 128, 50, 'none') + f'<circle cx="126" cy="128" r="49" fill="none" stroke="{N}" stroke-width="4"/>' + chiffre('x2', 111, 128, .98, 11).replace(O, N)
DEFS = '<defs><linearGradient id="o" gradientUnits="userSpaceOnUse" x1="40" y1="30" x2="280" y2="290"><stop offset="0" stop-color="#fbe7a6"/><stop offset=".34" stop-color="#d9a845"/><stop offset=".56" stop-color="#fdeeb8"/><stop offset="1" stop-color="#bd8831"/></linearGradient></defs>'
def uri(s): return 'data:image/svg+xml,' + urllib.parse.quote(s, safe=" =:/;,.-+()'!*").replace("'", '%27')
GENRES = dict(pas='echelle pont corde galerie flair', coup='rocher ronces trappe neige pied passe avalanche vol sieste charge', aide='elan relance pipe deux lanterne cafe casque menage double')
def emblemes():
    r = {}
    for g, l in GENRES.items():
        for k in l.split(): r[k] = f'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="588" viewBox="0 0 320 294">{DEFS}<g stroke-linecap="round" stroke-linejoin="round">{cercle(160,154,124,"none",2.5)}<circle cx="160" cy="154" r="132" fill="none" stroke="{O}" stroke-width="5" stroke-dasharray=".1 16.49"/>{dessins(k, CUIR[g][1])}</g></svg>'
    return r
def fonds():
    r = {}
    for g, (a, b, c) in CUIR.items():
        coins = ''.join(G(f'translate({x},{y}) rotate({t})', L('M0,40 L40,0 M0,26 L26,0 M9,49 L20,38 L31,49 M49,9 L38,20 L49,31' if y < 99 else 'M0,22 L22,0 M0,12 L12,0', 3)) for x, y, t in [(18, 18, 0), (302, 18, 90), (302, 436, 180), (18, 436, 270)])
        r[g] = f'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="908" viewBox="0 0 320 454" preserveAspectRatio="none"><defs><radialGradient id="c" cx=".5" cy=".36" r=".72"><stop offset="0" stop-color="{a}"/><stop offset=".5" stop-color="{b}"/><stop offset="1" stop-color="{c}"/></radialGradient><linearGradient id="o" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="320" y2="454"><stop offset="0" stop-color="#fbe7a6"/><stop offset=".34" stop-color="#d9a845"/><stop offset=".56" stop-color="#fdeeb8"/><stop offset="1" stop-color="#bd8831"/></linearGradient></defs><rect width="320" height="454" fill="url(#c)"/><g fill="none" stroke="{O}"><rect x="10" y="10" width="300" height="434" rx="14" stroke-width="5"/><rect x="18" y="18" width="284" height="418" rx="8" stroke-width="1.6"/></g>{coins}</svg>'
    return r
if __name__ == '__main__':
    f = pathlib.Path(__file__).resolve().parent.parent / 'source' / '03b-cartes.js'
    f.write_text('/* CARTES, dessinées par outils/cartes.py : emblèmes dorés et cuirs. */\nconst ART = ' + json.dumps({k: uri(v) for k, v in emblemes().items()}) + ',\n  CUIR = ' + json.dumps({k: uri(v) for k, v in fonds().items()}) + ";\nif (typeof document !== 'undefined') for (const g in CUIR) document.documentElement.style.setProperty('--cuir-' + g, `url(\"${CUIR[g]}\")`);\n", encoding='utf-8'); print(f.stat().st_size // 1024, 'Ko')
