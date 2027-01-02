/* ============================================================
   retours.js — Ce que le joueur entend et sent

   Le son (WebAudio, 100 % procédural comme Dominos et le
   chamboule-tout : aucun fichier à charger) et les vibrations : celles
   des manettes en casque, celles du téléphone sur Android (iOS n'offre
   pas l'API de vibration au navigateur).

   Le jeu annonce ce qui arrive à la bille (un choc, un saut, une chute…)
   et donne à chaque frame sa vitesse pour le roulement ; ce fichier
   décide de ce qu'on entend et de ce qu'on sent.

   Dépend de : CONFIG (config.js).
   ============================================================ */
const Retours = (() => {
  let sonActif = true;
  let ac = null;
  let dernierImpact = 0;
  let manettes = () => [];   // fourni par le jeu : les manettes à faire vibrer

  /* Le contexte audio naît au premier son. Le niveau 1 démarre sans clic :
     il peut naître suspendu, on le relance au premier geste (voir plus bas). */
  function audio() {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  }
  ["pointerdown", "touchend", "keydown"].forEach(t =>
    window.addEventListener(t, () => { if (ac && ac.state === "suspended") ac.resume().catch(() => {}); },
      { passive: true }));

  function bip(freq, dur, type, vol, quand) {
    if (!sonActif) return;
    const a = audio();
    const t = a.currentTime + (quand || 0);
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || "sine";
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /* ---------- Vibrations ----------
     En casque : les manettes qui tiennent le plateau (sinon toutes).
     Sur téléphone : navigator.vibrate, qui n'agit qu'après un premier
     geste sur la page (règle des navigateurs) et n'existe pas sur iOS. */
  function vibrer(intensite, ms, motifMobile) {
    if (!CONFIG.VIBRATIONS) return;
    const mcs = manettes();
    if (mcs.length) {
      mcs.forEach(mc => { try { mc.pulse && mc.pulse(Math.min(1, intensite), ms); } catch {} });
      return;
    }
    if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
      try { navigator.vibrate(motifMobile || ms); } catch {}
    }
  }

  /* Le toc de la bille contre le bois : souffle bref filtré passe-bande,
     volume selon la vitesse d'impact (m/s). La manette (ou le téléphone)
     le transmet aux mains, d'autant plus fort que le choc l'est. */
  function impact(force) {
    if (force < 0.05) return;                     // frôlement le long d'un mur : silence
    const maintenant = performance.now();
    if (maintenant - dernierImpact < 70) return;  // anti-mitraille dans les couloirs
    dernierImpact = maintenant;
    vibrer(0.12 + Math.min(force, 0.8) * 0.75, 18 + Math.min(force, 0.8) * 25,
      Math.round(8 + Math.min(force, 0.8) * 30));
    if (!sonActif) return;
    const a = audio();
    const dur = 0.045;
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1800 + Math.random() * 900;
    f.Q.value = 5;
    const g = a.createGain();
    g.gain.value = Math.min(0.28, 0.05 + force * 0.45);
    src.connect(f);
    f.connect(g);
    g.connect(a.destination);
    src.start();
  }

  function tremplin() {
    vibrer(0.5, 40, 20);
    bip(240, 0.09, "sine", 0.14); bip(480, 0.14, "sine", 0.10, 0.05);
  }
  function boost() {
    vibrer(0.3, 50, [10, 30, 10]);
    bip(660, 0.08, "triangle", 0.10); bip(990, 0.10, "triangle", 0.08, 0.05);
  }
  /* Bascule dans un trou piège : la secousse la plus franche du jeu. */
  function chute() {
    vibrer(0.9, 150, [60, 40, 120]);
    bip(520, 0.07, "sine", 0.10); bip(260, 0.16, "sine", 0.08, 0.06);
  }
  /* Bascule dans le trou d'arrivée : trois petites impulsions qui suivent
     les notes montantes. */
  function victoire() {
    if (manettes().length) [0, 110, 220].forEach(ms => setTimeout(() => vibrer(0.55, 45), ms));
    else vibrer(0, 0, [30, 50, 30, 50, 80]);
    [659, 830, 988, 1319].forEach((f, i) => bip(f, 0.22, "triangle", 0.14, i * 0.11));
  }
  function defaite() {
    [392, 330, 262].forEach((f, i) => bip(f, 0.28, "sawtooth", 0.07, i * 0.17));
  }

  /* ---------- Roulement ----------
     Le grondement continu d'une bille d'acier qui roule sur le bois : un
     bruit grave (bruit brun, en boucle) passé dans un filtre dont la
     fréquence monte avec la vitesse, et dont le volume la suit. Un léger
     battement au rythme des tours de la bille lui donne son grain. Tout
     passe par setTargetAtTime : la vitesse change à chaque frame, le son
     glisse sans craquer. */
  let roul = null;
  function creerRoulement(a) {
    const n = Math.floor(a.sampleRate * 2), m = Math.floor(a.sampleRate * 0.1);
    const brut = new Float32Array(n + m);
    let b = 0;
    for (let i = 0; i < brut.length; i++) {
      b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02;   // bruit brun : du blanc intégré
      brut[i] = b * 3.5;
    }
    // Fondu enchaîné entre la fin et le début : la boucle ne claque pas
    const buf = a.createBuffer(1, n, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      d[i] = i < m ? brut[i] * (i / m) + brut[n + i] * (1 - i / m) : brut[i];
    }
    const src = a.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filtre = a.createBiquadFilter();
    filtre.type = "bandpass";
    filtre.Q.value = 0.9;
    filtre.frequency.value = 250;
    const gain = a.createGain();
    gain.gain.value = 0;
    // Battement : un oscillateur lent module le volume autour de sa valeur
    const lfo = a.createOscillator();
    lfo.frequency.value = 4;
    const lfoGain = a.createGain();
    lfoGain.gain.value = 0;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filtre);
    filtre.connect(gain);
    gain.connect(a.destination);
    src.start();
    lfo.start();
    return { filtre, gain, lfo, lfoGain };
  }
  /* À chaque frame : vitesse de la bille (m/s) et si elle roule vraiment
     (posée sur le plateau, partie en cours). */
  function roulement(vitesse, roule) {
    if (!ac || ac.state !== "running") return;   // jamais de contexte créé pour ça seul
    if (!roul) roul = creerRoulement(ac);
    const t = ac.currentTime;
    const v = roule && sonActif ? vitesse : 0;
    const cible = v > 0.004 ? CONFIG.ROULEMENT_VOLUME * Math.pow(Math.min(1, v / 0.5), 0.7) : 0;
    roul.gain.gain.setTargetAtTime(cible, t, 0.04);
    roul.lfoGain.gain.setTargetAtTime(cible * 0.25, t, 0.04);
    roul.filtre.frequency.setTargetAtTime(220 + Math.min(v, 1) * 900, t, 0.05);
    // un tour de bille = 2πR : 8 mm de rayon à 0,2 m/s font 4 tours par seconde
    roul.lfo.frequency.setTargetAtTime(Math.min(40, Math.max(1, v / (2 * Math.PI * CONFIG.BALL_R))), t, 0.05);
  }

  return {
    get sonActif() { return sonActif; },
    setSon(on) { sonActif = !!on; if (!sonActif) roulement(0, false); },
    reveiller: audio,
    setManettes(f) { manettes = f; },
    impact, tremplin, boost, chute, victoire, defaite, roulement,
  };
})();
