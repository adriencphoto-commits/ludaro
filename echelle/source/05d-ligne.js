/* Le salon attribue les sièges. Les clans restent fixes jusqu'à la fin.
   L'hôte arbitre chaque demande, tire les cartes et lance le dé. */
const PROTO = 2, COULEURS = ['Rouge', 'Bleu', 'Vert', 'Or'];
class SalonMine extends Net {
  message(p, m) {
    // Une demande peut contenir la position d'une trappe. Ne jamais la relayer.
    if (m.k === 'action') return this.dit({ ...m, d: p.s });
    if (m.k !== 'etat') super.message(p, m);
  }
}
function vuePrivee(e, j) {
  return { ...e, m: e.m.map((m, i) => i === j ? m : Array(m.length).fill(null)),
    p: e.p.map(pile => Array(pile.length).fill(null)), piege: e.piege.filter(q => q.j === j),
    pioche: j === e.j ? e.pioche : null, perimees: j === e.j ? e.perimees : [] };
}
function arbitrer(e, c) {
  if (!c || gagnant(e) >= 0) return;
  const mouvements = e.de ? Array.from({ length: NB }, (_, i) => trajets(e, e.j * NB + i)).flat() : [];
  if (c.type === 'fin') {
    if (e.de && (e.mu.length || !mouvements.length)) return { e: finTour(e) };
    return;
  }
  let coup;
  if (c.type === 'de' && !e.de) coup = { type: 'de', ...lanceDes() };
  if (c.type === 'bouge') coup = mouvements.find(x => x.id === c.id && x.a === c.a);
  if (c.type === 'carte' && Number.isInteger(c.n)) {
    const carte = e.m[e.j][c.n];
    const x = actions(e).find(x => x.carte === carte && ['a','id','moi','s','v'].every(k => x[k] === c[k]));
    if (x) coup = { ...x, n: c.n, ...(carte === 'relance' ? lanceDes() : {}) };
  }
  if (coup) return { coup, ...jouerCoup(e, coup) };
}

