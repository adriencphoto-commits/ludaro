# Trace le parcours : des courbes échantillonnées tous les ~46 mm, puis écrit PLAN, LIEUX, SITES dans les sources.
import math,re,sys
PAS=.0455; C={}; SUITE={}; TYPE={}; ORD=[]
def case(n,t,x,z,y): C[n]=(x,z,y); TYPE[n]=t; SUITE.setdefault(n,[]); ORD.append(n)
def courbe(W,n=40):
  R=[]
  for i in range(len(W)-1):
    a,b,c,d=W[max(0,i-1)],W[i],W[i+1],W[min(len(W)-1,i+2)]
    for t in range(n):
      x=t/n; R.append(tuple(.5*(2*b[q]+(c[q]-a[q])*x+(2*a[q]-5*b[q]+4*c[q]-d[q])*x*x+(3*b[q]-a[q]-3*c[q]+d[q])*x**3) for q in range(3)))
  return R+[W[-1]]
def route(p,de,a,W,t='sente',bord=(0,0),pas=PAS,types=None):
  """cases p1..pn entre de et a, le long de W ; bord = retrait aux deux bouts"""
  P=courbe([C[de]]+[(w+(.016,))[:3] if len(w)==2 else w for w in W]+[C[a]]); S=[0]
  for i in range(1,len(P)): S.append(S[-1]+math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]))
  L=S[-1]-bord[0]-bord[1]; n=max(1,round(L/pas)); prec=de
  for k in range(1,n):
    s=bord[0]+L*k/n; i=next(i for i in range(len(S)) if S[i]>=s); q=P[i]; nom=f'{p}{k}'; case(nom,(types or {}).get(k,t),*q); SUITE[prec].append(nom); prec=nom
  SUITE[prec].append(a); return n-1
F=.016
case('camp','camp',0,-.504,.014)
case('mj','sente',.002,-.352,F); case('sb','sente',.250,-.338,F); case('nd','sente',.246,-.182,F); case('nc','sente',.004,-.166,F)
case('cab','palier',.152,-.196,.018); case('g','palier',-.012,-.112,.018); case('f','palier',-.140,.012,.020)
case('v','palier',.236,.100,.086); case('k','palier',-.190,.182,.158); case('p','palier',.214,.262,.232); case('mine','mine',-.150,.366,.306)
# Les trois départs sont communs. Les indices historiques restent stables
# pour reprendre aussi les parties sauvegardées avant l'agrandissement.
for i,(x,z) in enumerate([(-.1644,-.3628),(-.1251,-.3466),(-.0822,-.3366),(-.04,-.3404)],1):
  case('m'+str(i),'sente',x,z,F)
  SUITE['m'+str(i)].append('m'+str(i+1) if i<4 else 'mj')
# Départs équilibrés : le milieu fait une boucle (s6, s12, s13), la droite compte deux cases de moins.
for n,x,z,suite in [('s1',-.1,-.453,'s2'),('s2',-.15,-.44,'s3'),('s3',-.197,-.424,'s4'),('s4',-.212,-.381,'m1'),
                    ('s5',-.002,-.445,'s6'),('s6',.042,-.431,'s12'),('s12',.06,-.394,'s13'),('s13',.021,-.385,'mj'),
                    ('s7',.098,-.453,'s9'),('s9',.152,-.44,'s11'),('s11',.212,-.402,'sb')]:
  case(n,'sente',x,z,F)
  SUITE[n].append(suite)
SUITE['camp']=['s1','s5','s7']
SUITE['s2'].append('m3')
SUITE['s9'].append('o3')
route('o','mj','sb',[(.070,-.334),(.140,-.360),(.198,-.350)])
route('t','sb','nd',[(.252,-.260)],'tronc'); route('u','mj','nc',[(.006,-.290),(.000,-.225)],'tronc')
route('d','nd','cab',[]); route('e','cab','nc',[(.105,-.176),(.055,-.196)])
route('w','nc','f',[(-.050,-.182),(-.115,-.178),(-.168,-.148),(-.188,-.092),(-.184,-.034)]); 
SUITE['nc'].append('g')
route('h','g','f',[(-.062,-.098),(-.112,-.080),(-.128,-.032)],'marais',types={3:'sente'}); 
route('x','nd','v',[(.264,-.120),(.250,-.056),(.262,.008,.030),(.256,.056,.056)],types={i:'marais' for i in range(1,6)})
T1=[(-.094,.060,.042),(-.030,.080,.050),(.040,.070,.056),(.110,.082,.063),(.176,.076,.072)]
route('a','f','v',T1,'roche')
route('l','g','a3',[(.044,-.122),(.098,-.124),(.142,-.092),(.138,-.040),(.092,-.010),(.040,-.030),(-.014,-.018),(-.030,.030,.026)])
route('b','v','k',[(.252,.146,.108),(.196,.170,.120),(.120,.166,.128),(.040,.176,.134),(-.040,.166,.142),(-.120,.176,.149)],'roche')
route('q','k','p',[(-.214,.228,.180),(-.166,.254,.194),(-.090,.250,.202),(-.010,.262,.209),(.070,.252,.216),(.145,.264,.224)],'roche')
route('r','p','mine',[(.238,.306,.254),(.186,.340,.270),(.110,.334,.278),(.034,.346,.285),(-.036,.338,.292),(-.098,.350,.300)],'roche')
# ordre : une case vient après celles qui y mènent (tri topologique, stable)
deg={n:0 for n in ORD}
for n in ORD:
  for m in SUITE[n]: deg[m]+=1
