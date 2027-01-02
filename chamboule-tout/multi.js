/* ============================================================
   multi.js — À PLUSIEURS : même écran, ou en direct de deux à quatre

   Même écran : chacun passe à son tour sur les mêmes piles.
   En direct : tout le monde joue en même temps, chacun sur son appareil,
   sur les mêmes piles. Deux moteurs physiques ne donnent jamais la même
   chute, donc chaque appareil joue sa partie et n'envoie que son score.

   Une partie, c'est une épreuve : « foire » (60 secondes) ou « stands »
   (trois stands tirés au sort, un par allée). Rien n'y compte pour les
   médailles, les peluches ni les records.

   Le salon (invitation, entrées, voix, reprise) vient de shared/reseau.js.
   Dépend de game.js, chargé après : ne rien y lire avant Multi.brancher().
   ============================================================ */
const Multi = (() => {
  const $ = i => document.getElementById(i);
  const LIGNE_OK = !!window.RTCPeerConnection && window.origin !== 'null';
  const CASQUE = /OculusBrowser|Quest|PicoBrowser/i.test(navigator.userAgent);
  const NB_STANDS = 3;
  const net = new Net('ludaro-chamboule-v1-', 'chamboule-partie');

  let m = null;             // la partie en cours, ou la dernière tant qu'on regarde le classement
  let epreuve = 'foire', nb = 2;
  let enAttente = false;    // « prêt », on attend les autres
  let ancien = null;        // partie perdue par un rechargement de la page : son score, à redire aux autres
  let aPreparer = false;    // « prêt » dès que le stand est posé dans la pièce
  let invite = false, partage = false, compte = null, envoi = { cle: '', t: 0 };

  /* Un hasard qui donne la même suite partout à partir de la même graine */
  function hasardDe(g) {
    return () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const graineNeuve = () => Math.floor(Math.random() * 2147483647);
  function tirerStands(graine) {
    const h = hasardDe(graine);
    return Array.from({ length: NB_STANDS }, (_, a) => Math.min(NIVEAUX.length - 1, a * PAR_ALLEE + Math.floor(h() * PAR_ALLEE)));
  }

  /* ---------- Les joueurs ---------- */
  const moi = () => (m.direct ? m.L.indexOf(net.moi) : m.tour);
  const nom = j => (m.direct ? (m.L[j] === net.moi ? Id.moi.nom || (LANGUE==="en"?"You":LANGUE==="es"?"Tú":LANGUE==="eo"?"Vi":'Toi') : m.noms[j]) : (LANGUE==="en"?"Player ":LANGUE==="es"?"Jugador ":LANGUE==="eo"?"Ludanto ":'Joueur ') + (j + 1));
  const couleur = j => (m.direct ? m.couleurs[j] : Id.COUL[[0, 4, 3, 2][j]][1]);
  const present = j => !m.direct || m.L[j] === net.moi || !!(net.place(m.L[j]) && net.place(m.L[j]).la);
  const attendus = () => m.L.map((_, j) => j).filter(j => !m.fini[j] && present(j));
  const classement = () => m.L.map((_, j) => j).sort((a, b) => m.scores[b] - m.scores[a]);
  const place = j => 1 + m.scores.filter(s => s > m.scores[j]).length;   // à égalité, même place
  const score = j => (enJeu() && j === moi() ? etat.score : m.scores[j]);
  const enJeu = () => !!m && !m.clos && !m.fini[moi()] && etat.phase !== 'tour';
  const retard = () => net.retardataires().map(p => net.nomDe(p.s)).join(', ');

  /* ---------- Déroulé ---------- */
  function neuve(o) {
    clearTimeout(compte);
    enAttente = false;
    m = Object.assign({ tour: 0, rang: 0, manche: 0, clos: false }, o);
    m.scores = m.L.map(() => 0);
    m.fini = m.L.map(() => false);
    m.stands = m.epreuve === 'stands' ? tirerStands(m.graine) : null;
  }
  function installerEpreuve() {
    etat.score = m.scores[moi()];
    if (m.epreuve === 'foire') {
      monterFoire(m.graine);
    } else {
      const i = m.stands[m.manche];
      etat.foire = null;
      etat.defi = Object.assign({ allee: alleeDe(i) }, NIVEAUX[i]);
      installer(etat.defi);
    }
  }
  const sousTitre = () => (m.epreuve === 'foire' ? (LANGUE==="en"?"Sixty seconds, unlimited balls.":LANGUE==="es"?"Sesenta segundos, bolas sin límite.":LANGUE==="eo"?"Sesdek sekundoj, senlimaj pilkoj.":'Soixante secondes, balles à volonté.')
    : (LANGUE==="en"?"Stall ":LANGUE==="es"?"Caseta ":LANGUE==="eo"?"Budo ":'Stand ') + (m.manche + 1) + (LANGUE==="en"?" of ":LANGUE==="es"?" de ":LANGUE==="eo"?" el ":' sur ') + NB_STANDS + '. ' + etat.defi.info);

  /* --- même écran : une page entre deux joueurs, le stand est déjà monté derrière --- */
  function jouerDuo() {
    neuve({ direct: false, epreuve, graine: graineNeuve(), L: Array.from({ length: nb }, (_, j) => j) });
    passer();
  }
  function passer() {
    const avant = m.rang || m.manche ? m.tour : -1;
    m.tour = (m.rang + m.manche) % m.L.length;   // on ne commence pas toujours par le même
    m.change = avant >= 0 && avant !== m.tour;
    installerEpreuve();
    etat.phase = 'tour';
    afficherBalleMain(false);
    majHUD();
    montrerTour();
  }
  function montrerTour() {
    const t = nom(m.tour) + (LANGUE==="en"?", your turn":LANGUE==="es"?", te toca":LANGUE==="eo"?", via vico":', à toi'), x = (m.change ? (etat.enXR ? (LANGUE==="en"?"Pass the headset. ":LANGUE==="es"?"Pasa las gafas. ":LANGUE==="eo"?"Transdonu la kaskon. ":'Passe le casque. ') : (LANGUE==="en"?"Pass the device. ":LANGUE==="es"?"Pasa el dispositivo. ":LANGUE==="eo"?"Transdonu la aparaton. ":'Passe l’appareil. ')) : '') + sousTitre();
    if (etat.enXR) return message(t, x, 0);
    effacerMessage();
    ecran.info({ titre: t, texte: x, boutons: [{ t: (LANGUE==="en"?"Let’s go":LANGUE==="es"?"Vamos":LANGUE==="eo"?"Ek":'C’est parti'), f: () => { ecran.fermer(); partir(); } }, { t: (LANGUE==="en"?"Quit game":LANGUE==="es"?"Salir de la partida":LANGUE==="eo"?"Forlasi la partion":'Quitter la partie'), f: () => { quitter(); accueillir(); } }] });
  }
  function partir() {
    if (!m || etat.phase !== 'tour') return;
    etat.phase = 'jeu';
    chronoDebut = performance.now();
    majHUD();
    afficherBalleMain(true);
    if (etat.foire) message(nom(m.tour), (LANGUE==="en"?"The timer starts with your first throw.":LANGUE==="es"?"El crono empieza con tu primer lanzamiento.":LANGUE==="eo"?"La tempo komenciĝas per via unua ĵeto.":'Le chrono part à ton premier lancer.'), 0);
    else message(nom(m.tour), etat.defi.nom, 1800);
  }

  /* --- en direct : tout le monde part au même signal --- */
  function sePreparer() {
    enAttente = true;
    net.preparer(true);
    if (etat.enXR) annoncerAttente();
    departLigne();
    peindre();
  }
  function departLigne() {
    if (!net.host || !net.on || !enAttente || !net.tousPrets) return;
    const j = { id: 1 + graineNeuve(), g: graineNeuve(), e: epreuve, L: [0, ...net.autres().map(p => p.s)] };
    net.tell({ k: 'partie', j });
    debutLigne(j);
  }
  function debutLigne(j) {
    if (!j || !Array.isArray(j.L) || j.L.length < 2 || j.L.length > 4 || new Set(j.L).size !== j.L.length) return;
    if (!j.L.every(s => [0, 1, 2, 3].includes(s)) || !j.L.includes(net.moi) || !Number.isInteger(j.id) || !Number.isInteger(j.g)) return;
    ancien = null;
    neuve({
      direct: true, id: j.id, epreuve: j.e === 'stands' ? 'stands' : 'foire', graine: j.g, L: j.L,
      noms: j.L.map(s => net.nomDe(s)), couleurs: j.L.map(s => Id.hex(s === net.moi ? Id.moi : (net.place(s) || {}).q || Id.inconnu())),
    });
    net.preparer(false);
    ecran.fermer();
    installerEpreuve();
    etat.phase = 'tour';
    afficherBalleMain(false);
    majHUD();
    decompter(3);
  }
  function decompter(n) {
    if (n) {
      message(String(n), sousTitre(), 0);
      Retours.seconde();
      compte = setTimeout(() => decompter(n - 1), 900);
      return;
    }
    etat.phase = 'jeu';
    chronoDebut = performance.now();
    if (etat.foire) { etat.foire.parti = true; etat.foire.fin = performance.now() + CONFIG.FOIRE_DUREE * 1000; }
    message((LANGUE==="en"?"Throw!":LANGUE==="es"?"¡Lanza!":LANGUE==="eo"?"Ĵetu!":'Lance !'), '', 900);
    majHUD();
    afficherBalleMain(true);
  }

  /* --- fin d'un passage, appelée par game.js --- */
  function finFoire() {
    etat.phase = 'transition';
    boucler((LANGUE==="en"?"Time's up!":LANGUE==="es"?"¡Tiempo!":LANGUE==="eo"?"La tempo finiĝis!":'Temps écoulé !'), '');
  }
  function finStand(gagne, raison) {
    etat.phase = 'transition';
    if (gagne) etat.score += etat.ballesRestantes * CONFIG.PTS_BALLE_RESTANTE;
    boucler(gagne ? (LANGUE==="en"?"Everything is down!":LANGUE==="es"?"¡Todo al suelo!":LANGUE==="eo"?"Ĉio falis!":'Tout est tombé !') : raison ? (LANGUE==="en"?"Ouch!":LANGUE==="es"?"¡Ay!":LANGUE==="eo"?"Aj!":'Aïe !') : (LANGUE==="en"?"Out of balls":LANGUE==="es"?"Sin bolas":LANGUE==="eo"?"Ne plu pilkoj":'Plus de balles'), raison || '', gagne);
  }
  function boucler(titre, texte, gagne) {
    const j = moi();
    etat.carton = null;
    afficherBalleMain(false);
    m.scores[j] = etat.score;
    majHUD();
    if (gagne || etat.foire) { Retours.victoire(); acclamer(1); } else Retours.defaite();
    message(titre, [texte, fmtScore(etat.score) + (LANGUE==="en"?" points":LANGUE==="es"?" puntos":LANGUE==="eo"?" poentoj":' points')].filter(Boolean).join(' '), 0);
    programmerSuite(suite, 2400);
  }
  function suite() {
    if (!m || m.clos) return;
    const stands = m.epreuve === 'stands';
    if (m.direct) {
      if (stands && ++m.manche < NB_STANDS) {
        installerEpreuve();
        return message(etat.defi.nom, sousTitre(), 2600);
      }
      m.fini[moi()] = true;
      etat.phase = 'fin';
      dire(true);
      effacerMessage();
      majHUD();
      if (!cloreSiFini()) montrerBilan();
      return;
    }
    if (++m.rang < m.L.length) return passer();
    m.rang = 0;
    if (stands && ++m.manche < NB_STANDS) return passer();
    m.fini.fill(true);
    clore();
  }
  function cloreSiFini() {
    if (!m || m.clos || !m.fini[moi()] || attendus().length) return false;
    clore();
    return true;
  }
  function clore() {
    clearTimeout(compte);
    m.clos = true;
    m.fini.fill(true);
    etat.phase = 'fin';
    afficherBalleMain(false);
    retirerBalleXR();
    effacerMessage();
    majHUD();
    const L = classement(), gagne = !m.direct || m.scores[moi()] === m.scores[L[0]];
    if (gagne) { Retours.victoire(); acclamer(2); } else { Retours.public('bravo', 0.6); }
    montrerBilan();
  }
  function titreBilan() {
    if (!m.clos) return (LANGUE==="en"?"Waiting for the others":LANGUE==="es"?"Esperando a los demás":LANGUE==="eo"?"Ni atendas la aliajn":'On attend la fin');
    const L = classement(), premiers = L.filter(j => m.scores[j] === m.scores[L[0]]);
    if (premiers.length > 1) return (LANGUE==="en"?"It’s a tie!":LANGUE==="es"?"¡Empate!":LANGUE==="eo"?"Egaleco!":'Égalité !');
    return m.direct && m.L[L[0]] === net.moi ? (LANGUE==="en"?"You win!":LANGUE==="es"?"¡Ganas tú!":LANGUE==="eo"?"Vi gajnas!":'Tu gagnes !') : nom(L[0]) + (LANGUE==="en"?" wins!":LANGUE==="es"?" gana":LANGUE==="eo"?" gajnas!":' gagne !');
  }
  function montrerBilan() {
    if (etat.enXR) return message(titreBilan(), lignesBilan(), 0);
    ecran.aller('bilan');
  }
  const lignesBilan = () => classement().map(j => place(j) + '. ' + nom(j) + ' ' + fmtScore(score(j)) + (m.fini[j] ? '' : '…')).join('   ');
  function annoncerAttente() {
    if (!etat.enXR) return;
    const x = net.demandes[0];
    if (x) return message((x.q.nom || (LANGUE==="en"?"Someone":LANGUE==="es"?"Alguien":LANGUE==="eo"?"Iu":'Quelqu’un')) + (LANGUE==="en"?" wants to join":LANGUE==="es"?" quiere entrar":LANGUE==="eo"?" volas eniri":' veut entrer'), (LANGUE==="en"?"Open the menu to accept or decline.":LANGUE==="es"?"Abre el menú para aceptar o rechazar.":LANGUE==="eo"?"Malfermu la menuon por akcepti aŭ rifuzi.":'Ouvre le menu pour accepter ou refuser.'), 0);
    message((LANGUE==="en"?"Waiting for":LANGUE==="es"?"Esperando a":LANGUE==="eo"?"Ni atendas":'On attend'), retard() || (LANGUE==="en"?"the host":LANGUE==="es"?"el anfitrión":LANGUE==="eo"?"la gastiganto":'l’hôte'), 0);
  }

  /* ---------- Messages ---------- */
  function dire(force) {
    if (!m || !m.direct || !net.on) return;
    const j = moi(), s = score(j), cle = [m.id, s, m.fini[j], m.manche].join(), t = performance.now();
    if (!force && cle === envoi.cle && t - envoi.t < 2000) return;
    envoi = { cle, t };
    net.tell({ k: 'score', id: m.id, s, f: m.fini[j] ? 1 : 0 });
  }
  /* Quatre fois par seconde, même page cachée : le score part, et personne ne reste bloqué */
  function battre() {
    if (!m || !m.direct) return;
    dire();
    const f = etat.foire;
    if (!m.clos && etat.phase === 'jeu' && f && f.fin && performance.now() > f.fin + 9000) { cloreCarton(); finFoire(); }
    if (!cloreSiFini() && !m.clos && m.fini[moi()]) peindreBilan();
  }
  net.occupe = () => !!m && m.direct && !m.clos;
  net.sauve = () => (m && m.direct && !m.clos ? { id: m.id, s: Math.round(score(moi())) } : null);
  net.change = () => peindre();
  net.dit = q => {
    const k = q.k;
    if (k === '_connecte' || k === '_arrive' || k === '_demande') { if (k !== '_demande' || net.demandes.length) Retours.seconde(); if (enAttente) annoncerAttente(); }
    if (k === '_connecte' || k === '_arrive') { if (net.host) net.telA(q.d, { k: 'reglage', e: epreuve }); if (enAttente) net.preparer(true); }
    else if (k === '_retour') {
      if (ancien) net.tell({ k: 'score', id: ancien.id, s: ancien.s, f: 1 });
      if (net.host) net.telA(q.d, { k: 'reglage', e: epreuve });
      net.preparer(enAttente);
      dire(true);
    } else if (k === '_sorti') {
      if (m && m.direct && !m.clos && m.L.includes(q.d) && etat.phase === 'jeu') message((q.nom || (LANGUE==="en"?"Your friend":LANGUE==="es"?"Tu amigo":LANGUE==="eo"?"Via amiko":'Ton ami')) + (LANGUE==="en"?" left":LANGUE==="es"?" se ha ido":LANGUE==="eo"?" foriris":' est parti'), (LANGUE==="en"?"The game goes on.":LANGUE==="es"?"La partida sigue.":LANGUE==="eo"?"La ludo daŭras.":'La partie continue.'), 1800);
      departLigne();
    } else if (k === '_parti') seul();
    else if (k === 'pret') departLigne();
    else if (k === 'reglage' && q.d === 0 && !net.host) { epreuve = q.e === 'stands' ? 'stands' : 'foire'; }
    else if (k === 'partie' && q.d === 0 && !net.host) { if (enAttente) debutLigne(q.j); }
    else if (k === 'score' && m && m.direct && q.id === m.id) {
      const j = m.L.indexOf(q.d);
      if (j < 0 || j === moi() || !Number.isFinite(q.s)) return;
      m.scores[j] = Math.max(0, Math.min(1e7, Math.round(q.s)));
      if (q.f) m.fini[j] = true;
      peindreRivaux();
      if (!cloreSiFini()) peindreBilan();
    } else if (k === 'clore' && q.d === 0 && !net.host && m && m.direct && q.id === m.id && !m.clos) {
      if (!m.fini[moi()]) { cloreCarton(); m.scores[moi()] = etat.score; m.fini[moi()] = true; }
      dire(true);
      clore();
    }
    peindre();
  };
  /* Plus personne en face */
  function seul() {
    const jouait = m && m.direct;
    enAttente = false;
    if (!jouait) return peindre();
    const fini = m.clos;
    clearTimeout(compte);
    clearTimeout(suiteTimer);
    m = null;
    etat.foire = etat.defi = null;
    etat.phase = 'fin';
    afficherBalleMain(false);
    retirerBalleXR();
    majHUD();
    if (etat.enXR) return message((LANGUE==="en"?"The online game is over":LANGUE==="es"?"La partida en línea ha terminado":LANGUE==="eo"?"La reta ludo finiĝis":'La partie en ligne est terminée'), (LANGUE==="en"?"Press Play again to go on solo.":LANGUE==="es"?"Pulsa Jugar otra vez para seguir en solitario.":LANGUE==="eo"?"Premu Reludi por daŭrigi sola.":'Appuie sur Rejouer pour continuer en solo.'), 0);
    effacerMessage();
    if (fini && ecran.page === 'accueil') return;
    ecran.info({ titre: (LANGUE==="en"?"The online game is over":LANGUE==="es"?"La partida en línea ha terminado":LANGUE==="eo"?"La reta ludo finiĝis":'La partie en ligne est terminée'), texte: (LANGUE==="en"?"There is nobody left to play against.":LANGUE==="es"?"Ya no queda nadie enfrente.":LANGUE==="eo"?"Restas neniu kontraŭ vi.":'Il n’y a plus personne en face.'), boutons: [{ t: (LANGUE==="en"?"Back to home":LANGUE==="es"?"Volver al inicio":LANGUE==="eo"?"Reen al la hejmpaĝo":'Retour à l’accueil'), f: accueillir }] });
  }
  function quitter() {
    clearTimeout(compte);
    clearTimeout(suiteTimer);
    const direct = m ? m.direct : net.on || net.status;
    m = null;
    enAttente = false;
    etat.foire = etat.defi = null;
    if (direct) { if (net.on) net.fini(true); net.close(); }
    effacerMessage();
    peindreRivaux();
  }

  /* ---------- Pendant la partie ---------- */
  function peindreRivaux() {
    const b = $('rivaux');
    b.hidden = !m;
    $('microJeu').hidden = !m || !m.direct || !net.on || net.parRelais;
    document.body.classList.toggle('multi', !!m);
    if (!m) return;
    const cle = JSON.stringify(m.L.map((_, j) => [nom(j), score(j), m.fini[j], present(j), j === moi()]));
    if (b.dataset.cle === cle) return;
    b.dataset.cle = cle;
    b.replaceChildren(...m.L.map((_, j) => {
      const d = document.createElement('div'), i = document.createElement('i'), s = document.createElement('span'), p = document.createElement('b');
      d.className = (j === moi() ? 'tour' : '') + (present(j) ? '' : ' coupe');
      i.style.background = couleur(j); s.textContent = nom(j); p.textContent = fmtScore(score(j));
      d.append(i, s, p);
      return d;
    }));
  }
  /* lignes du tableau du casque */
  const lignesXR = () => (m ? m.L.map((_, j) => j).filter(j => j !== moi()).map(j => ({ k: nom(j), v: fmtScore(score(j)) })) : []);

  /* ---------- Pages ---------- */
  const EPREUVES = [['foire', (LANGUE==="en"?"One minute":LANGUE==="es"?"Un minuto":LANGUE==="eo"?"Unu minuto":'Une minute')], ['stands', (LANGUE==="en"?"Three stalls":LANGUE==="es"?"Tres casetas":LANGUE==="eo"?"Tri budoj":'Trois stands')]];
  function segment(boite, titre, L, actif, f) {
    const s = document.createElement('fieldset'), l = document.createElement('legend'), d = document.createElement('div');
    l.textContent = titre;
    for (const [v, t] of L) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', v === actif); b.onclick = () => f(v);
      d.append(b);
    }
    s.append(l, d);
    boite.append(s);
  }
  const DETAIL = { foire: (LANGUE==="en"?"Unlimited balls, the stacks are rebuilt. The highest score wins.":LANGUE==="es"?"Bolas sin límite, las pilas se vuelven a montar. Gana la puntuación más alta.":LANGUE==="eo"?"Senlimaj pilkoj, la stakoj rekonstruiĝas. La plej alta poentaro gajnas.":'Balles à volonté, les piles se remontent. Le plus gros score gagne.'), stands: (LANGUE==="en"?"Three stalls drawn at random. Every ball you keep earns points.":LANGUE==="es"?"Tres casetas al azar. Cada bola que guardas da puntos.":LANGUE==="eo"?"Tri hazarde elektitaj budoj. Ĉiu ŝparita pilko donas poentojn.":'Trois stands tirés au sort. Chaque balle gardée rapporte des points.') };
  function choixEpreuve(boite) {
    segment(boite, (LANGUE==="en"?"Event":LANGUE==="es"?"Prueba":LANGUE==="eo"?"Provo":'Épreuve'), EPREUVES, epreuve, v => { epreuve = v; if (net.on && net.host) net.tell({ k: 'reglage', e: v }); peindre(); });
    const p = document.createElement('p');
    p.className = 'detail'; p.textContent = DETAIL[epreuve];
    boite.append(p);
  }
  function peindreDuo() {
    const b = $('optDuo');
    b.replaceChildren();
    segment(b, (LANGUE==="en"?"Players":LANGUE==="es"?"Jugadores":LANGUE==="eo"?"Ludantoj":'Joueurs'), [[2, '2'], [3, '3'], [4, '4']], nb, v => { nb = v; peindre(); });
    choixEpreuve(b);
    $('arDuo').hidden = !ecran.ar;
    $('jouerDuo').textContent = ecran.ar ? (LANGUE==="en"?"Play on this screen":LANGUE==="es"?"Jugar en esta pantalla":LANGUE==="eo"?"Ludi sur ĉi tiu ekrano":'Jouer sur cet écran') : (LANGUE==="en"?"Play":LANGUE==="es"?"Jugar":LANGUE==="eo"?"Ludi":'Jouer');
  }
  function etatLigne() {
    if (!LIGNE_OK) return (LANGUE==="en"?"Live play does not work in this browser.":LANGUE==="es"?"El juego en directo no funciona en este navegador.":LANGUE==="eo"?"Rekta ludado ne funkcias en ĉi tiu retumilo.":'Le jeu en direct ne marche pas dans ce navigateur.');
    if (net.err) return net.err;
    if (net.on) {
      if (net.cut) return (LANGUE==="en"?"Link lost, it will come back on its own.":LANGUE==="es"?"Conexión perdida, vuelve sola.":LANGUE==="eo"?"Konekto rompita, ĝi revenos mem.":'Liaison coupée, elle revient toute seule.');
      const r = enAttente ? (retard() ? (LANGUE==="en"?"Waiting for ":LANGUE==="es"?"Esperando a ":LANGUE==="eo"?"Ni atendas ":'On attend ') + retard() + '.' : (LANGUE==="en"?"Waiting for the host.":LANGUE==="es"?"Esperando al anfitrión.":LANGUE==="eo"?"Ni atendas la gastiganton.":'On attend l’hôte.')) : (LANGUE==="en"?"The game starts once everyone has tapped Play.":LANGUE==="es"?"La partida empieza cuando todos han tocado Jugar.":LANGUE==="eo"?"La ludo komenciĝas, kiam ĉiuj tuŝis Ludi.":'Quand tout le monde a touché Jouer, la partie commence.');
      return r + (net.parRelais ? (LANGUE==="en"?" Your link goes through an encrypted relay, without voice.":LANGUE==="es"?" Tu conexión pasa por un repetidor cifrado, sin voz.":LANGUE==="eo"?" Via konekto pasas tra ĉifrita relajso, sen voĉo.":' Ta liaison passe par un relais chiffré, sans la voix.') : '');
    }
    const t = { ouverture: (LANGUE==="en"?"Opening the game…":LANGUE==="es"?"Abriendo la partida…":LANGUE==="eo"?"Malfermo de la partio…":'Ouverture de la partie…'), recherche: net.r ? (LANGUE==="en"?"Direct link impossible, going through the relay…":LANGUE==="es"?"Conexión directa imposible, usamos el repetidor…":LANGUE==="eo"?"Rekta konekto neeblas, ni iras tra relajso…":'Liaison directe impossible, on passe par le relais…') : (LANGUE==="en"?"Looking for the game…":LANGUE==="es"?"Buscando la partida…":LANGUE==="eo"?"Serĉante la partion…":'Recherche de la partie…'), accord: (LANGUE==="en"?"The host must accept your request.":LANGUE==="es"?"El anfitrión debe aceptar tu petición.":LANGUE==="eo"?"La gastiganto devas akcepti vian peton.":'L’hôte doit accepter ta demande.'), attente: (LANGUE==="en"?"You accept or decline each person who arrives.":LANGUE==="es"?"Aceptas o rechazas a cada persona que llega.":LANGUE==="eo"?"Vi akceptas aŭ rifuzas ĉiun alvenantan personon.":'Tu acceptes ou refuses chaque personne qui arrive.'), parti: (LANGUE==="en"?"The online game is over.":LANGUE==="es"?"La partida en línea ha terminado.":LANGUE==="eo"?"La reta partio finiĝis.":'La partie en ligne est terminée.') }[net.status];
    return t || (invite ? (LANGUE==="en"?"Your friend invites you. Enter your first name, then tap Join.":LANGUE==="es"?"Tu amigo te invita. Escribe tu nombre y toca Unirme.":LANGUE==="eo"?"Via amiko invitas vin. Metu vian personan nomon, poste tuŝu Aliĝi.":'Ton ami t’invite. Mets ton prénom, puis touche Rejoindre.') : (LANGUE==="en"?"Two to four players, each on their own device.":LANGUE==="es"?"De dos a cuatro jugadores, cada uno con su dispositivo.":LANGUE==="eo"?"Du ĝis kvar ludantoj, ĉiu kun sia aparato.":'De deux à quatre joueurs, chacun son appareil.'));
  }
  function peindreLigne() {
    const st = net.status, relie = net.on, att = st === 'attente', vide = !relie && !att && st !== 'accord';
    net.afficher($('salon'), ecran.page === 'ligne');
    $('ligne').classList.toggle('relie', relie);
    const ouvert = net.host && net.code && (att || relie) && net.places.size < net.max && !net.ferme;
    $('moncode').hidden = $('copier').hidden = !ouvert;
    $('copier').classList.toggle('fort', !relie);
    $('lecode').textContent = net.code;
    $('creer').hidden = !vide || !LIGNE_OK || invite;
    $('creer').disabled = st === 'ouverture' || st === 'recherche';
    $('rejoindre').hidden = !vide || !LIGNE_OK;
    $('rejoindre').querySelector('button').classList.toggle('fort', invite);
    $('identite').hidden = !LIGNE_OK;
    if (partage && st !== 'ouverture') { partage = false; if (att) envoyerLien(true); }
    $('etatnet').textContent = etatLigne();
    const o = $('optLigne');
    o.replaceChildren();
    if (relie && net.host) choixEpreuve(o);
    else if (relie) { const p = document.createElement('p'); p.textContent = (LANGUE==="en"?"Event: ":LANGUE==="es"?"Prueba: ":LANGUE==="eo"?"Provo: ":'Épreuve : ') + EPREUVES.find(x => x[0] === epreuve)[1].toLowerCase() + '. ' + DETAIL[epreuve]; o.append(p); }
    $('pretAR').hidden = !relie || !ecran.ar;
    $('pret').hidden = !relie;
    $('pret').disabled = enAttente;
    $('pret').textContent = enAttente ? (LANGUE==="en"?"Waiting…":LANGUE==="es"?"Esperando…":LANGUE==="eo"?"Atendante…":'En attente…') : ecran.ar ? (LANGUE==="en"?"Play on this screen":LANGUE==="es"?"Jugar en esta pantalla":LANGUE==="eo"?"Ludi sur ĉi tiu ekrano":'Jouer sur cet écran') : (LANGUE==="en"?"Play":LANGUE==="es"?"Jugar":LANGUE==="eo"?"Ludi":'Jouer');
    $('pret').classList.toggle('fort', !ecran.ar);
    $('ligneR').textContent = relie || att || st === 'accord' ? (LANGUE==="en"?"Quit game":LANGUE==="es"?"Salir de la partida":LANGUE==="eo"?"Forlasi la partion":'Quitter la partie') : (LANGUE==="en"?"Back":LANGUE==="es"?"Volver":LANGUE==="eo"?"Reen":'Retour');
  }
  function peindreBilan() {
    if (!m || ecran.page !== 'bilan') { if (m && etat.enXR && m.fini[moi()] && !enAttente) message(titreBilan(), lignesBilan(), 0); return; }
    $('bilanT').textContent = titreBilan();
    const seuls = attendus().map(nom).join(', ');
    $('bilanP').textContent = !m.clos ? (LANGUE==="en"?"Still playing: ":LANGUE==="es"?"Siguen jugando: ":LANGUE==="eo"?"Ankoraŭ ludas: ":'Encore en jeu : ') + seuls + '.' : enAttente ? (retard() ? (LANGUE==="en"?"Waiting for ":LANGUE==="es"?"Esperando a ":LANGUE==="eo"?"Ni atendas ":'On attend ') + retard() + '.' : (LANGUE==="en"?"Waiting for the host.":LANGUE==="es"?"Esperando al anfitrión.":LANGUE==="eo"?"Ni atendas la gastiganton.":'On attend l’hôte.')) : m.epreuve === 'foire' ? (LANGUE==="en"?"One minute, unlimited balls.":LANGUE==="es"?"Un minuto, bolas sin límite.":LANGUE==="eo"?"Unu minuto, senlimaj pilkoj.":'Une minute, balles à volonté.') : (LANGUE==="en"?"Three stalls.":LANGUE==="es"?"Tres casetas.":LANGUE==="eo"?"Tri budoj.":'Trois stands.');
    $('podium').replaceChildren(...classement().map(j => {
      const l = document.createElement('li'), r = document.createElement('b'), c = document.createElement('i'), n = document.createElement('span'), s = document.createElement('strong');
      r.textContent = place(j); c.style.background = couleur(j); n.textContent = nom(j); s.textContent = fmtScore(score(j)) + (m.fini[j] ? '' : '…');
      if (m.direct && m.L[j] === net.moi) l.className = 'moi';
      l.append(r, c, n, s);
      return l;
    }));
    $('revanche').hidden = !m.clos;
    $('revanche').disabled = enAttente;
    $('revanche').textContent = enAttente ? (LANGUE==="en"?"Waiting…":LANGUE==="es"?"Esperando…":LANGUE==="eo"?"Atendante…":'En attente…') : (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":'Rejouer');
    $('cloreB').hidden = m.clos || !m.direct || !net.host;
    $('autreEpreuve').hidden = !m.clos || enAttente;
    $('autreEpreuve').textContent = m.direct && !net.host ? (LANGUE==="en"?"Back to the lobby":LANGUE==="es"?"Volver a la sala":LANGUE==="eo"?"Reen al la salono":'Retour au salon') : (LANGUE==="en"?"Change event":LANGUE==="es"?"Cambiar de prueba":LANGUE==="eo"?"Ŝanĝi la provon":'Changer d’épreuve');
  }
  function peindre() {
    if (!brancher.fait) return;
    if (ecran.page === 'duo') peindreDuo();
    peindreLigne();
    peindreBilan();
    peindreRivaux();
    const v = net.voix, t = v.err || (v.mic ? (LANGUE==="en"?"Mic on, mute":LANGUE==="es"?"Micro abierto, cerrar":LANGUE==="eo"?"Mikrofono ŝaltita, malŝalti":'Micro ouvert, couper') : (LANGUE==="en"?"Mic off, unmute":LANGUE==="es"?"Micro cerrado, abrir":LANGUE==="eo"?"Mikrofono malŝaltita, ŝalti":'Micro coupé, ouvrir'));
    for (const b of document.querySelectorAll('#menu .micro')) { b.hidden = !net.on || net.parRelais; b.textContent = t; b.setAttribute('aria-pressed', v.mic); }
    $('microJeu').setAttribute('aria-pressed', v.mic);
    $('microJeu').setAttribute('aria-label', v.mic ? (LANGUE==="en"?"Mute the mic":LANGUE==="es"?"Silenciar el micro":LANGUE==="eo"?"Malŝalti la mikrofonon":'Couper le micro') : (LANGUE==="en"?"Turn on the mic":LANGUE==="es"?"Abrir el micro":LANGUE==="eo"?"Ŝalti la mikrofonon":'Ouvrir le micro'));
    if (etat.enXR && enAttente) annoncerAttente();
  }
  async function envoyerLien(auto) {
    const u = location.href.split(/[?#]/)[0] + '#' + net.code;
    if (navigator.share) try { await navigator.share({ title: (LANGUE==="en"?"Tin Can Knockdown":LANGUE==="es"?"Derriba latas":LANGUE==="eo"?"Faligu la skatolojn":'Chamboule-tout'), text: (LANGUE==="en"?"Tin Can Knockdown: join my game, code ":LANGUE==="es"?"Derriba latas: únete a mi partida, código ":LANGUE==="eo"?"Faligu la skatolojn: aliĝu al mia ludo, kodo ":'Chamboule-tout : rejoins ma partie, code ') + net.code, url: u }); return; } catch (e) { if (auto || e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); $('copier').textContent = (LANGUE==="en"?"Link copied, paste it into a message":LANGUE==="es"?"Enlace copiado, pégalo en un mensaje":LANGUE==="eo"?"Ligilo kopiita, algluu ĝin en mesaĝon":'Lien copié, colle-le dans un message'); } catch (e) { $('copier').textContent = (LANGUE==="en"?"Copy refused, give the code":LANGUE==="es"?"No se ha podido copiar, dale el código":LANGUE==="eo"?"Kopio rifuzita, donu la kodon":'Copie refusée, donne le code'); }
    setTimeout(() => { $('copier').textContent = (LANGUE==="en"?"Send the link":LANGUE==="es"?"Enviar el enlace":LANGUE==="eo"?"Sendi la ligilon":'Envoyer le lien'); }, 2200);
  }
  function rejouer() {
    if (!m || !m.clos || enAttente) return;
    if (m.direct) return sePreparer();
    ecran.fermer();
    jouerDuo();
  }
  const actionXR = () => (!m && !enAttente ? null
    : m && !m.direct && etat.phase === 'tour' ? { label: (LANGUE==="en"?"Let’s go":LANGUE==="es"?"Vamos":LANGUE==="eo"?"Ek":'C’est parti'), kind: 'next' }
    : m && m.clos && !enAttente ? { label: (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":'Rejouer'), kind: 'next' } : { label: (LANGUE==="en"?"Play again":LANGUE==="es"?"Jugar otra vez":LANGUE==="eo"?"Reludi":'Rejouer'), kind: 'wait' });
  function actionner() {
    if (!m && !enAttente) return false;
    if (m && !m.direct && etat.phase === 'tour') { effacerMessage(); partir(); } else rejouer();
    return true;
  }
  /* lignes du menu du casque, à la place de « Recommencer » et « Choisir un niveau » */
  function menuXR() {
    if (!m && !net.on) return null;
    const L = [], x = net.demandes[0];
    if (x) L.push({ t: (LANGUE==="en"?"Accept ":LANGUE==="es"?"Aceptar a ":LANGUE==="eo"?"Akcepti: ":'Accepter ') + (x.q.nom || (LANGUE==="en"?"the guest":LANGUE==="es"?"el invitado":LANGUE==="eo"?"la gasto":'l’invité')), f: () => { net.accepter(x); return true; } }, { t: (LANGUE==="en"?"Decline":LANGUE==="es"?"Rechazar":LANGUE==="eo"?"Rifuzi":'Refuser'), f: () => { net.refuser(x); return true; } });
    if (m && m.direct && !m.clos && net.host && m.fini[moi()]) L.push({ t: (LANGUE==="en"?"Finish without waiting":LANGUE==="es"?"Terminar sin esperar":LANGUE==="eo"?"Fini sen atendi":'Terminer sans attendre'), f: forcer });
    if (m && m.clos && m.direct && net.host && !enAttente) L.push({ t: epreuve === 'foire' ? (LANGUE==="en"?"Switch to three stalls":LANGUE==="es"?"Cambiar a tres casetas":LANGUE==="eo"?"Ŝanĝi al tri budoj":'Passer à trois stands') : (LANGUE==="en"?"Switch to one minute":LANGUE==="es"?"Cambiar a un minuto":LANGUE==="eo"?"Ŝanĝi al unu minuto":'Passer à une minute'), f: () => { epreuve = epreuve === 'foire' ? 'stands' : 'foire'; net.tell({ k: 'reglage', e: epreuve }); return true; } });
    if (net.on && !net.parRelais) L.push({ t: net.voix.mic ? (LANGUE==="en"?"Mute the mic":LANGUE==="es"?"Silenciar el micro":LANGUE==="eo"?"Malŝalti la mikrofonon":'Couper le micro') : (LANGUE==="en"?"Turn on the mic":LANGUE==="es"?"Abrir el micro":LANGUE==="eo"?"Ŝalti la mikrofonon":'Ouvrir le micro'), f: () => { net.voix.toggle(); return true; } });
    L.push({ t: (LANGUE==="en"?"Quit game":LANGUE==="es"?"Salir de la partida":LANGUE==="eo"?"Forlasi la partion":'Quitter la partie'), f: () => { quitter(); choisirNiveau(Progression.prochain()); } });
    return L;
  }
  function forcer() { if (!m || m.clos || !net.host) return; net.tell({ k: 'clore', id: m.id }); clore(); }
  /* le casque est retiré : on retrouve la bonne page */
  function pageApresXR() {
    if (!m) { if (!enAttente && !aPreparer) return false; aPreparer = false; enAttente = false; net.preparer(false); ecran.aller('ligne'); return true; }
    if (!m.direct && etat.phase === 'tour') montrerTour();
    else if (m.fini[moi()] || m.clos) ecran.aller('bilan');
    else ecran.aller('pause');
    return true;
  }

  /* L'entrée en AR finit après l'action qui l'a demandée. Puis le joueur pose son
     stand : en direct, il n'est prêt qu'après. Rend faux si le solo doit parler. */
  function entreeXR() {
    if (aPreparer) return false;
    if (m && !m.direct && etat.phase === 'tour') montrerTour();
    else if (enAttente) annoncerAttente();
    return !!m || enAttente;
  }
  function stationPrete() {
    if (!aPreparer) return entreeXR();
    aPreparer = false;
    sePreparer();
    return true;
  }

  function brancher() {
    brancher.fait = true;
    const clic = (i, f) => { $(i).onclick = f; };
    clic('v-duo', () => ecran.aller('duo'));
    clic('v-ligne', () => ecran.aller('ligne'));
    clic('duoR', () => ecran.aller('accueil'));
    clic('ligneR', () => { invite = false; quitter(); choisirNiveau(etat.niveau); ecran.aller('accueil'); });
    clic('jouerDuo', () => { Retours.reveiller(); ecran.fermer(); jouerDuo(); });
    clic('arDuo', () => entrerAR(jouerDuo));
    clic('pret', () => { Retours.reveiller(); sePreparer(); });
    clic('pretAR', () => { aPreparer = true; entrerAR(() => { }); });
    clic('creer', () => { Retours.reveiller(); net.create(); partage = !CASQUE && !!navigator.share && matchMedia('(pointer:coarse)').matches; });
    clic('copier', () => envoyerLien());
    clic('revanche', rejouer);
    clic('cloreB', forcer);
    clic('autreEpreuve', () => { const d = m && m.direct; ecran.aller(d ? 'ligne' : 'duo'); });
    clic('bilanR', () => { quitter(); accueillir(); });
    $('rejoindre').onsubmit = e => {
      e.preventDefault();
      Retours.reveiller();
      const c = $('code').value.replace(/\D/g, '');
      if (c.length === 6) net.join(c); else { net.err = (LANGUE==="en"?"The code has six digits.":LANGUE==="es"?"El código tiene seis cifras.":LANGUE==="eo"?"La kodo havas ses ciferojn.":'Le code a six chiffres.'); peindre(); }
    };
    for (const b of [$('microJeu'), ...document.querySelectorAll('#menu .micro')]) b.onclick = () => { Retours.reveiller(); net.voix.toggle(); };
    Id.champs($('identite'), () => { net.presenter(); peindre(); });
    document.body.classList.toggle('casque', CASQUE);
    setInterval(battre, 250);
    if (!LIGNE_OK) return peindre();
    const g = net.restore();
    if (g) {   // page rechargée : on garde sa place, la manche en cours s'arrête là pour soi
      if (g.p && Number.isInteger(g.p.id) && Number.isFinite(g.p.s)) ancien = g.p;
      net.set('connecte');
      $('choix-multi').checked = true;
      return 'ligne';
    }
    if (/^#\d{6}$/.test(location.hash)) {
      invite = true;
      $('code').value = location.hash.slice(1);
      $('choix-multi').checked = true;
      return 'ligne';
    }
  }

  return {
    brancher, peindre, finFoire, finStand, quitter, actionner, actionXR, menuXR, lignesXR, entreeXR, stationPrete, pageApresXR, peindreRivaux, hasardDe,
    get actif() { return !!m; },
    get direct() { return !!m && m.direct && !m.clos; },
    objectif: () => (m && m.epreuve === 'stands' ? { k: (LANGUE==="en"?"Stall":LANGUE==="es"?"Caseta":LANGUE==="eo"?"Budo":'Stand'), v: (m.manche + 1) + '/' + NB_STANDS } : null),
    titre: () => (etat.defi ? etat.defi.nom : FOIRE.nom),
    net, get partie() { return m; },
  };
})();
