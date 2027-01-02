/* ============================================================
   lots.js — Les peluches à gagner, celles des portraits des canettes.
   Chaque médaille donne des tickets, chaque palier une peluche, qui
   s'installe sur la planche du stand et sert de public.
   Formes : des boules fondues dans un seul maillage, couleur par sommet.
   ============================================================ */
const LOTS = [
  { id: 'capybara', nom: (LANGUE==="en"?"the capybara":LANGUE==="es"?"el capibara":LANGUE==="eo"?"la kapibaron":'le capybara'), tickets: 3 },
  { id: 'lapin', nom: (LANGUE==="en"?"the rabbit":LANGUE==="es"?"el conejo":LANGUE==="eo"?"la kuniklon":'le lapin'), tickets: 8 },
  { id: 'pingouin', nom: (LANGUE==="en"?"the penguin":LANGUE==="es"?"el pingüino":LANGUE==="eo"?"la pingvenon":'le pingouin'), tickets: 14 },
  { id: 'chien', nom: (LANGUE==="en"?"the dog":LANGUE==="es"?"el perro":LANGUE==="eo"?"la hundon":'le chien'), tickets: 21 },
  { id: 'elephant', nom: (LANGUE==="en"?"the elephant":LANGUE==="es"?"el elefante":LANGUE==="eo"?"la elefanton":'l’éléphant'), tickets: 29 },
  { id: 'poule', nom: (LANGUE==="en"?"the hen":LANGUE==="es"?"la gallina":LANGUE==="eo"?"la kokinon":'la poule'), tickets: 38 },
  { id: 'girafe', nom: (LANGUE==="en"?"the giraffe":LANGUE==="es"?"la jirafa":LANGUE==="eo"?"la ĝirafon":'la girafe'), tickets: 48 },
  { id: 'rhino', nom: (LANGUE==="en"?"the rhino":LANGUE==="es"?"el rinoceronte":LANGUE==="eo"?"la rinoceron":'le rhinocéros'), tickets: 58 },
];