L=[n for n in ORD if not deg[n]]; O=[]
while L:
  n=L.pop(0); O.append(n)
  for m in SUITE[n]:
    deg[m]-=1
    if not deg[m]: L.insert(0,m)
assert len(O)==len(ORD)
# Ordonner les données sérialisées comme le plateau initial.
ordre = 'camp m1 m2 m3 m4 mj u1 u2 u3 o1 o2 o3 o4 o5 s1 s2 s3 s4 s5 s6 s12 s13 s7 s9 s11 sb t1 t2 nd x1 x2 x3 x4 x5 d1 cab e1 e2 e3 nc g'.split()
O = ordre + [n for n in O if n not in ordre]
R=lambda n:{'camp':46,'palier':20.5,'mine':24}.get(TYPE[n],15.8)
for i,a in enumerate(O):
  for b in O[i+1:]:
    d=1000*math.hypot(C[a][0]-C[b][0],C[a][1]-C[b][1])
    if d<R(a)+R(b)+(5 if b in SUITE[a] or a in SUITE[b] else 9): print('serré',a,b,round(d),R(a)+R(b))
dist={}
def D(n): 
  if n not in dist: dist[n]=0 if n=='mine' else 1+min(D(m) for m in SUITE[n])
  return dist[n]
for n in O: D(n)
print(len(O),'cases, distance',D('camp'),{q:sum(1 for n in O if re.fullmatch(q+r'\d+',n)) for q in 'smotudewhxalbqr'})
S=[]
for bas,ht in (('a','b'),('b','q'),('q','r')):
  for a in [n for n in O if re.fullmatch(bas+r'\d+',n)]:
    b=min((n for n in O if re.fullmatch(ht+r'\d+',n)),key=lambda n:abs(C[n][0]-C[a][0])); g=dist[a]-dist[b]
    if abs(C[a][0]-C[b][0])<.026 and 4<=g<=12 and .05<C[b][1]-C[a][1]<.125 and b not in [q[1] for q in S] and a not in ('a6','b7'): S.append((a,b,g))
print('échelles',S)
P=[]
def pont(x,z0,z1): 
  a=min((n for n in O if C[n][1]<z0),key=lambda n:abs(C[n][0]-x)+abs(C[n][1]-z0)); b=min((n for n in O if z1<C[n][1]<-.12 and TYPE[n]!='tronc'),key=lambda n:abs(C[n][0]-C[a][0])+.5*abs(C[n][1]-z1)); P.append((a,b,dist[a]-dist[b]))
P=[(a,b,dist[a]-dist[b]) for a,b in (('m1','w5'),('m3','w2'))]; print('ponts',P)
if len(sys.argv)>1:
  d='../source/'; s=open(d+'01-regles.js').read(); i=s.index('const PLAN = [');j=s.index('const ID = ')
  li=[f"['{n}', '{TYPE[n]}', '{' '.join(SUITE[n])}']" for n in O]; s=s[:i]+'const PLAN = [\n'+',\n'.join('  '+', '.join(li[k:k+8]) for k in range(0,len(li),8))+'];\n'+s[j:]
  sites=[f"'{a} {b}'" for a,b,_ in S]; ponts=[f"'{a} {b}'" for a,b,_ in P]
  near=lambda pre,x,z:min((n for n in O if re.fullmatch(pre+r'\d+',n)),key=lambda n:math.hypot(C[n][0]-x,C[n][1]-z))
  gal=["'l3 a6'", "'a2 b7'"]
  s=re.sub(r"const SITES = .*?\.map\(ids\), NE = \d+, GAL = .*?\.map\(ids\);",lambda m:f"const SITES = [{', '.join(sites+ponts)}].map(ids), NE = {len(sites)}, GAL = [{', '.join(gal)}].map(ids);",s)
  T=[[n for n in O if re.fullmatch(q+r'\d+',n)] for q in 'abqr']; T[0]=[n for n in T[0]]
  s=re.sub(r"const PEUT_GELER = '.*?'",lambda m:"const PEUT_GELER = '"+' '.join(sum([t[1:-1] for t in T],[]))+"'",s); s=re.sub(r"const TERRASSES = \[.*?\]\.map\(ids\);",lambda m:"const TERRASSES = ["+', '.join("'"+' '.join(t)+"'" for t in T)+"].map(ids);",s)
  s=re.sub(r"mont: i >= ID\.\w+","mont: /^([abqr]\\\\d|[vkp]$|mine)/.test(nom)",s)
  C['w4'] = (-.162, *C['w4'][1:])  # écarté du pont m1 → w5
  open(d+'01-regles.js','w').write(s)
  f=lambda v:('%.4f'%v).rstrip('0').rstrip('.'); lieux = ('const LIEUX = { // x, z, hauteur de chaque case\n  '+', '.join(f"{n}: [{f(C[n][0])}, {f(C[n][1])}, {f(.0150 if TYPE[n]=='tronc' else C[n][2])}]" for n in O)+' };\n')
  fichier=d+'04-plateau.js'
  plateau=open(fichier).read()
  open(fichier,'w').write(plateau[:plateau.index('const LIEUX')] + lieux + plateau[plateau.index('const POS ='):])
