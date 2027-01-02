/* FIN DE PARTIE, jouée par les nains du plateau. Gagné : ils ressortent de la mine et se font la courte échelle. Perdu : ils essaient au camp, et tout s'écroule.
   Toucher l'écran, ou la gâchette au casque, passe à la suite. */
const FINALE = { on: false, t: 0, passer() { this.on = false; } };
function creerFinale({ P, B, V, scene, voler, dire, vif }) {
  const H = 0.027, d = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, arc = k => k > 0 && k < 1 ? 4 * k * (1 - k) : 0;
  const monter = (N, A, Z, k, h, tours = 1) => { B.Vector3.LerpToRef(A, Z, d(0, 1, k), N.position); N.position.y = A.y + (Z.y - A.y) * Math.min(1, k * 1.6) + h * arc(k); N.rotation.set(0, 6.2832 * tours * d(0, 1, k), 0); };
  return (ids, gagne) => new Promise(ok => {
    const N = ids.map(i => P.nains[i]), socle = (r, v) => { N[r].metadata.socle.isVisible = v; }, sons = new Set(), une = (c, f) => { if (!sons.has(c)) { sons.add(c); f(); } };
    const M = P.lieu(MINE, 0, 1, ids[0]), C = ids.map((i, r) => P.lieu(ID.camp, r, 3, i)), S = gagne ? V(M.x, M.y, M.z - 0.008) : V((C[0].x + C[1].x + C[2].x) / 3 - 0.014, C[0].y, C[0].z + 0.004);
    const A = N.map((n, r) => { const la = n.isEnabled() && !gagne; n.setEnabled(la); return { la, p: gagne ? V(M.x, M.y - 0.004, M.z + 0.030) : la ? n.position.clone() : V(S.x - 0.04 + r * 0.02, S.y, S.z - 0.03) }; }), haut = (r, dy = 0) => V(S.x, S.y + r * H + dy, S.z + r * 0.0066);
    const T0 = gagne ? [0.25, 1.05, 1.85] : [0.15, 1.0, 1.85], D = gagne ? 0.6 : 0.65, duree = gagne ? 6.4 : 7.2, cible = V(S.x + (gagne ? 0 : 0.012), S.y + (gagne ? 0.046 : 0.038), S.z), vue = (a, r, b) => ({ a: -Math.PI / 2 + a, b, r, T: cible, ox: 0, oy: 0 }), chute = { ...vue(0.24, 0.47, 1.20), T: V(S.x + 0.038, S.y + 0.026, S.z) };
    FINALE.on = true; FINALE.t = 0; document.body.classList.add('finale'); P.ombres(true); dire(''); voler(vue(-0.30, 0.50, 1.18), 900); let avant = performance.now(), suite = 0;
    const bouger = (t, dt) => {
      if (!suite && t > 0.95) { suite = 1; voler(vue(gagne ? 0.28 : 0.10, gagne ? 0.43 : 0.45, 1.24), gagne ? 5200 : 2700); } if (!gagne && suite === 1 && t > 3.75) { suite = 2; voler(chute, 900); }
      let pen = 0, saut = 0; // la tour : penchée de pen vers la droite, et sautant d'un bloc
      if (gagne) { const e = t - 2.7; pen = e > 0 ? 0.10 * Math.sin(e * 5.2) * d(0, 0.4, e) : 0; for (const s of [3.3, 4.3, 5.3]) { saut += 0.013 * arc((t - s) / 0.34); if (t > s + 0.34) une('saut' + s, () => Sons.poum()); } }
      else pen = (0.05 + 0.17 * d(2.5, 3.9, t)) * Math.sin((t - 2.5) * 7.5) * d(2.5, 3, t) * (1 - d(3.7, 3.9, t));
      N.forEach((n, r) => {
        const k = (t - T0[r]) / D; if (k <= 0) return; n.setEnabled(true); if (k > 0) une('part' + r, () => { Sons.lance(); if (r) socle(r, false); });
        if (k < 1) { monter(n, A[r].p, haut(r), k, gagne ? 0.016 + r * 0.008 : 0.035); n.scaling.setAll(A[r].la ? 1 : 0.06 + 0.94 * d(0, 0.5, k)); if (!r) socle(0, k > 0.2); return; }
        n.scaling.setAll(1); une('la' + r, () => { Sons.pas(gagne ? 'roche' : 'terre'); navigator.vibrate?.(15); if (r === 2) { if (gagne) { Sons.mine(); dire('« On est grands, comme ça ! »', ids[2], 3600); } } });
        const tasse = 1 - 0.10 * N.reduce((s, _, q) => s + (q > r ? arc((t - T0[q] - D) / 0.28) : 0), 0), f = t - 3.9;
        if (gagne || f < 0) { const q = r * H, tour = gagne && r === 2 ? 6.2832 * (d(3.3, 3.75, t) + d(4.3, 4.75, t) + d(5.3, 5.75, t)) : 0, plus = gagne ? r * 0.55 * saut : 0; n.position.set(S.x + Math.sin(pen) * q, S.y + Math.cos(pen) * q * tasse + saut + plus, S.z + r * 0.0066); n.rotation.set(0, tour, -pen * (1 + r * 0.25)); n.scaling.y = tasse; return; }
        /* l'écroulement : le deuxième bascule, le troisième fait la culbute, celui du dessous s'assoit */
        n.scaling.y = 1; const Tc = [0.55, 0.42, 0.62][r], e = Math.max(0, f - [0.30, 0, 0][r]), u = Math.min(1, e / Tc), X = [-0.010, 0.034, 0.078][r], Z = [0.004, -0.004, -0.016][r], y = r * H * (1 - u * u) + 0.012 * u + [0.006, 0.006, 0.045][r] * arc(u), w = e - Tc; if (w > 0) une('tombe' + r, () => { Sons.poum(); navigator.vibrate?.(25); if (r === 2) { Sons.pas('terre'); dire(Blague.dit('chute', { n: NOMS[ids[2]] }), ids[2], 2900); } });
        const gigue = w > 0 ? 0.16 * Math.exp(-w * 5) * Math.sin(w * 30) + 0.05 * Math.sin(w * 9 + r * 2) * d(0.9, 1.3, w) * (1 - d(2.0, 2.4, w)) : 0, v = r ? d(0, 1, u) : u; n.position.set(S.x + X * v, S.y + y + (w > 0 ? 0.008 * Math.exp(-w * 6) * Math.abs(Math.sin(w * 13)) : 0), S.z + r * 0.0066 * (1 - u) + Z * v);
        if (r) n.rotation.set(0, 0.35 * r * v, -(1.45 + (r === 2 ? 6.2832 : 0)) * v + gigue); else n.rotation.set(1.25 * v, 0.25 * v, gigue);
      });
    };
    const o = scene.onBeforeRenderObservable.add(() => {
      const t = performance.now(), dt = Math.min(0.1, Math.max(0.001, (t - avant) / 1000)); avant = t; FINALE.t += dt;
      if (!FINALE.on || !vif() || FINALE.t > duree) { FINALE.on = false; scene.onBeforeRenderObservable.remove(o); document.body.classList.remove('finale'); if (vif()) dire(''); return ok(); }
      bouger(FINALE.t, dt);
    });
  });
}
addEventListener('pointerdown', e => { if (FINALE.on && FINALE.t > 0.3 && e.target.id !== 'bPause') FINALE.passer(); }, true);