function creerPeluches(scene, parent, planche, shadow) {
  const B = BABYLON, H = 0.165, NOIR = '#22160e';
  const mat = new B.PBRMaterial('peluche', scene); mat.metallic = 0; mat.roughness = 0.95;
  // [x, y, z, rx, ry, rz, couleur, inclinaison] ; z vers le joueur, hauteur totale proche de 1
  const sym = L => L.flatMap(b => [b, [-b[0], b[1], b[2], b[3], b[4], b[5], b[6], -(b[7] || 0)]]);
  const yeux = (x, y, z, r) => sym([[x, y, z, r, r * 1.15, r * 0.7, NOIR], [x - 0.008, y + r * 0.45, z + r * 0.62, r * 0.32, r * 0.32, r * 0.2, '#ffffff']]);
  const corps = (c, ventre, r) => [[0, 0.27, 0, 0.25 * (r || 1), 0.27, 0.22, c], [0, 0.25, 0.085, 0.17 * (r || 1), 0.19, 0.15, ventre]];
  const pattes = (c, bout) => sym([[0.15, 0.07, 0.17, 0.085, 0.075, 0.13, c], [0.15, 0.075, 0.275, 0.06, 0.055, 0.03, bout], [0.225, 0.33, 0.08, 0.065, 0.13, 0.07, c, 0.55]]);
  const F = {
    capybara: () => [...corps('#9a6a3c', '#b98a58'), ...pattes('#8a5c32', '#5b3a20'), [0, 0.66, 0.03, 0.2, 0.19, 0.2, '#9a6a3c'], [0, 0.63, 0.17, 0.145, 0.125, 0.15, '#a8774a'], [0, 0.66, 0.305, 0.075, 0.045, 0.03, '#4a2e1a'], ...yeux(0.125, 0.73, 0.16, 0.024), ...sym([[0.145, 0.84, -0.02, 0.05, 0.05, 0.03, '#70471f']])],
    lapin: () => [...corps('#d9cbb6', '#f1e8da'), ...pattes('#d9cbb6', '#e9a9a4'), [0, 0.62, 0.03, 0.19, 0.175, 0.18, '#d9cbb6'], ...sym([[0.05, 0.565, 0.18, 0.06, 0.05, 0.05, '#f1e8da'], [0.075, 0.87, -0.01, 0.045, 0.17, 0.03, '#d9cbb6', -0.14], [0.077, 0.87, 0.018, 0.024, 0.13, 0.015, '#e9a9a4', -0.14]]), [0, 0.6, 0.222, 0.022, 0.016, 0.016, '#c96f70'], ...yeux(0.09, 0.66, 0.178, 0.025)],
    pingouin: () => [[0, 0.33, 0, 0.27, 0.33, 0.23, '#2f3e58'], [0, 0.29, 0.09, 0.2, 0.25, 0.165, '#f4eee2'], [0, 0.69, 0.02, 0.2, 0.19, 0.19, '#2f3e58'], ...sym([[0.065, 0.69, 0.115, 0.085, 0.105, 0.09, '#f4eee2'], [0.1, 0.03, 0.17, 0.085, 0.032, 0.11, '#e59a35'], [0.27, 0.36, 0.02, 0.05, 0.18, 0.09, '#2f3e58', 0.32]]), [0, 0.655, 0.225, 0.045, 0.028, 0.06, '#e59a35'], ...yeux(0.07, 0.725, 0.19, 0.023)],
    chien: () => [...corps('#c08a52', '#e8cfa8'), ...pattes('#c08a52', '#e8cfa8'), [0, 0.65, 0.02, 0.2, 0.18, 0.185, '#c08a52'], [0, 0.585, 0.17, 0.095, 0.075, 0.09, '#e8cfa8'], [0, 0.625, 0.25, 0.035, 0.026, 0.024, NOIR], ...sym([[0.195, 0.64, 0.01, 0.05, 0.14, 0.08, '#6e4523', 0.2]]), ...yeux(0.085, 0.69, 0.175, 0.025), [0, 0.5, 0.06, 0.145, 0.03, 0.14, '#c9423a']],
    elephant: () => [...corps('#8f9db0', '#a9b5c4'), ...pattes('#8f9db0', '#e9dfcf'), [0, 0.66, 0.02, 0.195, 0.185, 0.18, '#8f9db0'], ...sym([[0.245, 0.68, -0.02, 0.13, 0.155, 0.035, '#8f9db0', -0.15], [0.25, 0.675, 0.006, 0.09, 0.11, 0.02, '#d8a3a3', -0.15], [0.07, 0.55, 0.2, 0.018, 0.05, 0.022, '#f6f0e2', -0.15]]), ...[0, 1, 2, 3, 4, 5].map(i => [0, 0.63 - i * 0.045, 0.19 + Math.sin(i * 0.55) * 0.07, 0.055 - i * 0.004, 0.05, 0.055 - i * 0.004, '#8f9db0']), ...yeux(0.095, 0.71, 0.17, 0.023)],
    poule: () => [[0, 0.33, 0, 0.27, 0.29, 0.25, '#f3e9d6'], [0, 0.64, 0.05, 0.17, 0.18, 0.165, '#f3e9d6'], ...[[-0.01, 0.83, 0.1], [0, 0.86, 0.03], [0.0, 0.83, -0.045]].map(q => [...q, 0.032, 0.055, 0.045, '#c9423a']), [0, 0.63, 0.225, 0.035, 0.03, 0.055, '#e59a35'], [0, 0.56, 0.205, 0.03, 0.045, 0.025, '#c9423a'], ...yeux(0.09, 0.69, 0.165, 0.023), ...sym([[0.25, 0.36, -0.01, 0.055, 0.15, 0.15, '#dcc7a4', 0.18], [0.1, 0.03, 0.17, 0.07, 0.028, 0.1, '#e59a35']]), [0, 0.45, -0.23, 0.07, 0.15, 0.09, '#dcc7a4']],
    girafe: () => [...corps('#e5b35a', '#f2d595'), ...pattes('#e5b35a', '#6e4523'), [0, 0.55, 0.01, 0.085, 0.17, 0.085, '#e5b35a'], [0, 0.78, 0.04, 0.14, 0.13, 0.14, '#e5b35a'], [0, 0.735, 0.16, 0.085, 0.07, 0.08, '#f2d595'], ...sym([[0.055, 0.93, 0.0, 0.014, 0.05, 0.014, '#b0793a'], [0.055, 0.985, 0.0, 0.026, 0.026, 0.026, '#6e4523'], [0.155, 0.83, 0, 0.065, 0.032, 0.025, '#e5b35a', 0.35], [0.025, 0.75, 0.232, 0.01, 0.01, 0.008, NOIR], [0.19, 0.36, 0.1, 0.05, 0.055, 0.05, '#a96a2c'], [0.16, 0.19, 0.12, 0.045, 0.045, 0.05, '#a96a2c'], [0.055, 0.6, 0.062, 0.03, 0.04, 0.03, '#a96a2c']]), ...yeux(0.085, 0.81, 0.14, 0.022)],
    rhino: () => [...corps('#9a94a3', '#b5afbc', 1.06), ...pattes('#9a94a3', '#e9dfcf'), [0, 0.64, 0.01, 0.195, 0.175, 0.18, '#9a94a3'], [0, 0.585, 0.17, 0.125, 0.1, 0.11, '#aaa4b2'], [0, 0.7, 0.245, 0.03, 0.085, 0.034, '#f2ead8'], [0, 0.715, 0.175, 0.024, 0.045, 0.026, '#f2ead8'], ...sym([[0.13, 0.815, -0.02, 0.04, 0.065, 0.025, '#9a94a3', -0.25], [0.05, 0.585, 0.27, 0.014, 0.014, 0.01, '#4d4854']]), ...yeux(0.12, 0.685, 0.145, 0.022)],
  };
  function peluche(id) {
    const boules = F[id]().map(b => {
      const s = B.MeshBuilder.CreateSphere('b', { diameter: 2, segments: b[3] < 0.035 ? 5 : 9 }, scene), c = B.Color3.FromHexString(b[6]).toLinearSpace(), n = s.getTotalVertices(), cols = new Float32Array(n * 4), P = s.getVerticesData('position');
      // un peu plus sombre dessous et dans le dos : la bourre se lit
      for (let i = 0; i < n; i++) { const k = 0.82 + 0.18 * P[i * 3 + 1] + (Math.random() - 0.5) * 0.07; cols.set([c.r * k, c.g * k, c.b * k, 1], i * 4); }
      s.setVerticesData('color', cols); s.scaling.set(b[3], b[4], b[5]); s.rotation.z = b[7] || 0; s.position.set(b[0], b[1], b[2]); return s;
    });
    const m = B.Mesh.MergeMeshes(boules, true, true); m.name = 'peluche'; m.material = mat; m.isPickable = false; return m;
  }
  const places = LOTS.map((l, i) => ({ id: l.id, x: 0.62 - i * 1.24 / 7, mesh: null, t: 9, saut: 0 }));
  let humeur = 0, t = 0;
  return {
    places,
    /* montre les `n` premières ; `fete` : la dernière tombe du toit */
    montrer(n, fete) {
      places.forEach((p, i) => {
        if (i < n && !p.mesh) { p.mesh = peluche(p.id); p.mesh.parent = parent; p.mesh.scaling.setAll(H); p.mesh.rotation.y = p.x * -0.35; shadow.addShadowCaster(p.mesh); p.t = fete && i === n - 1 ? 0 : 9; }
        if (p.mesh) p.mesh.setEnabled(i < n);
      });
    },
    sauter(force) { humeur = force; places.forEach((p, i) => { p.saut = -Math.random() * 0.25; }); },
    bouder() { humeur = -1; places.forEach(p => { p.saut = -Math.random() * 0.2; }); },
    image(dt) {
      t += dt;
      for (const p of places) {
        if (!p.mesh) continue; p.t += dt; p.saut += dt; let y = 0, pli = 1, rz = Math.sin(t * 1.3 + p.x * 9) * 0.02;
        if (p.t < 1.2) { const c = Math.min(1, p.t / 0.45); y = (1 - c * c) * 0.25; if (p.t > 0.45) pli = 1 - 0.3 * Math.exp(-(p.t - 0.45) * 7) * Math.cos((p.t - 0.45) * 24); }
        else if (humeur > 0 && p.saut > 0 && p.saut < 2.2) { const q = p.saut * 2.6, f = q - Math.floor(q), k = humeur * (1 - p.saut / 2.2); y = 4 * f * (1 - f) * 0.05 * k; pli = 1 - 0.16 * k * Math.pow(Math.abs(2 * f - 1), 6); rz += Math.sin(p.saut * 8 + p.x * 5) * 0.12 * k; }
        else if (humeur < 0 && p.saut > 0 && p.saut < 1.6) { const k = Math.sin(Math.PI * p.saut / 1.6); pli = 1 - 0.14 * k; rz += 0.2 * k * (p.x > 0 ? 1 : -1); }
        p.mesh.position.set(p.x, planche.y + y, planche.z); p.mesh.scaling.set(H * (2 - pli), H * pli, H * (2 - pli)); p.mesh.rotation.z = rz;
      }
    },
  };
}
