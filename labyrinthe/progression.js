/* ============================================================
   progression.js — Ce que le jeu retient d'une partie à l'autre

   Records, médailles, statistiques, fantômes (le meilleur parcours
   rejoué en transparence), présentations des mécaniques déjà vues et
   mode d'aide. Tout est rangé dans le localStorage du navigateur, par
   NUMÉRO de niveau (index dans LEVELS).

   Les clés dérivent toutes de CONFIG.SCORES_KEY : changer cette clé
   (nouveaux niveaux du solveur) remet à zéro records, fantômes et
   statistiques d'un coup, qui se rapporteraient sinon à des parcours
   qui n'existent plus. Les présentations et le mode d'aide, eux, ne
   dépendent pas des niveaux et gardent leur propre clé.

   Dépend de : CONFIG (config.js) et LEVELS (levels.js).
   ============================================================ */
const Progression = (() => {
  const CLE_RECORDS   = CONFIG.SCORES_KEY;
  const CLE_STATS     = CONFIG.SCORES_KEY + "-stats";
  const CLE_FANTOMES  = CONFIG.SCORES_KEY + "-fantomes";
  const CLE_VUES      = "ludaroLabyrintheMecaniquesVues";
  const CLE_AIDE      = "ludaroLabyrintheModeAide";

  function lire(cle, defaut) {
    try { return JSON.parse(localStorage.getItem(cle)) || defaut; }
    catch { return defaut; }
  }
  function ecrire(cle, valeur) {
    try { localStorage.setItem(cle, JSON.stringify(valeur)); return true; }
    catch { return false; }  // stockage plein ou interdit : le jeu continue sans
  }

  /* ---------- Records ---------- */
  const records = () => lire(CLE_RECORDS, {});
  /* Vrai si c'est un nouveau record (enregistré). */
  function enregistrerTemps(niveau, ms) {
    const s = records();
    if (s[niveau] != null && ms >= s[niveau]) return false;
    s[niveau] = ms;
    ecrire(CLE_RECORDS, s);
    return true;
  }

  /* ---------- Médailles ----------
     Les temps de référence se déduisent du parcours gagnant que le solveur
     livre avec chaque niveau (sa `trace`) : sa longueur, parcourue à une
     allure soutenue, plus un temps fixe par virage serré, où il faut
     freiner. L'or demande de bien connaître le niveau, l'argent et le
     bronze s'obtiennent en l'ayant compris. Les réglages sont dans
     config.js (MEDAILLE_…), et les temps arrondis à la demi-seconde. */
  const MEDAILLES = [
    { id: "or",     nom: { en: 'gold', es: 'oro', eo: 'oro' }[window.LANGUE] || 'or',     de: (LANGUE==="en"?"gold":LANGUE==="es"?"de oro":LANGUE==="eo"?"ora":"d’or"),     couleur: "#e8b84a" },
    { id: "argent", nom: { en: 'silver', es: 'plata', eo: 'arĝento' }[window.LANGUE] || 'argent', de: (LANGUE==="en"?"silver":LANGUE==="es"?"de plata":LANGUE==="eo"?"arĝenta":"d’argent"), couleur: "#c4cad4" },
    { id: "bronze", nom: { es: 'bronce', eo: 'bronzo' }[window.LANGUE] || 'bronze', de: (LANGUE==="en"?"bronze":LANGUE==="es"?"de bronce":LANGUE==="eo"?"bronza":"de bronze"), couleur: "#c28457" },
  ];
  const seuilsCache = new Map();
  function seuils(niveau) {
    if (seuilsCache.has(niveau)) return seuilsCache.get(niveau);
    const trace = LEVELS[niveau].trace || [];
    let longueur = 0, virages = 0;
    for (let i = 1; i < trace.length; i++) {
      const ax = trace[i].x - trace[i - 1].x, az = trace[i].z - trace[i - 1].z;
      longueur += Math.hypot(ax, az);
      if (i + 1 < trace.length) {
        const bx = trace[i + 1].x - trace[i].x, bz = trace[i + 1].z - trace[i].z;
        const na = Math.hypot(ax, az), nb = Math.hypot(bx, bz);
        if (na > 1e-6 && nb > 1e-6) {
          const cos = (ax * bx + az * bz) / (na * nb);
          if (cos < Math.cos(CONFIG.MEDAILLE_ANGLE_VIRAGE * Math.PI / 180)) virages++;
        }
      }
    }
    const demi = (s) => Math.ceil(s * 2) / 2;   // à la demi-seconde supérieure
    const or = demi(longueur / CONFIG.MEDAILLE_VITESSE + virages * CONFIG.MEDAILLE_VIRAGE);
    const res = trace.length > 1 ? {
      or: or * 1000,
      argent: demi(or * CONFIG.MEDAILLE_ARGENT) * 1000,
      bronze: demi(or * CONFIG.MEDAILLE_BRONZE) * 1000,
    } : null;   // niveau sans trace : pas de médailles plutôt que des seuils inventés
    seuilsCache.set(niveau, res);
    return res;
  }
  /* La médaille obtenue pour un temps (ms), ou null. */
  function medaille(niveau, ms) {
    const s = seuils(niveau);
    if (!s || ms == null) return null;
    return MEDAILLES.find(m => ms <= s[m.id]) || null;
  }
  /* La prochaine médaille à viser quand on a fait `ms` (null : jamais
     terminé), c'est-à-dire la moins exigeante de celles qui manquent,
     avec son seuil. null une fois l'or acquis. */
  function prochaineMedaille(niveau, ms) {
    const s = seuils(niveau);
    if (!s) return null;
    const manquantes = MEDAILLES.filter(m => ms == null || ms > s[m.id]); // de l'or au bronze
    const m = manquantes[manquantes.length - 1];
    return m ? { ...m, seuil: s[m.id] } : null;
  }

  /* ---------- Statistiques ---------- */
  const stats = () => lire(CLE_STATS, {});
  function statsNiveau(niveau) {
    const s = stats()[niveau] || {};
    return { essais: s.essais || 0, chutes: s.chutes || 0, victoires: s.victoires || 0, pieges: s.pieges || {} };
  }
  function majStats(niveau, f) {
    const tout = stats();
    const s = statsNiveau(niveau);
    f(s);
    tout[niveau] = s;
    ecrire(CLE_STATS, tout);
    return s;
  }
  const compterEssai = (niveau) => majStats(niveau, s => { s.essais++; });
  const compterVictoire = (niveau) => majStats(niveau, s => { s.victoires++; });
  /* Une chute dans le trou piège d'index `trou` : rend le nombre de fois
     que CE trou a eu la bille. */
  function compterChute(niveau, trou) {
    const s = majStats(niveau, x => {
      x.chutes++;
      x.pieges[trou] = (x.pieges[trou] || 0) + 1;
    });
    return s.pieges[trou];
  }

  /* ---------- Fantômes ----------
     Le meilleur parcours d'un niveau, échantillonné pendant la partie :
     un tableau plat [t, x, y, z, t, x, y, z, …], temps en millisecondes
     et positions en dixièmes de millimètre (entiers : le JSON reste
     compact, une minute de jeu tient en 30 Ko environ). */
  const fantomes = () => lire(CLE_FANTOMES, {});
  function fantome(niveau) {
    const f = fantomes()[niveau];
    return Array.isArray(f) && f.length >= 8 ? f : null;
  }
  function enregistrerFantome(niveau, echantillons) {
    const tout = fantomes();
    tout[niveau] = echantillons;
    if (!ecrire(CLE_FANTOMES, tout)) {
      // Stockage plein : on ne garde que ce fantôme-ci plutôt que rien
      ecrire(CLE_FANTOMES, { [niveau]: echantillons });
    }
  }

  /* ---------- Présentations des mécaniques ---------- */
  const vues = () => lire(CLE_VUES, []);
  const dejaVue = (meca) => vues().includes(meca);
  function marquerVue(meca) {
    const v = vues();
    if (!v.includes(meca)) { v.push(meca); ecrire(CLE_VUES, v); }
  }

  /* ---------- Mode d'aide ---------- */
  const aideActive = () => lire(CLE_AIDE, false) === true;
  const setAide = (on) => ecrire(CLE_AIDE, !!on);

  return {
    records, enregistrerTemps,
    MEDAILLES, seuils, medaille, prochaineMedaille,
    statsNiveau, compterEssai, compterVictoire, compterChute,
    fantome, enregistrerFantome,
    dejaVue, marquerVue,
    aideActive, setAide,
  };
})();
