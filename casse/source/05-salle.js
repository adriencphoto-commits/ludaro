
/* ============================================================
   LA SALLE, STYLE BD : contours à l'encre, aplats, grandes ombres noires, hachures.
   Murs, sol et plafond sont peints une fois au chargement, ombres comprises.
   Les objets d'un même groupe sont fondus en un seul maillage, plus un pour le contour.
   ============================================================ */
const B = BABYLON, MB = B.MeshBuilder, moteur = new B.Engine($('c'), true, { stencil: false }), scene = new B.Scene(moteur);
moteur.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2));
scene.clearColor = new B.Color4(0.03, 0.045, 0.06, 1); scene.skipPointerMovePicking = true;
const rig = new B.TransformNode('rig', scene);
const oeil = new B.UniversalCamera('oeil', V(0, 1.65, 0), scene); oeil.minZ = 0.03; oeil.maxZ = 30; oeil.inputs.clear(); oeil.parent = rig;
const hex = h => B.Color3.FromHexString(h), ENCRE = '#0a0f14';

/* ---------- encre : trois tons, hachures à la limite des ombres ---------- */
B.Effect.ShadersStore.encreVertexShader = `precision highp float; attribute vec3 position, normal; attribute vec4 color; uniform mat4 world, viewProjection; varying vec3 vP, vN; varying vec4 vC;
void main() { vec4 p = world * vec4(position, 1.); vP = p.xyz; vN = mat3(world) * normal; vC = color; gl_Position = viewProjection * p; }`;
B.Effect.ShadersStore.encreFragmentShader = `#extension GL_OES_standard_derivatives : enable
precision highp float; varying vec3 vP, vN; varying vec4 vC; uniform vec3 lampe, lune, oeilP, teinte;
void main() { vec3 n = normalize(vN), l = lampe - vP; float d = length(l); l /= d;
  float s = max(dot(n, l), 0.) * 1.25 / (0.55 + 0.45 * d * d), m = max(dot(n, lune), 0.);
  float h = dot(vP, vec3(70., 92., 58.)), f = fwidth(h); h = mix(abs(fract(h) - .5) * 2. - .5, 0., smoothstep(.25, .6, f)); float e = fwidth(s) + .004 + .13 * min(f, .25); s += h * .13; bool dore = vC.a < .5;
  vec3 c = vC.rgb; vec3 t = c * (dore ? vec3(.36, .24, .2) : vec3(.24, .33, .43)); t = mix(t, c * (dore ? vec3(.74, .6, .42) : vec3(.62, .68, .7)), smoothstep(.2 - e, .2 + e, s)); t = mix(t, min(c * vec3(1.18, 1.06, .84), 1.), smoothstep(.52 - e, .52 + e, s));
  float r = smoothstep(.72, .75, m + h * .1) * (1. - smoothstep(.2, .24, s)); t = mix(t, c * vec3(.5, .74, 1.), r);
  if (dore) { vec3 v = normalize(oeilP - vP), k = normalize(l + v); float b = dot(n, k), g = fwidth(b) + .002; t = mix(t, vec3(1., .95, .76), smoothstep(.955 - g, .955 + g, b)); float q = reflect(-v, n).y; t = mix(t, t * .6, smoothstep(.0, .04, -q) * smoothstep(-.5, -.46, q)); }
  gl_FragColor = vec4(t * teinte, 1.); }`;
B.Effect.ShadersStore.contourVertexShader = `precision highp float; attribute vec3 position, normal; uniform mat4 world, viewProjection; uniform vec3 oeilP; uniform float trait;
void main() { vec4 p = world * vec4(position, 1.); float d = clamp(distance(p.xyz, oeilP), .25, 4.); p.xyz += normalize(mat3(world) * normal) * trait * (.35 + .65 * d); gl_Position = viewProjection * p; }`;
B.Effect.ShadersStore.contourFragmentShader = `precision highp float; void main() { gl_FragColor = vec4(.03, .045, .06, 1.); }`;
B.Effect.ShadersStore.verreVertexShader = B.Effect.ShadersStore.encreVertexShader.replace('attribute vec4 color;', '').replace('vC = color;', 'vC = vec4(1.);');
B.Effect.ShadersStore.verreFragmentShader = `precision highp float; varying vec3 vP, vN; varying vec4 vC; uniform vec3 oeilP;
void main() { vec3 n = normalize(vN), v = normalize(oeilP - vP); float k = dot(n, v); if (k < 0.) { n = -n; k = -k; } float bord = 1. - smoothstep(.2, .25, k), a = atan(n.x, -n.z), r = smoothstep(.0, .02, a + 1.02) * smoothstep(.0, .02, -.72 - a) + smoothstep(.0, .02, a + .62) * smoothstep(.0, .02, -.54 - a); r *= step(vP.y, 1.27); vec3 c = mix(mix(vec3(.6, .8, .85), vec3(1.), r), vec3(.03, .045, .06), bord); gl_FragColor = vec4(c, max(max(bord, r * .8), .1)); }`;
const shader = (n, a, u) => new B.ShaderMaterial(n, scene, { vertex: n, fragment: n }, { attributes: a, uniforms: ['world', 'viewProjection', ...u], needAlphaBlending: n === 'verre' });
const mEncre = shader('encre', ['position', 'normal', 'color'], ['lampe', 'lune', 'oeilP', 'teinte']), mTrait = shader('contour', ['position', 'normal'], ['oeilP', 'trait']), mVerre = shader('verre', ['position', 'normal'], ['oeilP']);
mTrait.cullBackFaces = false; mVerre.backFaceCulling = false; mTrait.setFloat('trait', 0.0032); const teinte = new B.Color3(1, 1, 1), LAMPE = V(-0.25, 2.3, 0.1), LUNEV = V(-0.32, 1, 0.26).normalize();
scene.onBeforeCameraRenderObservable.add(c => { const p = c.globalPosition; for (const m of [mEncre, mTrait, mVerre]) m.setVector3('oeilP', p); });

