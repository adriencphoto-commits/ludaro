/* ============================================================
   ÉCRAN DES JEUX DU LABORATOIRE, calqué sur La Courte Échelle
   Une plaque (#menu) et ses pages : accueil, niveaux, pause, info, regles.
   Le jeu est en pause tant qu'une page est ouverte (`ecran.ouvert`).

     const ecran = LudaroEcran({
       jouer, recommencer, quitter,       // actions
       niveau: () => 'Niveau 1 · …',      // sous la carte « Jouer »
       niveaux: () => [{ label, temps, couleurTemps, accent, ferme, action }],   // ou { titre, temps } pour un groupe
       msgNiveaux: () => '…',
       option: () => ({ label, actif, f }),   // facultatif, réglage en tête des niveaux
       son: () => true, basculerSon,
       entrerAR,                          // appelé au clic, le navigateur l'exige
       change: page => { },               // facultatif
       pages: ['duo'], sansJeu: ['duo'],  // facultatif, pages en plus (un bloc #duo), et celles qui cachent le bandeau de jeu
     });
   ============================================================ */
function LudaroEcran(o) {
  const $ = i => document.getElementById(i), PAGES = ['accueil', 'niveaux', 'pause', 'info', 'regles', ...(o.pages || [])], SANS_JEU = ['accueil', ...(o.sansJeu || [])];
  let page = null, origine = 'accueil', arPret = false;

  function peindre() {
    for (const b of document.querySelectorAll('#menu .son')) b.textContent = o.son() ? (LANGUE==="en"?"Mute":LANGUE==="es"?"Quitar el sonido":LANGUE==="eo"?"Silentigi":'Couper le son') : (LANGUE==="en"?"Sound on":LANGUE==="es"?"Poner el sonido":LANGUE==="eo"?"Reŝalti la sonon":'Remettre le son');
    $('quel').textContent = o.niveau();
    $('ar').hidden = $('arP').hidden = !arPret;
    $('ar').classList.toggle('premier', arPret); $('jouer').classList.toggle('premier', !arPret);
  }
  function peindreNiveaux() {
    const L = $('listeN'); L.textContent = '';
    $('nivP').textContent = o.msgNiveaux ? o.msgNiveaux() : '';
    const r = o.option && o.option();
    if (r) { const b = document.createElement('button'); b.type = 'button'; b.textContent = r.label; b.setAttribute('aria-pressed', r.actif); b.onclick = () => { r.f(); peindreNiveaux(); }; L.append(b); }
    for (const n of o.niveaux()) {
      if (n.titre) { const h = document.createElement('h3'), x = document.createElement('small'); h.textContent = n.titre; x.textContent = n.temps || ''; h.append(x); L.append(h); continue; }
      const b = document.createElement('button'), t = document.createElement('b'), s = document.createElement('span');
      b.type = 'button'; b.className = 'niveau'; t.textContent = n.label; t.style.font = 'inherit'; s.textContent = n.temps || ''; if (n.couleurTemps) s.style.color = n.couleurTemps;
      if (n.accent) b.setAttribute('aria-current', 'true'); b.disabled = !!n.ferme;
      b.append(t, s); b.onclick = () => { aller(null); n.action(); }; L.append(b);
    }
  }
  function aller(p) {
    if (p && p !== 'niveaux' && p !== 'regles') origine = p;
    page = p; $('menu').hidden = !p; $('retours').hidden = p !== 'accueil'; $('jeu').hidden = !!p && SANS_JEU.includes(origine); $('jeu').inert = !!p;
    for (const k of PAGES) $(k).hidden = k !== p;
    if (p) document.body.dataset.page = p; else delete document.body.dataset.page;
    if (p === 'niveaux') peindreNiveaux();
    peindre(); $('menu').scrollTop = 0;
    if (p === 'niveaux') { const c = $('listeN').querySelector('[aria-current]'); if (c) c.scrollIntoView({ block: 'center' }); }
    if (o.change) o.change(p);
  }
  /* annonce avec des boutons : { titre, texte, boutons: [{ t, f }] }, le premier lance */
  function info(q) {
    $('infoT').textContent = q.titre; $('infoP').textContent = q.texte || ''; const B = $('infoB'); B.textContent = '';
    q.boutons.forEach((x, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x.t; if (!i) b.className = 'fort'; b.onclick = x.f; B.append(b); });
    aller('info');
  }
  const clic = (i, f) => { $(i).onclick = f; };
  clic('jouer', () => { aller(null); o.jouer(); });
  clic('choisir', () => aller('niveaux')); clic('choisirP', () => aller('niveaux'));
  clic('ar', () => o.entrerAR(true)); clic('arP', () => o.entrerAR(false));
  clic('bPause', () => aller('pause')); clic('continuer', () => aller(null));
  clic('recommencer', () => { aller(null); o.recommencer(); });
  clic('quitter', () => { o.quitter(); aller('accueil'); });
  clic('nivR', () => aller(origine)); clic('regOk', () => aller(origine));
  for (const b of document.querySelectorAll('#menu .versRegles')) b.onclick = () => aller('regles');
  for (const b of document.querySelectorAll('#menu .son')) b.onclick = () => { o.basculerSon(); peindre(); };
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (!page) aller('pause'); else if (page === 'pause') aller(null); else if (page === 'niveaux' || page === 'regles') aller(origine);
  });
  // le bouton des langues se crée en fin de page, il rejoint « Tous les jeux »
  const ranger = () => { const l = $('langue'); if (l) $('retours').append(l); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', ranger) : ranger();

  /* L'AR, seulement au casque : Chrome sur téléphone répond oui aussi */
  const telephone = /Android|iPhone/i.test(navigator.userAgent) && /Mobile/i.test(navigator.userAgent) && !/Oculus|Quest|Pico/i.test(navigator.userAgent);
  const arPossible = async () => { try { return !telephone && !!navigator.xr && await navigator.xr.isSessionSupported('immersive-ar'); } catch { return false; } };
  return {
    aller, info, arPossible, peindre, fermer: () => aller(null),
    arPrete() { arPret = true; peindre(); },
    erreur(t) { $('erreur').textContent = t || ''; },
    get page() { return page; }, get ar() { return arPret; }, get ouvert() { return !!page; },
  };
}
