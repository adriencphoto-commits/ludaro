/* BRIQUES COMMUNES, copiées du dépôt echecs (decor.js, animaux.js, _env.js). Reporter les changements. */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function makeCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function texFrom(scene, name, w, h, draw) {
  const t = new BABYLON.DynamicTexture(name, { width: w, height: h }, scene, true);
  draw(t.getContext(), w, h); t.update(); t.anisotropicFilteringLevel = 8; return t;
}
/* Salle de bistrot simplifiée : fond sombre, rampes et fenêtre très claires.
   C'est ce contraste qui fait briller le chrome et le vernis. */
function makeEnv(scene) {
  const S = 128, faces = [], sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const dirs = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
  for (const f of dirs) {
    const d = new Uint8Array(S * S * 4);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      let [x, y, z] = f((i + 0.5) / S * 2 - 1, (j + 0.5) / S * 2 - 1);
      const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      let r, g, b;
      if (y > 0) { const k = 0.40 + 0.20 * y; r = k; g = k * 0.95; b = k * 0.88; } else { const k = 0.34 + 0.16 * y; r = k; g = k * 0.95; b = k * 0.89; }
      const add = (a, R, G, B) => { r += (R - r) * a; g += (G - g) * a; b += (B - b) * a; };
      add(sm(0.10, 0.0, Math.abs(y + 0.03)) * 0.6, 0.12, 0.10, 0.09);                                             // ligne d'horizon sombre
      if (y > 0.2) for (const q of [-0.62, 0.05, 0.7]) add(sm(0.13, 0.08, Math.abs(z / y - q)) * sm(1.25, 1.05, Math.abs(x / y)), 1, 0.97, 0.9); // rampes
      const w = Math.max(Math.abs(x / z) / 0.55, Math.abs(y / z - 0.42) / 0.36);                                      // fenêtre au fond, comptoir derrière soi
      if (z < 0) add(sm(1.06, 0.98, w) * (Math.abs(x / z) < 0.02 ? 0.2 : 1), 0.88, 0.95, 1); else add(sm(1.5, 0.5, w) * 0.35, 0.80, 0.76, 0.70);
      const o = (j * S + i) * 4; d[o] = 255 * r; d[o + 1] = 255 * g; d[o + 2] = 255 * b; d[o + 3] = 255;
    }
    faces.push(d);
  }
  const K = BABYLON.Constants, t = new BABYLON.RawCubeTexture(scene, faces, S, K.TEXTUREFORMAT_RGBA, K.TEXTURETYPE_UNSIGNED_BYTE, true, false, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
  t.gammaSpace = true;
  t.sphericalPolynomial = BABYLON.CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({
    size: S, right: faces[0], left: faces[1], up: faces[2], down: faces[3], front: faces[4], back: faces[5],
    format: K.TEXTUREFORMAT_RGBA, type: K.TEXTURETYPE_UNSIGNED_BYTE, gammaSpace: true });
  scene.environmentTexture = t; scene.environmentIntensity = 2.1;
  const ip = scene.imageProcessingConfiguration; ip.toneMappingEnabled = true; ip.toneMappingType = 1; ip.exposure = 1.12; ip.contrast = 1.12;
  return t;
}
/* Bruit lissé et raccordable, pour le bois. */
function noiseGrid(n) { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = Math.random(); return (x, y, px, py) => { const X = Math.floor(x), Y = Math.floor(y); let a = x - X, b = y - Y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (i, j) => g[(j % py + py) % py * n + (i % px + px) % px]; return (q(X, Y) * (1 - a) + q(X + 1, Y) * a) * (1 - b) + (q(X, Y + 1) * (1 - a) + q(X + 1, Y + 1) * a) * b; }; } // périodes px, py