/* couleur d'encre : simple étiquette, lue au moment de fondre un groupe */
const mat = (c, brille) => ({ c: hex(c), g: brille ? 0 : 1 });
const OR = mat('#e2a93b', 1), LAITON = mat('#b98a3e', 1), NOYER = mat('#7a4228'), PIERRE = mat('#cfc6ae'), FER = mat('#46525c', 1);
function dessin(w, h, f, o = {}) { const t = new B.DynamicTexture('t', { width: w, height: h }, scene, true), g = t.getContext(); f(g, w, h); t.update(); t.anisotropicFilteringLevel = 8; const m = new B.StandardMaterial('d', scene); m.diffuseTexture = t; m.specularColor = B.Color3.Black(); m.disableLighting = true; m.emissiveColor = new B.Color3(1, 1, 1); if (o.alpha) { t.hasAlpha = true; m.useAlphaFromDiffuseTexture = true; } m.tex = t; return m; }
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
function fondre(node, trait = true) {
  node.computeWorldMatrix(true); const inv = node.getWorldMatrix().clone().invert(), P = [], N = [], C = [], I = [], T = V(0, 0, 0);
  for (const m of node.getChildMeshes(false).filter(m => m.encre)) {
    m.computeWorldMatrix(true); let q = m.parent; while (q !== node && q) { q.computeWorldMatrix(true); q = q.parent; } const W = m.computeWorldMatrix(true).multiply(inv), Wn = W.clone().invert().transpose(), p = m.getVerticesData('position'), n = m.getVerticesData('normal'), i = m.getIndices(), b = P.length / 3, { c, g } = m.encre;
    for (let k = 0; k < p.length; k += 3) { B.Vector3.TransformCoordinatesFromFloatsToRef(p[k], p[k + 1], p[k + 2], W, T); P.push(T.x, T.y, T.z); B.Vector3.TransformNormalFromFloatsToRef(n[k], n[k + 1], n[k + 2], Wn, T); T.normalize(); N.push(T.x, T.y, T.z); C.push(c.r, c.g, c.b, g); }
    for (let k = 0; k < i.length; k += 3) { const t = [i[k] + b, i[k + 1] + b, i[k + 2] + b], v = t.map(j => V(P[j * 3], P[j * 3 + 1], P[j * 3 + 2])), f = B.Vector3.Cross(v[1].subtract(v[0]), v[2].subtract(v[0])); if (f.lengthSquared() < 1e-18) continue; let s = 0; for (const j of t) s += f.x * N[j * 3] + f.y * N[j * 3 + 1] + f.z * N[j * 3 + 2]; s > 0 ? I.push(t[0], t[2], t[1]) : I.push(...t); } // même sens partout
    m.dispose();
  }
  if (!P.length) return null; const faire = (nom, n, c, mt) => { const M = new B.Mesh(nom, scene), D = new B.VertexData(); D.positions = P; D.normals = n; if (c) D.colors = c; D.indices = I; D.applyToMesh(M); M.parent = node; M.material = mt; M.isPickable = false; return M; }, M = faire('encre', N, C, mEncre);
  if (trait) { const H = new Map(), S = new Array(N.length), cle = k => `${Math.round(P[k] * 4000)},${Math.round(P[k + 1] * 4000)},${Math.round(P[k + 2] * 4000)}`; for (let k = 0; k < P.length; k += 3) { const e = H.get(cle(k)) || [0, 0, 0]; for (let j = 0; j < 3; j++) e[j] += N[k + j]; H.set(cle(k), e); } for (let k = 0; k < P.length; k += 3) { const e = H.get(cle(k)), l = Math.hypot(...e); for (let j = 0; j < 3; j++) S[k + j] = l > 1e-3 ? e[j] / l : N[k + j]; } faire('trait', S, null, mTrait); }
  return M;
}

