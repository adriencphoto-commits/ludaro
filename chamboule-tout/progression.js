/* ============================================================
   progression.js — Ce que le jeu retient d'une partie à l'autre

   Temps, balles utilisées (d'où les médailles) et meilleurs scores,
   dans le localStorage du navigateur. Les niveaux sont rangés par `id`
   et non par numéro : en insérer un ne décale pas les records des autres.

   Dépend de : CONFIG (config.js) et NIVEAUX (levels.js).
   ============================================================ */
const Progression = (() => {
  const CLE = CONFIG.PROGRESSION_KEY;

  /* Les médailles récompensent l'économie de balles, pas la vitesse :
     elles poussent à bien viser, là où un chrono pousserait à arroser. */
  const MEDAILLES = [
    { id: 'or', nom: { en: 'gold', es: 'oro', eo: 'oro' }[window.LANGUE] || 'or', de: (LANGUE==="en"?"gold":LANGUE==="es"?"de oro":LANGUE==="eo"?"ora":'d’or'), couleur: '#e8b84a' },
    { id: 'argent', nom: { en: 'silver', es: 'plata', eo: 'arĝento' }[window.LANGUE] || 'argent', de: (LANGUE==="en"?"silver":LANGUE==="es"?"de plata":LANGUE==="eo"?"arĝenta":'d’argent'), couleur: '#c4cad4' },
    { id: 'bronze', nom: { es: 'bronce', eo: 'bronzo' }[window.LANGUE] || 'bronze', de: (LANGUE==="en"?"bronze":LANGUE==="es"?"de bronce":LANGUE==="eo"?"bronza":'de bronze'), couleur: '#c28457' },
  ];

  /* Ancien format : { numéro de niveau: temps }. On reprend les temps des
     niveaux restés identiques, les autres n'ont plus les mêmes canettes. */
  const ANCIENS_NIVEAUX = {
    0: 'pyramide', 3: 'bande', 5: 'tourniquet', 7: 'etageres', 8: 'ascenseur', 9: 'chambardement',
  };

  function lireCle(cle) {
    try { return JSON.parse(localStorage.getItem(cle)); }
    catch (e) { return null; }
  }
  function ecrire(p) {
    try { localStorage.setItem(CLE, JSON.stringify(p)); }
    catch (e) { /* stockage plein ou interdit : le jeu continue sans */ }
  }
  function lire() {
    const p = lireCle(CLE);
    if (p) return { temps: p.temps || {}, balles: p.balles || {}, scores: p.scores || {} };
    const neuf = { temps: {}, balles: {}, scores: {} };
    const ancien = lireCle(CONFIG.ANCIENNE_KEY) || {};
    for (const n in ANCIENS_NIVEAUX) {
      if (ancien[n] != null) neuf.temps[ANCIENS_NIVEAUX[n]] = ancien[n];
    }
    return neuf;
  }

  /* Garde la plus petite valeur (temps, balles). Vrai si elle est améliorée. */
  function garderMin(table, id, v) {
    const p = lire();
    if (p[table][id] != null && v >= p[table][id]) return false;
    p[table][id] = v;
    ecrire(p);
    return true;
  }

  const seuils = cfg => cfg.medailles || [1, 2];
  function medaille(cfg, balles) {
    if (balles == null) return null;
    const [or, argent] = seuils(cfg);
    return MEDAILLES[balles <= or ? 0 : balles <= argent ? 1 : 2];
  }
  /* La prochaine médaille à viser, avec son nombre de balles ; null une fois
     l'or acquis. Jamais réussi : on annonce directement l'or, le bronze
     n'étant rien d'autre que la réussite. */
  function objectif(cfg) {
    const m = medaille(cfg, lire().balles[cfg.id]);
    const [or, argent] = seuils(cfg);
    if (m === MEDAILLES[0]) return null;
    return m === MEDAILLES[2]
      ? Object.assign({ balles: argent }, MEDAILLES[1])
      : Object.assign({ balles: or }, MEDAILLES[0]);
  }

  return {
    MEDAILLES, medaille, objectif,
    temps: id => lire().temps[id],
    balles: id => lire().balles[id],
    score: cle => lire().scores[cle] || 0,
    enregistrerTemps: (id, ms) => garderMin('temps', id, ms),
    enregistrerBalles: (id, n) => garderMin('balles', id, n),
    enregistrerScore(cle, v) {
      const p = lire();
      if (v <= (p.scores[cle] || 0)) return false;
      p.scores[cle] = v;
      ecrire(p);
      return true;
    },
  };
})();
