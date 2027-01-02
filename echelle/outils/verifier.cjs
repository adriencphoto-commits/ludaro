// Exécuter avec node outils/verifier.cjs, sans moteur 3D ni connexion réseau.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const lire = nom => fs.readFileSync(path.join(__dirname, '../source', nom + '.js'), 'utf8');
const code = ['01-regles', '02-briques', '05d-ligne'].map(lire).join('\n')
  + '\n' + lire('04-plateau').split('function creerPlateau')[0];
function verifier() {
  // Les cartes dé se jouent après le lancer, en plus de la carte normale d'avant.
  {
    const e = nouvellePartie(0), de = { type:'de', v:4, des:[4] };
    e.m[0] = ['deux','elan','double','elan'];
    const x = jouerCoup(e,actions(e)[0]).e, y = jouerCoup(x,de).e;
    assert(x.joue && !x.joueDe);
    assert.deepEqual(actions(y).map(c => c.carte).sort(),['double','elan']);
    const z = jouerCoup(y,actions(y).find(c => c.carte === 'elan')).e;
    assert.equal(z.de,6); assert.equal(z.reste,2);
    assert.equal(actions(z).length,0); // une seule carte dé par tour
    assert(!finTour(z).joueDe);
    // jouer une carte n'est jamais obligatoire, et la carte gardée reste en main
    e.m[0] = ['deux','elan']; assert(peutLancer(e));
    assert.deepEqual(jouerCoup(e,de).e.m[0],['deux','elan']);
    // après le dé, la carte normale gardée n'est plus jouable
    assert(!actions(jouerCoup(e,de).e).some(c => c.carte === 'deux'));
    // main pleine : pas de pioche ; sinon une carte
    for (const [n,apres] of [[5,5],[4,5]]) { const f = nouvellePartie(0); f.j = 1; f.m[0] = Array(n).fill('casque'); const g = finTour(f); assert.equal(g.j,0); assert.equal(g.m[0].length,apres); assert.equal(!g.pioche,n === 5); }
  }
  for (const n of [2,3,4]) {
    const e = nouvellePartie(0,n), de = { type:'de', v:4, des:[4] };
    e.m[0] = ['casque','neige'];
    assert(arbitrer(e,de)?.e.de);
    assert.equal(actions(jouerCoup(e,de).e).length,0);
    for (const k of ['deux','pipe','charge']) {
      e.m[0] = [k,'casque'];
      assert.equal(arbitrer(e,de)?.e.m[0].length,2);
      assert(!arbitrer(e,{type:'fin'}));
      const [c] = actions(e);
      if (n === 2) assert.equal(carteBot(e,1).carte,k);
      const x = arbitrer(e,c).e;
      assert(!arbitrer(x,c));
      assert(!actions(x).length);
      if (k === 'pipe') { assert.equal(x.de,c.v); assert(!arbitrer(x,de)); continue; }
      const y = arbitrer(x,de).e;
      assert.equal(y.reste,k === 'deux' ? 2 : 1);
      assert(!actions(y).length);
    }
    for (const k of APRES_DE) {
      e.m[0] = [k,'neige'];
      const carte = { type:'carte', carte:k, n:0, a:-1, id:-1 };
      assert(!actions(e).some(c => c.carte === k));
      assert(!arbitrer(e,carte));
      assert(peutLancer(e));
      assert(arbitrer(e,de));
      const y = jouerCoup(e,de).e;
      const [c] = actions(y);
      assert.equal(actions(y).length,1);
      assert.equal(c.carte,k);
      if (k === 'double') {
        assert.equal(jouerCoup(y,{...c,ok:true}).e.de,8);
        assert.equal(jouerCoup(y,{...c,ok:false}).e.reste,0);
      }
      const x = arbitrer(y,c).e;
      assert(!arbitrer(x,c));
      assert(!actions(x).length);
      if (k === 'elan') assert.equal(x.de,6);
      if (k === 'relance') {
        assert(arbitrer(x,de));
        const z = jouerCoup(x,de).e;
        assert.equal(z.de,4);
        assert(!arbitrer(z,de));
      } else assert(!arbitrer(x,de));
      const bouge = jouerCoup(y,trajets(y,0)[0]).e;
      assert(!actions(bouge).length);
      assert(!arbitrer(bouge,c));
      assert(!finTour(x).relance);
      assert([undefined,k].includes(carteBotApres(y,2)?.carte));
    }
  }
  // Une carte vise la pile, contrairement au déplacement du dé.
  const [a,,,b] = CASES.map((_,k) => k).filter(k => !estSur(k) && !enMontagne(k) && k > 0);
  for (const taille of [2,3]) {
    const e = nouvellePartie(0,4);
    e.glace = []; e.de = 0;
    e.m = [['neige','sieste','lanterne','passe','flair'],[],[],[]];
    const amis = [0,1,2].slice(0,taille), autres = [9,10,11].slice(0,taille);
    amis.forEach(i => mettre(e,i,a));
    autres.forEach(i => mettre(e,i,b));
    function carte(carte,id) {
      const c = actions(e).find(o => o.carte === carte && o.id === id);
      assert(c,carte);
      return jouerCoup(e,c);
    }
    for (const id of autres) {
      const r = carte('neige',id);
      assert.equal(r.E.filter(x => x.boule !== undefined).length,1);
      assert(autres.every(i => caseDe(r.e,i) === REPLI(b)));
      assert.deepEqual(carte('sieste',id).e.dodo,autres);
      const x = carte('passe',id).e;
      assert.deepEqual(x.t[a],autres);
      assert.deepEqual(x.t[b],amis);
    }
    assert.deepEqual(carte('lanterne',1).e.garde,amis);
    assert(amis.every(i => caseDe(carte('flair',0).e,i) === versAbri(e,0).at(-1)));
    assert.deepEqual(jouerCoup({...e,de:1},trajets(e,0,1)[0]).e.t[a],amis.slice(1));
    e.m[3] = ['casque'];
    assert.equal(carte('neige',9).e.t[b].length,1);
    e.garde = [10]; e.m[3] = [];
    assert.deepEqual(carte('neige',9).e.t[b],[10]);
    autres.forEach(i => mettre(e,i,0));
    assert.deepEqual(carte('sieste',9).e.dodo,[9]);
  }
  const contenu = m => m.slice().sort();
  const modele = contenu(paquet());
  assert.equal(modele.length, 30);
  assert.equal(modele.filter(c => c === 'passe').length, 1);
  assert.equal(new Set(modele).size, 24);
  for (let n = 2; n <= 4; n++) {
    const e = nouvellePartie(n - 1, n);
    for (let j = 0; j < n; j++) {
      assert.deepEqual(contenu([...e.m[j], ...e.p[j]]), modele);
      const vue = vuePrivee(e,j);
      assert(vue.p.flat().every(c => c === null));
      assert(vue.m.every((m,i) => i === j || m.every(c => c === null)));
      for (let de = 1; de <= 6; de++) {
        const destinations = i => trajets(e,i,de).map(c => c.c);
        assert.deepEqual(destinations(j * NB), destinations(0));
      }
    }
    assert.equal(trajets(e,0,1).length,3);
    const distance = k => k === MINE ? 0 : 1 + Math.min(...CASES[k].suite.map(distance));
    assert.equal(distance(0),45);
  }
  // D'un étage, on retombe toujours à l'abri qui est à son pied.
  TERRASSES.forEach((T,i) => T.forEach(k => assert.equal(REPLI(k), ID['fvkp'[i]])));
  // Passe-passe reste dans le même étage, ou en forêt.
  {
    const e = nouvellePartie(0); e.m[0] = ['passe','casque'];
    for (let x = 1; x < MINE; x++) for (let y = 1; y < MINE; y++) {
      if (x === y || estSur(x) || estSur(y)) continue;
      mettre(e,0,x); mettre(e,3,y);
      assert.equal(actions(e).length, REPLI(x) === REPLI(y) || !etage(x) && !etage(y) ? 1 : 0);
    }
  }
  // Aucun dé ne doit permettre de franchir une paroi sans passage.
  const e = nouvellePartie(0,4);
  for (let k=0;k<MINE;k++) {
    mettre(e,0,k);
    for (let de=1;de<=12;de++) for (const {c} of trajets(e,0,de)) {
      for (let i=1;i<c.length;i++) assert(CASES[c[i-1]].suite.includes(c[i]));
    }
  }
  SITES.forEach(([a,b],s) => {
    mettre(e,0,a);
    assert(!trajets(e,0,1).some(c => c.a === b));
    e.ech = [s];
    assert(trajets(e,0,1).some(c => c.a === b));
    e.ech = [];
    mettre(e,1,a);
    assert.equal(trajets(e,0,1).some(c => c.a === b && c.hisse),estEch(s));
    mettre(e,1,0);
  });
  mettre(e,0,ID.a3); mettre(e,1,ID.a4);
  assert(!trajets(e,0,2).some(c => c.a === ID.b6));
  e.de = 2;
  assert(!arbitrer(e,{type:'bouge', id:0,a:ID.b6}));
  for (const [s,[a,b]] of GAL.entries()) {
    mettre(e,0,a);
    assert(!trajets(e,0,1).some(c => c.a === b));
    e.gal = [s];
    assert(trajets(e,0,1).some(c => c.a === b));
    e.gal = [];
  }
  // Les ponts à poser ne recouvrent aucune case .
  for (const q of PENTES.filter(q => !q.ec)) CASES.forEach(c => { if (SITES[q.n].includes(c.i)) return;
    for (let t = .08; t <= .92; t += .01) { const m = q.en(t); assert(Math.hypot(POS[c.i][0] - m[0], POS[c.i][1] - m[2]) > .0305, c.nom + ' sous un pont'); } });
  console.log('Ordre du tour, piles, départs, cartes, passages et ponts vérifiés.');
}
const BABYLON = { Color3: { FromHexString: () => ({ toLinearSpace: () => ({r:1,g:1,b:1}) }) } };
class Net {}
eval(code + '\n(' + verifier.toString() + ')()');