/* ---------- murs, sol, plafond : lumière calculée puis réduite à quatre tons ---------- */
const LUM = TABLEAUX.map(({ p, a }) => ({ p: p.add(V(-Math.sin(a) * 0.24, 0.44, -Math.cos(a) * 0.24)), f: 0.12 }));
LUM.push({ p: V(0, 2.45, 0.55), f: 1.5, d: V(0, -1, 0.3).normalize(), o: 0.87 });
const LUNE = V(0.32, -1, -0.26), VERRIERE = [-0.62, 0.62, -0.5, 0.62];
function lune(p) { const t = 2.6 - p.y, x = p.x - LUNE.x * t, z = p.z - LUNE.z * t, [a, b, c, d] = VERRIERE; if (x < a || x > b || z < c || z > d) return 0; const u = (x - a) / (b - a) * 3 % 1, v = (z - c) / (d - c) * 3 % 1; return u < 0.06 || u > 0.94 || v < 0.06 || v > 0.94 || cache(p, V(x, 2.6, z)) ? 0 : 1; }
function eclairer(p, n) {
  let s = 0; const q = p.add(n.scale(0.012)); for (const l of LUM) { const d = l.p.subtract(q), r = d.length(); d.scaleInPlace(1 / r); const c = B.Vector3.Dot(d, n); if (c <= 0) continue; let k = l.f * c / (0.05 + r * r); if (l.d) k *= clamp((-B.Vector3.Dot(d, l.d) - l.o) / 0.05); if (k > 0.035 && !cache(q, l.p)) s += k; }
  let ao = 1; for (const [a, b] of [[Math.abs(n.x) < 0.5, 1.3 - Math.abs(p.x)], [Math.abs(n.z) < 0.5, 1.3 - Math.abs(p.z)], [Math.abs(n.y) < 0.5, Math.min(p.y + 0.12, 2.6 - p.y)]]) if (a) ao *= 0.3 + 0.7 * clamp(b / 0.42) ** 0.7;
  if (n.y > 0.5) for (const [x, z, a, b] of CACHES) ao *= 0.1 + 0.9 * clamp(Math.hypot(Math.max(0, Math.abs(p.x - x) - a), Math.max(0, Math.abs(p.z - z) - b)) / 0.26) ** 0.8;
  return [(0.27 + 1 - Math.exp(-s * 2.4)) * ao, n.y > 0.5 ? lune(q) : 0];
}
const TONS = [[0.045, 0.07, 0.1], [0.25, 0.34, 0.42], [0.55, 0.66, 0.68], [1.14, 0.98, 0.74]], CLAIR = [0.62, 0.86, 1.05];
/* o : coin haut gauche, u vers la droite, v vers le bas */
function encrer(g, w, o, u, v, n) {
  const N = 200, L = new Float32Array(N * N * 2); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const e = eclairer(o.add(u.scale(i / (N - 1))).add(v.scale(j / (N - 1))), n); L[(j * N + i) * 2] = e[0]; L[(j * N + i) * 2 + 1] = e[1]; }
  const I = g.getImageData(0, 0, w, w), D = I.data, k = (N - 1) / w; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const X = x * k, Y = y * k, i = X | 0, j = Y | 0, a = X - i, b = Y - j, q = (j * N + i) * 2, r = Math.min(q + N * 2, L.length - 4), lis = c => (L[q + c] * (1 - a) + L[q + 2 + c] * a) * (1 - b) + (L[r + c] * (1 - a) + L[r + 2 + c] * a) * b;
    const h = Math.abs((x * 0.8 + y) / 13 % 1 - 0.5) * 2 - 0.5, s = lis(0), t = s + h * (0.04 + 0.1 * s), p = (y * w + x) * 4; let e = t < 0.115 ? 0 : t < 0.33 ? 1 : t < 0.68 ? 2 : 3, T = TONS[e]; if (e < 3 && lis(1) + h * 0.15 > 0.5) T = CLAIR; D[p] *= T[0]; D[p + 1] *= T[1]; D[p + 2] *= T[2]; }
  g.putImageData(I, 0, 0);
}
let graine = 7; const alea = () => (graine = graine * 16807 % 2147483647) / 2147483647;
/* trait de plume, plein au milieu et fin aux bouts */
const plume = (g, x0, y0, x1, y1, e, c = ENCRE) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * e / 2, ny = dx / l * e / 2, mx = (x0 + x1) / 2 + (alea() - 0.5) * l * 0.02, my = (y0 + y1) / 2 + (alea() - 0.5) * l * 0.02; g.fillStyle = c; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx + nx * 2, my + ny * 2, x1, y1); g.quadraticCurveTo(mx - nx * 2, my - ny * 2, x0, y0); g.fill(); };
const cadreTrait = (g, x, y, w, h, e, c = ENCRE) => { g.strokeStyle = c; g.lineWidth = e; g.strokeRect(x, y, w, h); };
const murs = [];
{
  const S = 1024, m = S / 2.6;
  const sol = dessin(S, S, (g, w) => { g.fillStyle = ENCRE; g.fillRect(0, 0, w, w); const l = 160, e = 40, T = ['#c98a4b', '#bd7f43', '#d39654', '#c4854a']; g.save(); g.translate(w / 2, w / 2); g.rotate(Math.PI / 4); g.translate(-w, -w);
    const lame = (x, y, a, b) => { g.fillStyle = T[Math.floor(alea() * 4)]; g.fillRect(x + 1.4, y + 1.4, a - 2.8, b - 2.8); for (let i = 0; i < 2; i++) { const t = 0.2 + alea() * 0.6, d = 0.1 + alea() * 0.4, f = d + 0.2 + alea() * 0.3; a > b ? plume(g, x + a * d, y + b * t, x + a * f, y + b * t, 1.6, '#7d4a28') : plume(g, x + a * t, y + b * d, x + a * t, y + b * f, 1.6, '#7d4a28'); } };
    for (let a = -6; a < 60; a++) for (let b = -16; b < 20; b++) { const x = a * e + b * l, y = a * e - b * l; if (x < -l || y < -l || x > 2 * w || y > 2 * w) continue; lame(x, y, l, e); lame(x, y + e, e, l); }
    g.restore(); encrer(g, w, V(-1.3, 0, 1.3), V(2.6, 0, 0), V(0, 0, -2.6), V(0, 1, 0)); });
  murs.push(sol); plan(2.6, 2.6, 0, 0, 0, 0, sol).rotation.x = Math.PI / 2;
  const D = document.createElement('canvas'); D.width = D.height = S; { const g = D.getContext('2d'), y0 = S - 0.92 * m; g.fillStyle = '#4f8f88'; g.fillRect(0, 0, S, S); // papier peint à fins motifs
    for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) { const x = (i + (j % 2) / 2 + 0.25) * S / 12, y = 40 + j * 74; g.fillStyle = '#437c77'; g.beginPath(); g.moveTo(x, y - 24); g.quadraticCurveTo(x + 13, y - 4, x, y + 24); g.quadraticCurveTo(x - 13, y - 4, x, y - 24); g.fill(); g.beginPath(); g.arc(x - 15, y + 6, 5, 0, 7); g.arc(x + 15, y + 6, 5, 0, 7); g.fill(); }
    g.fillStyle = '#a8603a'; g.fillRect(0, y0, S, S - y0); for (let i = 0; i < 90; i++) { const x = alea() * S, y = y0 + 40 + alea() * 250; plume(g, x, y, x + (alea() - 0.5) * 5, y + 30 + alea() * 70, 1.8, '#7a4026'); }
    g.fillStyle = '#c0764a'; g.fillRect(0, y0, S, 24); for (const y of [y0, y0 + 24]) { g.fillStyle = ENCRE; g.fillRect(0, y - 2, S, 5); } for (let i = 0; i < 4; i++) { const x = i * S / 4 + 26, w = S / 4 - 52, y = y0 + 52, h = S - y0 - 134; cadreTrait(g, x, y, w, h, 5); cadreTrait(g, x + 13, y + 13, w - 26, h - 26, 2.4); g.fillStyle = ENCRE; g.fillRect(x + w, y, 5, h + 5); g.fillRect(x, y + h, w + 5, 6); }
    g.fillStyle = '#8a4a2d'; g.fillRect(0, S - 54, S, 54); g.fillStyle = ENCRE; g.fillRect(0, S - 56, S, 5); g.fillRect(0, S - 6, S, 6); }
  for (const [x, z, a, o, u, n] of [[0, 1.3, 0, V(-1.3, 2.6, 1.3), V(2.6, 0, 0), V(0, 0, -1)], [1.3, 0, Math.PI / 2, V(1.3, 2.6, 1.3), V(0, 0, -2.6), V(-1, 0, 0)], [0, -1.3, Math.PI, V(1.3, 2.6, -1.3), V(-2.6, 0, 0), V(0, 0, 1)], [-1.3, 0, -Math.PI / 2, V(-1.3, 2.6, -1.3), V(0, 0, 2.6), V(1, 0, 0)]]) { const k = dessin(S, S, g => { g.drawImage(D, 0, 0); encrer(g, S, o, u, V(0, -2.6, 0), n); for (const X of [0, S - 4]) { g.fillStyle = ENCRE; g.fillRect(X, 0, 4, S); } }); murs.push(k); plan(2.6, 2.6, x, 1.3, z, a, k); }
  const plaf = dessin(S, S, g => { g.fillStyle = '#8fa79c'; g.fillRect(0, 0, S, S); encrer(g, S, V(-1.3, 2.6, -1.3), V(2.6, 0, 0), V(0, 0, 2.6), V(0, -1, 0)); const [a, b, c, d] = VERRIERE, x = (a + 1.3) * m, y = (c + 1.3) * m, w = (b - a) * m, h = (d - c) * m; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#17324a'; g.fillRect(x, y, w, h); const L = [x + w * 0.27, y + h * 0.7]; for (const [r, k] of [[150, '#214a66'], [96, '#33708c'], [48, '#f6ecc8']]) { g.fillStyle = k; g.beginPath(); g.arc(...L, r, 0, 7); g.fill(); } g.fillStyle = '#0f2233'; for (const [i, j, r] of [[0.5, 0.5, 60], [0.62, 0.46, 74], [0.76, 0.52, 58], [0.36, 0.44, 36]]) { g.beginPath(); g.ellipse(x + w * i, y + h * j, r, r * 0.42, 0, 0, 7); g.fill(); } g.fillStyle = '#e9f2ee'; for (let i = 0; i < 26; i++) { const r = 1 + alea() * 1.8; g.beginPath(); g.arc(x + alea() * w, y + alea() * h * 0.42, r, 0, 7); g.fill(); } g.restore(); });
  murs.push(plaf); plan(2.6, 2.6, 0, 2.6, 0, 0, plaf).rotation.x = -Math.PI / 2; const [a, b, c, d] = VERRIERE;
  for (let i = 0; i < 4; i++) { boite(0.03, 0.05, d - c + 0.03, a + (b - a) * i / 3, 2.58, (c + d) / 2, FER); boite(b - a + 0.03, 0.05, 0.03, (a + b) / 2, 2.58, c + (d - c) * i / 3, FER); }
}
/* corniche, et le liseré lumineux : la jauge d'alarme fait le tour de la salle */
const corniche = new B.StandardMaterial('corniche', scene); corniche.disableLighting = true;
for (const [x, z, w, d] of [[0, 1, 2.6, 0], [0, -1, 2.6, 0], [1, 0, 0, 2.6], [-1, 0, 0, 2.6]]) { boite(w || 0.11, 0.08, d || 0.11, x * 1.245, 2.56, z * 1.245, mat('#a8a48e')); boite(w || 0.05, 0.05, d || 0.05, x * 1.275, 2.495, z * 1.275, mat('#8a876f')); boite(w || 0.014, 0.018, d || 0.014, x * 1.243, 2.488, z * 1.243, corniche, rig); }
/* trappe : départ et sortie */
tore(0.72, 0.03, 0, 0.004, 0, LAITON); const trappe = cyl(0.014, 0.7, 0.7, 0, 0.004, 0, new B.StandardMaterial('trappe', scene), rig, 48); trappe.material.disableLighting = true;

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


/* le butin : un capybara en or */
const butin = noeud();
{ const c = 0.0046; sculpter([[oeuf([0, 15, -9], [10.5, 10.5, 17.5]), 0, 0], [oeuf([0, 15.5, -17], [10, 10.8, 10]), 0, 3], [capsule([0, 17, 0], [0, 25, 8], 8.5, 7), 0, 4], ...teteCapy(28, 13, 0.78).map(([f, , k]) => [f, 0, k]), [paire(capsule([6, 12, 1], [6.2, 2, 2], 3.2, 2.5)), 0, 2], [paire(capsule([6.4, 12, -17], [6.6, 2, -17], 4, 2.7)), 0, 2], [paire(oeuf([6.2, 1.6, 4], [2.8, 1.7, 3.6])), 0, 1], [paire(oeuf([6.6, 1.6, -15], [3, 1.7, 4])), 0, 1]], [-15, -1, -32], [15, 40, 33], 1.05, c, OR, butin);
  const n = mat(ENCRE); for (const s of [-1, 1]) { const b = boule(0.013, s * 7.3 * c, 32 * c, 18 * c, n, butin); b.scaling.y = 0.55; } boite(0.03, 0.0022, 0.004, 0, 25.2 * c, 28.7 * c, n, butin); fondre(butin); }

/* caisse, socle */
{ const X = CACHES[0][0], Z = CACHES[0][1], a = mat('#b98a52'), b = mat('#96683a'), K = noeud(decor); K.scaling.y = CACHES[0][4] / 0.95; const boite = (w, h, d, x, y, z, m) => pose(MB.CreateBox('b', { width: w, height: h, depth: d }, scene), x, y, z, m, K); boite(0.49, 0.93, 0.49, X, 0.47, Z, mat('#5c3d22')); for (let i = 0; i < 5; i++) { const y = 0.095 + i * 0.187; for (const s of [-1, 1]) { boite(0.5, 0.17, 0.015, X, y, Z + s * 0.248, a); boite(0.015, 0.17, 0.5, X + s * 0.248, y, Z, a); } boite(0.094, 0.015, 0.5, X - 0.2 + i * 0.1, 0.938, Z, a); }
  for (const s of [-1, 1]) { for (const t of [-1, 1]) boite(0.075, 0.95, 0.075, X + s * 0.236, 0.475, Z + t * 0.236, b); for (const y of [0.05, 0.9]) { boite(0.4, 0.075, 0.03, X, y, Z + s * 0.258, b); boite(0.03, 0.075, 0.4, X + s * 0.258, y, Z, b); } }
  const t = dessin(512, 200, g => { g.clearRect(0, 0, 512, 200); g.strokeStyle = g.fillStyle = '#7d1f18'; g.lineWidth = 9; g.strokeRect(14, 14, 484, 172); g.font = '800 104px Oswald,"Arial Narrow",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FRAGILE', 256, 106); }, { alpha: true }); murs.push(t); for (const [x, z, r] of [[X, Z + 0.2585, Math.PI], [X - 0.2585, Z, Math.PI / 2], [X, Z - 0.2585, 0]]) { const p = plan(0.36, 0.14, x, 0.58, z, r, t); p.rotation.z = -0.05; } }
