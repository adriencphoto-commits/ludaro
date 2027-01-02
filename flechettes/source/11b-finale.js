/* ============================================================
   FINALE : la fin de partie jouée par les vrais objets du jeu, sans rien
   dessiner par-dessus. FINALE.jouer(gagne, suite) lance la scène, puis suite().
   Toucher l'écran, ou A au casque, passe à la suite. Le reste du fichier est
   propre à ce jeu : preparer() place les acteurs, bouger() les anime.
   ============================================================ */
const FINALE = {
  on: false, t: 0, p: new BABYLON.Vector3(), c: new BABYLON.Vector3(),
  calme: matchMedia('(prefers-reduced-motion:reduce)'),
  jouer(gagne, suite) {
    this.arreter(); if (this.calme.matches || state !== 'jeu') return suite(); this.gagne = gagne; this.suite = suite; this.t = 0; this.duree = this.preparer(gagne); if (!this.duree) return suite();
    this.on = true; this.vu = null; this.sons = new Set(); if (!xrOn) document.body.classList.add('finale');
  },
  une(cle, f) { if (this.sons.has(cle)) return; this.sons.add(cle); f(); }, // un bruit une seule fois
  passer() { if (!this.on) return; const f = this.suite; this.arreter(); if (f) f(); },
  maj(dt) { if (!this.on) return; if (state !== 'jeu') return this.arreter(); this.t += dt; if (this.t > this.duree || xrOn && this.t > 0.6 && hands.some(h => h.ok && h.aDown)) return this.passer(); this.bouger(this.t, dt); },
  camera(cam, dt) { if (!this.vu) this.vu = { p: cam.position.clone(), c: this.c.clone(), d: 0 }; const v = this.vu; v.d = Math.min(1, v.d + dt * 1.1); const k = 1 - Math.exp(-dt * (1.5 + 4 * v.d)); BABYLON.Vector3.LerpToRef(v.p, this.p, k, v.p); BABYLON.Vector3.LerpToRef(v.c, this.c, k, v.c); cam.position.copyFrom(v.p); cam.setTarget(v.c); cam.fov += (0.8 - cam.fov) * k; },
  arreter() { if (!this.on) return; this.on = false; this.suite = null; document.body.classList.remove('finale'); this.ranger(); },
  // outils
  doux: (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); },
  arc: k => k > 0 && k < 1 ? 4 * k * (1 - k) : 0,
  // tourne un objet posé debout : penché de « pente » vers « dir », après « lacet » autour de son axe
  tourner(n, dir, pente, lacet = 0) { const B = BABYLON, q = n.rotationQuaternion || (n.rotationQuaternion = new B.Quaternion()), a = this._a || (this._a = new B.Vector3()), q1 = this._q1 || (this._q1 = new B.Quaternion()), q2 = this._q2 || (this._q2 = new B.Quaternion()); a.set(Math.sin(dir), 0, -Math.cos(dir)); B.Quaternion.RotationAxisToRef(a, pente, q1); B.Quaternion.RotationAxisToRef(B.Vector3.UpReadOnly, lacet, q2); q1.multiplyToRef(q2, q); return q1; },
};
// Gagné : une volée de fléchettes plante un grand sourire dans la cible. Perdu : trois dans le centre, puis elles lâchent une à une.
Object.assign(FINALE, {
  F: [], M: new BABYLON.Vector3(), R: new BABYLON.Quaternion(),
  prendre(i, k) { // les mêmes fléchettes que celles du jeu, en plus grand nombre
    if (!this.F[i]) { const m = D.flechettes[0], n = new BABYLON.TransformNode('finale' + i, scene); n.parent = m.n.parent; n.rotationQuaternion = new BABYLON.Quaternion(); const [c, a] = [m.c, m.a].map(q => { const e = q.clone(q.name + '-f' + i); e.parent = n; e.isVisible = true; e.isPickable = false; e.alwaysSelectAsActiveMesh = true; D.sg.addShadowCaster(e); return e; }); this.F[i] = { n, c, a }; }
    const f = this.F[i], q = D.flechettes[0], avant = q.a.material; q.peindre(k); f.a.material = q.a.material; q.a.material = avant; f.n.scaling.setAll(this.gagne ? 1.35 : 1); f.p = null; f.n.setEnabled(false); return f;
  },
  preparer(gagne) {
    const k = duo() ? M.gagnant : 0, S = gagne ? [[-0.062, 0.066], [0.062, 0.066], ...Array.from({ length: 12 }, (_, i) => { const a = Math.PI * (1.11 + i * 0.78 / 11); return [Math.cos(a) * 0.135, Math.sin(a) * 0.135 + 0.012]; })] : [[-0.019, 0.008], [0.018, 0.016], [0.002, -0.017]];
    this.A = S.map(([x, y], i) => Object.assign(this.prendre(i, k), { x, y, i, r: i * 1.7, t0: gagne ? 0.55 + i * 0.105 + (i > 1 ? 0.25 : 0) : 0.6 + i * 0.38 })); return gagne ? 6.2 : 7.9;
  },
  diriger(f, x, y, z, tour) { this.M.set(x, y, z); orienter(f, this.M); BABYLON.Quaternion.RotationAxisToRef(HAUT_Y, tour, this.R); f.n.rotationQuaternion.multiplyInPlace(this.R); },
  voler(f, t) { // de la main à la cible, en cloche, puis le tremblement une fois plantée. Rend le temps depuis l'impact
    const T = 0.24, w = t - f.t0; if (w < 0) return -1; f.n.setEnabled(true); const k = Math.min(1, w / T), x0 = f.x * 0.25 + 0.10, y0 = f.y * 0.3 - 0.16, z0 = 1.30; this.une('jet' + f.i, () => snd.souffle(mondeV(x0, y0, z0)));
    if (k < 1) { f.n.position.set(x0 + (f.x - x0) * k, y0 + (f.y - y0) * k + 0.22 * k * (1 - k), z0 + (FACE - 0.007 - z0) * k); this.diriger(f, f.x - x0, f.y - y0 + 0.22 * (1 - 2 * k), FACE - z0, f.r + w * 9); return -1; }
    this.une('plante' + f.i, () => { snd.plante(mondeV(f.x, f.y, FACE)); pulseAll(0.3, 18); }); return w - T;
  },
  bouger(t, dt) {
    const d = this.doux, port = portrait(), H = cfg.haut; D.flechettes.forEach((f, i) => { f.sort = d(i * 0.06, 0.34 + i * 0.06, t); });
    if (this.gagne) {
      for (const f of this.A) { const w = this.voler(f, t); if (w < 0) continue; let o = 0.075 * Math.exp(-w * 9) * Math.sin(w * 120); for (const q of [3.0, 4.1]) { const e = t - q - (f.i < 2 ? 0.34 + f.i * 0.02 : f.i * 0.05 - 0.10); if (e > 0) { o += 0.34 * Math.exp(-e * 5.5) * Math.sin(e * 26); if (f.i > 1) this.une('vague' + q + f.i, () => { if (f.i % 2) snd.tick(f.i > 6); }); } } f.n.position.set(f.x, f.y, FACE - 0.007); this.diriger(f, 0, o - 0.10, -1, f.r); }
      const a = 0.62 - 0.55 * d(0.2, 2.6, t) - 0.14 * d(2.6, 6, t), D0 = (port ? 1.20 : 0.98) - 0.12 * d(1, 4, t); this.c.set(0, H - (port ? 0.02 : 0), FACE); this.p.set(Math.sin(a) * D0, H + 0.13 - 0.02 * d(0.5, 2.6, t), FACE + Math.cos(a) * D0); return;
    }
    const L = [[2.25, 0.55, 0], [3.15, 0.5, 0], [4.0, 2.1, 1]], sol = -H + 0.006; for (const f of this.A) {
      const w = this.voler(f, t); if (w < 0) continue; const [t1, T, tient] = L[f.i], e = t - t1, o = 0.075 * Math.exp(-w * 9) * Math.sin(w * 120);
      if (e < T) { /* elle pique du nez ; la dernière s'accroche */ const k = e <= 0 ? 0 : tient ? 0.92 * d(0, 0.9, e) + 0.05 * Math.sin(e * 30) * d(0.9, 1.2, e) + 0.25 * d(1.75, T, e) : 1.25 * d(0, T, e); f.a0 = k; f.n.position.set(f.x, f.y - 0.004 * d(0, T, e), FACE - 0.007); this.diriger(f, 0, Math.sin(k) + o - 0.10 * (1 - d(0, 0.3, e)), -Math.cos(k), f.r); if (e > 0) this.une('glisse' + f.i, () => snd.retire(mondeV(f.x, f.y, FACE))); continue; }
      if (!f.p) { f.p = [f.x, f.y, FACE + 0.01]; f.v = [(f.i - 1) * 0.22 + 0.05, 0, 0.30 + f.i * 0.07]; f.w = 5 - f.i; f.n.setEnabled(true); }
      if (!f.calme) { f.v[1] -= G * dt; for (const k of [0, 1, 2]) f.p[k] += f.v[k] * dt; f.a0 += f.w * dt; if (f.p[1] < sol) { f.p[1] = sol; if (Math.abs(f.v[1]) > 0.6) { snd.sol(mondeV(...f.p), Math.min(1, Math.abs(f.v[1]) / 5)); f.v[1] *= -0.26; f.v[0] *= 0.7; f.v[2] *= 0.6; } else f.calme = true; } }
      const bas = f.calme || f.p[1] <= sol + 0.012; f.n.position.set(...f.p); this.diriger(f, bas ? 0.5 * (f.i - 1) : 0, bas ? 0.02 : Math.sin(f.a0), bas ? -1 : -Math.cos(f.a0), f.r);
    }
    const a = 0.50 - 0.55 * d(0.2, 3.5, t), D0 = (port ? 0.95 : 0.80) - 0.14 * d(3.6, 4.8, t), q = d(6.02, 6.75, t), m = 1 - q; this.c.set(0.02, H * m + 0.03 * q - 0.01, FACE * m + 0.42 * q); this.p.set(Math.sin(a) * D0 * m + 0.18 * q, (H + 0.05) * m + 0.72 * q, (FACE + Math.cos(a) * D0) * m + 1.35 * q);
  },
  ranger() { for (const f of this.A) { f.n.setEnabled(false); f.p = null; f.calme = false; } D.flechettes.forEach(f => { f.sort = 0; }); },
});
