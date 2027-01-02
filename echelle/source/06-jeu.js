/* PARTIE : on pioche, on joue une carte si on veut, on lance le dé puis on avance un nain. Choix sur le plateau, mouvements, caméra, menus. */
const $ = i => document.getElementById(i), attendre = ms => new Promise(r => setTimeout(r, ms)), hasard = a => a[Math.random() * a.length | 0];
const NOMS = ['Thorgnole', 'Brunehache', 'Grosbidon', 'Barbarouf', 'Enclumette', 'Chopine', 'Bûchefer', 'Mousse', 'Bock', 'Pépitor', 'Ambre', 'Brioche'], CLANS = ['Les Rouges-Trognes', 'Les Bleus-d\'Auvergne'], COURT = ['Rouges-Trognes', 'Bleus-d\'Auvergne'], BOTS = ['Marcel', 'Mado', 'Nino'];
// Mode solo : un chiffre par bot, dans l'ordre des clans. '1' = contre Mado, '012' = contre les trois. Autres modes : 'd' (même écran), 'ligne'.
const SOLO = /^(?=.)0?1?2?$/, nomsBots = mode => { const L = [...mode].map(b => BOTS[b]), fin = L.pop(); return L.length ? `${L.join(', ')} et ${fin}` : fin; };
const VERS = { [ID.camp]: 'au camp', [ID.cab]: 'à la cabane', [ID.g]: 'à la clairière', [ID.f]: 'au pied de la montagne', [ID.v]: 'au premier col', [ID.k]: 'à la corniche', [ID.p]: 'au dernier refuge' }, UNE = { echelle: 'l\'échelle', pont: 'le pont', rocher: 'le rocher', ronces: 'les ronces', galerie: 'le tunnel' };
const calme = matchMedia('(prefers-reduced-motion:reduce)').matches, CLE = 'echelle-partie-9';
const faceDe = n => { const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n] || []; return `<svg viewBox="0 0 100 100" aria-label="${n}"><rect x="5" y="5" width="90" height="90" rx="18" fill="#f6e9cd"/>${P.map(p => `<circle cx="${26 + p % 3 * 24}" cy="${26 + (p / 3 | 0) * 24}" r="${n === 1 ? 13 : 8.5}" fill="${n === 1 ? '#b3261e' : '#2a1709'}"/>`).join('')}</svg>`; };
const desHtml = e => (e.des ? e.des.map(faceDe).join('') : `<b>${e.de - (e.elan || 0)}</b>`) + (e.elan ? '<em>+2</em>' : '');
const htmlCarte = k => `<span class="carte ${CARTES[k][3]}"><img src="${ART[k]}" alt="" draggable="false"><b>${CARTES[k][0]}</b><em>${CARTES[k][1]}</em><q>${CARTES[k][4]}</q>${APRES_DE.includes(k) ? `<i class="apres">${faceDe(5)}</i>` : ''}</span>`;
function demarrer() {
  const B = BABYLON, toile = $('vue'), moteur = new B.Engine(toile, true, { stencil: false, preserveDrawingBuffer: false }, false); moteur.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));
  const scene = new B.Scene(moteur); scene.clearColor = B.Color4.FromHexString('#120c08ff'); scene.skipPointerMovePicking = true; scene.autoClear = true;
  const cam = new B.ArcRotateCamera('cam', -Math.PI / 2, 0.8, 1.5, new B.Vector3(0, 0.07, 0.01), scene); cam.fov = 0.62; cam.minZ = 0.02; cam.maxZ = 12; cam.lowerBetaLimit = 0.15; cam.upperBetaLimit = 1.38; cam.lowerRadiusLimit = 0.35; cam.upperRadiusLimit = 2.6; cam.panningSensibility = 0; cam.wheelDeltaPercentage = 0.01; cam.pinchDeltaPercentage = 0.004; cam.angularSensibilityX = cam.angularSensibilityY = 700; cam.inertia = 0.82; cam.attachControl(toile, true);
  const P = creerPlateau(scene), V = (x, y, z) => new B.Vector3(x, y, z);
  /* ---------- animation ---------- */
  const anims = new Set(); scene.onBeforeRenderObservable.add(() => { const t = performance.now(); for (const a of anims) { const u = clamp((t - a.t0) / a.d, 0, 1); a.f(u); if (u >= 1) { anims.delete(a); a.ok(); } } });
  const anime = (ms, f) => new Promise(ok => anims.add({ t0: performance.now(), d: Math.max(1, calme ? ms * 0.35 : ms), f, ok })); const doux = u => u * u * (3 - 2 * u);
  /* ---------- cadrage : le plateau tient entre la barre du haut et la main ---------- */
  const COINS = []; for (const x of [-BORD.x - 0.024, BORD.x + 0.024]) COINS.push(V(x, 0.018, BORD.z0 - 0.024), V(x, 0.03, 0.05), V(x * 0.95, 0.30, BORD.z1 - 0.05)); COINS.push(V(0.02, 0.425, 0.42), V(-0.15, 0.385, 0.42));
  let touche = false, pleine = null; const marges = () => { const h = moteur.getRenderHeight() / toile.clientHeight || 1; return { haut: 66, bas: $('menu').hidden && toile.clientWidth < toile.clientHeight ? ($('basB').offsetHeight || 0) - 14 : 12, h }; };
  function vueEntiere() { const w = toile.clientWidth, h = toile.clientHeight, m = marges(), portrait = w < h, beta = portrait ? 0.90 : 0.98, T = V(0, 0.08, -0.01), tan = Math.tan(cam.fov / 2), H = h - m.haut - m.bas, W = w - 12; const menu = portrait ? 0 : $('menu').hidden ? -($('basB').offsetWidth || 0) : Math.min(470, w * 0.5);
    let r = 1.3, ox = 0, oy = 0; for (let k = 0; k < 14; k++) { const E = V(0, T.y + r * Math.cos(beta), T.z - r * Math.sin(beta)), F = T.subtract(E).normalize(), U = V(0, Math.sin(beta), Math.cos(beta)); let x1 = 0, y0 = 9, y1 = -9; for (const c of COINS) { const d = c.subtract(E), z = B.Vector3.Dot(d, F), s = h / 2 / (tan * z); x1 = Math.max(x1, Math.abs(c.x * s)); const y = B.Vector3.Dot(d, U) * s; y0 = Math.min(y0 === 9 ? y : y0, y); y1 = Math.max(y1 === -9 ? y : y1, y); }
      const q = Math.max(2 * x1 / (W - Math.abs(menu)), (y1 - y0) / H); r *= 1 + (q - 1) * 0.8; const u = 2 * r * tan / h; oy = (portrait && !$('menu').hidden ? h / 2 - m.haut - y1 : (m.bas - m.haut) / 2 - (y0 + y1) / 2) * u; ox = menu / 2 * u; }
    return { a: -Math.PI / 2, b: beta, r, T, ox: -ox, oy }; }
  const poser = c => { cam.alpha = c.a; cam.beta = c.b; cam.radius = c.r; cam.setTarget(c.T.clone(), false, false, true); cam.targetScreenOffset.set(-c.ox, c.oy); };
  const lireCam = () => ({ a: cam.alpha, b: cam.beta, r: cam.radius, T: cam.target.clone(), ox: -cam.targetScreenOffset.x, oy: cam.targetScreenOffset.y });
  let AR = null; const enAR = () => !!AR && AR.on;
  let numeroVol = 0;
  const voler = (c, ms) => { if (enAR()) return Promise.resolve(); const d = lireCam(), m = (a, b, u) => a + (b - a) * u; cam.inertialAlphaOffset = cam.inertialBetaOffset = cam.inertialRadiusOffset = 0; const vol = ++numeroVol; return anime(ms, u => { if (vol !== numeroVol) return; u = doux(u); poser({ a: m(d.a, c.a, u), b: m(d.b, c.b, u), r: m(d.r, c.r, u), T: B.Vector3.Lerp(d.T, c.T, u), ox: m(d.ox, c.ox, u), oy: m(d.oy, c.oy, u) }); }); };
  const recadrer = (ms = 0) => { if (enAR()) return Promise.resolve(); touche = false; $('entier').hidden = true; const c = vueEntiere(); return ms ? voler(c, ms) : (poser(c), Promise.resolve()); };
  /* ---------- état ---------- */
  let G = null, choix = null, coup = null, occupe = false, serie = 0; // choix : { type: 'nain', id } | { type: 'carte', n, moi }
  const enLigne = () => G?.mode === 'ligne';
  const distant = () => enLigne() && G.e.j !== ligne.moi();
  const estBot = () => enLigne() ? !ligne.libre() : G.mode !== 'd' && G.e.j > 0, niveau = () => +G.mode[G.e.j - 1], nomClan = j => enLigne() ? (j === ligne.moi() ? 'Toi' : COULEURS[j]) : G.mode === 'd' ? CLANS[j] : j ? BOTS[G.mode[j - 1]] : 'Toi';
  const garder = e => { if (enLigne()) return; try { if (e && gagnant(e) < 0) localStorage.setItem(CLE, JSON.stringify({ e, mode: G.mode })); else localStorage.removeItem(CLE); } catch (_) {} };
  const valide = g => g && g.e && (g.mode === 'd' || SOLO.test(g.mode)) && Array.isArray(g.e.m) && g.e.m.length === (g.mode === 'd' ? 2 : g.mode.length + 1) && Array.isArray(g.e.t) && g.e.t.length === TOT && g.e.t.flat().length === g.e.m.length * NB && Array.isArray(g.e.glace) && Array.isArray(g.e.piege) && Array.isArray(g.e.dodo) && g.e.m.flat().every(k => CARTES[k]) && gagnant(g.e) < 0;
  const lire = () => { try { const g = JSON.parse(localStorage.getItem(CLE));
    if (!valide(g)) return null;
    // Les sauvegardes antérieures ont une seule pioche. Garder les mains en cours.
    if (!Array.isArray(g.e.p[0])) g.e.p = g.e.m.map(main => {
      const pile = paquet();
      for (const k of main) { const i = pile.indexOf(k); if (i >= 0) pile.splice(i, 1); }
      return pile;
    });
    return g; } catch (_) { return null; } };
  let finDit, qui = -1; const dire = (t, id = -1, ms = 2900) => { clearTimeout(finDit); qui = id; const d = $('dit'); d.textContent = t; d.classList.toggle('bulle', id >= 0); d.style.cssText = ''; placerBulle(); if (t) finDit = setTimeout(() => { $('dit').textContent = ''; }, ms); };
  // la bulle suit la tête du nain qui parle
  const placerBulle = () => { if (qui < 0 || !G || enAR()) return; const d = $('dit'); if (!d.textContent) return; const [x, y] = ecran(P.nains[qui].position.add(V(0, 0.062, 0))), w = d.offsetWidth / 2 + 8, X = clamp(x, w, toile.clientWidth - w); d.style.left = X + 'px'; d.style.top = Math.max(62, y - d.offsetHeight - 12) + 'px'; d.style.setProperty('--q', clamp(x - X, 24 - w, w - 24) + 'px'); }; scene.onAfterRenderObservable.add(() => placerBulle());
  /* ---------- affichage ---------- */
  function scores() { const F = G.e.d[G.e.d.length - 1]; $('pileD').innerHTML = F ? `<img class="${CARTES[F][3]}" src="${ART[F]}" alt="">` : ''; $('pileD').classList.toggle('vide', !F); $('pileD').setAttribute('aria-label', F ? `Défausse : ${CARTES[F][0]}` : 'Défausse vide'); $('pileP').innerHTML = `<b>${G.e.p[Math.max(0, vueDe())].length}</b>`; $('hautB').classList.toggle('multi', enLigne() || G.e.m.length > 2); $('hautB').style.setProperty('--nb', G.e.m.length);
    for (let j = 0; j < 4; j++) { $('s' + j).hidden = j >= G.e.m.length; if (j >= G.e.m.length) continue; const n = arrivees(G.e, j), d = $('s' + j); d.classList.toggle('trait', G.e.j === j); d.innerHTML = `<span>${enLigne() && j === ligne.moi() ? COULEURS[j] + ' ★' : G.mode === 'd' ? COURT[j] : nomClan(j)}</span><u>${[0, 1, 2].map(k => `<i class="${k < n ? 'ok' : ''}"></i>`).join('')}</u>`; d.setAttribute('aria-label', `${nomClan(j)}, ${n} sur 3 dans la mine`); } }
  const miens = () => [0, 1, 2].map(i => i + G.e.j * NB);
  const memo = {}; const possibles = () => { const e = G.e; if (memo.e !== e) { memo.e = e; memo.A = actions(e); memo.B = {}; for (const i of miens()) memo.B[i] = e.de && e.reste ? trajets(e, i) : []; } return memo; };
  const vueDe = () => enLigne() ? ligne.moi() : G ? (G.mode === 'd' ? ($('passe').hidden ? G.e.j : -1) : 0) : -1;
  const options = () => { if (!choix) return []; const M = possibles(); if (choix.type === 'nain') return M.B[choix.id]; const k = G.e.m[G.e.j][choix.n]; let L = M.A.filter(c => c.carte === k).map(c => ({ ...c, n: choix.n })); if (k === 'passe') { if (choix.moi === undefined) return L; L = L.filter(c => c.moi === choix.moi); } return L; };
  const enAttenteMoi = () => choix && choix.type === 'carte' && G.e.m[G.e.j][choix.n] === 'passe' && choix.moi === undefined;
  const pointDe = c => c.id >= 0 && c.type === 'carte' ? P.nains[c.id].position.clone() : V(POS[c.a][0], P.HC[c.a], POS[c.a][1]);
  const bouts = c => c.carte === 'galerie' ? GAL[c.s] :
    ['echelle', 'pont'].includes(c.carte) ? SITES[c.a - NC] : null;
  const dalle = i => V(POS[i][0], P.HC[i], POS[i][1]);
  const pointsDe = c => bouts(c) ? [...bouts(c).map(dalle), ...(c.carte === 'galerie' ?
    P.GROTTES[c.s].map(p => V(...p)) : [pointDe(c)])] : c.carte === 'avalanche' ? TERRASSES[c.s].map(k => V(POS[k][0], P.HC[k], POS[k][1])) : c.b !== undefined ? [pointDe(c), V(POS[c.b][0], P.HC[c.b], POS[c.b][1])] : [pointDe(c)];
  function passages(L) {
    let n = 0, p = 0; const T = [];
    for (const [i,c] of L.entries()) {
      if (coup && c.a !== coup.a) continue;
      if (c.carte === 'galerie') { T.push(c.s); P.tunnels(T); continue; } // les couleurs suffisent, le tunnel passe sous la roche
      const [a,b] = bouts(c), A = dalle(a), Z = dalle(b), f = P.indications[i];
      const y = V(0,.012,0), axe = Z.subtract(A).normalize();
      const trajet = t => {
        const v = B.Vector3.Lerp(A, Z, t);
        v.y = Math.max(v.y, hauteur(v.x, v.z)) + .014;
        return v;
      };
      f.position.copyFrom(trajet(.55)); f.isVisible = true;
      f.rotationQuaternion = B.Quaternion.Identity();
      B.Quaternion.FromUnitVectorsToRef(B.Axis.Y, axe, f.rotationQuaternion);
      // Décaler les deux repères vers l'intérieur pour les cases communes à deux échelles.
      for (const t of [.14,.86]) P.compter(P.pastilles[n++], trajet(t).add(y), i+1, 0);
      if (coup || L.length <= 3) {
        for (const t of [.25,.35,.72]) {
          const m = P.pts[p++]; m.position.copyFrom(trajet(t)); m.isVisible = true;
        }
      }
    }
  }
  // Passe-passe : des points dorés suivent l'étage du nain choisi, d'un bouclier à l'autre.
  function montrerEtage(n) {
    if (!n) return;
    const C = [PIEDS[n - 1], ...TERRASSES[n - 1], PIEDS[n] ?? MINE].map(k => POS[k]); let q = 0;
    for (let i = 0; i + 1 < C.length; i++) for (const t of [.38, .62]) {
      const x = C[i][0] + (C[i + 1][0] - C[i][0]) * t, z = C[i][1] + (C[i + 1][1] - C[i][1]) * t, p = P.pts[q++];
      p.position.set(x, hauteur(x, z) + .006, z); p.isVisible = true;
    }
  }
  function reperes() { P.tunnels(); P.indications.forEach(f => f.isVisible = false); P.anneau.forEach(a => { a.isVisible = false; }); P.fleches.forEach(a => { a.isVisible = false; }); P.pts.forEach(p => { p.isVisible = false; }); P.pastilles.forEach(p => { p.isVisible = false; }); if (occupe || !G || estBot()) return; let n = 0;
    const cercle = (v, d, rouge) => { const a = P.anneau[n++]; if (!a) return; a.material = rouge ? P.mRouge : P.mRep; a.position.copyFrom(v); a.position.y += 0.0032; a.scaling.setAll(d); a.isVisible = true; }; const M = possibles();
    if (!choix) { for (const i of miens()) if (M.B[i].length) P.fleches[i].isVisible = true; return; }
    if (enAttenteMoi()) { for (const i of new Set(options().map(c => c.moi))) { P.fleches[i].isVisible = true; cercle(P.nains[i].position, 1.02); } return; }
    const moi = choix.type === 'nain' ? choix.id : choix.moi; if (moi >= 0) { P.fleches[moi].isVisible = true; cercle(P.nains[moi].position, 1.02); }
    const L = options();
    if (L.length && bouts(L[0])) {
      passages(L);
      for (const c of L) if (!coup || coup.a === c.a) for (const v of pointsDe(c).slice(0,2)) cercle(v, 1.02);
      return;
    }
    if (choix.moi >= 0) montrerEtage(etage(caseDe(G.e, choix.moi)));
    for (const c of L) if (c.a >= 0 && (!coup || apercu || coup === c || (coup.a === c.a && coup.id === c.id))) for (const v of pointsDe(c)) cercle(v, c.type === 'bouge' && estSur(c.a) ? 1.34 : 1.04, c.glisse || c.pousse >= 0 || ['neige', 'pied', 'passe', 'avalanche', 'sieste'].includes(c.carte));
    if (choix.type === 'nain') { let q = 0; for (const c of options()) if (!coup || apercu || coup.a === c.a) { const p = P.pastilles[q++]; if (p) P.compter(p, pointDe(c).add(G.e.t[c.a].length && !estSur(c.a) ? V(0, 0.010, -0.019) : V(0, 0.010, 0)), c.pas, c.glisse || c.pousse >= 0 ? 1 : 0); } }
    if (coup && coup.c) { let q = 0; for (let i = 0; i + 1 < coup.c.length; i++) { const A = POS[coup.c[i]], Z = POS[coup.c[i + 1]]; const g = GAL.findIndex(([a, b]) => a === coup.c[i] && b === coup.c[i + 1]); if (g >= 0) { P.GROTTES[g].forEach((G2, j) => { const p = P.pts[q++], C = j ? Z : A; if (p) { p.position.set((C[0] + G2[0]) / 2, C[2] + 0.008, (C[1] + G2[2]) / 2); p.isVisible = true; } }); continue; } for (const t of [0.3, 0.5, 0.7]) { const p = P.pts[q++]; if (!p) break; const x = A[0] + (Z[0] - A[0]) * t, z = A[1] + (Z[1] - A[1]) * t; p.position.set(x, Math.max(hauteur(x, z), Math.min(A[2], Z[2])) + 0.006, z); p.isVisible = true; } } } }
  const routeRepli = (k, r) => { const c = [k]; while (c[c.length - 1] !== r && AVANT[c[c.length - 1]] >= 0) c.push(AVANT[c[c.length - 1]]); return c; };
  let neuve = -1, pensee = '', apercu = false, montree = '';
  function main() { const j = enLigne() ? ligne.moi() : estBot() ? 0 : G.e.j, M = occupe || estBot() ? null : possibles(), inactif = !M || !!(G.e.de && !M.A.length), C = G.e.m[j], m = (C.length - 1) / 2; $('main').innerHTML = C.map((k, i) => { const vide = !inactif && k !== 'casque' && !M.A.some(c => c.carte === k); return `<button data-i="${i}" data-k="${k}" style="--r:${(i - m) * 4}deg;--y:${(i - m) * (i - m) * 3}px" class="${choix && choix.n === i ? 'prise' : ''}${vide ? ' vide' : ''}${neuve === i && !inactif ? ' neuve' : ''}" aria-label="${CARTES[k][0]}. ${CARTES[k][1]}${APRES_DE.includes(k) ? ' Se joue après le dé.' : ''}">${htmlCarte(k)}</button>`; }).join(''); $('main').classList.toggle('attente', inactif); $('main').style.setProperty('--n', Math.max(4, C.length)); }
  function phrase(c) {
    const noms = id => ciblesCarte(G.e, id, c.carte).map(i => NOMS[i]).join(', ');
    const groupe = c.type === 'carte' && c.id >= 0 && ciblesCarte(G.e, c.id, c.carte).length > 1;
    const N = groupe ? noms(c.id) : NOMS[c.id];
    if (c.type === 'carte') switch (c.carte) { case 'echelle': return 'L\'échelle servira à tout le monde.'; case 'pont': return 'Le pont servira à tout le monde.'; case 'galerie': return 'On entre en bas, on ressort plus haut. Ouvert à tout le monde.'; case 'corde': return 'On pourra s\'arrêter ici sans glisser.'; case 'rocher': return 'Personne ne passera ici jusqu\'à ton prochain tour.'; case 'ronces': return 'Le prochain nain qui passe ici s\'arrêtera net.'; case 'trappe': return 'Toi seul verras la trappe. Ne t\'y arrête pas !';
      case 'neige': return groupe ? `${N} retournent ${VERS[REPLI(c.a)]}.` : `${N} retourne ${VERS[REPLI(c.a)]}.`; case 'pied': return `Tu démontes ${UNE[c.quoi]}.`; case 'passe': return `${noms(c.moi)} et ${N} échangent leurs places.`;
      case 'avalanche': { const L = TERRASSES[c.s].filter(k => !estSur(k)).flatMap(k => G.e.t[k]).filter(i => !G.e.garde.includes(i)); return `Étage ${c.s + 1}. L'avalanche emporte ${L.map(i => NOMS[i]).join(', ')}.`; } case 'sieste': return groupe ? `${N} dormiront au prochain tour.` : `${N} va ronfler pendant tout son prochain tour.`; case 'flair': return groupe ? `${N} filent ${VERS[c.b]}.` : `${N} file ${VERS[c.b]}.`; case 'lanterne': return `Personne ne pourra toucher ${N} jusqu'à ton prochain tour.`; default: return CARTES[c.carte][1]; }
    const fin = VERS[REPLI(c.a)], tun = c.c.some((k, q) => q && k < NC && c.c[q - 1] < NC && !CASES[c.c[q - 1]].suite.includes(k)), par = c.hisse ? 'Courte échelle ! ' : tun ? 'Par le tunnel ! ' : ''; if (c.a === MINE) return `${par}${N} entre dans la mine !`; if (c.glisse) return `${par}Ça glisse ! ${N} retournera ${fin}.`; if (c.pousse >= 0) return `${par}${N} bouscule ${NOMS[c.pousse]}, qui retourne ${fin}.`; if (freine(G.e, c.a) && c.pas < G.e.de) return `${par}${N} s'arrête net ${CASES[c.a].type === 'marais' ? 'dans le marais' : 'dans les ronces'}.`; return estSur(c.a) ? `${par}${N} se met à l'abri.` : `${par}${N} avance jusqu'ici.`; }
  function conseil() { const t = $('conseil'), b = $('jouer'), l = $('lancer'), f = $('finir'), c6 = $('chiffres'), d = $('deJ'); b.hidden = l.hidden = f.hidden = c6.hidden = true; const e = G.e; d.hidden = !e.de; if (e.de) d.innerHTML = desHtml(e); if (occupe) return; if (estBot()) { t.textContent = !enLigne() ? pensee : ligne.coupure() ? 'Reconnexion…' : ligne.attente() ? 'En attente…' : 'Au tour du clan ' + COULEURS[e.j]; return; }
    l.textContent = e.de ? 'Relancer' : 'Lancer le dé';
    l.hidden = !peutLancer(e) || !!(e.de && choix); l.classList.toggle('second', !!coup && !e.de);
    const M = possibles(), bouge = miens().some(i => M.B[i].length), cartes = M.A.length > 0, C = e.m[e.j];
    if (coup) { t.textContent = (coup.carte === 'galerie' ? 'Tunnel ' + TUNNELS[coup.s][0] + ' · ' : bouts(coup) ? 'Passage ' + (1 + options().findIndex(o => o.a === coup.a)) + ' · ' : '') + phrase(coup); b.textContent = coup.type === 'bouge' ? (coup.hisse ? 'Hisser' : 'Avancer') : { neige: 'Lancer', pied: 'Démonter', passe: 'Échanger', avalanche: 'Déclencher', relance: 'Jouer', elan: 'Prendre l\'élan', deux: 'En avant', lanterne: 'Allumer', galerie: 'Ouvrir', sieste: 'Endormir', flair: 'Filer', vol: 'Voler', charge: 'Charger', cafe: 'Boire', menage: 'Tout jeter', double: 'Tenter' }[coup.carte] || 'Poser'; b.hidden = false; return; }
    if (choix) { if (choix.type === 'nain') { t.textContent = `${caseDe(G.e, choix.id) ? '' : 'Trois chemins possibles. '}Où va ${NOMS[choix.id]} ? Touche une case.${options().some(c => c.glisse || c.pousse >= 0) ? ' En rouge, ça glisse ou ça bouscule.' : ''}`; return; } const k = C[choix.n], O = options(); if (k === 'pipe' && O.length) { t.textContent = 'Quel chiffre veux-tu ?'; c6.hidden = false; return; }
      if (O.length && bouts(O[0])) { t.textContent = k === 'galerie' ? 'Choisis le tunnel à ouvrir. Même lettre, même tunnel.' : 'Même numéro, même passage. La flèche indique le sens.'; return; }
      if (choix.moi >= 0 && O.length) { const n = etage(caseDe(G.e, choix.moi)); t.textContent = n ? `Étage ${n}. Touche l'adversaire à échanger.` : 'En forêt. Touche l\'adversaire à échanger.'; return; }
      t.textContent = CARTES[k][1] + (enAttenteMoi() && O.length ? ' Touche d\'abord ton nain.' : O.length ? ' Touche un cercle.' : k === 'casque' ? '' : APRES_DE.includes(k) && !e.de && !e.joueDe ? ' Lance d’abord le dé.' : (APRES_DE.includes(k) ? e.joueDe : e.de || e.joue) ? ' Attends ton prochain tour.' : ' Aucune cible disponible.'); return; }
    if (!e.de) {
      t.textContent = cartes ? (e.pioche ? 'Joue une carte si tu veux, puis lance le dé.' : 'Main pleine, tu ne pioches pas. Joue une carte ou lance le dé.') : deDispo(e) ? 'Lance le dé. Ta carte dé se joue après.' : e.joue ? 'Lance le dé.' : 'Aucune carte jouable. Lance le dé.';
      return;
    }
    f.hidden = bouge && !e.mu.length;
    t.textContent = !l.hidden ? 'Relance une fois ou garde ton résultat.' :
      bouge ? (e.mu.length ? 'Encore un nain à avancer.' : `Avance un nain de ${e.de} case${e.de > 1 ? 's' : ''}${e.elan ? ` (${e.de - e.elan} + ${e.elan})` : ''}.`) :
      e.mu.length ? 'Déplacement terminé.' : e.perdu ? 'Raté ! Personne ne bouge ce tour-ci.' : 'Aucun nain ne peut avancer.';
    if (cartes) t.textContent += ' Tu peux jouer une carte dé.';
  }
  function rafraichir() { scores(); main(); conseil(); reperes(); }
  // la caméra s'approche du nain choisi et de ses arrivées
  function approcher() { if (touche || !choix) return; const passages = options().flatMap(c => bouts(c) || []);
    if (passages.length && !enAR()) {
      const centre = passages.reduce((v,i) => v.add(dalle(i)), V(0,0,0)).scale(1/passages.length);
      const v = vueEntiere(), z = .79;
      return voler({ ...v, r:v.r*z, T:centre, ox:v.ox*z, oy:v.oy*z }, 380);
    }
    const O = options().filter(c => c.a >= 0 && c.a < NC), I = choix.type === 'nain' ? [caseDe(G.e, choix.id)] : []; if (choix.type !== 'nain' || !O.length) return void recadrer(320); const K = [...I, ...O.map(c => c.a)].map(k => POS[k]), X = K.map(p => p[0]), Z = K.map(p => p[1]), mi = a => (Math.min(...a) + Math.max(...a)) / 2, dx = Math.max(...X) - Math.min(...X), dz = Math.max(...Z) - Math.min(...Z), v = vueEntiere(), z = clamp(Math.max((dx + 0.13) / 0.62, (dz + 0.20) / 0.80), 0.46, 1), k = clamp((1 - z) / 0.5, 0, 1), y = mi(K.map(p => p[2])); voler({ ...v, r: v.r * z, T: B.Vector3.Lerp(v.T, V(mi(X), y + 0.01, mi(Z)), k), ox: v.ox * z, oy: v.oy * z }, 380); }
  function choisir(c) { if (!G || occupe || estBot() || (c?.type === 'carte' && (APRES_DE.includes(G.e.m[G.e.j][c.n]) ? G.e.joueDe : G.e.joue))) return; const meme = choix && c && choix.type === c.type && choix.id === c.id && choix.n === c.n && c.moi === undefined; choix = meme ? null : c; coup = null; neuve = -1; if (choix && choix.type === 'carte') { if (c.moi === undefined) Sons.carte(); else Sons.clic(); const k = G.e.m[G.e.j][choix.n]; if (enAttenteMoi()) { const I = new Set(options().map(o => o.moi)); if (I.size === 1) choix.moi = [...I][0]; } if (!enAttenteMoi() && k !== 'pipe') { const O = options(); if (O.length === 1) coup = O[0]; } } else { Sons.clic(); if (choix) { const O = options(); if (O.length === 1) coup = O[0]; } } rafraichir(); if (choix) approcher(); else if (!touche) recadrer(320); }
  /* toucher le plateau : le repère le plus proche du doigt */
  const ecran = v => { const w = moteur.getRenderWidth(), h = moteur.getRenderHeight(), p = B.Vector3.Project(v, B.Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(w, h)); return [p.x * toile.clientWidth / w, p.y * toile.clientHeight / h]; };
  // Même volume de sélection au doigt, au rayon et en prise directe.
  function zonesNains(ids, creer) {
    const zones = [], vus = new Set();
    for (const id of ids) {
      if (vus.has(id)) continue;
      const pile = pileDe(G.e, id), actifs = pile.filter(i => ids.includes(i));
      for (const i of pile) {
        vus.add(i);
        const cible = actifs.includes(i) ? i : actifs[0];
        const o = creer(cible);
        for (const y of [.022, .006, .038]) zones.push({ ...o, v: P.nains[i].position.add(V(0,y,0)) });
      }
    }
    return zones;
  }
  function prenables() {
    if (!G || occupe || estBot() || choix?.type === 'carte') return [];
    const M = possibles();
    return zonesNains(miens().filter(i => M.B[i].length), id => ({ id }));
  }
  function candidats() {
    if (!G || occupe || estBot()) return [];
    const O = options();
    if (enAttenteMoi()) return zonesNains(O.map(c => c.moi), moi => ({ moi }));
    if (choix?.type === 'carte' && O[0]?.id >= 0) {
      const zones = zonesNains(O.map(c => c.id), id => ({ c: O.find(c => c.id === id) }));
      for (const c of O) if (c.carte === 'flair') zones.push({ c, v: dalle(c.b).add(V(0,.005,0)) });
      return zones;
    }
    const C = O.filter(c => c.a >= 0).flatMap(c => pointsDe(c).map(v => ({ v: v.add(V(0,.005,0)), c })));
    return C.concat(prenables().filter(o => o.id !== choix?.id));
  }
  function prendre(b) { if (b.moi !== undefined) return choisir({ ...choix, moi: b.moi }); if (!b.c) return choisir({ type: 'nain', id: b.id }); if (apercu || (coup && coup.a === b.c.a && (coup.id === b.c.id || (b.c.type === 'carte' && b.c.id >= 0 && pileDe(G.e, b.c.id).includes(coup.id))))) { const c = b.c; apercu = false; return agir(c); } coup = b.c; Sons.clic(); rafraichir(); }
  // en AR, la case visée montre tout de suite ce qui va se passer
  function survoler(b) { const c = b && b.c; if (c) { if (apercu && coup === c) return; if (coup && !apercu) return; coup = c; apercu = true; } else { if (!apercu) return; coup = null; apercu = false; } if (!occupe && G) { conseil(); reperes(); } }
  function toucherPlateau(x, y) { if (!G || occupe || estBot()) return; const C = candidats();
    let m = 40, b = null; for (const o of C) { const [X, Y] = ecran(o.v), d = Math.hypot(X - x, Y - y); if (d < m) { m = d; b = o; } } if (b) return prendre(b); if (choix && choix.type !== 'carte') { choix = coup = null; rafraichir(); if (!touche) recadrer(320); } else if (coup && options().length > 1) { coup = null; rafraichir(); } }
  // Sur écran tactile, distinguer le tap des gestes de caméra dès le départ.
  const doigts = new Map();
  let geste = null;
  function mesurer() {
    const [a,b] = doigts.values();
    return b ? { x:(a.x+b.x)/2, y:(a.y+b.y)/2, d:Math.hypot(a.x-b.x,a.y-b.y), w:Math.atan2(b.y-a.y,b.x-a.x) } : { ...a };
  }
  // De près, un doigt déplace le terrain. Plateau entier à l'écran, il le fait tourner.
  const dePres = () => cam.radius < vueEntiere().r * .9;
  function viser(x,y) { cam.getViewMatrix(true); return scene.createPickingRay(x,y,B.Matrix.Identity(),cam); }
  const montee = z => z > 0 && z < .42 ? .64 : 0; // pente moyenne de la montagne, suivie par la cible
  // Hauteur du terrain touché, en avançant le long du regard.
  function hauteurSous(p) {
    const { origin:o, direction:d } = viser(p.x,p.y);
    for (let t = .05; t < 4; t += .008) {
      const x = o.x+d.x*t, y = o.y+d.y*t, z = o.z+d.z*t;
      if (y < 0) break;
      if (y < .6 && Math.abs(x) < BORD.x && z > BORD.z0 && z < BORD.z1 && y <= hauteur(x,z)) return y;
    }
    return 0;
  }
  // Applique la vue, puis garde sous les doigts le point du terrain qu'ils tenaient.
  function tenir(c,avant,apres,h) {
    const sol = r => { const y = Math.min(r.direction.y,-.25), t = (h-r.origin.y)/y; return [r.origin.x+r.direction.x*t, r.origin.z+r.direction.z*t, r.direction.x/y, r.direction.z/y]; };
    const a = sol(viser(avant.x,avant.y)); poser(c); const b = sol(viser(apres.x,apres.y)), m = montee(c.T.z), z = c.T.z;
    c.T.z = clamp(z + (a[1]-b[1])/Math.max(.35,1-m*b[3]), BORD.z0, BORD.z1);
    const dy = m*(c.T.z-z); c.T.y += dy;
    c.T.x = clamp(c.T.x + a[0]-b[0] + dy*b[2], -BORD.x, BORD.x);
    poser(c);
  }
  function pointerMobile(e) {
    if (e.pointerType !== 'touch') return;
    const id = e.pointerId, p = { x:e.clientX, y:e.clientY };
    if (e.type === 'pointerdown') {
      if (!G || enAR() || !$('menu').hidden) return;
      e.stopImmediatePropagation();
      toile.setPointerCapture(id);
      doigts.set(id,p);
      if (geste) geste.h = null;
      if (doigts.size === 1) geste = { ...p, t:e.timeStamp, tap:true, pres:dePres(), vrille:0 };
      else {
        geste.tap = false; geste.vrille = 0;
      }
      return;
    }
    if (!doigts.has(id)) return;
    e.stopImmediatePropagation();
    if (e.type !== 'pointermove') {
      doigts.delete(id);
      geste.h = null;
      if (doigts.size === 1) geste.pres = dePres();
      if (e.type === 'pointerup' && geste.tap && e.timeStamp-geste.t < 600 &&
          Math.hypot(p.x-geste.x,p.y-geste.y) < 14 && G && !enAR() && $('menu').hidden)
        toucherPlateau(p.x,p.y);
      if (!doigts.size) geste = null;
      return;
    }
    const avant = mesurer();
    doigts.set(id,p);
    if (doigts.size > 2 || !G || enAR() || !$('menu').hidden) return;
    if (geste.tap && Math.hypot(p.x-geste.x,p.y-geste.y) < 14) return;
    geste.tap = false; numeroVol++;
    touche = true; $('entier').hidden = false;
    const apres = mesurer(), c = lireCam();
    if (doigts.size === 1 && !geste.pres) {
      c.a -= (apres.x-avant.x) * .006;
      c.b = clamp(c.b - (apres.y-avant.y) * .006, cam.lowerBetaLimit, cam.upperBetaLimit);
      return poser(c);
    }
    if (doigts.size === 2) {
      const r = clamp(c.r*Math.max(12,avant.d)/Math.max(12,apres.d), cam.lowerRadiusLimit, cam.upperRadiusLimit);
      c.ox *= r/c.r; c.oy *= r/c.r; c.r = r;
      // Une petite torsion pendant un pincement ne fait pas tourner la vue.
      const w = Math.atan2(Math.sin(apres.w-avant.w),Math.cos(apres.w-avant.w));
      if (Math.abs(geste.vrille) > .16) c.a += w; else geste.vrille += w;
    }
    tenir(c,avant,apres,geste.h ??= hauteurSous(avant));
  }
  for (const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])
    toile.addEventListener(type,pointerMobile,true);
  let bas = null; toile.addEventListener('pointerdown', e => { bas = bas ? { fini: 1 } : { x: e.clientX, y: e.clientY, t: e.timeStamp }; }); addEventListener('pointerup', e => { const b = bas; bas = null; if (!b || b.fini || e.target !== toile) return; if (Math.hypot(e.clientX - b.x, e.clientY - b.y) < (e.pointerType === 'touch' ? 14 : 9) && e.timeStamp - b.t < 600) toucherPlateau(e.clientX, e.clientY); else if (!occupe && G) { touche = true; $('entier').hidden = false; } }); addEventListener('pointercancel', () => { bas = null; });
  toile.addEventListener('wheel', () => { if (G && !occupe) { touche = true; $('entier').hidden = false; } }, { passive: true });
  /* ---------- mouvements ---------- */
  const placesDe = T => { const o = {}; T.forEach((x, k) => x.forEach((id, r) => { o[id] = P.lieu(k, r, x.length, id); })); return o; };
  const pivot = id => ((id * 37) % 7 - 3) * 0.06;
  async function mouvoir(T, E, s, lent) { // T : occupation affichée, modifiée sur place
    const { id, c, raison } = E, a = c[c.length - 1], N = P.nains[id], D = N.position.clone(); T.forEach((x, k) => { T[k] = x.filter(i => i !== id); }); T[a] = [...T[a], id]; const F = placesDe(T), autres = T.flat().filter(i => i !== id && F[i]), A0 = autres.map(i => P.nains[i].position.clone()), ranger = u => autres.forEach((i, q) => B.Vector3.LerpToRef(A0[q], F[i], doux(u), P.nains[i].position)); const fini = () => { N.position.copyFrom(F[id]); N.rotation.set(0, pivot(id), 0); T[a].forEach((i, r) => { P.nains[i].metadata.socle.isVisible = estSur(a) || r === 0; }); };
    N.metadata.socle.isVisible = true;
    if (raison === 'glace' || raison === 'chute' || raison === 'avalanche') { const R = routeRepli(c[0], a), C = R.map(k => V(POS[k][0], P.HC[k], POS[k][1])); C[0] = D; C[C.length - 1] = F[id]; if (raison !== 'avalanche') dire(Blague.dit(raison, { n: NOMS[id], ou: VERS[a] }), id); Sons.glisse(); navigator.vibrate?.(60); const l = C.length - 1;
      await anime(raison === 'avalanche' ? 900 : 480 + Math.min(l, 7) * 170, u => { const w = u * u * (2.2 - 1.2 * u) * l, i = Math.min(l - 1, w | 0), t = w - i, p = B.Vector3.Lerp(C[i], C[i + 1], t); p.y = Math.max(p.y, hauteur(p.x, p.z)); const pen = Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (u > 0.88 ? (1 - u) / 0.12 : 1); N.position.set(p.x, p.y + pen * 0.010, p.z - pen * 0.012); N.rotation.set(pen * 1.25, pivot(id) + u * 12.57, 0); ranger(u); }); Sons.poum(); if (s === serie) fini(); return; }
    if (raison === 'trappe') { dire(Blague.dit('trappe', { n: NOMS[id] }), id); Sons.construit('retire'); Sons.poum(); navigator.vibrate?.([40, 40, 60]); await anime(260, u => { N.position.y = D.y - Math.sin(u * Math.PI / 2) * 0.030; N.rotation.y = pivot(id) + u * 3; ranger(0); }); await anime(520, u => { B.Vector3.LerpToRef(D, F[id], doux(u), N.position); N.position.y += -0.030 * (1 - u) + Math.sin(u * Math.PI) * 0.055; N.rotation.x = u * 6.283; ranger(u); }); if (s === serie) fini(); return; }
    if (raison === 'pousse') { Sons.poum(); navigator.vibrate?.(30); await anime(680, u => { B.Vector3.LerpToRef(D, F[id], doux(u), N.position); N.position.y += Math.sin(u * Math.PI) * 0.075; N.rotation.x = -u * 12.566; ranger(u); }); if (s === serie) fini(); return; }
    if (raison === 'hisse') { Sons.lance(); await anime(620, u => { const w = doux(u); B.Vector3.LerpToRef(D, F[id], w, N.position); N.position.y = D.y + (F[id].y - D.y) * Math.min(1, u * 1.7) + Math.sin(u * Math.PI) * 0.035; N.rotation.y = pivot(id) + u * 6.283; ranger(u); }); Sons.pas('roche'); if (s === serie) fini(); return; }
    for (let q = 1; q < c.length; q++) { const k = c[q], fin = q === c.length - 1, X = N.position.clone(), Y = fin ? F[id] : V(POS[k][0], P.HC[k] + (estSur(k) ? 0 : T[k].length * 0.036), POS[k][1]), sit = k >= NC || c[q - 1] >= NC, tunnel = !sit && raison === 'marche' && !CASES[c[q - 1]].suite.includes(k), roche = k < NC && G.e.roc.includes(k), h = sit ? 0.010 : (roche ? 0.030 : 0.020) + Math.max(0, Y.y - X.y) * 0.5; if (roche) Y.y += 0.022;
      if (tunnel) { const g = GAL.flat(), I = P.GROTTES.flat(), E1 = I[g.indexOf(c[q - 1])], E2 = I[g.indexOf(k)]; Sons.lance(); await anime(300, u => { B.Vector3.LerpToRef(X, V(...E1), doux(u), N.position); N.scaling.setAll(1 - u * 0.92); }); if (s !== serie) return; await attendre(calme ? 60 : 220); await anime(300, u => { B.Vector3.LerpToRef(V(...E2), Y, doux(u), N.position); N.scaling.setAll(0.08 + u * 0.92); if (fin) ranger(u); }); N.scaling.setAll(1); if (s !== serie) return; Sons.pas(CASES[k].type); continue; }
      await anime(lent ? 270 : 230, u => { B.Vector3.LerpToRef(X, Y, doux(u), N.position); N.position.y += Math.sin(u * Math.PI) * h; N.rotation.x = -Math.sin(u * Math.PI * 2) * 0.10; N.rotation.z = Math.sin(u * Math.PI) * (q % 2 ? 0.05 : -0.05); if (fin) ranger(u); }); if (s !== serie) return; Sons.pas(k < NC && glisse(G.e, k) ? 'glace' : k >= NC ? 'sente' : CASES[k].type); }
    fini(); if (raison === 'marche' && a !== MINE) { const der = c[c.length - 1], tun = c.some((k, q) => q && k < NC && c[q - 1] < NC && !CASES[c[q - 1]].suite.includes(k)), autre_ = T[a].filter(i => i !== id), adv = autre_.find(i => clanDe(i) !== clanDe(id)), t = adv !== undefined && !estSur(a) ? 'pousse' : tun ? 'tunnel' : der < NC && CASES[der].type === 'marais' ? 'marais' : der < NC && G.e.ronce.includes(der) ? 'ronces' : !estSur(a) && autre_.length ? 'epaules' : estSur(a) && Math.random() < 0.5 ? 'abri' : Math.random() < 0.28 ? 'marche' : ''; if (t && !glisse(G.e, a)) dire(Blague.dit(t, { n: NOMS[id], v: adv !== undefined ? NOMS[adv] : '' }), id); }
    if (a === MINE) { Sons.mine(); dire(Blague.dit('mine', { n: NOMS[id] }), id); await anime(520, u => { P.lampeH.scaling.setAll(1 + Math.sin(u * Math.PI) * 1.6); N.position.z = F[id].z + u * 0.016; N.scaling.setAll(1 - u * 0.85); }); N.setEnabled(false); } }
  async function piece(E, apres, s) { if (E.pose !== undefined) { if (E.quoi === 'trappe' && E.j !== vueDe()) { dire(`${nomClan(E.j)} cache une trappe quelque part…`); await attendre(calme ? 300 : 900); return; } P.pieces(apres, vueDe()); if (E.quoi === 'galerie') { dire(Blague.dit('galerie_')); Sons.mine(); await attendre(500); return; } const m = P.pieceEn(E.quoi, E.pose); if (!m) return; const y = m.position.y; Sons.lance(); await anime(430, u => { const w = u * u; m.position.y = y + (1 - w) * 0.16; }); m.position.y = y; if (s !== serie) return; dire(Blague.dit({ ronces: 'ronces_', pont: 'echelle' }[E.quoi] || E.quoi)); Sons.construit(E.quoi); if (E.quoi === 'rocher') navigator.vibrate?.(40); return; }
    Sons.construit('retire'); dire(Blague.dit('demonte')); if (E.quoi === 'galerie') { P.pieces(apres, vueDe()); return attendre(300); } const m = P.pieceEn(E.quoi, E.retire); if (!m) return; const y = m.position.y; await anime(380, u => { m.position.y = y + u * u * 0.17; }); m.setEnabled(false); }
  /* le dé tombe devant la caméra, puis file dans son cadre */
  async function montrerDeAR(n, s) {
    const d = P.de, { chemin, chocs, axe, vitesse } = AR.lancerPhysique();
    const face = B.Quaternion.RotationYawPitchRoll(Math.random() * Math.PI,0,0)
      .multiply(B.Quaternion.RotationAxis(B.Axis.X, Math.PI/2)).multiply(P.versMoi(n));
    const fin = chemin.length - 1, duree = fin / 120;
    d.parent = AR.T; d.scaling.setAll(1.35); d.setEnabled(true); Sons.lance();
    await anime(1000 * duree, u => {
      if (!enAR()) return;
      const t = u*fin, i = Math.min(fin-1, Math.floor(t));
      B.Vector3.LerpToRef(chemin[i], chemin[i+1], t-i, d.position);
      if (chocs.length && t >= chocs[0]) { chocs.shift(); Sons.de(.85); }
      const rotation = B.Quaternion.RotationAxis(axe, vitesse*duree*u);
      d.rotationQuaternion = B.Quaternion.Slerp(rotation, face, lisse(.62,1,u));
    });
    if (s === serie && enAR()) { d.rotationQuaternion = face; await attendre(240); }
  }
  async function montrerDe(des, s) { if (enAR()) return montrerDeAR(des[0], s); $('deJ').hidden = true; P.de.scaling.setAll(1); const f = cam.fov / 2, h = toile.clientHeight, m = marges(), paysage = toile.clientWidth > h, z = 0.62, u0 = 2 * z * Math.tan(f) / h, y0 = ((m.bas - m.haut) / 2) * u0 - 0.03, x0 = paysage ? -($('basB').offsetWidth / 2) * u0 : 0, REB = [0, 0.38, 0.66, 0.86, 1], HB = [0.16, 0.055, 0.020, 0.006]; Sons.lance();
    const D = [P.de].map((d, k) => { d.parent = cam; d.setEnabled(true); return { d, x: x0, y: y0, ret: k * 0.09, der: 0, Q: B.Quaternion.RotationYawPitchRoll(0.40, 0.62, (Math.random() - 0.5) * 0.3).multiply(P.versMoi(des[k])), axe: V(Math.random() - 0.5, Math.random() - 0.5, 1).normalize() }; });
    await anime(980, u1 => { for (const o of D) { const u = clamp((u1 - o.ret) / (1 - 0.09), 0, 1); let i = 0; while (i < 3 && u > REB[i + 1]) i++; if (i > o.der) { o.der = i; Sons.de(1.1 - i * 0.2); navigator.vibrate?.(12); } const t = (u - REB[i]) / (REB[i + 1] - REB[i]), y = i ? Math.sin(t * Math.PI) * HB[i] : HB[0] * (1 - t * t), w = 1 - Math.pow(1 - u, 2); o.d.position.set(o.x - 0.11 * (1 - w), o.y + y, z); o.d.rotationQuaternion = B.Quaternion.RotationAxis(o.axe, -Math.pow(1 - u, 1.8) * 15).multiply(o.Q); } }); if (s === serie) await attendre(calme ? 200 : 420); for (const o of D) o.d.setEnabled(false); }
  // quitte ou double : une pièce d'or tourne, face dorée = gagné, face rouge = perdu
  async function montrerPiece(ok, s) { const f = B.MeshBuilder.CreateCylinder('po', { diameter: 0.075, height: 0.008, tessellation: 40, faceUV: [new B.Vector4(0, 0, 0.5, 1), new B.Vector4(0.98, 0, 1, 0.02), new B.Vector4(0.5, 0, 1, 1)] }, scene), t = new B.DynamicTexture('pot', { width: 512, height: 256 }, scene, true), g = t.getContext(); [['#f2c04a', '×2'], ['#a8321f', '0']].forEach(([c, x], i) => { g.fillStyle = c; g.fillRect(i * 256, 0, 256, 256); g.strokeStyle = 'rgba(50,25,5,.55)'; g.lineWidth = 9; g.beginPath(); g.arc(128 + i * 256, 128, 104, 0, 7); g.stroke(); g.fillStyle = i ? '#fbe9c8' : '#3a2005'; g.font = '400 118px "Abril Fatface", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(128 + i * 256, 128); if (!i) g.scale(1, -1); g.fillText(x, 0, 8); g.restore(); }); t.update(); const m = new B.StandardMaterial('pom', scene); m.diffuseTexture = t; m.emissiveColor = new B.Color3(0.12, 0.12, 0.12); m.specularColor = new B.Color3(0.15, 0.15, 0.12); f.material = m; f.parent = enAR() ? AR.T : cam;
    const h = toile.clientHeight, mg = marges(), u0 = 2 * 0.62 * Math.tan(cam.fov / 2) / h, y0 = ((mg.bas - mg.haut) / 2) * u0, x0 = toile.clientWidth > h ? -($('basB').offsetWidth / 2) * u0 : 0; Sons.lance(); await anime(1200, u => { const w = 1 - Math.pow(1 - u, 2.2); { const y = Math.sin(Math.min(1, u * 1.15) * Math.PI) * 0.10; enAR() ? f.position.set(0, 0.30 + y, -0.42 * AR.k) : f.position.set(x0, y0 + y, 0.62); } f.rotation.set((ok ? 1 : -1) * Math.PI / 2 + (1 - w) * 31.416, 0, 0); }); f.rotation.x = (ok ? 1 : -1) * Math.PI / 2; Sons.mine(); await attendre(calme ? 250 : 800); f.dispose(); t.dispose(); m.dispose(); }
  async function avalanche(q, s) { const T = TERRASSES[q], A = POS[T[0]], Z = POS[T[T.length - 1]], g = P.boules.map(() => ({ x: Math.min(A[0], Z[0]) - 0.02 + Math.random() * (Math.abs(A[0] - Z[0]) + 0.04), d: Math.random() * 0.35, v: 0.8 + Math.random() * 0.4 })), z0 = Math.max(A[1], Z[1]) + 0.045; dire(Blague.dit('avalanche')); navigator.vibrate?.([80, 40, 120]); Sons.avalanche(); P.boules.forEach(b => b.setEnabled(true)); const c0 = lireCam();
    await anime(1300, u => { P.boules.forEach((b, i) => { const w = clamp((u - g[i].d) / 0.62, 0, 1) * g[i].v, z = z0 - w * 0.26; b.position.set(g[i].x, hauteur(g[i].x, z) + 0.006 + Math.abs(Math.sin(w * 13 + i)) * 0.012, z); b.scaling.setAll(u > 0.85 ? (1 - u) / 0.15 + 0.01 : 1); }); const k = Math.sin(u * Math.PI) * 0.004; cam.targetScreenOffset.set(-c0.ox + (Math.random() - 0.5) * k, c0.oy + (Math.random() - 0.5) * k); }); cam.targetScreenOffset.set(-c0.ox, c0.oy); P.boules.forEach(b => { b.setEnabled(false); b.scaling.setAll(1); }); }
  async function echanger({ echange: [a,b], aller = [a], retour = [b] }, T) {
    const ka = T.findIndex(x => x.includes(a)), kb = T.findIndex(x => x.includes(b));
    T[ka] = T[ka].filter(i => !aller.includes(i)).concat(retour);
    T[kb] = T[kb].filter(i => !retour.includes(i)).concat(aller);
    const fin = placesDe(T), ids = aller.concat(retour), debut = ids.map(i => P.nains[i].position.clone());
    Sons.lance();
    await anime(780, u => ids.forEach((id, r) => {
      const n = P.nains[id], sens = r < aller.length ? 1 : -1;
      B.Vector3.LerpToRef(debut[r], fin[id], doux(u), n.position);
      n.position.y += Math.sin(u * Math.PI) * (sens > 0 ? .14 : .06);
      n.rotation.y = pivot(id) + sens * u * 6.283;
    }));
    Sons.poum(); dire(Blague.dit('passe'), b);
  }
  async function boule(id, s) { const m = B.MeshBuilder.CreateSphere('neige', { diameter: 0.017, segments: 10 }, scene); m.material = P.mNain; m.parent = P.racine; const Z = P.nains[id].position.add(V(0, 0.03, -0.01)), A = V(Z.x + 0.16, Z.y + 0.02, Z.z - 0.30); Sons.lance(); await anime(520, u => { B.Vector3.LerpToRef(A, Z, u, m.position); m.position.y += Math.sin(u * Math.PI) * 0.09; m.rotation.x = u * 12; }); m.dispose(); Sons.poum(); if (s !== serie) return; await anime(260, u => { P.nains[id].rotation.x = Math.sin(u * Math.PI * 3) * 0.22 * (1 - u); }); }
  async function montrer(k, s) { montree = k; const d = $('montre'); d.innerHTML = htmlCarte(k); d.hidden = false; Sons.carte(); await attendre(calme ? 900 : 1250); if (s === serie) d.hidden = true; }
  /* ---------- déroulé d'un tour ---------- */
  async function tour(suite) { const s = serie; choix = coup = null; garder(G.e); if (G.mode === 'd' && !suite && !G.e.encore) { $('passe').dataset.j = G.e.j; $('passeT').textContent = `${CLANS[G.e.j]}, à vous`; $('passe').hidden = false; $('main').innerHTML = ''; for (const x of ['jouer', 'lancer', 'finir', 'chiffres', 'deJ']) $(x).hidden = true; scores(); P.pieces(G.e, -1); reperes(); return; }
    neuve = !suite && G.e.pioche ? G.e.m[G.e.j].length - 1 : -1; if (!enLigne() && estBot() && !G.e.de) pensee = Blague.attente(niveau()); if (neuve >= 0 && !estBot()) { Sons.carte(); dire(G.e.perimees && G.e.perimees.length ? `${G.e.perimees.map(k => CARTES[k][0]).join(' et ')} ne servait plus. Carte échangée.` : G.e.encore ? Blague.dit('encore') : `« ${CARTES[G.e.pioche][4]} »`); } else if (!enLigne() && estBot() && G.e.encore) dire(`${nomClan(G.e.j)} rejoue !`); rafraichir(); if (enLigne() || !estBot()) return;
    await attendre(calme ? 200 : G.e.m.length > 2 ? 450 : 900); if (s !== serie) return;
    const carte = carteBot(G.e,niveau());
    if (carte && !await montrerCoup(carte,s)) return;
    if (!G.e.de && !await montrerCoup({ type:'de', ...lanceDes() },s)) return;
    const apres = carteBotApres(G.e,niveau());
    if (apres && !await montrerCoup(apres,s)) return;
    if (peutLancer(G.e))
      if (!await montrerCoup({ type:'de', ...lanceDes() },s)) return;
    while (G.e.reste) {
      const [c] = choisirBot(G.e,niveau());
      if (!c) break;
      if (!await montrerCoup(c,s)) return;
      if (gagnant(G.e) >= 0) return finir(gagnant(G.e),s);
    }
    passer(s);
  }
  /* ---------- le conteur relance les nains : joueur qui traîne, gros pépin, arrivée à la mine ---------- */
  let aDire = '', dernier = 0, calmeDepuis = 0, rappels = 0, vuR = []; const rang = {};
  const conteur = groupe => { aDire = groupe; };
  const oublier = () => { aDire = ''; dernier = performance.now(); calmeDepuis = dernier; rappels = 0; vuR = []; };
  addEventListener('pointerdown', () => { calmeDepuis = performance.now(); rappels = 0; }, true);
  setInterval(() => { const t = performance.now(); if (!G || document.hidden || !$('menu').hidden && $('fin').hidden) { calmeDepuis = t; return; }
    const etat = [G.e, choix, coup, occupe]; if (etat.some((x, i) => x !== vuR[i])) { vuR = etat; calmeDepuis = t; rappels = 0; }
    if (!aDire && !occupe && !estBot() && $('passe').hidden && $('menu').hidden && rappels < 2 && t - calmeDepuis > (rappels ? 45000 : 25000)) { aDire = 'traine'; rappels++; calmeDepuis = t; }
    if (!aDire || occupe || $('dit').textContent || !$('passe').hidden) return;
    const L = RELANCES[aDire]; let n; do n = Math.random() * L.length | 0; while (n === rang[aDire]); rang[aDire] = n; dire(L[n], -1, 4500); Sons.relance(aDire + (n + 1)); aDire = ''; dernier = t; }, 500);
  function passer(s = serie) { if (enLigne()) return ligne.demander({ type: 'fin' }); if (s !== serie) return; G.e = finTour(G.e); choix = coup = null; P.placer(G.e, vueDe()); P.ombres(false); tour(); }
  async function agir(c) { if (occupe || !c || estBot() || (c.type === 'de' && !peutLancer(G.e))) return; apercu = false; if (enLigne()) return ligne.demander(c); const s = serie; if (!await montrerCoup(c, s)) return; const v = gagnant(G.e); if (v >= 0) return finir(v, s); choix = coup = null; garder(G.e); const M = possibles(); if (G.e.de && G.e.mu.length && !miens().some(i => M.B[i].length) && !M.A.length) return passer(s); rafraichir(); }
  async function montrerCoup(c, s, resultat) { // joue le coup et montre ses étapes ; rend false si la partie a été quittée
    if (!resultat && c.type === 'bouge') {
      c = trajetValide(G.e, c);
      if (!c) { P.placer(G.e, vueDe()); rafraichir(); return true; }
    }
    const bot = enLigne() ? distant() : estBot(), avant = G.e, R = resultat || jouerCoup(avant, c), j = avant.j; occupe = true; { const g = G.e; G.e = R.e; garder(R.e); G.e = g; } const vu = c.type === 'carte' && !bot && $('main').querySelector(`[data-i="${c.n}"]`); if (vu) vu.classList.add('part'); choix = coup = null; scores(); reperes(); for (const x of ['jouer', 'lancer', 'finir', 'chiffres']) $(x).hidden = true; $('main').classList.add('attente');
    if (c.type !== 'de') dire(''); $('conseil').textContent = !bot ? '' : c.type === 'de' ? `${nomClan(j)} lance le dé.` : c.type === 'carte' ? `${nomClan(j)} joue ${CARTES[c.carte][0]}.` : `${nomClan(j)} avance ${NOMS[c.id]}.`; if (bot && c.type === 'carte') { await montrer(c.carte, s); if (s !== serie) return false; }
    const deE = R.E.find(E => E.des); if (deE) { await montrerDe(deE.des, s); if (s !== serie) return false; if (avant.de) dire(Blague.dit('relance')); else if (deE.de === 1) dire(Blague.dit('de1')); else if (deE.de === 6) dire(Blague.dit('de6', { n: nomClan(j) === 'Toi' ? 'Ton nain' : nomClan(j) })); } if (c.carte === 'pipe') dire(Blague.dit('pipe')); if (c.carte === 'elan') dire(Blague.dit('elan')); if (['deux', 'charge', 'cafe', 'menage'].includes(c.carte)) dire(Blague.dit(c.carte));
    if (c.type !== 'de') P.ombres(true); const fuite = R.E.some(E => ['glace', 'chute', 'trappe', 'avalanche', 'pousse'].includes(E.raison) || E.avalanche !== undefined); if (!touche && c.type !== 'de' && (bot || fuite || c.type === 'bouge') && c.a >= 0 && !(c.carte === 'trappe' && bot)) { const v = vueEntiere(), k = POS[c.a], z = fuite ? 0.90 : 0.72; voler({ ...v, r: v.r * z, T: B.Vector3.Lerp(v.T, V(k[0], k[2], k[1]), fuite ? 0.2 : 0.55), ox: v.ox * z, oy: v.oy * z }, 420); await attendre(calme ? 80 : 240); if (s !== serie) return false; }
    const T = avant.t.map(x => x.slice()); for (const E of R.E) { if (E.de !== undefined || E.choisi !== undefined || E.garde !== undefined || E.piege !== undefined) { if (E.garde !== undefined) { Sons.mine(); dire(Blague.dit('garde'), E.garde); } continue; } if (E.casque !== undefined) { Sons.construit('rocher'); navigator.vibrate?.(40); dire(Blague.dit('casque', { n: NOMS[E.casque] }), E.casque); const N = P.nains[E.casque]; await anime(420, u => { N.rotation.z = Math.sin(u * 18) * 0.28 * (1 - u); }); await attendre(calme ? 200 : 700); if (s !== serie) return false; continue; }
      if (E.dodo !== undefined) { dire(Blague.dit('sieste'), E.dodo); const N = P.nains[E.dodo]; Sons.poum(); await anime(500, u => { N.rotation.x = -1.45 * doux(u); }); continue; }
      if (E.vol !== undefined) { Sons.carte(); const moi = !bot && G.mode !== 'd'; if (bot && E.victime !== vueDe()) { dire(`${nomClan(j)} vole une carte à ${nomClan(E.victime)}.`); continue; } if (bot || moi || G.mode === 'd') { await montrer(E.vol, s); if (s !== serie) return false; } dire(bot ? `${nomClan(j)} te vole ${CARTES[E.vol][0]} !` : `Tu voles ${CARTES[E.vol][0]} !`); continue; }
      if (E.double !== undefined) { await montrerPiece(E.double, s); if (s !== serie) return false; dire(E.double ? `Doublé ! ${E.total} cases !` : Blague.dit('perdu')); continue; }
      if (E.nettoie !== undefined) { const m = P.pieceEn('ronces', E.nettoie); if (m) await anime(260, u => m.scaling.setAll(1 - u * 0.95)); if (s !== serie) return false; continue; } if (E.boule !== undefined) { await boule(E.boule, s); if (s === serie) dire(Blague.dit('neige', { n: NOMS[E.boule] }), E.boule); } else if (E.avalanche !== undefined) avalanche(E.avalanche, s).then(() => 0); else if (E.echange) await echanger(E, T); else if (E.id === undefined) await piece(E, R.e, s); else {  if (E.hisse) dire(Blague.dit('hisse'), E.id); await mouvoir(T, E, s, false); } if (s !== serie) return false; }
    G.e = R.e; P.placer(G.e, vueDe()); if (!touche && c.type !== 'de') voler(vueEntiere(), 380); await attendre(calme ? 60 : c.type === 'de' ? 60 : bot ? 400 : 180); if (s !== serie) return false; P.ombres(false); occupe = false;
    // le conteur : toujours à la mine, et une fois sur deux après un pépin (pas deux en moins de 40 s)
    if (R.E.some(E => E.id !== undefined && E.c && E.c[E.c.length - 1] === MINE)) conteur('mine'); else if ((fuite || R.E.some(E => E.boule !== undefined)) && performance.now() - dernier > 40000 && Math.random() < 0.5) conteur('evenement');
    $('deJ').hidden = !G.e.de; if (G.e.de) $('deJ').innerHTML = desHtml(G.e); return true; }
  const finale = creerFinale({ P, B, V, scene, voler, dire, vif: () => !!G && $('menu').hidden, raler: id => raler(id) });
  let rale = false; // partie perdue : le nain râle une seule fois, à l'écroulement, ou à l'écran de fin si la scène a été passée
  const raler = id => { if (rale) return; rale = true; if (id !== undefined) dire(RALE, id, 2900); Sons.relance('perdu'); };
  async function finir(v, s) { garder(null); scores(); $('main').classList.add('attente'); const moi = enLigne() ? v === ligne.moi() : G.mode === 'd' || v === 0, plusieurs = G.e.m.length > 2, e = plusieurs ? 0 : NB - arrivees(G.e, autre(v)); Sons.fin(moi); rale = moi; if (!moi) aDire = ''; occupe = true; await attendre(900); if (s !== serie) return;
    if (!calme && $('menu').hidden) { const c = moi ? v : enLigne() ? ligne.moi() : 0; await finale([0, 1, 2].map(i => c * NB + i), moi); if (s !== serie) return; P.placer(G.e, vueDe()); P.ombres(false); touche = false; } occupe = false;
    raler(); ecranMenu('fin'); if (enLigne()) {
      $('finT').textContent = moi ? 'Victoire !' : 'Le clan ' + COULEURS[v] + ' gagne !';
      $('finP').textContent = COULEURS.map((c,i) => i < G.e.m.length ? c + ' ' + arrivees(G.e,i) + '/3' : '').filter(Boolean).join(' · ');
      return;
    } $('finT').textContent = G.mode === 'd' ? `${CLANS[v]} gagnent` : v ? hasard([`${nomClan(v)} gagne, et le fait savoir`, `${nomClan(v)} garde la mine`]) : hasard(['La mine est à toi', 'Barbe au vent, victoire !', 'Le dîner est pour toi']); $('finP').textContent = plusieurs ? G.e.m.map((_, i) => nomClan(i) + ' ' + arrivees(G.e, i) + '/3').join(' · ') : e === 1 ? hasard(['À un nain près. Il s\'était arrêté pour manger.', 'Il ne manquait qu\'un nain. On l\'entend encore râler dehors.']) : e === NB ? hasard(['Pas un nain adverse n\'a trouvé l\'entrée. Elle est pourtant éclairée.', 'Trois nains dehors. Ils disent qu\'ils aiment le grand air.']) : moi ? hasard(['Deux nains adverses cherchent encore la porte.', 'Deux adversaires dehors, et il commence à neiger.']) : hasard(['Deux de tes nains sont restés dehors. Ils ont fait un feu et t\'en veulent un peu.', 'Tes nains réclament une revanche. Et une soupe.']); }
  /* ---------- menus ---------- */
  function ecranMenu(q) { for (const x of ['accueil', 'pauseE', 'fin', 'regles', 'salon']) $(x).hidden = x !== q; $('menu').hidden = !q; $('arP').classList.toggle('non', !!G && G.mode === 'd'); $('jeu').hidden = q === 'accueil' || !G; $('biblio').hidden = !(q === 'accueil' || q === 'pauseE');$('cred').hidden = !(q === 'accueil' || q === 'pauseE'); $('menu').scrollTop = 0; if (q === 'accueil') $('reprendre').hidden = !lire(); if (!touche && !occupe) recadrer(); }
  const debutPartie = mode => { const n = mode === 'd' ? 2 : mode.length + 1; return nouvellePartie(Math.random() * n | 0, n); };
  function lancer(mode, reprise) { oublier(); $('rejouer').hidden = mode === 'ligne'; serie++; anims.clear(); occupe = false; touche = false; G = reprise || { mode, e: debutPartie(mode) }; $('montre').hidden = $('passe').hidden = true; dire(reprise || mode === 'd' ? '' : G.e.j ? `${nomClan(G.e.j)} commence. Il paraît que c'est l'usage.`.replace(/'/g, '’') : 'Tu commences. Honneur au plus barbu.'); P.de.setEnabled(false); P.boules.forEach(b => b.setEnabled(false)); $('passe').hidden = true; P.placer(G.e, mode === 'd' ? -1 : vueDe()); P.ombres(false); ecranMenu(null); $('jeu').hidden = false; Sons.taire(); if (G.e.t[ID.camp].length === G.e.m.length * NB && !G.e.de) Sons.intro(); tour(!!reprise && mode !== 'd'); requestAnimationFrame(() => recadrer(reprise ? 0 : 900)); }
  $('main').onclick = e => { const b = e.target.closest('button'); if (b) choisir({ type: 'carte', n: +b.dataset.i }); }; $('jouer').onclick = () => agir(coup); $('lancer').onclick = () => agir({ type: 'de', ...lanceDes() }); $('chiffres').onclick = e => { const b = e.target.closest('button'); if (b) agir(options().find(c => c.v === +b.dataset.v)); }; $('finir').onclick = () => { if (!occupe && !estBot()) { Sons.clic(); passer(); } }; $('entier').onclick = () => recadrer(450);
  /* solo : le nombre de joueurs, gardé d'une fois sur l'autre, choisit les bots proposés */
  const CLE_NB = 'echelle-joueurs', lireNombre = () => { try { return clamp(+localStorage.getItem(CLE_NB) || 2, 2, 4); } catch (_) { return 2; } };
  const choisirNombre = n => { try { localStorage.setItem(CLE_NB, n); } catch (_) {} $('nb' + n).checked = true; };
  document.querySelectorAll('[name=nombre]').forEach(r => r.onchange = () => { Sons.clic(); choisirNombre(+r.value); }); choisirNombre(lireNombre());
  document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { Sons.clic(); lancer(b.dataset.m); }); $('reprendre').onclick = () => { const g = lire(); if (g) lancer(g.mode, g); };
  $('passeOk').onclick = () => { $('passe').hidden = true; P.pieces(G.e, G.e.j); P.ombres(false); neuve = G.e.pioche && !G.e.joue && !G.e.de ? G.e.m[G.e.j].length - 1 : -1; rafraichir(); };
  $('listeC').innerHTML = Object.entries(CARTES).map(([k,c]) => `<li><b>${c[0]}</b> ×${exemplaires(k)}${APRES_DE.includes(k) ? ', carte dé' : ''}. ${c[1]} <i>« ${c[4]} »</i></li>`).join('');
  let retour = 'accueil'; $('bPause').onclick = () => { retour = 'pauseE'; ecranMenu('pauseE'); }; $('continuer').onclick = () => { ecranMenu(null); }; $('quitter').onclick = () => { if (enLigne()) ligne.quitter(); Sons.taire(); oublier(); serie++; anims.clear(); occupe = false; G = null; $('montre').hidden = $('passe').hidden = true; vitrine(); ecranMenu('accueil'); };
  document.querySelectorAll('.versRegles').forEach(b => b.onclick = () => { retour = b.dataset.de; ecranMenu('regles'); }); $('regOk').onclick = () => ecranMenu(retour); $('rejouer').onclick = () => lancer(G.mode); $('finM').onclick = $('quitter').onclick;
  const majSon = () => document.querySelectorAll('.son').forEach(b => { b.textContent = Sons.actif ? 'Couper le son' : 'Remettre le son'; }); document.querySelectorAll('.son').forEach(b => b.onclick = () => { Sons.bascule(); majSon(); }); majSon();
  /* au menu, le plateau montre une partie en cours */
  function vitrine() { const e = nouvellePartie(0), met = (n, ...x) => { e.t[ID[n]] = x; }; e.t = e.t.map(() => []); met('m2', 2); met('u2', 0); met('b4', 1); met('k', 3); met('r5', 5); met('a4', 4); e.glace = ['a6', 'b2', 'b8', 'q4', 'q8', 'r2', 'r7'].map(n => ID[n]); e.roc = [ID.l6]; e.ech = [6, 11]; P.de.setEnabled(false); P.placer(e); P.ombres(false); }
  addEventListener('resize', () => { moteur.resize(); if (!touche && !occupe) recadrer(); }); vitrine(); ecranMenu('accueil');
  const ligne = partieEnLigne({
    ouvrir: () => ecranMenu('salon'), retour: () => ecranMenu('accueil'),
    actualiser() { if (enLigne() && !occupe && gagnant(G.e) < 0) rafraichir(); },
    fin() { $('quitter').click(); $('erreur').textContent = 'Un joueur a quitté la partie.'; },
    async jouer(e, r) {
      const debut = !enLigne();
      if (debut) { lancer('ligne', { mode: 'ligne', e }); ligne.salon(); }
      const s = serie;
      if (r?.coup) {
        if (!await montrerCoup(r.coup, s, r)) return;
        choix = coup = null; apercu = false; neuve = -1;
        rafraichir();
      } else if (!debut) {
        G.e = e; P.placer(e, vueDe()); P.ombres(false); tour();
      }
      if (gagnant(e) >= 0) return finir(gagnant(e), s);
      if (ligne.libre() && e.de && e.mu.length && !miens().some(i => possibles().B[i].length) && !possibles().A.length) passer();
    }
  });
  ligne.reprendre();
  AR = ModeAR({ lireNombre, choisirNombre, vueDe, scene, P, moteur, cam, lire, lancer, candidats, prenables, prendre, survoler, agir, choisir, nom: nomClan, bot: estBot, get G() { return G; }, get occupe() { return occupe; }, get choix() { return choix; }, get coup() { return coup; }, get apercu() { return apercu; }, get qui() { return qui; }, get carte() { return montree; },
    entre() { $('menu').hidden = !!G; for (const x of ['accueil', 'pauseE', 'fin', 'regles', 'salon']) $(x).hidden = G ? true : x !== 'accueil'; if (!G) vitrine(); }, sort() { apercu = false; P.de.setEnabled(false); P.de.parent = null; $('dit').style.cssText = ''; if (G && $('menu').hidden) ecranMenu('pauseE'); else if (!G) ecranMenu('accueil'); if (G) P.placer(G.e, vueDe()); P.ombres(false); moteur.resize(); recadrer(); } });
  (async () => { let ok = false; try { ok = !!navigator.xr && !(/Android|iPhone/.test(navigator.userAgent) && /Mobile/.test(navigator.userAgent) && !/Oculus|Quest|Pico/i.test(navigator.userAgent)) && await navigator.xr.isSessionSupported('immersive-ar'); } catch (_) {} $('ar').hidden = $('arP').hidden = !ok; $('ar').onclick = $('arP').onclick = () => { Sons.clic(); if (G && G.mode === 'd') return; AR.entrer(); }; if (ok) $('mots').textContent = 'Pose le plateau sur ta table, puis choisis ton adversaire.'; })();
  /* appareil lent : on allège la définition, puis les ombres */
  let lent = 0, cran = 0; setInterval(() => { if (document.hidden || cran > 1 || enAR()) return; lent = moteur.getFps() < 32 ? lent + 1 : 0; if (lent >= 4) { lent = 0; if (!cran++) P.sg.filteringQuality = B.ShadowGenerator.QUALITY_LOW; else moteur.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5)); } }, 1000);
  moteur.runRenderLoop(() => scene.render()); scene.executeWhenReady(() => { P.ombres(false); $('attente').hidden = true; document.body.dataset.pret = 1; });
  if (location.protocol === 'https:' && !window.claude) fetch('version.json?' + Date.now(), { cache: 'no-store' }).then(q => q.json()).then(q => { if (+q.v > VERSION) { $('maj').hidden = false; $('maj').onclick = () => location.replace('?v=' + q.v); } }).catch(() => {});
  window.claude?.hot?.snapshot?.(() => G && gagnant(G.e) < 0 ? { g: 1 } : {}); const suite = d => { if (d?.g) { const g = lire(); if (g) lancer(g.mode, g); } }; if (window.claude?.hot?.ready) window.claude.hot.ready(suite); else suite(window.claude?.hot?.data);
  window.ESSAI = { AR, candidats, P, scene, cam, poser, V, moteur, vueEntiere, lireCam, options, possibles, pointDe, ecran, agir, get choix() { return choix; }, get coup() { return coup; }, get G() { return G; }, get occupe() { return occupe; } };
}