boite(0.52, 0.82, 0.34, 0, 0.46, 1.09, PIERRE); boite(0.64, 0.08, 0.42, 0, 0.04, 1.08, PIERRE); boite(0.6, 0.06, 0.4, 0, 0.895, 1.08, PIERRE); boite(0.62, 0.035, 0.42, 0, 0.9475, 1.08, NOYER); boite(0.4, 0.6, 0.02, 0, 0.47, 0.915, mat('#b5ab90')); tore(0.32, 0.016, 0, 0.97, 1.115, LAITON);
const boutons = BOUTONS.map((p, i) => { tourne([[0.056, -0.004], [0.056, 0.008], [0.048, 0.014], [0.001, 0.014]], p.x, 0.966, p.z, LAITON); const n = noeud(rig, p.x, p.y, p.z); tourne([[0.036, -0.03], [0.036, 0.012], [0.03, 0.02], [0.001, 0.02]], 0, 0, 0, mat(COULEURS[i][1]), n); const m = fondre(n); m.isPickable = true; m.quoi = ['bouton', i]; return n; });
const verre = noeud(); { tourne([[0.155, 0], [0.155, 0.2], [0.143, 0.255], [0.1, 0.3], [0.05, 0.322], [0.001, 0.328]], 0, 0.968, 1.115, mVerre, verre, { lisse: true, n: 40 }); boule(0.03, 0, 1.305, 1.115, LAITON, verre); fondre(verre); }

/* les deux portes, et le couloir éclairé derrière */
const couloir = dessin(330, 1040, (g, w, h) => { g.fillStyle = '#e0a04a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6d58a'; g.beginPath(); g.moveTo(70, 180); g.lineTo(260, 180); g.lineTo(260, 760); g.lineTo(70, 760); g.fill(); g.fillStyle = '#a8603a'; g.beginPath(); g.moveTo(0, h); g.lineTo(70, 760); g.lineTo(260, 760); g.lineTo(w, h); g.fill(); g.fillStyle = '#7a4228'; g.beginPath(); g.moveTo(0, 0); g.lineTo(70, 180); g.lineTo(260, 180); g.lineTo(w, 0); g.fill(); for (const [a, b, c, d] of [[0, 0, 70, 180], [w, 0, 260, 180], [0, h, 70, 760], [w, h, 260, 760], [70, 180, 70, 760], [260, 180, 260, 760], [70, 180, 260, 180], [70, 760, 260, 760]]) plume(g, a, b, c, d, 7); g.fillStyle = '#33596a'; g.fillRect(118, 330, 92, 130); cadreTrait(g, 118, 330, 92, 130, 9); for (let i = 0; i < 9; i++) plume(g, 266 + i * 7, 300 + i * 40, 262 + i * 7, 420 + i * 46, 4); });
murs.push(couloir);
const portes = PORTES.map(p => { const C = noeud(decor, p.x * 1.3, 0, p.z); C.rotation.y = p.x * Math.PI / 2; for (const x of [-1, 1]) boite(0.07, 2.1, 0.07, x * 0.355, 1.05, -0.02, NOYER, C); boite(0.8, 0.09, 0.09, 0, 2.13, -0.02, NOYER, C); boite(0.88, 0.035, 0.11, 0, 2.19, -0.02, mat('#8e5233'), C);
  const N = noeud(rig, p.x * 1.3, 0, p.z); N.rotation.y = p.x * Math.PI / 2; plan(0.66, 2.08, 0, 1.04, -0.007, 0, couloir, N); const L = noeud(N, -0.33, 0, -0.026), a = mat('#8c4f30'), b = mat('#6e3b24'); boite(0.65, 2.07, 0.022, 0.33, 1.04, 0, a, L); for (const [y, h] of [[1.56, 0.8], [0.58, 0.8]]) for (const x of [0.18, 0.48]) boite(0.23, h, 0.014, x, y, -0.012, b, L); boule(0.05, 0.6, 1.04, -0.045, LAITON, L); fondre(L); return { l: L, o: 0 }; });
