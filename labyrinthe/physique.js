/* ============================================================
   physique.js — La bille, sans rien dessiner

   Tout ce qui fait rouler, rebondir, sauter et tomber la bille, et rien
   d'autre : ni Babylon, ni son, ni affichage. Le jeu lui donne la gravité
   vue depuis le plateau penché et la durée de la frame ; elle avance la
   bille et lui rend la liste de ce qui s'est passé (un choc, un saut, une
   chute dans un trou…). C'est le jeu qui en fait du son, des vibrations
   et des images.

   Séparée du reste, la physique se rejoue hors du navigateur : voir
   outils/verifier-physique.js, qui l'exécute sous Node pour vérifier qu'une
   bille lancée vite ne traverse aucun mur.

   Les positions sont en mètres, dans le repère du plateau : x et z dans le
   plan du sol (de -BOARD_SIZE / 2 à +BOARD_SIZE / 2), y vers le haut (y = BALL_R : bille posée).
   Le temps est en secondes, compté par la bille elle-même (etat.t) et non
   par l'horloge du navigateur : rejouée hors ligne, elle donne exactement
   le même parcours.

   Dépend de : CONFIG (config.js), passé en paramètre.
   ============================================================ */
const PhysiqueLabyrinthe = (() => {

  /* Les zones du niveau sous la forme que la boucle consulte à chaque pas.
     Calculées une fois par niveau. */
  function preparer(niveau, C) {
    /* Deux trous plus proches que le rayon de la bille, bord à bord, ne
       laissent entre eux qu'une languette de bois trop étroite pour la porter :
       la bille qui s'y engage tombe. Sans ce « pont » piégé, elle filait entre
       les trous d'une rangée serrée comme sur un rail. Les tracés du solveur
       gardent 0,6 cellule entre la bille et chaque trou : ils ne passent
       jamais entre deux trous aussi proches. */
    const ponts = [];
    niveau.holes.forEach((a, i) => niveau.holes.forEach((b, j) => {
      if (j > i && Math.hypot(a.x - b.x, a.z - b.z) < 2 * C.HOLE_R + C.BALL_R) ponts.push({ a, b, ia: i, ib: j });
    }));
    return {
      ponts,
      // Un mur est une latte d'épaisseur constante : sa demi-épaisseur suffit
      murs: niveau.walls.map(w => ({ x1: w.x1, z1: w.z1, x2: w.x2, z2: w.z2, r: C.MAZE_WALL_T / 2 })),
      tremplins: (niveau.trampolines || []).map(t => ({ x: t.x, z: t.z, r: t.r })),
      dalles: (niveau.speedPads || []).map(def => {
        const w = def.w || 0.07, d = def.d || 0.022; // largeur (travers) × longueur de la dalle
        const ang = ((def.ang || 0) * Math.PI) / 180; // orientation de la longueur
        return { x: def.x, z: def.z, hw: w / 2, hd: d / 2, cos: Math.cos(ang), sin: Math.sin(ang) };
      }),
      fleches: (niveau.arrows || []).map(def => {
        const a = (def.dir * Math.PI) / 180;         // direction visée (0 = +z, sens horaire)
        return { x: def.x, z: def.z, half: def.s || 0.024, dx: Math.sin(a), dz: Math.cos(a) };
      }),
      // Les trous pièges puis le trou d'arrivée, dans une seule liste
      trous: [
        ...niveau.holes.map((h, i) => ({ x: h.x, z: h.z, gagne: false, index: i })),
        { x: niveau.goal.x, z: niveau.goal.z, gagne: true, index: -1 },
      ],
    };
  }

  /* Une bille posée au départ, immobile. */
  function creerEtat(niveau, C) {
    return {
      x: niveau.start.x, y: C.BALL_R, z: niveau.start.z,
      vx: 0, vz: 0,
      vy: 0,               // vitesse verticale (saut sur tremplin)
      t: 0,                // temps écoulé depuis le départ (s)
      boostFin: 0,         // fin de l'effet turbo (en temps de bille)
      flecheVerrou: -1,    // évite de réorienter en boucle sur la même flèche
      tremplinVerrou: -1,  // évite de redéclencher le même tremplin en boucle
    };
  }

  const auSol = (e, C, marge) => e.vy === 0 && e.y <= C.BALL_R + marge;
  const enBoost = (e) => e.t < e.boostFin;
  const boostRestant = (e) => Math.max(0, e.boostFin - e.t);

  /* ---------- Collision bille / mur ----------
     Un mur est une latte d'épaisseur constante posée sur un segment : on le
     traite comme une capsule, c'est-à-dire le segment gonflé de sa
     demi-épaisseur. Les bouts arrondis et les angles entre segments d'un même
     arc sortent gratuitement de cette forme, sans le moindre cas
     particulier. La bille touche donc dès que son centre approche l'axe à
     moins de BALL_R + r. */
  function heurterMur(e, s, C, ev) {
    const vx = s.x2 - s.x1, vz = s.z2 - s.z1;
    const l2 = vx * vx + vz * vz;
    let t = l2 ? ((e.x - s.x1) * vx + (e.z - s.z1) * vz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    const dx = e.x - (s.x1 + vx * t);
    const dz = e.z - (s.z1 + vz * t);
    const portee = C.BALL_R + s.r;
    const d2 = dx * dx + dz * dz;
    if (d2 >= portee * portee) return;
    /* Centre pile sur l'axe : aucune normale à en tirer, on sort la bille par
       le flanc du mur plutôt que de la laisser coincée. */
    let d = Math.sqrt(d2) || 0.0001;
    let nx = dx / d, nz = dz / d;
    if (d2 < 1e-12 && l2) {
      const inv = 1 / Math.sqrt(l2);
      nx = -vz * inv; nz = vx * inv; d = 0;
    }
    const overlap = portee - d;
    e.x += nx * overlap;
    e.z += nz * overlap;
    const vn = e.vx * nx + e.vz * nz;
    if (vn < 0) {
      e.vx -= (1 + C.RESTITUTION) * vn * nx;
      e.vz -= (1 + C.RESTITUTION) * vn * nz;
      ev.push({ type: "impact", force: -vn });
    }
  }

  /* Un pas de simulation.
     g  : gravité dans le repère du plateau { x, y, z } (m/s²), y négatif
     dt : durée du pas (s)
     ev : tableau où sont ajoutés les événements du pas :
          { type: "impact", force }       choc contre un mur ou le rebord (m/s)
          { type: "tremplin", index }     la bille décolle
          { type: "boost" }               une dalle vient d'enclencher le turbo
          { type: "fleche", index }       un aiguillage réoriente la bille
          { type: "chute", gagne, index, x, z }  la bille bascule dans un trou
                                          (index -1 pour le trou d'arrivée)
     Après une chute, la bille n'est plus sur le plateau : le jeu cesse
     d'appeler pas() et anime lui-même la descente. */
  function pas(e, Z, g, dt, C, ev) {
    const BALL_R = C.BALL_R;
    e.t += dt;

    // Effet turbo actif ? La bille accélère deux fois plus vite
    const boosted = enBoost(e);

    // Une bille posée sur le plateau ROULE : seuls 5/7 de la gravité de pente
    // la font avancer, le reste passe dans sa rotation. En l'air (trampoline),
    // rien ne roule ni ne freine, la gravité de pente s'applique entière.
    const onGround = auSol(e, C, 0.002);
    const accel = (onGround ? C.ROLL_ACCEL : 1) * (boosted ? C.BOOST_FACTOR : 1);
    e.vx += g.x * accel * dt;
    e.vz += g.z * accel * dt;

    if (onGround) {
      // Amortissement visqueux : nul par défaut, la traînée de l'air étant
      // négligeable à cette échelle. exp() plutôt que (1 - k*dt) pour que le
      // réglage ne dépende pas de la cadence d'affichage (60, 72 ou 90 Hz).
      if (C.ROLL_DRAG > 0) {
        const k = Math.exp(-C.ROLL_DRAG * dt);
        e.vx *= k; e.vz *= k;
      }
      // Résistance au roulement : proportionnelle à la force qui plaque la
      // bille sur le plateau, donc à la composante NORMALE de la gravité
      // (-g.y = g·cos θ) et non à la gravité entière. Freinage plafonné :
      // il peut immobiliser la bille, jamais inverser sa course.
      const sp = Math.hypot(e.vx, e.vz);
      if (sp > 0) {
        const drop = Math.min(sp, C.ROLL_CRR * Math.max(0, -g.y) * dt);
        e.vx -= (e.vx / sp) * drop;
        e.vz -= (e.vz / sp) * drop;
      }
    }

    if (boosted) {
      const sp = Math.hypot(e.vx, e.vz);
      if (sp > C.BOOST_VMAX) { e.vx *= C.BOOST_VMAX / sp; e.vz *= C.BOOST_VMAX / sp; }
    }

    /* Déplacement en sous-pas de 3 mm au plus. La collision repousse la
       bille hors d'un mur vers sa face la plus proche : si un seul pas la
       portait au-delà du milieu d'une latte (demi-épaisseur + rayon, soit
       16 mm), elle ressortait de l'autre côté. Lancée à 0,9 m/s, la bille
       parcourt 30 mm pendant une frame lente de 33 ms. */
    const LIMIT = C.BOARD_SIZE / 2 - BALL_R;
    const nSous = Math.max(1, Math.ceil(Math.hypot(e.vx, e.vz) * dt / 0.003));
    const dtSous = dt / nSous;
    for (let s = 0; s < nSous; s++) {
      e.x += e.vx * dtSous;
      e.z += e.vz * dtSous;

      if (e.x >  LIMIT) { e.x =  LIMIT; ev.push({ type: "impact", force: Math.abs(e.vx) }); e.vx *= -C.RESTITUTION; }
      if (e.x < -LIMIT) { e.x = -LIMIT; ev.push({ type: "impact", force: Math.abs(e.vx) }); e.vx *= -C.RESTITUTION; }
      if (e.z >  LIMIT) { e.z =  LIMIT; ev.push({ type: "impact", force: Math.abs(e.vz) }); e.vz *= -C.RESTITUTION; }
      if (e.z < -LIMIT) { e.z = -LIMIT; ev.push({ type: "impact", force: Math.abs(e.vz) }); e.vz *= -C.RESTITUTION; }

      // Murs : ignorés si la bille saute assez haut pour passer par-dessus
      if (e.y - BALL_R < C.MAZE_WALL_H) {
        for (const m of Z.murs) heurterMur(e, m, C, ev);
      }
    }

    // Tremplins : au contact (au sol), la bille est propulsée en l'air
    let surTremplin = -1;
    for (let i = 0; i < Z.tremplins.length; i++) {
      const t = Z.tremplins[i];
      if (Math.hypot(e.x - t.x, e.z - t.z) < t.r * 0.6) { surTremplin = i; break; } // saut déclenché vers le centre de la toile
    }
    if (surTremplin >= 0 && surTremplin !== e.tremplinVerrou && e.vy === 0 && e.y <= BALL_R + 0.001) {
      e.vy = C.JUMP_V;
      e.tremplinVerrou = surTremplin;
      ev.push({ type: "tremplin", index: surTremplin });
    } else if (surTremplin < 0) {
      e.tremplinVerrou = -1;
    }

    // Dalles de vitesse : un contact déclenche l'effet turbo pour BOOST_MS
    if (Z.dalles.length && auSol(e, C, 0.002)) {
      for (const sz of Z.dalles) {
        // dalle possiblement en biais : on ramène la bille dans son repère
        const ex = e.x - sz.x, ez = e.z - sz.z;
        const travers = ex * sz.cos - ez * sz.sin, along = ex * sz.sin + ez * sz.cos;
        if (Math.abs(travers) < sz.hw && Math.abs(along) < sz.hd) {
          if (e.t >= e.boostFin) { // coup de fouet à l'activation
            const sp = Math.hypot(e.vx, e.vz);
            if (sp > 0.005) { e.vx *= 1.25; e.vz *= 1.25; }
            ev.push({ type: "boost" }); // seulement à l'activation, pas à chaque contact pendant l'effet
          }
          e.boostFin = e.t + C.BOOST_MS / 1000; // chaque contact relance la durée
          break;
        }
      }
    }

    // Zones fléchées : à l'entrée, tout l'élan est réorienté dans le sens de la flèche
    if (Z.fleches.length && auSol(e, C, 0.002)) {
      let dans = -1;
      for (let i = 0; i < Z.fleches.length; i++) {
        const az = Z.fleches[i];
        if (Math.abs(e.x - az.x) < az.half && Math.abs(e.z - az.z) < az.half) { dans = i; break; }
      }
      if (dans >= 0 && dans !== e.flecheVerrou) {
        const az = Z.fleches[dans];
        const sp = Math.hypot(e.vx, e.vz);
        const elan = Math.max(sp, C.FLECHE_ELAN);  // garde un minimum d'élan même si la bille arrivait lentement
        e.vx = az.dx * elan;              // vitesse conservée, direction = celle de la flèche
        e.vz = az.dz * elan;
        e.flecheVerrou = dans;
        ev.push({ type: "fleche", index: dans });
      } else if (dans < 0) {
        e.flecheVerrou = -1;
      }
    }

    // Phase aérienne (saut)
    if (e.vy !== 0 || e.y > BALL_R + 0.0005) {
      e.y += e.vy * dt;
      e.vy -= C.GRAVITY * dt;
      if (e.y <= BALL_R && e.vy < 0) {
        e.y = BALL_R;
        e.vy = 0;
      }
    }

    // Trous : la bille y bascule, ou s'en approche et s'y fait aspirer
    let aspiree = false;
    if (auSol(e, C, 0.002)) for (const h of Z.trous) {
      const dx = h.x - e.x;
      const dz = h.z - e.z;
      const d = Math.hypot(dx, dz);
      if (d < C.HOLE_R - BALL_R * 0.3) {
        ev.push({ type: "chute", gagne: h.gagne, index: h.index, x: h.x, z: h.z });
        return;
      }
      if (d < C.HOLE_R + BALL_R * 0.4) {
        aspiree = true;
        const pull = (C.HOLE_R + BALL_R * 0.4 - d) * C.TROU_ASPIRATION;
        e.vx += (dx / d) * pull * dt;
        e.vz += (dz / d) * pull * dt;
        e.y = BALL_R - (C.HOLE_R + BALL_R * 0.4 - d) * 0.15;
      }
    }
    if (auSol(e, C, 0.002)) for (const p of Z.ponts) {
      const ux = p.b.x - p.a.x, uz = p.b.z - p.a.z;
      const t = ((e.x - p.a.x) * ux + (e.z - p.a.z) * uz) / (ux * ux + uz * uz);
      if (t <= 0 || t >= 1) continue;
      if (Math.hypot(e.x - p.a.x - ux * t, e.z - p.a.z - uz * t) < C.HOLE_R - BALL_R * 0.3) {
        const h = t < 0.5 ? p.a : p.b;   // elle bascule dans le plus proche
        ev.push({ type: "chute", gagne: false, index: t < 0.5 ? p.ia : p.ib, x: h.x, z: h.z });
        return;
      }
    }
    if (!aspiree && e.y < BALL_R) {
      e.y = Math.min(BALL_R, e.y + 0.1 * dt);
    }
  }

  return { preparer, creerEtat, pas, auSol, enBoost, boostRestant };
})();

if (typeof module !== "undefined") module.exports = PhysiqueLabyrinthe;
