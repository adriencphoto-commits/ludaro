
/* ============================================================
      ENCRE : contours, aplats, hachures. Brique reprise du Casse du Capybara.
   Les objets d'un même groupe sont fondus en un seul maillage, plus un pour le contour.
   ============================================================ */
const B = BABYLON, MB = B.MeshBuilder, moteur = new B.Engine($('c'), true, { stencil: false }), scene = new B.Scene(moteur);
moteur.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2));
scene.clearColor = new B.Color4(0.03, 0.045, 0.06, 1); scene.skipPointerMovePicking = true;
const rig = new B.TransformNode('rig', scene);
const oeil = new B.UniversalCamera('oeil', V(0, 1.15, 0), scene); oeil.minZ = 0.03; oeil.maxZ = 4200; oeil.inputs.clear(); oeil.parent = rig;
const hex = h => B.Color3.FromHexString(h), ENCRE = '#0a0f14';

/* ---------- encre : trois tons, hachures à la limite des ombres ---------- */
const FRONTALE = `uniform vec3 torP, torD; uniform float noir; vec3 frontale(vec3 t, vec3 p) { if (noir < .01) return t; vec3 d = p - torP; float l = length(d), k = dot(d / max(l, .001), torD), h = abs(fract(dot(p, vec3(31., 37., 29.))) - .5) * .05, e = .004 + fwidth(k); float c = smoothstep(.845 - e, .845 + e, k + h); return mix(t, t * mix(vec3(.17, .23, .34), vec3(1.16, 1.1, .92), c), noir); } `;
B.Effect.ShadersStore.peintVertexShader = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 world, viewProjection; varying vec3 vP; varying vec2 vU; void main() { vec4 p = world * vec4(position, 1.); vP = p.xyz; vU = uv; gl_Position = viewProjection * p; }`;
B.Effect.ShadersStore.peintFragmentShader = `#extension GL_OES_standard_derivatives : enable
precision highp float; varying vec3 vP; varying vec2 vU; uniform sampler2D image; uniform vec3 teinte; ${FRONTALE} void main() { vec4 c = texture2D(image, vU); if (c.a < .02) discard; gl_FragColor = vec4(frontale(c.rgb * teinte, vP), c.a); }`;
B.Effect.ShadersStore.encreVertexShader = `precision highp float; attribute vec3 position, normal; attribute vec4 color; uniform mat4 world, viewProjection; varying vec3 vP, vN; varying vec4 vC;
void main() { vec4 p = world * vec4(position, 1.); vP = p.xyz; vN = mat3(world) * normal; vC = color; gl_Position = viewProjection * p; }`;
B.Effect.ShadersStore.encreFragmentShader = `#extension GL_OES_standard_derivatives : enable
precision highp float; varying vec3 vP, vN; varying vec4 vC; uniform vec3 lampe, lune, oeilP, teinte; uniform float plein; ${FRONTALE}
void main() { vec3 n = normalize(vN), l = lampe - vP; float d = length(l); l /= d;
  float s = plein > .5 ? max(dot(n, l), 0.) * .95 + .12 : max(dot(n, l), 0.) * 1.25 / (0.55 + 0.45 * d * d), m = max(dot(n, lune), 0.);
  float h = 0., e = fwidth(s) + .07; bool dore = vC.a < .5;
  vec3 c = vC.rgb; vec3 t = c * (dore ? vec3(.36, .24, .2) : vec3(.24, .33, .43)); t = mix(t, c * (dore ? vec3(.74, .6, .42) : vec3(.62, .68, .7)), smoothstep(.2 - e, .2 + e, s)); t = mix(t, min(c * vec3(1.18, 1.06, .84), 1.), smoothstep(.52 - e, .52 + e, s));
  float r = smoothstep(.72, .75, m + h * .1) * (1. - smoothstep(.2, .24, s)); t = mix(t, c * vec3(.5, .74, 1.), r);
  if (dore) { vec3 v = normalize(oeilP - vP), k = normalize(l + v); float b = dot(n, k), g = fwidth(b) + .002; t = mix(t, vec3(1., .95, .76), smoothstep(.955 - g, .955 + g, b)); float q = reflect(-v, n).y; t = mix(t, t * .6, smoothstep(.0, .04, -q) * smoothstep(-.5, -.46, q)); }
  gl_FragColor = vec4(frontale(t * teinte, vP), 1.); }`;
B.Effect.ShadersStore.contourVertexShader = `precision highp float; attribute vec3 position, normal; uniform mat4 world, viewProjection; uniform vec3 oeilP; uniform float trait;
void main() { vec4 p = world * vec4(position, 1.); float d = clamp(distance(p.xyz, oeilP), .25, 4.); p.xyz += normalize(mat3(world) * normal) * trait * (.35 + .65 * d); gl_Position = viewProjection * p; }`;
B.Effect.ShadersStore.contourFragmentShader = `precision highp float; void main() { gl_FragColor = vec4(.1, .08, .09, 1.); }`;
B.Effect.ShadersStore.verreVertexShader = B.Effect.ShadersStore.encreVertexShader.replace('attribute vec4 color;', '').replace('vC = color;', 'vC = vec4(1.);');
B.Effect.ShadersStore.verreFragmentShader = `precision highp float; varying vec3 vP, vN; varying vec4 vC; uniform vec3 oeilP;
void main() { vec3 n = normalize(vN), v = normalize(oeilP - vP); float k = dot(n, v); if (k < 0.) { n = -n; k = -k; } float bord = 1. - smoothstep(.2, .25, k), a = atan(n.x, -n.z), r = smoothstep(.0, .02, a + 1.02) * smoothstep(.0, .02, -.72 - a) + smoothstep(.0, .02, a + .62) * smoothstep(.0, .02, -.54 - a); r *= step(vP.y, 1.27); vec3 c = mix(mix(vec3(.6, .8, .85), vec3(1.), r), vec3(.03, .045, .06), bord); gl_FragColor = vec4(c, max(max(bord, r * .8), .1)); }`;
const shader = (n, a, u, alpha) => new B.ShaderMaterial(n, scene, { vertex: n, fragment: n }, { attributes: a, uniforms: ['world', 'viewProjection', ...u], needAlphaBlending: n === 'verre' || !!alpha, samplers: n === 'peint' ? ['image'] : [] });
const UE = ['lampe', 'lune', 'oeilP', 'teinte', 'torP', 'torD', 'noir', 'plein'], mEncre = shader('encre', ['position', 'normal', 'color'], UE), mSoleil = shader('encre', ['position', 'normal', 'color'], UE), mTrait = shader('contour', ['position', 'normal'], ['oeilP', 'trait']), mVerre = shader('verre', ['position', 'normal'], ['oeilP']);
mTrait.cullBackFaces = false; mVerre.backFaceCulling = false; mTrait.setFloat('trait', 0.0017); const teinte = new B.Color3(1, 1, 1), LAMPE = V(-0.1, 1.72, 0.1), LUNEV = V(-0.32, 1, 0.26).normalize();
scene.onBeforeCameraRenderObservable.add(c => { const p = c.globalPosition; for (const m of [mEncre, mSoleil, mTrait, mVerre]) m.setVector3('oeilP', p); });

/* couleur d'encre : simple étiquette, lue au moment de fondre un groupe */
const mat = (c, brille) => ({ c: hex(c), g: brille ? 0 : 1 });
const OR = mat('#e2a93b', 1), LAITON = mat('#b98a3e', 1), NOYER = mat('#7a4228'), PIERRE = mat('#cfc6ae'), FER = mat('#46525c', 1);
/* toile peinte. alpha : découpée. libre : reste lisible dans le noir */
const peints = []; function dessin(w, h, f, o = {}) { const t = new B.DynamicTexture('t', { width: w, height: h }, scene, true), g = t.getContext(); const refaire = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, w, h); f(g, w, h); t.update(); }; refaire(); t.hasAlpha = !!o.alpha; t.anisotropicFilteringLevel = 8; const m = shader('peint', ['position', 'uv'], ['teinte', 'torP', 'torD', 'noir'], o.alpha); m.setTexture('image', t); m.setColor3('teinte', new B.Color3(1, 1, 1)); m.setFloat('noir', 0); m.setVector3('torP', V(0, 0, 0)); m.setVector3('torD', V(0, 0, 1)); m.refaire = refaire; m.lumi = !!o.lumi; m.libre = !!o.libre; m.tex = t; peints.push(m); return m; }
function pose(m, x, y, z, mt, par = decor) { m.position.set(x, y, z); if (mt && mt.c) m.encre = mt; else m.material = mt; m.parent = par; m.isPickable = false; return m; }
const noeud = (par = rig, x = 0, y = 0, z = 0) => { const n = new B.TransformNode('n', scene); n.parent = par; n.position.set(x, y, z); return n; }, decor = noeud();
const boite = (w, h, d, x, y, z, m, p) => pose(MB.CreateBox('b', { width: w, height: h, depth: d }, scene), x, y, z, m, p);
const cyl = (h, a, b, x, y, z, m, p, n = 24) => pose(MB.CreateCylinder('c', { height: h, diameterTop: a, diameterBottom: b, tessellation: n }, scene), x, y, z, m, p);
const boule = (d, x, y, z, m, p) => pose(MB.CreateSphere('s', { diameter: d, segments: 12 }, scene), x, y, z, m, p);
const tore = (d, e, x, y, z, m, p) => pose(MB.CreateTorus('t', { diameter: d, thickness: e, tessellation: 40 }, scene), x, y, z, m, p);
const plan = (w, h, x, y, z, a, m, p = rig) => { const q = pose(MB.CreatePlane('p', { width: w, height: h }, scene), x, y, z, m, p); q.rotation.y = a; return q; };
/* profil tourné : arêtes vives, ou lisse. « cote » creuse des cannelures */
function tourne(L, x, y, z, m, p, { n = 36, lisse = false, cote = 0 } = {}) {
  const P = [], N = [], I = [], pt = (r, y, a) => { const k = r - (cote ? cote * Math.abs(Math.sin(a * 9)) ** 0.8 * (r > 0.05) : 0); return [Math.cos(a) * k, y, Math.sin(a) * k]; }, nn = L.map((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  for (let i = 0; i + 1 < L.length; i++) { const [r0, y0] = L[i], [r1, y1] = L[i + 1], l = Math.hypot(y1 - y0, r1 - r0) || 1, u = [(y1 - y0) / l, -(r1 - r0) / l], b = P.length / 3; for (let k = 0; k <= n; k++) { const a = k / n * 2 * Math.PI, w = cote ? a + Math.cos(a * 9) * Math.sign(Math.sin(a * 9)) * 0.5 : a; for (const [r, y, q] of [[r0, y0, lisse ? nn[i] : u], [r1, y1, lisse ? nn[i + 1] : u]]) { P.push(...pt(r, y, a)); N.push(Math.cos(w) * q[0], q[1], Math.sin(w) * q[0]); } if (k < n) I.push(b + k * 2, b + k * 2 + 1, b + k * 2 + 2, b + k * 2 + 1, b + k * 2 + 3, b + k * 2 + 2); } }
  const M = new B.Mesh('tour', scene), D = new B.VertexData(); Object.assign(D, { positions: P, normals: N, indices: I }); D.applyToMesh(M); return pose(M, x, y, z, m, p);
}
/* fond tous les objets encrés d'un groupe en un maillage et son contour */
mEncre.setFloat('plein', 0); mSoleil.setFloat('plein', 1);
function fondre(node, trait = true, mt0 = mEncre) {
  node.computeWorldMatrix(true); const inv = node.getWorldMatrix().clone().invert(), P = [], N = [], C = [], I = [], T = V(0, 0, 0);
  for (const m of node.getChildMeshes(false).filter(m => m.encre)) {
    m.computeWorldMatrix(true); let q = m.parent; while (q !== node && q) { q.computeWorldMatrix(true); q = q.parent; } const W = m.computeWorldMatrix(true).multiply(inv), Wn = W.clone().invert().transpose(), p = m.getVerticesData('position'), n = m.getVerticesData('normal'), i = m.getIndices(), b = P.length / 3, { c, g } = m.encre;
    for (let k = 0; k < p.length; k += 3) { B.Vector3.TransformCoordinatesFromFloatsToRef(p[k], p[k + 1], p[k + 2], W, T); P.push(T.x, T.y, T.z); B.Vector3.TransformNormalFromFloatsToRef(n[k], n[k + 1], n[k + 2], Wn, T); T.normalize(); N.push(T.x, T.y, T.z); C.push(c.r, c.g, c.b, g); }
    for (let k = 0; k < i.length; k += 3) { const t = [i[k] + b, i[k + 1] + b, i[k + 2] + b], v = t.map(j => V(P[j * 3], P[j * 3 + 1], P[j * 3 + 2])), f = B.Vector3.Cross(v[1].subtract(v[0]), v[2].subtract(v[0])); if (f.lengthSquared() < 1e-18) continue; let s = 0; for (const j of t) s += f.x * N[j * 3] + f.y * N[j * 3 + 1] + f.z * N[j * 3 + 2]; s > 0 ? I.push(t[0], t[2], t[1]) : I.push(...t); } // même sens partout
    m.dispose();
  }
  if (!P.length) return null; const faire = (nom, n, c, mt) => { const M = new B.Mesh(nom, scene), D = new B.VertexData(); D.positions = P; D.normals = n; if (c) D.colors = c; D.indices = I; D.applyToMesh(M); M.parent = node; M.material = mt; M.isPickable = false; return M; }, M = faire('encre', N, C, mt0);
  if (trait) { const H = new Map(), S = new Array(N.length), cle = k => `${Math.round(P[k] * 4000)},${Math.round(P[k + 1] * 4000)},${Math.round(P[k + 2] * 4000)}`; for (let k = 0; k < P.length; k += 3) { const e = H.get(cle(k)) || [0, 0, 0]; for (let j = 0; j < 3; j++) e[j] += N[k + j]; H.set(cle(k), e); } for (let k = 0; k < P.length; k += 3) { const e = H.get(cle(k)), l = Math.hypot(...e); for (let j = 0; j < 3; j++) S[k + j] = l > 1e-3 ? e[j] / l : N[k + j]; } faire('trait', S, null, mTrait); }
  return M;
}

let graine = 7; const alea = () => (graine = graine * 16807 % 2147483647) / 2147483647;
/* trait de plume, plein au milieu et fin aux bouts */
const plume = (g, x0, y0, x1, y1, e, c = ENCRE) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * e / 2, ny = dx / l * e / 2, mx = (x0 + x1) / 2 + (alea() - 0.5) * l * 0.02, my = (y0 + y1) / 2 + (alea() - 0.5) * l * 0.02; g.fillStyle = c; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx + nx * 2, my + ny * 2, x1, y1); g.quadraticCurveTo(mx - nx * 2, my - ny * 2, x0, y0); g.fill(); };
const cadreTrait = (g, x, y, w, h, e, c = ENCRE) => { g.strokeStyle = c; g.lineWidth = e; g.strokeRect(x, y, w, h); };
/* ---------- sculptures : formes fondues entre elles (outil du Guéridon) ---------- */
const sUnion = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const capsule = (a, b, r0, r1) => (x, y, z) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], p = [x - a[0], y - a[1], z - a[2]], t = clamp((p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / (u[0] * u[0] + u[1] * u[1] + u[2] * u[2])); return Math.hypot(p[0] - u[0] * t, p[1] - u[1] * t, p[2] - u[2] * t) - (r0 + (r1 - r0) * t); };
const oeuf = (c, r) => (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2]; return (Math.hypot(a, b, d) - 1) * Math.min(...r); };
const pave = (c, h, r) => (x, y, z) => { const a = Math.abs(x - c[0]) - h[0] + r, b = Math.abs(y - c[1]) - h[1] + r, d = Math.abs(z - c[2]) - h[2] + r; return Math.min(Math.max(a, b, d), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) - r; };
const paire = f => (x, y, z) => f(Math.abs(x), y, z);
/* parties : [forme, couleur, fondu]. Unités libres, puis « ech » */
function sculpter(P, A, Z, pas, ech, m, par) {
  const f = (x, y, z) => { let d = 1e3; for (const [g, , k] of P) d = sUnion(d, g(x, y, z), k || 0.01); return d; }, n = [0, 1, 2].map(i => Math.ceil((Z[i] - A[i]) / pas) + 1), [X, Y, W] = n, F = new Float32Array(X * Y * W), id = new Int32Array(X * Y * W).fill(-1), at = (i, j, k) => (k * Y + j) * X + i, pos = [], nor = [], ind = [];
  for (let k = 0; k < W; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) F[at(i, j, k)] = f(A[0] + i * pas, A[1] + j * pas, A[2] + k * pas);
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], e = pas * 0.35;
  for (let k = 0; k + 1 < W; k++) for (let j = 0; j + 1 < Y; j++) for (let i = 0; i + 1 < X; i++) {
    let q = 0; const v = C.map((c, s) => { const t = F[at(i + c[0], j + c[1], k + c[2])]; if (t < 0) q |= 1 << s; return t; }); if (!q || q === 255) continue; let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; c++; }
    x = A[0] + (i + x / c) * pas; y = A[1] + (j + y / c) * pas; z = A[2] + (k + z / c) * pas; const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), d = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, d) || 1; id[at(i, j, k)] = pos.length / 3; pos.push(x * ech, y * ech, z * ech); nor.push(a / l, b / l, d / l);
    
  }
  for (let k = 1; k + 1 < W; k++) for (let j = 1; j + 1 < Y; j++) for (let i = 1; i + 1 < X; i++) { const v = F[at(i, j, k)] < 0; for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { if (v === F[at(i + a, j + b, k + c)] < 0) continue; const q = (a ? [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]] : b ? [[0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0]] : [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]).map(t => id[at(i - t[0], j - t[1], k - t[2])]); if (q.some(t => t < 0)) continue; v ? ind.push(q[0], q[2], q[1], q[0], q[3], q[2]) : ind.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
  const M = new B.Mesh('sculpt', scene), D = new B.VertexData(); Object.assign(D, { positions: pos, normals: nor, indices: ind }); D.applyToMesh(M); return pose(M, 0, 0, 0, m, par);
}
/* tête de capybara : gros museau carré, petites oreilles, yeux hauts et écartés. Regarde vers +z */
const PELAGE = '#9a6b42', teteCapy = (y, z, c = 1) => { const p = q => [q[0] * c, q[1] * c + y, q[2] * c + z], r = q => q.map(v => v * c); return [[pave(p([0, 0, 0]), r([10, 9.5, 13]), 7.5 * c), PELAGE, 2], [pave(p([0, -1.6, 13]), r([7.6, 7.4, 7.5]), 5 * c), '#7f5534', 4 * c], [oeuf(p([0, 3.6, 19.4]), r([4.4, 2.4, 2])), '#33221a', c], [paire(oeuf(p([7.8, 9.6, -7]), r([2.6, 3, 1.7]))), '#5d3b25', c], [paire(capsule(p([6.6, 7.4, 5]), p([9.2, 6.4, 1]), 1.5 * c, 1.3 * c)), PELAGE, 1.5 * c]]; };


const POLICE = 'Jost,"Century Gothic",sans-serif';
/* ---------- gants d'aviateur : une main articulée, sculptée une fois par pose, la droite en miroir ----------
   Anatomie reprise des mains du Shuffleboard. Main gauche à plat : x vers le pouce, y vers le dos, z vers les doigts, en millimètres.
   L'origine finale est le creux du poing, là où le casque place la manette. */
const CUIR = mat('#7a4a2a'), CUIR2 = mat('#5c3620'), LAINE = mat('#d9c9a4'), MANTEAU = mat('#39464e'), PAUME = [0, -33, 78];
const DOIGTS = [[[20, -9, 36], [24, -7, 96], [30, -9, 133], [33, -15, 157], [35, -22, 178]], [[4, -7, 34], [2, -4, 97], [-2, -4, 139], [-6, -11, 165], [-9, -18, 188]], [[-14, -7, 35], [-17, -6, 90], [-26, -4, 127], [-31, -9, 152], [-34, -15, 176]], [[-23, -9, 34], [-35, -12, 78], [-47, -11, 106], [-54, -16, 125], [-60, -21, 144]]], GROS = [[14.5, 13, 11.2, 10.2, 9.2], [14.5, 13.4, 11.4, 10.4, 9.4], [14, 12.8, 10.8, 10, 9], [13.4, 11.8, 9.8, 9, 8.2]];
/* poses : flexion des trois phalanges de chaque doigt, resserrement, et chemin du pouce */
const POSES = {
  repos: { f: [[0.42, 0.5, 0.3], [0.52, 0.6, 0.35], [0.6, 0.65, 0.4], [0.62, 0.65, 0.4]], s: 0.35, p: [[28, -15, 33], [50, -32, 56], [62, -45, 80], [66, -54, 99]] },
  poing: { f: [[1.22, 1.42, 0.8], [1.3, 1.45, 0.8], [1.34, 1.42, 0.8], [1.36, 1.38, 0.8]], s: 0.9, p: [[28, -15, 33], [47, -37, 52], [44, -60, 74], [27, -70, 86]] },
  pince: { f: [[0.95, 0.85, 0.35], [1.02, 0.95, 0.4], [1.15, 1.1, 0.5], [1.2, 1.1, 0.5]], s: 0.8, p: [[28, -15, 33], [50, -38, 58], [50, -60, 84], [38, -72, 104]] }
};
const gants = []; function creerGants() {
  if (gants.length) return; const faits = {}; for (const nom in POSES) {
    const q = POSES[nom], F = [[capsule([0, -4, -22], [0, -6, 30], 25, 24.5), 0, 0]], tr = L => L.map(p => p.map((v, i) => v - PAUME[i]));
    DOIGTS.forEach((D, d) => { const P = [D[0], D[1]]; let a = 0; const dx = (D[4][0] - D[1][0]) * (1 - q.s); for (let k = 1; k < 4; k++) { a += q.f[d][k - 1]; const l = Math.hypot(D[k + 1][0] - D[k][0], D[k + 1][1] - D[k][1], D[k + 1][2] - D[k][2]), o = P[k]; P.push([o[0] + dx / 3 * Math.max(0, Math.cos(a)), o[1] - Math.sin(a) * l, o[2] + Math.cos(a) * l]); } F.push([capsule(P[0], P[1], GROS[d][0], GROS[d][1]), 0, 14]); for (let k = 1; k < 4; k++) F.push([capsule(P[k], P[k + 1], GROS[d][k], GROS[d][k + 1]), 0, k === 1 ? 5 : 2.5]); });
    q.p.slice(0, -1).forEach((a, k) => F.push([capsule(a, q.p[k + 1], [16.5, 14, 12][k], [14, 12, 10.6][k]), 0, k ? 3 : 18])); faits[nom] = sculpter(F, [-78, -100, -34], [84, 28, 204], 4, 0.001, CUIR, noeud());
  }
  for (const s of [1, -1]) { // gauche, puis droite
    const n = noeud(rig, 0, -5, 0), S = n.S = noeud(n); n.poses = {}; S.rotationQuaternion = new B.Quaternion(); n.cote = s;
    for (const nom in faits) { const g = noeud(S), c = noeud(g, -s * PAUME[0] / 1000, -PAUME[1] / 1000, -PAUME[2] / 1000); c.scaling.x = s; const m = faits[nom].clone('main'); m.encre = CUIR; m.parent = c; m.position.setAll(0); for (const [L, M] of [[[[0.026, 0], [0.034, 0.004], [0.046, 0.075], [0.049, 0.082], [0.03, 0.084]], CUIR2], [[[0.03, 0.078], [0.052, 0.08], [0.053, 0.094], [0.03, 0.097]], LAINE], [[[0.001, 0.09], [0.043, 0.092], [0.052, 0.27], [0.001, 0.27]], MANTEAU]]) { const t = tourne(L, 0, -0.005, -0.012, M, c, { n: 22 }); t.rotation.x = -Math.PI / 2; t.scaling.z = 0.86; } boite(0.02, 0.004, 0.01, 0, 0.034, -0.05, LAITON, c); fondre(g); g.setEnabled(false); n.poses[nom] = g; }
    gants.push(n);
  } for (const nom in faits) faits[nom].dispose();
}
/* place une main : libre, elle suit la manette, paume tournée vers l'autre main. Sur une barre, elle se pose dessus */
const qLibre = [1, -1].map(s => B.Quaternion.RotationYawPitchRoll(s * 0.12, -0.42, s * 1.28)), qBarre = [1, -1].map(s => B.Quaternion.RotationYawPitchRoll(0, 0.35, s * 0.08)), qPince = [1, -1].map(s => B.Quaternion.RotationYawPitchRoll(s * 0.1, 0.1, s * 0.5));
function gantVers(i, p, q, pose, tenue) { const n = gants[i]; n.position.copyFrom(p); n.rotationQuaternion = q; n.S.rotationQuaternion.copyFrom((tenue === 'barre' ? qBarre : tenue === 'pince' ? qPince : qLibre)[i]); for (const k in n.poses) n.poses[k].setEnabled(k === pose); }
const mAnneau = new B.StandardMaterial('anneau', scene); mAnneau.disableLighting = true; mAnneau.emissiveColor = hex('#fff1b8'); mAnneau.disableDepthWrite = true; const anneaux = [0, 1].map(() => { const a = tore(0.13, 0.006, 0, -5, 0, mAnneau, noeud()); a.rotation.x = Math.PI / 2; a.renderingGroupId = 1; a.parent.billboardMode = 7; return a.parent; });