/* le rideau, qu'on tire à la main le long de sa tringle */
{ const t = cyl(RID.l + 0.04, 0.026, 0.026, (RID.a.x + RID.b.x) / 2, RID.a.y + 0.03, (RID.a.z + RID.b.z) / 2, LAITON); t.rotationQuaternion = B.Quaternion.FromUnitVectorsToRef(V(0, 1, 0), RID.d, new B.Quaternion()); for (const p of [RID.a, RID.b]) boule(0.05, p.x, p.y + 0.03, p.z, LAITON); }
const rideau = noeud(rig, RID.a.x, 0, RID.a.z); rideau.rotation.y = -Math.atan2(RID.d.z, RID.d.x);
{ const n = 72, bande = (y0, y1, c) => { for (const s of [1, -1]) { const P = [], N = [], I = []; for (let i = 0; i <= n; i++) { const u = i / n, a = u * 2 * Math.PI * 9, z = Math.sin(a) * 0.045, k = Math.cos(a) * 0.045 * 2 * Math.PI * 9 / RID.l, l = Math.hypot(k, 1); for (const y of [y0, y1]) { P.push(u * RID.l, y, z + s * 0.004); N.push(-k / l * s, 0, s / l); } if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const M = new B.Mesh('r', scene), D = new B.VertexData(); D.positions = P; D.normals = N; D.indices = I; D.applyToMesh(M); pose(M, 0, 0, 0, mat(c), rideau); } }; bande(0.09, 2.14, '#a8322a'); bande(0.03, 0.09, '#e2a93b'); const m = fondre(rideau, false); m.isPickable = true; m.quoi = ['rideau', 0]; }
/* le cadre vide : tenu devant le visage, il fait de toi un portrait */
const cadre = noeud(); cadre.rotationQuaternion = B.Quaternion.Identity(); for (const [w, h, x, y] of [[0.47, 0.055, 0, 0.255], [0.47, 0.055, 0, -0.255], [0.055, 0.56, 0.21, 0], [0.055, 0.56, -0.21, 0]]) boite(w, h, 0.03, x, y, 0, OR, cadre); for (const x of [-1, 1]) for (const y of [-1, 1]) boite(0.075, 0.075, 0.04, x * 0.21, y * 0.254, 0, LAITON, cadre); { const m = fondre(cadre); m.isPickable = true; m.quoi = ['cadre', 0]; }
{ const e = dessin(256, 128, g => { g.fillStyle = '#ece2c6'; g.fillRect(0, 0, 256, 128); g.fillStyle = ENCRE; g.textAlign = 'center'; g.font = '600 40px Oswald,"Arial Narrow",sans-serif'; g.fillText('En', 128, 54); g.fillText('restauration', 128, 98); cadreTrait(g, 4, 4, 248, 120, 7); }); murs.push(e); plan(0.17, 0.085, 1.293, 1.42, CROCHET.z, Math.PI / 2, e); boule(0.03, 1.285, 1.7, CROCHET.z, LAITON); }

/* ---------- portraits : la dynastie, au pinceau et à l'encre ---------- */
function portrait(g, w, h, t) {
  g.save(); g.scale(w / 256, h / 330); graine = 91 + t; const [fd, fc, hab, peau, omb] = [['#7c3b2a', '#a4553a', '#22303a', '#c98d58', '#6f4029'], ['#33596a', '#4b7d8c', '#6b2f45', '#c08a5e', '#5f3b33'], ['#8a6a2c', '#b8923f', '#24313c', '#bb7f4c', '#643a25'], ['#5a2b38', '#80424c', '#1d262f', '#c48a58', '#693e2b'], ['#2f4f45', '#4a7564', '#4a3526', '#b98352', '#5c3826'], ['#3b3f63', '#5a5f8a', '#161d25', '#c69060', '#6a4130']][t];
  const f = (c, k, e = 0) => { g.beginPath(); k(); g.fillStyle = c; g.fill(); if (e) { g.strokeStyle = ENCRE; g.lineWidth = e; g.lineJoin = 'round'; g.stroke(); } }, el = (x, y, a, b, c, r = 0, e = 0) => f(c, () => g.ellipse(x, y, a, b, r, 0, 7), e), hach = (x, y, n, l, d, a = 2.4) => { for (let i = 0; i < n; i++) plume(g, x + i * d, y + (i % 2) * 4, x + i * d - l * 0.55, y + l, a); };
  f(fd, () => g.rect(0, 0, 256, 330)); f(fc, () => { g.moveTo(0, 0); g.lineTo(150, 0); g.lineTo(60, 330); g.lineTo(0, 330); }); f(ENCRE, () => { g.moveTo(256, 60); g.quadraticCurveTo(196, 170, 226, 330); g.lineTo(256, 330); }); hach(212, 70, 5, 70, 9); hach(206, 170, 4, 60, 9);
  // habit : col droit, moitié droite noyée dans l'ombre
  const buste = () => { g.moveTo(6, 332); g.bezierCurveTo(14, 270, 66, 256, 96, 240); g.lineTo(162, 240); g.bezierCurveTo(192, 256, 244, 270, 250, 332); }; f(hab, buste, 5); g.save(); g.beginPath(); buste(); g.clip(); f(ENCRE, () => { g.moveTo(150, 236); g.quadraticCurveTo(148, 290, 170, 332); g.lineTo(256, 332); g.lineTo(256, 236); }); hach(142, 262, 5, 40, 7); g.restore();
  if (t !== 5) { f('#ece2c6', () => { g.moveTo(98, 238); g.lineTo(158, 238); g.lineTo(128, 306); g.closePath(); }, 4); f(t % 2 ? '#c79a3b' : '#a8322a', () => { g.moveTo(121, 256); g.lineTo(136, 256); g.lineTo(143, 306); g.lineTo(129, 326); g.lineTo(115, 306); g.closePath(); }, 3.5); }
  if (t === 1) for (const [x, y, r] of [[128, 38, 42], [82, 52, 34], [174, 52, 34], [54, 96, 28], [202, 96, 28], [46, 144, 25], [210, 144, 25], [54, 190, 22], [202, 190, 22]]) { el(x, y, r, r, '#ece4d0', 0, 4.5); f('#9aa6a6', () => { g.arc(x, y, r - 3, -0.9, 1.9); g.quadraticCurveTo(x + r * 0.3, y, x + r * 0.55, y - r * 0.68); }); g.strokeStyle = ENCRE; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, r * 0.55, 2, 6); g.stroke(); }
  for (const s of [-1, 1]) if (t !== 3 || s) { const a = t === 1 || t === 3 ? [128 + s * 54, 100, 9, 11] : [128 + s * 45, 68, 9, 12]; el(...a, s < 0 ? peau : omb, s * 0.45, 4.5); el(a[0] + s, a[1] + 2, 4, 6, ENCRE, s * 0.45); }
  const crane = () => { g.moveTo(80, 92); g.bezierCurveTo(84, 60, 172, 60, 176, 92); g.bezierCurveTo(180, 124, 180, 140, 187, 164); g.bezierCurveTo(196, 200, 192, 244, 164, 248); g.quadraticCurveTo(128, 254, 92, 248); g.bezierCurveTo(64, 244, 60, 200, 69, 164); g.bezierCurveTo(76, 140, 76, 124, 80, 92); }; f(peau, crane, 6);
  g.save(); g.beginPath(); crane(); g.clip(); f(omb, () => { g.moveTo(134, 50); g.bezierCurveTo(146, 90, 130, 120, 152, 150); g.bezierCurveTo(168, 170, 140, 210, 150, 256); g.lineTo(200, 256); g.lineTo(200, 50); }); f(ENCRE, () => { g.moveTo(166, 60); g.bezierCurveTo(158, 100, 172, 130, 166, 160); g.bezierCurveTo(176, 190, 156, 220, 164, 256); g.lineTo(200, 256); g.lineTo(200, 60); }); hach(140, 84, 5, 26, 6, 2); hach(134, 196, 6, 30, 6, 2); hach(80, 176, 5, 24, 5, 1.8); g.restore();
  // museau, narines, bouche tombante
  f('#4a2f25', () => { g.moveTo(84, 172); g.bezierCurveTo(92, 150, 164, 150, 172, 172); g.bezierCurveTo(176, 192, 150, 200, 128, 200); g.bezierCurveTo(106, 200, 80, 192, 84, 172); }); f('#7a5140', () => { g.moveTo(90, 170); g.quadraticCurveTo(104, 156, 134, 157); g.quadraticCurveTo(108, 164, 96, 178); }); for (const s of [-1, 1]) f(ENCRE, () => { g.moveTo(128 + s * 14, 186); g.quadraticCurveTo(128 + s * 20, 168, 128 + s * 36, 172); g.quadraticCurveTo(128 + s * 34, 184, 128 + s * 14, 186); }); plume(g, 128, 194, 128, 220, 3.4); plume(g, 130, 219, 90, 230, 4.5); plume(g, 126, 219, 166, 230, 4.5); for (const [x, y] of [[84, 204], [92, 212], [80, 216], [98, 206], [160, 208]]) el(x, y, 1.6, 1.6, ENCRE); hach(98, 236, 4, 9, 7, 1.6);
  // yeux étroits sous des paupières lourdes
  for (const s of [-1, 1]) { const x = 128 + s * 35; if (t === 4 && s > 0) continue; f('#efe3c4', () => { g.moveTo(x - 13, 122); g.quadraticCurveTo(x, 114, x + 13, 122); g.quadraticCurveTo(x, 132, x - 13, 122); }); el(x + 2, 122, 5, 5.5, ENCRE); el(x, 120, 1.6, 1.6, '#fff'); f(ENCRE, () => { g.moveTo(x - 17, 124); g.quadraticCurveTo(x, 105, x + 17, 121); g.quadraticCurveTo(x, 114, x - 17, 124); }); plume(g, x - s * 18, 108, x + s * 16, 99, 6); plume(g, x - 10, 132, x + 10, 132, 2); }
  if (t === 0) { g.translate(0, 14); f('#2a1a14', () => { g.moveTo(128, 186); g.bezierCurveTo(168, 172, 204, 222, 244, 170); g.bezierCurveTo(238, 244, 158, 236, 128, 206); g.bezierCurveTo(98, 236, 18, 244, 12, 170); g.bezierCurveTo(52, 222, 88, 172, 128, 186); }, 4); for (let i = 0; i < 5; i++) plume(g, 116 - i * 3, 194 + i * 3, 36 + i * 9, 204 + i * 4, 2.6, '#a56a42'); g.translate(0, -14); }
  if (t === 2) { g.strokeStyle = ENCRE; g.lineWidth = 11; g.beginPath(); g.arc(165, 121, 23, 0, 7); g.stroke(); g.strokeStyle = '#e2a93b'; g.lineWidth = 5; g.stroke(); f('#ffffff66', () => { g.moveTo(149, 118); g.lineTo(166, 101); g.lineTo(174, 103); g.lineTo(152, 129); }); g.lineWidth = 3; g.beginPath(); g.moveTo(186, 131); g.bezierCurveTo(214, 190, 196, 240, 178, 288); g.stroke(); }
  if (t === 3) { const c = () => { g.moveTo(82, 4); g.lineTo(174, 4); g.quadraticCurveTo(166, 44, 170, 84); g.lineTo(86, 84); g.quadraticCurveTo(90, 44, 82, 4); }; f('#33424e', c, 5); f(ENCRE, () => { g.moveTo(138, 4); g.quadraticCurveTo(132, 44, 140, 84); g.lineTo(170, 84); g.quadraticCurveTo(166, 44, 174, 4); }); f('#a8322a', () => { g.moveTo(87, 62); g.lineTo(169, 62); g.lineTo(170, 82); g.lineTo(86, 82); }, 3); el(128, 88, 78, 12, '#33424e', 0, 5); el(160, 90, 42, 7, ENCRE); }
  if (t === 4) { plume(g, 70, 72, 186, 140, 10); f(ENCRE, () => { g.moveTo(142, 104); g.quadraticCurveTo(166, 98, 186, 112); g.quadraticCurveTo(184, 144, 164, 146); g.quadraticCurveTo(146, 140, 142, 104); }); plume(g, 152, 112, 164, 134, 2.6, '#5e7580'); plume(g, 86, 146, 100, 178, 4, '#7d3226'); }
  if (t === 5) for (let k = 0; k < 2; k++) for (let i = 0; i < 20; i++) { const a = -1.57 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) / 20 * 6.283, x = 128 + Math.cos(a) * (92 - k * 20), y = 262 + Math.sin(a) * (26 - k * 8); if (Math.sin(a) < -0.3) continue; el(x, y, 15, 12, x > 150 ? '#8c989a' : '#ece4d0', a, 3.4); plume(g, x, y - 5, x, y + 8, 2); }
  cadreTrait(g, 2, 2, 252, 326, 7); g.restore();
}
function symbole(g, w, s) {
  g.save(); g.scale(w / 100, w / 100); g.lineWidth = 4.5; g.strokeStyle = '#2b2620'; g.lineJoin = g.lineCap = 'round'; const fin = c => { g.fillStyle = c; g.fill(); g.stroke(); }; g.beginPath();
  if (s === 0) { g.moveTo(70, 50); g.lineTo(92, 30); g.lineTo(92, 70); g.closePath(); fin('#c9693f'); g.beginPath(); g.ellipse(44, 50, 32, 21, 0, 0, 7); fin('#c9693f'); g.beginPath(); g.arc(28, 45, 2.5, 0, 7); g.stroke(); }
  if (s === 1) { g.moveTo(36, 10); g.lineTo(64, 10); g.lineTo(64, 56); g.quadraticCurveTo(64, 88, 28, 90); g.quadraticCurveTo(8, 86, 16, 70); g.lineTo(36, 54); g.closePath(); fin('#4f7f9c'); g.beginPath(); g.moveTo(36, 24); g.lineTo(64, 24); g.moveTo(36, 36); g.lineTo(64, 36); g.stroke(); }
  if (s === 2) { g.moveTo(50, 48); g.lineTo(50, 92); g.lineWidth = 11; g.stroke(); g.lineWidth = 4.5; g.beginPath(); g.ellipse(50, 30, 17, 22, 0, 0, 7); fin('#b9bcb8'); }
  if (s === 3) { g.moveTo(20, 88); g.lineTo(20, 44); g.bezierCurveTo(20, 2, 80, 2, 80, 44); g.lineTo(80, 88); g.lineTo(65, 76); g.lineTo(50, 88); g.lineTo(35, 76); g.closePath(); fin('#fbf7ec'); for (const x of [40, 60]) { g.beginPath(); g.arc(x, 42, 4, 0, 7); fin('#2b2620'); } }
  g.restore();
}
const tableaux = TABLEAUX.map(({ p, a }, i) => {
  const n = noeud(rig, p.x, p.y, p.z); n.rotation.y = a; const fond = plan(0.34, 0.44, 0, 0, -0.004, 0, dessin(256, 330, () => { }), n), gond = noeud(n, -0.22, 0, -0.02), dos = boite(0.44, 0.54, 0.012, 0.22, 0, 0.004, NOYER, gond);
  for (const [w, h, e, x, y] of [[0.47, 0.045, 0.045, 0, 0.255], [0.47, 0.045, 0.045, 0, -0.255], [0.045, 0.555, 0.045, 0.212, 0], [0.045, 0.555, 0.045, -0.212, 0], [0.39, 0.014, 0.026, 0, 0.227], [0.39, 0.014, 0.026, 0, -0.227], [0.014, 0.466, 0.026, 0.184, 0], [0.014, 0.466, 0.026, -0.184, 0]]) boite(w, h, e, 0.22 + x, y, -0.012, OR, gond);
  for (const x of [-1, 1]) for (const y of [-1, 1]) boite(0.062, 0.062, 0.056, 0.22 + x * 0.21, y * 0.254, -0.014, LAITON, gond); const m = fondre(gond); m.isPickable = true; m.quoi = ['tableau', i];
  const toile = plan(0.357, 0.452, 0.22, 0, -0.016, 0, dessin(512, 660, () => { }), gond), L = noeud(n), t = cyl(0.26, 0.03, 0.03, 0, 0.42, -0.17, LAITON, L); t.rotation.z = Math.PI / 2; const l = cyl(0.235, 0.012, 0.012, 0, 0.406, -0.17, mat('#fff2c0'), L); l.rotation.z = Math.PI / 2; const s = cyl(0.17, 0.012, 0.012, 0, 0.42, -0.085, LAITON, L); s.rotation.x = Math.PI / 2; fondre(L); murs.push(toile.material); return { n, gond, fond, toile, a: 0 };
});
/* cartouche de récitatif, comme en haut d'une case */
boite(1.36, 0.44, 0.012, 0, 1.87, 1.291, mat(ENCRE)); const panneau = plan(1.33, 0.41, 0, 1.87, 1.279, 0, dessin(1024, 316, () => { })); const POLICE = 'Oswald,"Arial Narrow",sans-serif';
let texteP = ''; function consigne(t) { if (t === texteP) return; texteP = t; const g = panneau.material.tex.getContext(); g.fillStyle = '#f3e2a9'; g.fillRect(0, 0, 1024, 316); g.fillStyle = ENCRE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 66px ${POLICE}`; const L = ['']; for (const m of t.split(' ')) { const e = L[L.length - 1] + (L[L.length - 1] ? ' ' : '') + m; g.measureText(e).width > 930 ? L.push(m) : L[L.length - 1] = e; } L.forEach((l, i) => g.fillText(l, 512, 160 + (i - (L.length - 1) / 2) * 86)); panneau.material.tex.update(); }
if (document.fonts) document.fonts.load(`500 66px Oswald`).then(() => { const t = texteP; texteP = ''; if (t) consigne(t); }).catch(() => { });

/* l'heure, sous le cartouche */
const horloge = plan(0.46, 0.17, 0, 1.54, 1.284, 0, dessin(384, 142, () => { })); let heureP = ''; const heure = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function afficherHeure(s) { const t = heure(s); if (t === heureP) return; heureP = t; const g = horloge.material.tex.getContext(), f = s < 31; g.fillStyle = f ? '#c8402f' : ENCRE; g.fillRect(0, 0, 384, 142); cadreTrait(g, 5, 5, 374, 132, 6, '#b98a3e'); g.fillStyle = f ? '#fff6e0' : '#e6ae35'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 100px ${POLICE}`; g.fillText(t, 192, 77); horloge.material.tex.update(); }
fondre(decor);
/* gants : cuir souple et manche de manteau */
const CUIR = mat('#59636b'), MANTEAU = mat('#3c4d5c');
const gants = [1, -1].map(s => { const n = noeud(rig, 0, -5, 0), S = noeud(n); S.scaling.x = s; const e = 0.0102; sculpter([[oeuf([0, 0, 0], [4, 2.5, 4.4]), 0, 0], ...[[-2.7, 5.9], [-0.9, 7], [0.9, 7.1], [2.6, 6.2]].map(([x, z]) => [capsule([x * 0.9, 0.3, 2.4], [x, -0.7, z], 1.1, 0.85), 0, 0.8]), [capsule([3, 0, -1], [5.6, 0.4, 3.2], 1.25, 0.95), 0, 1.2]], [-6, -4, -6], [8, 5, 10], 0.42, e, CUIR, S); tourne([[0.03, 0], [0.036, 0.0], [0.034, 0.03], [0.028, 0.034]], 0, 0, -0.036, CUIR, S).rotation.x = -Math.PI / 2; tourne([[0.03, 0], [0.041, 0], [0.043, 0.12], [0.001, 0.12]], 0, 0, -0.062, MANTEAU, S).rotation.x = -Math.PI / 2; fondre(n); return n; });
/* le cambrioleur, vu du téléphone : un capybara en manteau, col relevé et feutre sur les yeux */
const voleur = noeud(), tete = noeud(); tete.rotationQuaternion = B.Quaternion.Identity();
{ const e = 0.0106, poil = mat('#a9744a'), T = teteCapy(0, 0); sculpter([T[0], [pave([0, -1.6, 13], [7.6, 7.4, 7.5], 5), 0, 4], [paire(oeuf([7.8, 8.4, -8], [2.4, 2.6, 1.6])), 0, 1]], [-14, -13, -17], [14, 13, 25], 0.95, e, poil, tete); sculpter([[oeuf([0, 3.4, 19.6], [4.6, 2.3, 1.9]), 0, 0]], [-6, 0, 16], [6, 7, 23], 0.6, e, mat('#2c201c'), tete); boite(0.085, 0.004, 0.006, 0, -4.4 * e, 20.2 * e, mat(ENCRE), tete);
  for (const s of [-1, 1]) { const b = boule(0.044, s * 8.1 * e, 3.2 * e, 7.6 * e, mat('#efe3c4'), tete); b.scaling.y = 0.62; const q = boule(0.021, s * 9.6 * e, 3.1 * e, 8.7 * e, mat(ENCRE), tete); q.scaling.y = 1.1; const k = boite(0.02, 0.011, 0.062, s * 9.1 * e, 4.9 * e, 7.4 * e, mat(ENCRE), tete); k.rotation.set(0.22, s * -0.5, 0); }
  const F = noeud(tete, 0, 7.6 * e, -1.5 * e); F.rotation.x = 0.13; F.scaling.set(0.94, 1, 1.1); const feutre = mat('#4a5560'); tourne([[0.09, 0.0], [0.17, -0.006], [0.198, 0.012], [0.196, 0.02], [0.16, 0.008], [0.1, 0.012]], 0, 0, 0, feutre, F, { lisse: true }); tourne([[0.112, 0.004], [0.113, 0.034]], 0, 0, 0, mat('#a8322a'), F); tourne([[0.11, 0.034], [0.106, 0.075], [0.094, 0.108], [0.066, 0.114], [0.03, 0.1], [0.001, 0.097]], 0, 0, 0, feutre, F, { lisse: true }); fondre(tete); }
{ const c = voleur.corps = noeud(voleur), K = noeud(c); cyl(0.2, 0.14, 0.16, 0, 1.0, 0, mat('#a9744a'), c); K.scaling.z = 0.74; tourne([[0.001, 0.05], [0.25, 0.05], [0.225, 0.3], [0.185, 0.56], [0.2, 0.72], [0.235, 0.86], [0.2, 0.93], [0.1, 0.975], [0.001, 0.98]], 0, 0, 0, MANTEAU, K, { lisse: true }); tourne([[0.19, 0.545], [0.194, 0.55], [0.194, 0.585], [0.188, 0.59]], 0, 0, 0, mat('#28333d'), K); tourne([[0.12, 0.94], [0.155, 1.0], [0.165, 1.05], [0.145, 1.05], [0.1, 0.98]], 0, 0, 0, MANTEAU, K); tourne([[0.1, 0.95], [0.132, 0.99], [0.12, 1.03], [0.09, 1.04]], 0, 0, 0, mat('#a8322a'), K, { lisse: true }); boite(0.004, 0.5, 0.01, 0.02, 0.33, 0.21, mat(ENCRE), c); for (const y of [0.66, 0.76, 0.46]) for (const s of [-1, 1]) boule(0.018, s * 0.05, y, 0.152 + (y < 0.5 ? 0 : 0.004), LAITON, c); fondre(c); }
const bras = [-1, 1].map(s => { const n = noeud(voleur); n.cote = s; const c = cyl(1, 0.075, 0.1, 0, 0, 0.5, MANTEAU, n); c.rotation.x = Math.PI / 2; boule(0.12, 0, 0, 0, MANTEAU, n).scaling.z = 0.3; fondre(n); return n; });
/* le garde : un capybara en képi, qui passe la tête et sa lanterne par la porte */
const garde = noeud(), tGarde = noeud(garde, 0, 1.56, 0);
{ const e = 0.0112, T = teteCapy(0, 0), bleu = mat('#2f4a6b'); sculpter([T[0], [pave([0, -1.6, 13], [8, 7.8, 7.5], 5), 0, 4], [paire(oeuf([8.6, 8, -7], [2.4, 2.6, 1.6])), 0, 1]], [-14, -13, -17], [14, 13, 25], 0.95, e, mat('#8d6044'), tGarde); sculpter([[oeuf([0, 3.4, 19.6], [4.6, 2.3, 1.9]), 0, 0]], [-6, 0, 16], [6, 7, 23], 0.6, e, mat('#2c201c'), tGarde);
  sculpter([[paire(capsule([0.5, -1.6, 20.6], [6, -3.2, 18.4], 1.9, 1.5)), 0, 0], [paire(capsule([6, -3.2, 18.4], [10, 0.4, 14.5], 1.5, 0.5)), 0, 1.5]], [-13, -7, 11], [13, 4, 24], 0.6, e, mat('#3a2a24'), tGarde);
  for (const s of [-1, 1]) { const b = boule(0.056, s * 7.6 * e, 4 * e, 8 * e, mat('#efe3c4'), tGarde); b.scaling.y = 0.8; boule(0.022, s * 8.3 * e, 4 * e, 10.1 * e, mat(ENCRE), tGarde); const k = boite(0.05, 0.012, 0.03, s * 7.4 * e, 6.8 * e, 9.4 * e, mat(ENCRE), tGarde); k.rotation.z = s * 0.3; }
  const K = noeud(tGarde, 0, 8.6 * e, -1 * e); K.rotation.x = -0.06; tourne([[0.112, 0], [0.112, 0.03]], 0, 0, 0, OR, K); tourne([[0.111, 0.03], [0.118, 0.105], [0.001, 0.115]], 0, 0, 0, bleu, K); const v = cyl(0.012, 0.19, 0.2, 0, 0.004, 0.075, mat('#1b232c', 1), K); v.scaling.z = 0.75; boule(0.03, 0, 0.066, 0.118, OR, K); fondre(tGarde);
  tourne([[0.001, 0.05], [0.25, 0.05], [0.22, 0.7], [0.24, 1.2], [0.2, 1.36], [0.09, 1.42], [0.001, 1.43]], 0, 0, -0.16, bleu, garde, { lisse: true }); for (const y of [0.85, 1.0, 1.15, 1.28]) boule(0.024, 0, y, 0.072, OR, garde); const M = noeud(garde, 0.27, 1.12, 0.1), b = cyl(0.3, 0.09, 0.08, -0.02, 0.05, -0.12, bleu, M); b.rotation.x = 1.2; boule(0.075, 0, 0, 0.03, mat('#8d6044'), M);
  tore(0.09, 0.01, 0, -0.03, 0.03, FER, M).rotation.x = Math.PI / 2; cyl(0.03, 0.05, 0.1, 0, -0.09, 0.03, FER, M, 8); cyl(0.13, 0.085, 0.085, 0, -0.17, 0.03, mat('#ffe9a0', 1), M, 8); cyl(0.025, 0.11, 0.11, 0, -0.245, 0.03, FER, M, 8); fondre(garde); }