const lisse = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
function veines(w, h, A, B, o) { // bois : fibres le long de x
  return makeCanvas(w, h, g => {
    const im = g.createImageData(w, h), d = im.data, n = noiseGrid(256), F = o.fil || 200;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h, onde = n(u * 3, v * 5, 3, 5) * o.onde + n(u * 9, v * 11, 9, 11) * 0.28;
      let t = 0.5 + 0.5 * Math.sin((v * o.cernes + onde) * 6.2832); t = 0.34 + 0.30 * t * t * o.force; t += (n(u * 14, v * F, 14, F) - 0.5) * 0.46 + (n(u * 2, v * 3, 2, 3) - 0.5) * 0.3; if (n(u * 30, v * 250, 30, 250) > 0.88) t -= 0.18 * o.pores;
      t = clamp(t, 0, 1); const q = (y * w + x) * 4; for (let k = 0; k < 3; k++) d[q + k] = A[k] + (B[k] - A[k]) * t; d[q + 3] = 255;
    } g.putImageData(im, 0, 0);
  });
}
const texBois = (scene, nom, c) => { const t = texFrom(scene, nom, c.width, c.height, g => g.drawImage(c, 0, 0)); t.wrapU = t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE; return t; };
/* ---------- formes ---------- */
// oriente chaque triangle d'après les normales données
function maille(scene, nom, pos, ind, nor, uv, col) {
  for (let i = 0; i < ind.length; i += 3) {
    const a = ind[i] * 3, b = ind[i + 1] * 3, c = ind[i + 2] * 3, ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2], vx = pos[c] - pos[b], vy = pos[c + 1] - pos[b + 1], vz = pos[c + 2] - pos[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * (nor[a] + nor[b] + nor[c]) + y * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + z * (nor[a + 2] + nor[b + 2] + nor[c + 2]) < 0) { const t = ind[i]; ind[i] = ind[i + 2]; ind[i + 2] = t; }
  }
  const m = new BABYLON.Mesh(nom, scene), v = new BABYLON.VertexData(); v.positions = pos; v.indices = ind; v.normals = nor; v.uvs = uv || new Array(pos.length / 3 * 2).fill(0); if (col) v.colors = col; v.applyToMesh(m); m.isPickable = false; return m;
}
const lin = h => { const c = BABYLON.Color3.FromHexString(h).toLinearSpace(); return [c.r, c.g, c.b]; };
/* Tournage : sections lissées [rayon, hauteur], arête vive entre deux sections.
   Les creux du profil sont assombris, comme la patine d'une vraie pièce. */