function partieEnLigne(ui) {
  const net = new SalonMine('ludaro-echelle-', 'echelle-salon');
  let partie = null, attente = false, file = Promise.resolve();
  const moi = () => partie?.clan;
  const coupure = () => net.cut || net.autres().some(p => !p.la);
  const libre = () => partie && !attente && !coupure() && partie.e.j === moi();
  net.occupe = () => !!partie;
  net.sauve = () => net.host ? partie : null;
  function salon() {
    if (partie) {
      $('micro').hidden = net.parRelais || !net.autres().some(p => !p.relais);
      $('micro').textContent = net.voix.err || (net.voix.mic ? 'Couper le micro' : 'Activer le micro');
      ui.actualiser();
      return;
    }
    const actif = net.on || (net.status && net.status !== 'erreur' && net.status !== 'parti');
    $('connexion').hidden = !!actif;
    $('statut').textContent = net.err || (net.host && net.code ? 'Code · ' + net.code :
      net.on ? 'En attente du départ' : net.status === 'accord' ? 'En attente de l’hôte' : actif ? 'Connexion…' : '');
    $('invitation').hidden = !net.host || !net.code || net.n >= 4;
    $('depart').hidden = !net.host || !net.on || !!coupure() || !!net.demandes.length;
    $('places').textContent = [...net.places.values()].sort((a,b) => a.s - b.s).map((p,i) =>
      COULEURS[i] + ' · ' + net.nomDe(p.s) + (p.la ? '' : ' (…)')).join('   /   ');
    $('demandes').replaceChildren();
    for (const x of net.demandes) {
      const ligne = document.createElement('div');
      ligne.textContent = x.q.nom || 'Un joueur';
      for (const [t,f] of [['Accepter', 'accepter'], ['Refuser','refuser']]) {
        const b = document.createElement('button');
        b.textContent = t; b.onclick = () => net[f](x); ligne.append(b);
      }
      $('demandes').append(ligne);
    }
  }
  function envoyer(s, r) {
    const { e, sieges, revision } = partie, j = sieges.indexOf(s);
    const m = { k: 'etat', e: vuePrivee(e, j), sieges, revision };
    if (r?.coup) {
      m.coup = r.coup.carte === 'trappe' && j !== e.j ? { type: 'carte', carte: 'trappe', a: -1 } : r.coup;
      m.E = r.E.map(x => x.quoi === 'trappe' && j !== x.j ? { ...x, pose: -1 } : x)
        .filter(x => x.vol === undefined || j === e.j || j === x.victime);
    }
    net.telA(s, m);
  }
  function distribuer(r) {
    net.garder();
    for (const p of net.autres()) envoyer(p.s, r);
    return ui.jouer(partie.e, r);
  }
  function traiter(m) {
    if (!partie || !net.host || partie.sieges[partie.e.j] !== m.d || m.revision !== partie.revision) return;
    const r = !coupure() && arbitrer(partie.e, m.c);
    if (!r) {
      if (m.d) envoyer(m.d);
      return;
    }
    partie.e = r.e; partie.revision++;
    return distribuer(r);
  }
  function demander(c) {
    if (!libre()) return;
    const m = { k: 'action', c, revision: partie.revision, d: net.moi };
    if (net.host) {
      file = Promise.resolve(traiter(m));
      return file;
    }
    attente = true; net.versHote(m); ui.actualiser();
  }
  function quitter() {
    partie = null; attente = false; file = Promise.resolve();
    net.close(); $('lien').hidden = true; $('micro').hidden = true;
  }
  net.change = salon;
  net.dit = m => {
    if (m.k === '_parti' || (partie && m.k === '_sorti')) {
      if (partie && gagnant(partie.e) >= 0) return;
      if (net.host && partie) net.tell({ k: 'fini' });
      quitter(); ui.fin(); return;
    }
    if (net.host && m.k === '_retour' && partie) envoyer(m.d);
    if (net.host && m.k === 'action') {
      // Un écran rapide peut finir son animation avant celui de l'hôte.
      const session = partie;
      file = file.then(() => { if (partie === session) return traiter(m); });
    }
    if (!net.host && m.k === 'etat' && m.d === 0) {
      const session = net.conn;
      file = file.then(() => {
        if (net.conn !== session || !net.on) return;
        const suite = partie && m.revision === partie.revision + 1;
        partie = { ...m, clan: m.sieges.indexOf(net.moi) }; attente = false; net.garder();
        return ui.jouer(m.e, suite ? m : null);
      });
    }
  };
  $('ligne').onclick = () => { ui.ouvrir(); salon(); };
  $('creer').onclick = () => net.create();
  $('joindre').onclick = () => {
    const code = $('saisie').value.trim();
    if (/^\d{6}$/.test(code)) net.join(code);
    else $('statut').textContent = 'Entre les six chiffres du code.';
  };
  $('annuler').onclick = () => { quitter(); ui.retour(); };
  $('micro').onclick = () => net.voix.toggle();
  $('invitation').onclick = async () => {
    const url = location.href.split(/[?#]/)[0] + '#' + net.code;
    if (navigator.share) try { await navigator.share({ title: 'La Courte Échelle', url }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
    $('lien').value = url; $('lien').hidden = false; $('lien').select();
    try { await navigator.clipboard.writeText(url); $('statut').textContent = 'Lien copié · ' + net.code; } catch (_) {}
  };
  $('depart').onclick = () => {
    if (!net.on || !net.host || partie || coupure() || net.demandes.length) return;
    const sieges = [0, ...net.autres().map(p => p.s)];
    partie = { sieges, clan: 0, revision: 0, e: nouvellePartie(Math.floor(Math.random() * sieges.length), sieges.length) };
    net.verrouiller(true); distribuer();
  };
  function reprendre() {
    const r = net.restore();
    if (r) {
      if (r.host && r.p) { partie = r.p; ui.jouer(partie.e); }
      else $('ligne').click();
    } else if (/^#\d{6}$/.test(location.hash)) {
      $('saisie').value = location.hash.slice(1); $('ligne').click();
      history.replaceState(null, '', location.pathname + location.search);
    }
  }
  return { moi, libre, demander, quitter, reprendre, salon, coupure, attente: () => attente };
}
