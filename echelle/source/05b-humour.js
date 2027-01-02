/* HUMOUR : les répliques des nains. {n} = le nain, {v} = l'autre, {ou} = le lieu. Jamais deux fois la même de suite. */
const BLAGUES = {
  marche: ['« C\'est encore loin, la mine ? »', '« J\'ai un caillou dans la botte. »', '« Je ne suis pas petit, je suis dense. »', '« Qui a pris le saucisson ? »', '« Mes genoux datent d\'avant la montagne. »', '« On chante ? » « Non. »', '« Par ma barbe, quelle côte ! »'],
  glace: ['{n} découvre la glisse artistique.', '« C\'était voulu ! » crie {n}.', 'Et hop, {n} retourne {ou}.', '{n} descend plus vite qu\'il n\'est monté.', 'La montagne 1, {n} 0.', '« Aïe. Ouille. Aïe. Ouille. »'],
  chute: ['{n} vérifie la gravité. Elle marche.', '« QUI A TOUCHÉ À ÇA ? »', '{n} emprunte le chemin court, vers le bas.', '« J\'étais dessus ! »'],
  trappe: ['CLAC ! {n} a trouvé la trappe.', '« Tiens, le sol a disparu. »', '« Très drôle. Vraiment. Très drôle. »', '{n} disparaît, puis réapparaît vexé.'],
  pousse: ['« Pousse-toi de là que je m\'y mette ! »', '{n} et {v} ne passeront pas Noël ensemble.', '« Pardon. Enfin, non. »', '{v} se prend un coup d\'épaule. Et un coup de casque.', '« Priorité à la barbe ! »'],
  hisse: ['« Monte. Et ne touche pas à mes tresses ! »', '« Tu as mangé quoi, une enclume ? »', '« Un, deux, trois… OUMPF ! »', '« Attention à la barbe, attention à la… AÏE ! »'],
  epaules: ['« Je vois ma maison d\'ici ! »', '« Descends, tu sens le fromage. »', '« On est grands, comme ça ! »'],
  marais: ['« Mes bottes neuves ! »', 'Ploc. Ploc. Schlourp.', '{n} prend un bain. Le premier de l\'année.', '« Quelque chose m\'a touché le pied. »'],
  ronces: ['« Ça pique, ça pique, ÇA PIQUE ! »', 'Épilation gratuite pour {n}.', '« Pas la barbe ! PAS LA BARBE ! »'],
  tunnel: ['« Enfin chez soi, sous terre ! »', '« Ça sent le cousin Bertold, ici. »', '« Baisse la tête. Ah non, pas besoin. »'],
  abri: ['« Une pause ? Une bière ? Les deux. »', '{n} pose ses fesses. Enfin.', '« Ici, personne ne m\'embête. »'],
  mine: ['« De l\'or ! Ah non, une poignée de porte. »', '{n} entre dans la mine et réclame le dîner.', '« Dernier arrivé fait la vaisselle ! »', '« Home sweet trou. »'],
  neige: ['PAF ! En pleine barbe.', '« Il y avait un caillou dedans ! »', '« C\'est pas du jeu ! »', '{n} mange de la neige.'],
  passe: ['« Hein ? Où ça ? Qui ça ? »', 'Rien dans les mains, tout dans la barbe.', '« J\'étais mieux là-bas. »'],
  avalanche: ['« QUI A ÉTERNUÉ ?! »', '« Atchoum. Oups. »', '« Courez, bande de tonneaux ! »'],
  rocher: ['BOUM. Livré sans notice.', '« On ne bouge plus. Le caillou non plus. »'], echelle: ['« Solide. Enfin, je crois. »', '« Il me reste une vis. C\'est normal ? »'], demonte: ['« Je l\'emprunte. Pour toujours. »', '« C\'était à quelqu\'un ? »'], ronces_: ['« Le jardin est fait. »'], corde: ['« Double nœud. Triple, même. »'], galerie_: ['« J\'ai creusé pour la cave. C\'est mieux. »'], garde: ['« Touche-moi et je le dis à ma mère. »', '« Lumière allumée, bagarre interdite. »'],
  de1: ['Un. Le dé aussi est petit.', 'Les genoux remercient.', 'Quelle épopée !'], de6: ['La bière doit être par là !', 'Même les genoux applaudissent.', '{n} n\'en revient pas.'], elan: ['« J\'ai vu une taverne ! »'], relance: ['« Le premier ne comptait pas. »'], pipe: ['« Un dé parfaitement honnête, juré. »'], deux: ['« En rang par deux ! Non, l\'autre deux. »'],
};
Object.assign(BLAGUES, {
  casque: ['« BONG ! Même pas mal. »', '« Mon casque ! Il était presque neuf. »', '{n} a la tête dure. Le casque aussi.', '« Merci maman, pour le casque. »'], sieste: ['« Rrrrr… pschhh… »', '« Cinq minutes… juste cinq… »', '« Rrrr… non, chef, je travaille… rrrr… »'],
  charge: ['« CHAAAAARGE ! »', '« Je ne sais pas m\'arrêter, poussez-vous ! »'], cafe: ['« Je vois à travers le temps. »', '« Encore un petit et je porte la montagne. »'], encore: ['Et on rejoue ! Le café fait effet.', 'Encore à toi. Tu trembles un peu.'], menage: ['« Tiens, mon autre chaussette. »', 'Tout à la poubelle, on recommence.'], perdu: ['Raté. Le nain regarde ses pieds.', 'Zéro. Il dira que c\'était prévu.', 'Perdu ! Il voulait juste rentrer dîner.'], flair: ['« Ça sent le ragoût, par là ! »'],
});
const ATTENTE = { 0: ['Marcel cherche ses lunettes. Elles sont sur son casque.', 'Marcel demande si c\'est à lui.', 'Marcel finit sa chope d\'abord.', 'Marcel lit ses cartes à l\'envers.'], 1: ['Mado se tresse la barbe en réfléchissant.', 'Mado sourit. Ce n\'est pas bon signe.', 'Mado affûte sa hache, l\'air de rien.', 'Mado compte sur ses doigts, puis sur les tiens.'], 2: ['Nino a déjà prévu ta prochaine erreur.', 'Nino consulte un parchemin. C\'est le menu.', 'Nino hoche la tête. Tout se passe comme prévu.', 'Nino te plaint, un peu.'] };
const Blague = (() => { const vus = {}; const tire = (k, L) => { let i; do i = Math.random() * L.length | 0; while (L.length > 1 && i === vus[k]); vus[k] = i; return L[i]; }; return { dit: (k, o = {}) => BLAGUES[k] ? tire(k, BLAGUES[k]).replace(/\{(\w+)\}/g, (_, c) => o[c] || '') : '', attente: m => tire('a' + m, ATTENTE[m]) }; })();
/* Partie perdue : un nain râle quand la tour s'écroule. Voix : sons/perdu_<langue>.mp3. */
const RALE = '« Roh, il prend la tête, ce jeu ! »';
/* RELANCES du conteur : « ils y vont, à la mine, par la grande forêt ? » Voix : sons/<groupe><rang>_<langue>.mp3 (silence si absent). */
const RELANCES = {
  traine: ['Alors, ces nains, ils y vont, à la mine ? Par la grande forêt, hein.', 'La graaande forêt ne va pas se traverser toute seule !', 'Vous y allez comment, à la mine ? En dormant ?', 'Je répète. Trois nains, la mine, la grande forêt. Ça vous dit quelque chose ?', 'À cette allure, la mine aura fermé.'],
  evenement: ['Et c\'est comme ça que vous comptez aller à la mine ?', 'J\'ai dit par la grande forêt. Pas sur les fesses !', 'Magnifique. La mine vous attendra. Longtemps.', 'Petit rappel. La mine, c\'est de l\'autre côté de la graaande forêt.', 'Ils y vont, à la mine ! En marche arrière, mais ils y vont.'],
  mine: ['Il y est allé ! À la mine ! Par la graaande forêt !', 'Un nain à la mine. Je n\'y croyais plus.', 'Et voilà ! La grande forêt, la mine, et même pas perdu.', 'Un de moins dans la forêt. Et les autres, ils y vont ou pas ?'],
};