const alleger = (L, e) => { if (L.length < 3) return L; const a = L[0], b = L[L.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; let m = 0, k = 0; for (let i = 1; i + 1 < L.length; i++) { const d = Math.abs((L[i][0] - a[0]) * dy - (L[i][1] - a[1]) * dx) / l; if (d > m) { m = d; k = i; } } return m > e ? [...alleger(L.slice(0, k + 1), e).slice(0, -1), ...alleger(L.slice(k), e)] : [a, b]; };
function tourner(scene, nom, sections, o = {}) {
  const N = o.tour || 30, pas = o.pas || 4, pos = [], nor = [], uv = [], col = [], ind = [], pts = [], k = o.k || 0.001; let haut = 0;
  for (const s of sections) { const L = [], P = s.map(q => [q[0] * k, q[1] * k]), c = s.find(q => q[2]), teinte = c && c[2]; if (s.length < 3 || o.droit) L.push(...P); else for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; for (let t = 0; t < pas; t++) { const x = t / pas; L.push([0, 1].map(q => 0.5 * (2 * b[q] + (d[q] - a[q]) * x + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * x * x + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * x * x * x))); } if (i + 2 === P.length) L.push(d); }
    const V = o.plie ? L : alleger(L, 0.000035), av = pts.length && pts[pts.length - 1].L; if (av && !o.troue) { const f = av[av.length - 1], g = V[0]; if (Math.hypot(f[0] - g[0], f[1] - g[1]) > 2e-5) pts.push({ L: [f, g], teinte: pts[pts.length - 1].teinte }); } pts.push({ L: V, teinte }); }
  const plat = pts.flatMap(q => q.L), creux = (r, y) => { let m = 0; for (const q of plat) { const d = Math.abs(q[1] - y); if (d < 0.004) m = Math.max(m, (q[0] - r) * (1 - d / 0.004)); } return 1 - clamp(m * 190, 0, 0.55); };
  for (const { L, teinte } of pts) {
    const o0 = pos.length / 3, T = teinte ? lin(teinte) : [1, 1, 1];
    L.forEach((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; haut += Math.hypot(b[0] - a[0], b[1] - a[1]) / 2; const A = o.patine === 0 ? 1 : creux(q[0], q[1]);
      for (let j = 0; j <= N; j++) { const t = j / N * 6.283185, c = Math.cos(t), s = Math.sin(t); let r = Math.max(0, q[0]), y = q[1]; if (o.plie) [r, y] = o.plie(r, y, t); pos.push(c * r, y, s * r); nor.push(c * nx, ny, s * nx); uv.push(haut * 5.5, j / N); col.push(T[0] * A, T[1] * A, T[2] * A, 1); } });
    for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < N; j++) { const a = o0 + i * (N + 1) + j, b = a + N + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  return maille(scene, nom, pos, ind, nor, uv, col);
}
/* Sculpture : surface d'un champ de distances (négatif dedans). */
function sculpter(scene, nom, f, A, Z, pas, o = {}) {
  const n = [0, 1, 2].map(i => Math.ceil((Z[i] - A[i]) / pas) + 1), [X, Y, W] = n, V = new Float32Array(X * Y * W), id = new Int32Array(X * Y * W).fill(-1), at = (i, j, k) => (k * Y + j) * X + i, pos = [], nor = [], col = [], uv = [], ind = [];
  for (let k = 0; k < W; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) V[at(i, j, k)] = f(A[0] + i * pas, A[1] + j * pas, A[2] + k * pas);
  const e = pas * 0.35, G = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k + 1 < W; k++) for (let j = 0; j + 1 < Y; j++) for (let i = 0; i + 1 < X; i++) {
    let m = 0; const v = C.map((c, q) => { const t = V[at(i + c[0], j + c[1], k + c[2])]; if (t < 0) m |= 1 << q; return t; }); if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; c++; }
    x = A[0] + (i + x / c) * pas; y = A[1] + (j + y / c) * pas; z = A[2] + (k + z / c) * pas; let g; for (let t = 0; t < 2; t++) { g = G(x, y, z); const d = clamp(f(x, y, z) / Math.max(0.5, g[3]), -pas * 0.6, pas * 0.6); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; } g = G(x, y, z);
    id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(g[0], g[1], g[2]); const q = o.creux || 0.0025, a = o.patine === 0 ? 1 : clamp(0.45 + 0.55 * f(x + g[0] * q, y + g[1] * q, z + g[2] * q) / q, 0.42, 1), T = o.teinte ? o.teinte(x, y, z) : [1, 1, 1]; col.push(T[0] * a, T[1] * a, T[2] * a, 1); uv.push(y * 5.5, (x + z) * 9);
  }
  for (let k = 1; k + 1 < W; k++) for (let j = 1; j + 1 < Y; j++) for (let i = 1; i + 1 < X; i++) { const v = V[at(i, j, k)] < 0; for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { if (v === V[at(i + a, j + b, k + c)] < 0) continue; const q = a ? [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]] : b ? [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] : [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], p = q.map(t => id[at(i - t[0], j - t[1], k - t[2])]); if (p.some(t => t < 0)) continue; ind.push(p[0], p[1], p[2], p[0], p[2], p[3]); } }
  return maille(scene, nom, pos, ind, nor, uv, col);
}
const sUnion = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const capsule = (x, y, z, a, b, r0, r1) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], p = [x - a[0], y - a[1], z - a[2]], t = clamp((p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / (u[0] * u[0] + u[1] * u[1] + u[2] * u[2]), 0, 1); return Math.hypot(p[0] - u[0] * t, p[1] - u[1] * t, p[2] - u[2] * t) - (r0 + (r1 - r0) * t); };
const oeuf = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], l = Math.hypot(a, b, d); return (l - 1) * Math.min(r[0], r[1], r[2]); };
/* Plaque à coins ronds : profil [retrait, hauteur] par sections, dessus plat. */
function plaque(scene, nom, w, d, rc, sections, o = {}) {
  const pos = [], nor = [], uv = [], ind = [], C = [], n = 8, U = o.uv || ((x, y, z, nx, ny) => Math.abs(ny) > 0.7 ? [x / 0.6, z / 0.6] : [(x + z) / 0.6, y / 0.6]);
  for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1; C.push([sx * (w / 2 - rc), sz * (d / 2 - rc), Math.cos(a), Math.sin(a)]); }
  const R = C.length, pt = (c, e, y) => [c[0] + c[2] * (rc - e), y, c[1] + c[3] * (rc - e)];
  for (const s of sections) { const o0 = pos.length / 3; s.forEach((q, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)]; let nx = b[1] - a[1], ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; for (const c of [...C, C[0]]) { const p = pt(c, q[0], q[1]); pos.push(...p); nor.push(c[2] * nx, ny, c[3] * nx); uv.push(...U(p[0], p[1], p[2], nx, ny)); } }); for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < R; j++) { const a = o0 + i * (R + 1) + j, b = a + R + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); } }
  const cap = (q, ny) => { const o0 = pos.length / 3; pos.push(0, q[1], 0); nor.push(0, ny, 0); uv.push(...U(0, q[1], 0, 0, ny)); for (const c of [...C, C[0]]) { const p = pt(c, q[0], q[1]); pos.push(...p); nor.push(0, ny, 0); uv.push(...U(p[0], p[1], p[2], 0, ny)); } for (let j = 0; j < R; j++) ind.push(o0, o0 + 1 + j, o0 + 2 + j); };
  const L = sections[sections.length - 1]; if (!o.sansDessus) cap(L[L.length - 1], 1); if (o.dessous) cap(sections[0][0], -1); return maille(scene, nom, pos, ind, nor, uv);
}
// tige à section ovale le long d'une courbe : [x, y, z, rayon, aplati]
function tige(scene, nom, P, tour = 12) {
  const L = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; for (let t = 0; t < 6; t++) { const x = t / 6; L.push(b.map((_, q) => 0.5 * (2 * b[q] + (d[q] - a[q]) * x + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * x * x + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * x * x * x))); } } L.push(P[P.length - 1]);
  const pos = [], nor = [], ind = [], B = BABYLON.Vector3; L.forEach((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], T = new B(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), S = B.Cross(T, Math.abs(T.x) > 0.9 ? B.Up() : B.Right()).normalize(), U = B.Cross(S, T); for (let j = 0; j <= tour; j++) { const t = j / tour * 6.283185, c = Math.cos(t), s = Math.sin(t) * (q[4] || 1), n = S.scale(c).add(U.scale(s)); pos.push(q[0] + n.x * q[3], q[1] + n.y * q[3], q[2] + n.z * q[3]); const m = n.normalize(); nor.push(m.x, m.y, m.z); } });
  for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < tour; j++) { const a = i * (tour + 1) + j, b = a + tour + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); } return maille(scene, nom, pos, ind, nor);
}