/* cage de fin */
const cage = noeud(); { for (let i = 0; i < 14; i++) cyl(2.2, 0.028, 0.028, Math.cos(i / 14 * 6.283) * 0.5, 1.1, Math.sin(i / 14 * 6.283) * 0.5, FER, cage, 8); for (const y of [0.05, 1.1, 2.2]) tore(1, 0.045, 0, y, 0, FER, cage); fondre(cage); }
/* billets qui volent en cas de victoire */
const billet = dessin(128, 64, g => { g.fillStyle = '#dcd9a8'; g.fillRect(0, 0, 128, 64); cadreTrait(g, 3, 3, 122, 58, 6); g.fillStyle = '#4c8a5a'; g.beginPath(); g.arc(64, 32, 16, 0, 7); g.fill(); }); billet.backFaceCulling = false;
const confettis = Array.from({ length: 34 }, () => { const c = plan(0.09, 0.045, 0, -5, 0, 0, billet); c.d = [Math.random() * 2.2 - 1.1, Math.random() * 2.5, Math.random() * 2.2 - 1.1, Math.random() * 6]; return c; });
/* onomatopées : éclat dessiné qui surgit à l'endroit du bruit */
const mots = {}; function mot(t, p) { let m = mots[t]; if (!m) { m = mots[t] = plan(0.46, 0.27, 0, 0, 0, 0, dessin(512, 300, (g, w, h) => { g.clearRect(0, 0, w, h); const P = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, r = i % 2 ? 0.74 : 0.9 + (i * 7 % 5) * 0.02; P.push([w / 2 + Math.cos(a) * w * 0.49 * r, h / 2 + Math.sin(a) * h * 0.49 * r]); } g.beginPath(); P.forEach(q => g.lineTo(...q)); g.closePath(); g.fillStyle = t === 'VU !' || t === 'HEIN ?' ? '#d63a28' : '#f3d16a'; g.fill(); g.lineWidth = 11; g.lineJoin = 'round'; g.strokeStyle = ENCRE; g.stroke(); g.translate(w / 2, h / 2 + 6); g.rotate(-0.08); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.min(118, 560 / t.length)}px ${POLICE}`; g.lineWidth = 16; g.strokeText(t, 0, 0); g.fillStyle = '#fff8e2'; g.fillText(t, 0, 0); }, { alpha: true })); m.billboardMode = B.Mesh.BILLBOARDMODE_ALL; } m.position.copyFrom(p); m.t = 0.8; }

/* applique une manche : portraits, dos des tableaux */
let peinte = 0; function peindre(E, op) {
  if (peinte === E.n) return; peinte = E.n; if (op) consigne('Collection privée. Prière de ne rien voler.');
  tableaux.forEach((t, i) => { const x = t.toile.material.tex; portrait(x.getContext(), 512, 660, E.tab[i]); x.update(); const y = t.fond.material.tex, g = y.getContext(); g.fillStyle = '#ece2c6'; g.fillRect(0, 0, 256, 330); g.fillStyle = ENCRE; g.textAlign = 'center'; if (op) { g.fillStyle = '#4b5b63'; g.fillRect(0, 0, 256, 330); g.fillStyle = ENCRE; g.font = `600 50px ${POLICE}`; g.fillText('BROUILLÉ', 128, 180); } else { g.save(); g.translate(28, 60); symbole(g, 200, E.syms[i]); g.restore(); } cadreTrait(g, 3, 3, 250, 324, 7); y.update(); });
}
/* la lumière de la salle vire au rouge avec l'alarme */
function eclairage(a, t) { const k = a > 0.45 ? (a - 0.45) / 0.55 * (0.75 + 0.25 * Math.sin(t * 9)) : 0; teinte.set(1 + 0.1 * k, 1 - 0.6 * k, 1 - 0.68 * k); for (const m of murs) m.emissiveColor.copyFrom(teinte); mEncre.setColor3('teinte', teinte); const W = rig.getWorldMatrix(); mEncre.setVector3('lampe', B.Vector3.TransformCoordinates(LAMPE, W)); mEncre.setVector3('lune', B.Vector3.TransformNormal(LUNEV, W)); }
