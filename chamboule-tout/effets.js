/* ============================================================
   effets.js — Le spectacle : confettis, éclats de verre, bonbons,
   pétard (éclair, fumée, étincelles) et ralenti de la dernière canette.

   Les débris sont de vrais petits objets dans l'espace, pas des images
   tournées vers l'œil : en AR ils tombent pour de bon.
   ============================================================ */
/* Le temps du jeu. `k` : 1 normal, plus petit au ralenti. Il entre et sort en
   douceur : une sortie brusque donne l'impression que les objets accélèrent. */
const Temps = {
  k: 1, but: 1, reste: 0,
  ralentir(s) { this.but = 0.26; this.reste = s; },
  lacher() { this.but = 1; this.reste = 0; },
  net() { this.k = this.but = 1; this.reste = 0; },
  image(dt) {
    if (this.reste > 0 && (this.reste -= dt) <= 0) this.but = 1;
    const v = this.but < this.k ? 9 : 2.2;
    this.k += (this.but - this.k) * (1 - Math.exp(-dt * v));
    if (Math.abs(this.but - this.k) < 0.01) this.k = this.but;
  },
};

function creerEffets(scene, glow) {
  const B = BABYLON, V = B.Vector3, alea = (a, b) => a + Math.random() * (b - a), C = h => B.Color3.FromHexString(h);
  /* une réserve d'instances lancées en l'air, qui tombent et disparaissent */
  function reserve(nom, mesh, n, o) {
    const mats = new Float32Array(n * 16), cols = new Float32Array(n * 4), L = [], q = new B.Quaternion(), e = new V(), M = new B.Matrix(); let suivant = 0, vif = false;
    for (let i = 0; i < n; i++) L.push({ vie: 0, p: new V(), v: new V(), r: new V(), w: new V(), t: 1 });
    mesh.thinInstanceSetBuffer('matrix', mats, 16, false); mesh.thinInstanceSetBuffer('color', cols, 4, false); mesh.alwaysSelectAsActiveMesh = true; mesh.isPickable = false; mesh.setEnabled(false); glow.addExcludedMesh(mesh);
    return {
      lancer(p, v, hex, taille, vie) {
        const i = suivant; suivant = (suivant + 1) % n; const d = L[i], c = C(hex).toLinearSpace();
        d.p.copyFrom(p); d.v.copyFrom(v); d.r.set(alea(0, 6), alea(0, 6), alea(0, 6)); d.w.set(alea(-9, 9), alea(-9, 9), alea(-9, 9)); d.t = taille; d.vie = vie; cols.set([c.r, c.g, c.b, 1], i * 4); vif = true; mesh.setEnabled(true); mesh.thinInstanceBufferUpdated('color');
      },
      image(dt) {
        if (!vif) return; vif = false;
        for (let i = 0; i < n; i++) {
          const d = L[i]; if (d.vie <= 0) continue; d.vie -= dt; vif = true;
          const f = Math.exp(-dt * o.air); d.v.x *= f; d.v.z *= f; d.v.y = d.v.y * f - o.poids * dt;
          d.p.addInPlaceFromFloats(d.v.x * dt, d.v.y * dt, d.v.z * dt); d.r.addInPlaceFromFloats(d.w.x * dt, d.w.y * dt, d.w.z * dt);
          for (const sol of o.sols()) if (d.v.y < 0 && d.p.y < sol.y && d.p.y > sol.y - 0.08 && sol.dans(d.p)) { d.p.y = sol.y; if (-d.v.y * o.rebond > 0.25) { d.v.y *= -o.rebond; d.v.x *= 0.6; d.v.z *= 0.6; } else { d.v.setAll(0); d.w.setAll(0); } }
          const t = d.vie <= 0 ? 0 : d.t * Math.min(1, d.vie * 3); e.setAll(t); B.Quaternion.FromEulerAnglesToRef(d.r.x, d.r.y, d.r.z, q); B.Matrix.ComposeToRef(e, q, d.p, M); M.copyToArray(mats, i * 16);
        }
        mesh.thinInstanceBufferUpdated('matrix'); if (!vif) mesh.setEnabled(false);
      },
      vider() { for (const d of L) d.vie = 0; mats.fill(0); mesh.thinInstanceBufferUpdated('matrix'); mesh.setEnabled(false); vif = false; },
    };
  }
  const mate = (nom, rug, emi) => { const m = new B.PBRMaterial(nom, scene); m.metallic = 0; m.roughness = rug; m.backFaceCulling = false; m.twoSidedLighting = true; m.emissiveColor = new B.Color3(emi, emi, emi); return m; };
  let zStand = -2.4;
  const sols = () => [{ y: CONFIG.STAND_H + 0.006, dans: p => Math.abs(p.x) < CONFIG.STAND_L / 2 && Math.abs(p.z - zStand) < CONFIG.STAND_P / 2 }, { y: 0.006, dans: () => true }];
  const papier = B.MeshBuilder.CreatePlane('confetti', { width: 1, height: 0.62 }, scene); papier.material = mate('confetti', 0.7, 0.06);
  const verre = B.MeshBuilder.CreateDisc('eclat', { radius: 0.5, tessellation: 3 }, scene); verre.material = mate('eclat', 0.08, 0.1);
  const bonbon = B.MeshBuilder.CreateSphere('bonbon', { diameter: 1, segments: 8 }, scene); bonbon.material = mate('bonbon', 0.25, 0.02);
  const R = { papier: reserve('papier', papier, 240, { air: 1.9, poids: 3.2, rebond: 0, sols }), verre: reserve('verre', verre, 90, { air: 0.3, poids: 9.8, rebond: 0.3, sols }), bonbon: reserve('bonbon', bonbon, 90, { air: 0.15, poids: 9.8, rebond: 0.45, sols }) };
  const COULEURS = ['#f2c75c', '#49d6a4', '#e8739a', '#f4ecd8', '#5aa9e0'];

  /* fumée et étincelles */
  const point = new B.DynamicTexture('dtBouffee', { width: 64, height: 64 }, scene, false); { const c = point.getContext(), g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); point.update(); point.hasAlpha = true; }
  const jet = (nom, n, f) => { const s = new B.ParticleSystem(nom, n, scene); s.particleTexture = point; s.emitter = new V(); s.emitRate = 0; s.manualEmitCount = 0; s.minEmitBox = new V(-0.02, -0.02, -0.02); s.maxEmitBox = new V(0.02, 0.02, 0.02); s.direction1 = new V(-1, -0.4, -1); s.direction2 = new V(1, 1.4, 1); f(s); s.start(); return s; };
  const fumee = jet('fumee', 60, s => { s.blendMode = B.ParticleSystem.BLENDMODE_STANDARD; s.color1 = new B.Color4(0.95, 0.88, 0.8, 0.5); s.color2 = new B.Color4(0.75, 0.7, 0.7, 0.4); s.colorDead = new B.Color4(0.4, 0.38, 0.4, 0); s.minSize = 0.1; s.maxSize = 0.24; s.minLifeTime = 0.4; s.maxLifeTime = 1; s.minEmitPower = 0.3; s.maxEmitPower = 0.9; s.gravity = new V(0, 0.35, 0); });
  const etinc = jet('etincelles', 140, s => { s.blendMode = B.ParticleSystem.BLENDMODE_ADD; s.color1 = new B.Color4(1, 0.85, 0.4, 1); s.color2 = new B.Color4(1, 0.45, 0.35, 1); s.colorDead = new B.Color4(0.6, 0.1, 0.1, 0); s.minSize = 0.012; s.maxSize = 0.034; s.minLifeTime = 0.25; s.maxLifeTime = 0.7; s.minEmitPower = 1.6; s.maxEmitPower = 4.2; s.gravity = new V(0, -5, 0); });
  const mE = new B.StandardMaterial('eclair', scene); mE.emissiveColor = C('#ffe7a8'); mE.disableLighting = true; mE.alpha = 0.9; const eclair = B.MeshBuilder.CreateSphere('eclair', { diameter: 1, segments: 12 }, scene); eclair.material = mE; eclair.setEnabled(false); eclair.isPickable = false; let tE = 1;
  // rien ne doit se compiler au premier choc
  for (const m of [papier, verre, bonbon]) m.material.forceCompilation(m, null, { useInstances: true }); mE.forceCompilation(eclair);

  return {
    secousse: 0,
    scene: z => { zStand = z; for (const k in R) R[k].vider(); },
    confettis(n) { for (const s of [-1, 1]) for (let i = 0; i < n / 2; i++) R.papier.lancer(new V(s * 0.82, CONFIG.STAND_H + 0.25, zStand + 0.25), new V(-s * alea(0.4, 2.9), alea(2.2, 4.6), alea(-0.7, 1.2)), COULEURS[i % 5], alea(0.02, 0.034), alea(2, 3.4)); },
    verre(p) { for (let i = 0; i < 16; i++) R.verre.lancer(p.add(new V(alea(-0.03, 0.03), alea(-0.06, 0.06), alea(-0.03, 0.03))), new V(alea(-1.3, 1.3), alea(0.2, 2), alea(-1.3, 1)), '#cfeee2', alea(0.016, 0.042), alea(1.1, 2)); for (let i = 0; i < 16; i++) R.bonbon.lancer(p.add(new V(alea(-0.025, 0.025), alea(-0.06, 0.04), alea(-0.025, 0.025))), new V(alea(-0.9, 0.9), alea(0.1, 1.7), alea(-0.9, 0.8)), COULEURS[i % 5], alea(0.017, 0.022), alea(2, 3.2)); },
    explosion(p) { fumee.emitter.copyFrom(p); etinc.emitter.copyFrom(p); fumee.manualEmitCount = 22; etinc.manualEmitCount = 60; eclair.position.copyFrom(p); eclair.setEnabled(true); tE = 0; this.secousse = 1; },
    image(dt) {
      for (const k in R) R[k].image(dt); this.secousse = Math.max(0, this.secousse - dt * 3.2);
      if (tE < 1) { tE = Math.min(1, tE + dt / 0.13); eclair.scaling.setAll(0.12 + tE * 0.5); mE.alpha = 0.9 * (1 - tE); if (tE >= 1) eclair.setEnabled(false); }
    },
  };
}