/* parties : [champ, couleur, fondu] ; 'creux' taille, 'peint' colore sans changer la forme */
function modele(scene, nom, parties, A, Z, pas) {
  const P = parties.map(([f, c, k, m]) => ({ f, c: c && lin(c), k: k === undefined ? 1.2 : k, m }));
  const champ = (X, Y, W) => { const x = X * 1000, y = Y * 1000, u = -W * 1000, a = Math.abs(x); let d = 1e3; for (const p of P) { if (p.m === 'peint') continue; const v = p.f(x, y, u, a); d = p.m === 'creux' ? Math.max(d, -v) : p.k > 0 ? sUnion(d, v, p.k) : Math.min(d, v); } return d * 0.001; };
  const brut = (x, y, u) => { const a = Math.abs(x); let m = 1e9, c = [1, 1, 1]; for (const p of P) { const v = p.f(x, y, u, a); if (p.m === 'creux') { if (Math.abs(v) < 0.5 && p.c) { m = -9; c = p.c; } } else if (p.m === 'peint') { if (v < 0) c = p.c; } else if (v < m) { m = v; c = p.c; } } return c; };
  // bords de couleur adoucis, et un léger dégradé du bas vers le haut
  const E = 0.5, O = [[0, 0, 0], [0, 0, 0], [E, 0, 0], [-E, 0, 0], [0, E, 0], [0, -E, 0], [0, 0, E], [0, 0, -E]], teinte = (X, Y, W) => { const x = X * 1000, y = Y * 1000, u = -W * 1000, t = [0, 0, 0], g = (0.84 + 0.22 * clamp((y - A[1]) / (Z[1] - A[1]) * 1.25, 0, 1)) / O.length; for (const o of O) { const c = brut(x + o[0], y + o[1], u + o[2]); t[0] += c[0]; t[1] += c[1]; t[2] += c[2]; } return t.map(v => v * g); };
  return sculpter(scene, nom, champ, [A[0], A[1], -Z[2]].map(v => v / 1000), [Z[0], Z[1], -A[2]].map(v => v / 1000), pas / 1000, { creux: 0.002, teinte });
}
const chaine = (P, R) => (x, y, u) => { let d = 1e3; for (let i = 0; i + 1 < P.length; i++) d = Math.min(d, capsule(x, y, u, P[i], P[i + 1], R[i], R[i + 1])); return d; }; // tube articulé
const paire = f => (x, y, u, a) => f(a, y, u); // symétrique gauche et droite
const bulle = (c, r) => (x, y, u) => oeuf(x, y, u, c, Array.isArray(r) ? r : [r, r, r]);
const anneau = (y0, R, r) => (x, y, u) => Math.hypot(Math.hypot(x, u) - R, y - y0) - r;
const boite = (c, h, r) => (x, y, u) => { const a = Math.abs(x - c[0]) - h[0] + r, b = Math.abs(y - c[1]) - h[1] + r, d = Math.abs(u - c[2]) - h[2] + r; return Math.min(Math.max(a, b, d), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) - r; };
const etEntre = (f, y0, y1) => (x, y, u, a) => Math.max(f(x, y, u, a), y0 - y, y - y1);
