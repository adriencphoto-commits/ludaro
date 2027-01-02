/* ============================================================
   retours.js — Ce que le joueur entend et sent

   Le son (WebAudio, calculé, sauf les réactions de la salle, celles des
   Fléchettes, chargées au premier geste ; sans elles le jeu continue) et les
   vibrations : celles de la manette qui lance en casque, celles du
   téléphone sur Android (iOS n'offre pas l'API au navigateur).

   Le jeu annonce ce qui arrive (un choc, une chute, un carton…), ce
   fichier décide de ce qu'on entend et de ce qu'on sent.

   Dépend de : CONFIG (config.js).
   ============================================================ */
const Retours = (() => {
  let sonActif = true;
  let ac = null;
  let sortie = null;
  let manettes = () => [];   // fourni par le jeu : les manettes à faire vibrer

  /* Le niveau 1 démarre sans clic : le contexte peut naître suspendu, on le
     relance au premier geste. Un compresseur en sortie évite la saturation
     quand une pyramide entière s'écroule. */
  function audio() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      sortie = ac.createDynamicsCompressor();
      sortie.threshold.value = -14;
      sortie.ratio.value = 6;
      sortie.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    chargerSalle();
    return ac;
  }

  const salle = {};
  let salleDemandee = false;
  function chargerSalle() {
    if (salleDemandee) return;
    salleDemandee = true;
    for (const n of ['bravo', 'explose', 'oh']) {
      fetch('../flechettes/sons/salle-' + n + '.mp3').then(r => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then(b => ac.decodeAudioData(b)).then(b => { salle[n] = b; }).catch(() => {});
    }
  }
  let derniereSalle = null;
  ['pointerdown', 'touchend', 'keydown'].forEach(t =>
    window.addEventListener(t, () => {
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    }, { passive: true }));

  function bip(freq, dur, type, vol, quand) {
    if (!sonActif) return;
    const a = audio();
    const t = a.currentTime + (quand || 0);
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(sortie);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /* Souffle bref filtré : le grain de tous les chocs */
  function souffle(freq, q, dur, vol) {
    const a = audio();
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = a.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(sortie);
    src.start();
  }

  function vibrer(intensite, ms, motifMobile) {
    if (!CONFIG.VIBRATIONS) return;
    const mcs = manettes();
    if (mcs.length) {
      mcs.forEach(mc => { try { mc.pulse && mc.pulse(Math.min(1, intensite), ms); } catch (e) {} });
      return;
    }
    if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
      try { navigator.vibrate(motifMobile || ms); } catch (e) {}
    }
  }

  /* Tôle creuse : quelques partiels volontairement désaccordés entre eux
     (c'est ce qui fait « métal » et pas « note »), d'autant plus nombreux et
     brillants que le choc est fort. `ton` distingue chaque canette, une
     lestée sonne grave et mat. */
  const PARTIELS = [1, 1.47, 2.09, 2.83, 3.61];
  let dernierMetal = 0;
  function metal(force, ton, lestee) {
    const maintenant = performance.now();
    if (!sonActif || maintenant - dernierMetal < 30) return;
    dernierMetal = maintenant;
    const f = Math.min(1, force);
    const base = (lestee ? 330 : 760) * ton;
    const n = 2 + Math.round(f * (PARTIELS.length - 2));
    for (let i = 0; i < n; i++) {
      bip(base * PARTIELS[i], (lestee ? 0.07 : 0.17) / (1 + i * 0.45), 'sine', (0.03 + 0.11 * f) / (1 + i * 0.5));
    }
    souffle(lestee ? 900 : 2600, 1.2, 0.03, 0.05 + 0.2 * f);
  }

  let dernierBois = 0;
  function bois(force) {
    const maintenant = performance.now();
    if (!sonActif || maintenant - dernierBois < 60) return;
    dernierBois = maintenant;
    const f = Math.min(1, force);
    souffle(260 + Math.random() * 120, 1.6, 0.09, 0.12 + 0.4 * f);
  }

  return {
    get sonActif() { return sonActif; },
    setSon(on) { sonActif = !!on; },
    reveiller: audio,
    setManettes(f) { manettes = f; },
    metal, bois,

    /* La salle : 'bravo', 'explose' ou 'oh' */
    public(n, vol) {
      if (!sonActif || !salle[n]) return;
      const a = audio(), src = a.createBufferSource(), g = a.createGain();
      if (derniereSalle) try { derniereSalle.stop(a.currentTime + 0.1); } catch (e) {}
      src.buffer = salle[n];
      g.gain.value = (vol || 0.6) * 0.8;
      src.connect(g); g.connect(sortie); src.start();
      derniereSalle = src;
    },
    /* Verre : un tintement au choc, des éclats quand il casse */
    tinte(force, ton) {
      if (!sonActif) return;
      const f = Math.min(1, force);
      [2100, 3350, 4700].forEach((h, i) => bip(h * ton, 0.14 / (1 + i * 0.5), 'sine', (0.02 + 0.06 * f) / (1 + i)));
    },
    verre() {
      if (!sonActif) return;
      vibrer(0.5, 50, 25);
      souffle(5200, 0.7, 0.16, 0.5);
      for (let i = 0; i < 9; i++) bip(2200 + Math.random() * 4200, 0.07 + Math.random() * 0.16, 'sine', 0.05, Math.random() * 0.22);
    },
    /* Pétard : claquement sec, coup sourd, crépitement */
    explosion() {
      vibrer(1, 180, [70, 30, 110]);
      if (!sonActif) return;
      souffle(1500, 0.5, 0.09, 1.1);
      souffle(190, 0.7, 0.42, 1.5);
      const a = audio(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.28);
      g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(g); g.connect(sortie); o.start(t); o.stop(t + 0.36);
      for (let i = 0; i < 7; i++) bip(900 + Math.random() * 2600, 0.03, 'square', 0.02, 0.1 + Math.random() * 0.4);
    },
    /* Le début du ralenti : un souffle grave qui descend */
    souffleCoupe() {
      if (!sonActif) return;
      const a = audio(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
      o.type = 'triangle'; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.7);
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(g); g.connect(sortie); o.start(t); o.stop(t + 1);
    },

    saisie() { vibrer(0.25, 25); bip(660, 0.06, 'sine', 0.08); },
    repose() { bip(330, 0.08, 'sine', 0.05); },
    lancer(puissance) {
      vibrer(0.2 + 0.4 * Math.min(1, puissance), 35, 12);
      bip(220, 0.1, 'triangle', 0.08);
      bip(330, 0.12, 'triangle', 0.06, 0.04);
    },
    /* La balle touche sa première canette : le choc remonte dans la main */
    touche(force) { vibrer(0.35 + 0.6 * Math.min(1, force), 60, 30); },
    /* Une canette à terre : une note douce, qui monte dans la gamme à chaque
       canette du même carton. */
    chute(rang) {
      const gamme = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
      bip(587 * Math.pow(2, gamme[Math.min(rang, gamme.length) - 1] / 12), 0.16, 'triangle', 0.09);
    },
    doree() { [1047, 1319, 1568].forEach((f, i) => bip(f, 0.2, 'triangle', 0.1, i * 0.07)); },
    carton() {
      vibrer(0.7, 90, [30, 30, 50]);
      [784, 988, 1175].forEach((f, i) => bip(f, 0.16, 'triangle', 0.1, i * 0.05));
    },
    nouvellePile() { bip(294, 0.07, 'triangle', 0.05); },
    seconde() { bip(880, 0.07, 'sine', 0.09); },
    gong() { vibrer(0.6, 160, [80, 40, 80]); [196, 294, 415].forEach(f => bip(f, 0.9, 'sine', 0.1)); },
    victoire() { [523, 659, 784, 1047].forEach((f, i) => bip(f, 0.22, 'triangle', 0.14, i * 0.12)); },
    defaite() {
      vibrer(0.5, 120, [60, 40, 60]);
      [392, 330, 262].forEach((f, i) => bip(f, 0.3, 'sawtooth', 0.08, i * 0.18));
    },
  };
})();
