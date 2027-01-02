/* À plusieurs en ligne : PROTO change seulement quand les messages échangés changent */
const VERSION = 1, PROTO = 1;

const CONFIG = {
  CAN_R: 0.04,
  CAN_H: 0.14,
  BALLE_R: 0.036,
  STAND_L: 1.4,
  STAND_P: 0.6,
  STAND_H: 0.95,
  PLATEAU_EP: 0.035,
  ESP_X: 0.04 * 2 * 1.02,

  // Progression (voir progression.js). L'ancienne clé ne sert qu'à reprendre
  // les temps des niveaux qui n'ont pas changé.
  PROGRESSION_KEY: 'ludaroChambouleProgression',
  ANCIENNE_KEY: 'ludaroChambouleScores',

  VIBRATIONS: true,        // manettes en casque, téléphone Android (iOS ne vibre pas)

  // Types de balles : rayon (m), masse (kg), rebond, vitesse au lancer
  // (facteur appliqué au geste ou à la charge), couleur dans le HUD.
  BALLES: {
    normale: { nom: (LANGUE==="en"?"Normal":LANGUE==="es"?"Normal":LANGUE==="eo"?"Normala":'Normale'), r: 0.036, masse: 0.4, rebond: 0.35, vitesse: 1, hud: '#4ade80' },
    lourde: { nom: (LANGUE==="en"?"Heavy":LANGUE==="es"?"Pesada":LANGUE==="eo"?"Peza":'Lourde'), r: 0.044, masse: 1.4, rebond: 0.08, vitesse: 0.8, hud: '#aab2c0' },
    legere: { nom: (LANGUE==="en"?"Bouncy":LANGUE==="es"?"Saltarina":LANGUE==="eo"?"Resaltema":'Rebondissante'), r: 0.036, masse: 0.2, rebond: 0.92, vitesse: 1.05, hud: '#ffb74d' },
  },
  MASSE_CANETTE: 0.25,
  MASSE_LESTEE: 1.3,

  // Points
  PTS_CANETTE: 100,
  PTS_LESTEE: 200,
  PTS_DOREE: 300,
  PTS_PETARD: 150,
  PTS_BOCAL: 120,
  PTS_BALLE_RESTANTE: 150,
  CARTON_MIN: 3,           // nombre de canettes d'un coup à partir duquel il y a bonus
  CARTON_PTS: 50,          // par canette au-delà de la première
  CARTON_DELAI: 0.7,       // s sans nouvelle chute : le carton est compté

  // Pétards et bocaux
  PETARD_MECHE: 0.02,      // s entre le contact et l'explosion
  PETARD_RAYON: 0.33,      // m : au-delà, on ne sent plus rien
  PETARD_SOUFFLE: 3.4,     // m/s donnés à une canette normale tout près
  BOCAL_CHOC: 0.45,        // impulsion qui brise un bocal
  BOCAL_CHOC_BALLE: 0.2,   // la même, quand c'est une balle

  /* Lancer à l'écran : on balaie vers le haut. À l'allure BON, la balle arrive
     pile sur la mire ; plus vite elle passe au-dessus, moins vite en dessous. */
  GESTE: {
    MIN: 420, BON: 1450, BON_SOURIS: 1900,   // px/s
    VITESSE: 8.8, FORCE: 0.7, VMIN: 5, VMAX: 14,   // m/s, et part de l'allure rendue
    COTE: 0.5, MOU: 0.05,                    // écart de côté, et angle pardonné (rad)
  },

  // Verdict : la dernière balle jouée, on laisse les canettes finir de tomber
  VERDICT_MIN: 0.5,        // s d'attente au moins
  VERDICT_MAX: 4,          // s d'attente au plus

  // Fête foraine
  FOIRE_DUREE: 60,         // s
  FOIRE_REARM: 350,        // ms avant la balle suivante
  FOIRE_DEBARRAS: 1.4,     // s avant qu'une canette tombée soit ramassée
};
