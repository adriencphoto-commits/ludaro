
/* ============================================================
   INVITER : envoyer le lien de la partie, et arriver par ce lien. Commun au Casse et au Pilote.
   Le lien est l'adresse du jeu suivie de #code. Rien ne part sans que la personne choisisse à qui l'envoyer.
   La page qui l'utilise a #b-inviter, #lien et #saisie. o.titre, o.texte(code) : le message. o.arriver() : montrer l'écran du téléphone
   ============================================================ */
const Inviter = o => {
  const b = $('b-inviter'), z = $('lien'), nom = b.textContent, recu = () => (/^#(\d{6})$/.exec(location.hash) || [])[1]; let t = 0;
  const dire = x => { b.textContent = x; clearTimeout(t); t = setTimeout(() => { b.textContent = nom; }, 3500); }, adresse = () => location.href.split(/[?#]/)[0] + '#' + net.code;
  b.onclick = async () => {
    const u = adresse(); z.hidden = true;
    if (navigator.share) try { await navigator.share({ title: o.titre, text: o.texte(net.code), url: u }); return; } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); dire('Lien copié, colle-le dans un message'); } catch (e) { z.hidden = false; z.value = u; z.focus(); z.select(); }
  };
  const ouvrir = () => { const c = recu(); if (!c || role) return; $('saisie').value = c; o.arriver(); }; addEventListener('hashchange', ouvrir); ouvrir();
  /* tant que l'autre n'est pas là, inviter passe avant entrer en VR */
  return { maj() { const seul = !net.on, prete = seul && !!net.code; b.hidden = !prete; if (!prete) z.hidden = true; $('b-vr').classList.toggle('fort', !seul); $('b-ecran').classList.toggle('fort', !seul && $('b-vr').hidden); } };
};
