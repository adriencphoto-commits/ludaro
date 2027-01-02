/* Fichier fabriqué par commun/reseau.py, ne pas le modifier ici. */
/* ============================================================
   L'IDENTITÉ : un prénom, une couleur, un couvre-chef.
   Gardés dans le navigateur, communs à tous les jeux du site.
   Fichier identique dans chaque jeu.
   ============================================================ */
const Id = (() => {
  const CLE = 'ludaro-moi', COUL = [['rouge', '#b3262e'], ['orange', '#d2691e'], ['jaune', '#e0ab2e'], ['vert', '#2f7d4f'], ['bleu', '#1f57b8'], ['violet', '#6d3a8f']], CHEFS = [['beret', (LANGUE==="en"?"Beret":LANGUE==="es"?"Boina":LANGUE==="eo"?"Bereto":'Béret')], ['casquette', (LANGUE==="en"?"Cap":LANGUE==="es"?"Gorra":LANGUE==="eo"?"Kaskedĉapo":'Casquette')], ['bonnet', (LANGUE==="en"?"Beanie":LANGUE==="es"?"Gorro":LANGUE==="eo"?"Trikĉapo":'Bonnet')], ['melon', (LANGUE==="en"?"Bowler":LANGUE==="es"?"Bombín":LANGUE==="eo"?"Melonĉapelo":'Melon')]];
  // tout ce qui vient de l'autre appareil est ramené à des valeurs connues
  const propre = m => ({ nom: String((m && m.nom) || '').normalize('NFC').replace(/[^\p{L}\p{N} '’.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12), c: Math.min(COUL.length - 1, Math.max(0, m && m.c | 0)), h: CHEFS.some(q => q[0] === (m && m.h)) ? m.h : 'beret' });
  let s = null; try { s = JSON.parse(localStorage.getItem(CLE) || 'null'); } catch (e) { }
  const moi = propre(s || { c: Math.floor(Math.random() * COUL.length), h: CHEFS[Math.floor(Math.random() * CHEFS.length)][0] });
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(moi)); } catch (e) { } }; if (!s) garder();
  const hex = q => COUL[(q || moi).c][1], accord = q => CHEFS.find(x => x[0] === q.h)[1].toLowerCase() + ' ' + (q.h === 'casquette' ? { vert: 'verte', bleu: 'bleue', violet: 'violette' }[COUL[q.c][0]] || COUL[q.c][0] : COUL[q.c][0]);

  /* le petit formulaire, posé dans la page de chaque jeu ; change() est appelé à chaque retouche */
  function champs(boite, change) {
    if (!boite) return; if (!champs.css) { champs.css = document.head.appendChild(document.createElement('style')); champs.css.textContent = '.identite summary{cursor:pointer;padding:6px 0;min-height:32px;text-decoration:underline;text-underline-offset:4px}.identite div{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.identite input{width:100%;-webkit-user-select:text;user-select:text;letter-spacing:0!important;text-transform:none!important;font-size:18px!important;font-weight:400!important}.identite .c button{width:44px;height:44px;min-height:44px;padding:0;border-radius:50%;border:3px solid transparent;box-shadow:inset 0 0 0 2px rgba(255,255,255,.55)}.identite .c button[aria-pressed=true]{outline:3px solid currentColor;outline-offset:2px}.identite .h button{flex:1 1 40%;min-height:44px}.identite .h button[aria-pressed=true]{box-shadow:inset 0 0 0 3px currentColor;font-weight:600}'; }
    const el = (t, o) => Object.assign(document.createElement(t), o), d = el('details', { className: 'identite', open: !moi.nom }), r = el('summary'), n = el('input', { type: 'text', maxLength: 12, placeholder: (LANGUE==="en"?"Your first name":LANGUE==="es"?"Tu nombre":LANGUE==="eo"?"Via antaŭnomo":'Ton prénom'), value: moi.nom, autocomplete: 'off', spellcheck: false }), c = el('div', { className: 'c' }), h = el('div', { className: 'h' }); n.setAttribute('aria-label', (LANGUE==="en"?"Your first name":LANGUE==="es"?"Tu nombre":LANGUE==="eo"?"Via antaŭnomo":'Ton prénom')); c.setAttribute('role', 'group'); c.setAttribute('aria-label', (LANGUE==="en"?"Your colour":LANGUE==="es"?"Tu color":LANGUE==="eo"?"Via koloro":'Ta couleur')); h.setAttribute('role', 'group'); h.setAttribute('aria-label', (LANGUE==="en"?"Your headgear":LANGUE==="es"?"Tu sombrero":LANGUE==="eo"?"Via kapvesto":'Ton couvre-chef'));
    const voir = () => { r.textContent = `${moi.nom || (LANGUE==="en"?"You":LANGUE==="es"?"Tú":LANGUE==="eo"?"Vi":'Toi')}, ${accord(moi)}`; for (const [i, b] of [...c.children].entries()) b.setAttribute('aria-pressed', i === moi.c); for (const [i, b] of [...h.children].entries()) b.setAttribute('aria-pressed', CHEFS[i][0] === moi.h); }, maj = () => { garder(); voir(); change && change(); };
    COUL.forEach(([l, x], i) => { const b = el('button', { type: 'button' }); b.style.background = x; b.setAttribute('aria-label', l); b.onclick = () => { moi.c = i; maj(); }; c.append(b); }); CHEFS.forEach(([k, l]) => { const b = el('button', { type: 'button', textContent: l }); b.onclick = () => { moi.h = k; maj(); }; h.append(b); });
    n.oninput = () => { moi.nom = propre({ nom: n.value }).nom; maj(); }; n.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); n.blur(); d.open = false; } }; const l = el('div'); l.append(n); d.append(r, l, c, h); boite.replaceChildren(d); voir();
  }

  /* les couvre-chefs, taillés pour un crâne de 16 cm centré en (0, -0.015, 0.07), visage vers -z */
  function chapeaux(scene, parent, mk) {
    const B = BABYLON, M = B.MeshBuilder, n = new B.TransformNode('couvre-chef', scene), tissu = mk('tissu du chapeau', '#b3262e', 0.85), noir = mk('ruban', '#15191d', 0.6), clair = mk('pompon', '#f2ead8', 0.95), G = {}; n.parent = parent;
    const pose = (g, m, mt, x, y, z) => { m.material = mt; m.parent = g; m.position.set(x, y, z); m.isPickable = false; return m; }, groupe = k => { const g = G[k] = new B.TransformNode(k, scene); g.parent = n; return g; }, calotte = (g, l, h, p, y, mt = tissu) => pose(g, M.CreateSphere('calotte', { diameterX: l, diameterY: h, diameterZ: p, segments: 18, slice: 0.5 }, scene), mt, 0, y, 0.072);
    { const g = groupe('beret'); pose(g, M.CreateSphere('beret', { diameterX: 0.215, diameterY: 0.115, diameterZ: 0.245, segments: 18 }, scene), tissu, 0.010, 0.084, 0.078).rotation.z = -0.14; pose(g, M.CreateCylinder('queue', { height: 0.024, diameter: 0.008 }, scene), tissu, 0.018, 0.147, 0.078); }
    { const g = groupe('casquette'); calotte(g, 0.182, 0.215, 0.218, 0.030); const v = pose(g, M.CreateCylinder('visière de casquette', { height: 0.009, diameter: 0.172, tessellation: 32 }, scene), noir, 0, 0.049, -0.022); v.rotation.x = 0.10; pose(g, M.CreateSphere('bouton', { diameter: 0.014, segments: 8 }, scene), noir, 0, 0.138, 0.072); }
    { const g = groupe('bonnet'); calotte(g, 0.184, 0.235, 0.222, 0.030); const t = pose(g, M.CreateTorus('revers', { diameter: 0.178, thickness: 0.038, tessellation: 28 }, scene), tissu, 0, 0.040, 0.072); t.scaling.set(1, 1.15, 1.18); pose(g, M.CreateSphere('pompon', { diameter: 0.062, segments: 10 }, scene), clair, 0, 0.166, 0.072); }
    { const g = groupe('melon'); calotte(g, 0.186, 0.265, 0.224, 0.036); const b = pose(g, M.CreateTorus('bord', { diameter: 0.232, thickness: 0.026, tessellation: 32 }, scene), tissu, 0, 0.044, 0.072); b.scaling.set(1, 0.55, 1.14); const r = pose(g, M.CreateCylinder('ruban', { height: 0.026, diameterBottom: 0.188, diameterTop: 0.184, tessellation: 28 }, scene), noir, 0, 0.060, 0.072); r.scaling.z = 1.2; }
    return { n, tissu, G, mettre(q) { for (const k in G) G[k].setEnabled(k === q.h); tissu.albedoColor = B.Color3.FromHexString(hex(q)).toLinearSpace(); } };
  }

  /* la plaque au-dessus de la tête : le prénom, dans sa couleur ; elle se tourne vers toi */
  function plaque(scene, parent, police = 'system-ui, sans-serif', k = 1) {
    const B = BABYLON, W = 0.30 * k, H = 0.075 * k, t = new B.DynamicTexture((LANGUE==="en"?"first name":LANGUE==="es"?"nombre":LANGUE==="eo"?"antaŭnomo":'prénom'), { width: 512, height: 128 }, scene, true), m = B.MeshBuilder.CreatePlane((LANGUE==="en"?"first name":LANGUE==="es"?"nombre":LANGUE==="eo"?"antaŭnomo":'prénom'), { width: W, height: H, sideOrientation: B.Mesh.DOUBLESIDE }, scene), a = new B.StandardMaterial((LANGUE==="en"?"first name":LANGUE==="es"?"nombre":LANGUE==="eo"?"antaŭnomo":'prénom'), scene), inv = new B.Matrix(), c = new B.Vector3(); t.hasAlpha = true;
    a.disableLighting = true; a.emissiveTexture = t; a.opacityTexture = t; a.diffuseColor = a.specularColor = a.emissiveColor = B.Color3.Black(); a.backFaceCulling = false; a.fogEnabled = false; a.imageProcessingConfiguration = new B.ImageProcessingConfiguration(); const uv = m.getVerticesData('uv'), pos = m.getVerticesData('position'), nor = m.getVerticesData('normal'); for (let i = 0; i < uv.length / 2; i++) uv[i * 2] = nor[i * 3 + 2] > 0 ? pos[i * 3] / W + 0.5 : 0.5 - pos[i * 3] / W; m.setVerticesData('uv', uv); m.material = a; m.parent = parent; m.isPickable = false; m.setEnabled(false); let vu = '';
    return { m, ecrire(q) { const cle = q ? q.nom + q.c : ''; if (cle === vu) return; vu = cle; m.nom = q && q.nom; const g = t.getContext(); g.clearRect(0, 0, 512, 128); if (m.nom) { g.font = `600 64px ${police}`; const l = Math.min(500, g.measureText(q.nom).width + 64), x = 256 - l / 2; g.fillStyle = hex(q); g.beginPath(); g.moveTo(x + 52, 12); g.arcTo(x + l, 12, x + l, 116, 52); g.arcTo(x + l, 116, x, 116, 52); g.arcTo(x, 116, x, 12, 52); g.arcTo(x, 12, x + l, 12, 52); g.fill(); g.fillStyle = q.c === 2 ? '#1c1408' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.nom, 256, 68, 440); } t.update(); },
      placer(on, x, y, z) { on = !!(on && m.nom); m.setEnabled(on); if (!on) return; m.position.set(x, y, z); const cam = scene.activeCamera; if (m.parent) { m.parent.computeWorldMatrix(true).invertToRef(inv); B.Vector3.TransformCoordinatesToRef(cam.globalPosition, inv, c); } else c.copyFrom(cam.globalPosition); m.rotation.y = Math.atan2(c.x - x, c.z - z); } };
  }

  /* la voix rendue visible : v monte vite, retombe doucement */
  const lueur = { v: 0, suivre(niveau, dt) { const b = Math.min(1, Math.sqrt(Math.max(0, niveau)) * 2.2); this.v += (b - this.v) * (1 - Math.exp(-dt * (b > this.v ? 28 : 7))); if (this.v < 0.004) this.v = 0; return this.v; }, teindre(m, q) { const c = BABYLON.Color3.FromHexString(hex(q)).toLinearSpace(), k = this.v * 3.2, w = this.v * 0.14; m.emissiveColor.set(c.r * k + w, c.g * k + w, c.b * k + w); } };
  /* l'ami en casque : couvre-chef et prénom posés sur sa tête, visière qui s'éclaire quand il parle */
  function habiller(scene, tete, mk, visiere, police) {
    const ch = chapeaux(scene, tete, mk), pl = plaque(scene, tete.parent, police); let vu = '';
    return { vivre(q, niveau, dt, plaqueVue = true) { const cle = q.nom + q.c + q.h; if (cle !== vu) { vu = cle; ch.mettre(q); pl.ecrire(q); } lueur.suivre(niveau, dt); lueur.teindre(visiere, q); const p = tete.position; pl.placer(plaqueVue, p.x, p.y + 0.27, p.z + 0.03); } };
  }
  return { moi, propre, hex, accord, champs, chapeaux, plaque, habiller, lueur, COUL, CHEFS, dire: () => ({ k: 'moi', nom: moi.nom, c: moi.c, h: moi.h }), inconnu: () => ({ nom: '', c: 4, h: 'beret' }) };
})();

/* La voix : micro coupé par défaut, liaison directe négociée par le canal du jeu. */
class Voice {
  constructor(net) { this.net = net; this.mic = false; this.foe = false; this.hear = true; this.stream = null; this.pc = null; this.audio = null; this.onChange = () => { }; }
  async toggle() {
    if (!this.net.on || this.asking) return; this.err = '';
    if (!this.stream) {
      this.asking = true;
      try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
      catch (e) { this.err = (LANGUE==="en"?"Microphone blocked. Allow it in your browser settings.":LANGUE==="es"?"Micrófono denegado. Autorízalo en los ajustes del navegador.":LANGUE==="eo"?"Mikrofono rifuzita. Permesu ĝin en la agordoj de la retumilo.":'Micro refusé. Autorise-le dans les réglages du navigateur.'); this.onChange(); return; } finally { this.asking = false; }
      if (!this.net.on) return this.quit();
      this.mic = true; this.attach();
    } else this.mic = !this.mic;
    for (const t of this.stream.getTracks()) t.enabled = this.mic;
    this.net.tell({ k: 'mic', v: this.mic }); this.onChange();
  }
  // L'hôte propose toujours, l'invité répond : pas de négociation croisée. Ouvrir ou couper un micro ne renégocie rien.
  attach() { if (this.pc) this.plug(); else if (this.net.host) this.offer(); else this.net.tell({ k: 'rtc', go: 1 }); }
  plug() { const t = this.pc && this.pc.getTransceivers()[0], a = this.stream && this.stream.getAudioTracks()[0]; if (t && a && t.sender.track !== a) t.sender.replaceTrack(a).catch(() => { }); }
  make(id) {
    if (this.pc) this.pc.close(); const p = this.net.peer, pc = this.pc = new RTCPeerConnection((p && p.options && p.options.config) || {}); this.id = id; this.early = [];
    pc.onicecandidate = e => { if (e.candidate && this.pc === pc) this.net.tell({ k: 'rtc', id, c: e.candidate.toJSON() }); };
    pc.ontrack = e => { const a = this.audio || (this.audio = new Audio()); a.autoplay = true; a.srcObject = new MediaStream([e.track]); a.muted = !this.hear; a.play().catch(() => addEventListener('pointerdown', () => a.play().catch(() => { }), { once: true })); };
    return pc;
  }
  async offer() {
    const id = (this.last = (this.last || 0) + 1) + Date.now(), pc = this.make(id);
    try { pc.addTransceiver('audio', { direction: 'sendrecv' }); this.plug(); await pc.setLocalDescription(await pc.createOffer()); if (this.pc === pc) this.net.tell({ k: 'rtc', id, d: { type: 'offer', sdp: pc.localDescription.sdp } }); } catch (e) { }
  }
  signal(m) {
    if (m.k === 'mic') { this.foe = !!m.v; this.onChange(); return; }
    this.queue = (this.queue || Promise.resolve()).then(() => this.apply(m)).catch(() => { }); // dans l'ordre
  }
  async apply(m) {
    if (!this.net.on || this.net.cut) return; const d = m.d, ok = d && typeof d.sdp === 'string' && d.sdp.length < 60000;
    if (m.go && this.net.host) { if (!this.pc) await this.offer(); return; }
    if (ok && d.type === 'offer' && !this.net.host) {
      const pc = this.make(m.id); await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp }); const t = pc.getTransceivers()[0]; if (t) t.direction = 'sendrecv'; this.plug();
      await pc.setLocalDescription(await pc.createAnswer()); this.net.tell({ k: 'rtc', id: m.id, d: { type: 'answer', sdp: pc.localDescription.sdp } });
    } else if (ok && d.type === 'answer' && this.net.host && this.pc && m.id === this.id) { await this.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }); for (const c of this.early.splice(0)) await this.pc.addIceCandidate(c); }
    else if (m.c && this.pc && m.id === this.id) { if (this.pc.remoteDescription) await this.pc.addIceCandidate(m.c); else this.early.push(m.c); }
  }
  // volume de la voix reçue, de 0 à 1 : lu dans les paquets, sans toucher au son
  niveau() { if (!this.foe || !this.pc) return 0; try { const r = this.pc.getReceivers()[0], q = r && r.getSynchronizationSources ? r.getSynchronizationSources()[0] : null; return q && performance.timeOrigin + performance.now() - q.timestamp < 600 || q && performance.now() - q.timestamp < 600 ? q.audioLevel || 0 : 0; } catch (e) { return 0; } }
  setHear(v) { this.hear = v; if (this.audio) this.audio.muted = !v; }
  cut() { if (this.pc) this.pc.close(); this.pc = null; this.queue = null; if (this.audio) this.audio.srcObject = null; this.foe = false; }
  back() { if (this.stream) { this.attach(); this.net.tell({ k: 'mic', v: this.mic }); } }
  quit() { this.cut(); if (this.stream) for (const t of this.stream.getTracks()) t.stop(); this.stream = null; this.mic = false; this.err = ''; }
}


/* ============================================================
   LE SALON : jouer en ligne de deux à quatre, liaison directe
   entre navigateurs (WebRTC). PeerJS ne sert qu'à se trouver.
   L'hôte est au centre : il accepte ou refuse chaque arrivée,
   relie les invités entre eux, peut exclure et fermer la partie.
   Original : ludaro/commun/salon.js, à reporter dans les copies.
   Le jeu fournit VERSION et PROTO avant ce fichier, plus Id et Voice.
   Un siège est un numéro de 0 à 3. L'hôte a le 0.
   Chaque message reçu porte d, le siège de son auteur. C'est l'hôte
   qui l'écrit, un invité ne peut donc pas parler à la place d'un autre.
   ============================================================ */
const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', GARDE = 180000;

/* Trop de codes faux : on attend 5 minutes, puis 10, 20… une heure au plus. Le compte est commun aux jeux du site. */
const ESSAIS = {
  MAX: 5, FENETRE: 6e5, PAUSE: 3e5, PLAFOND: 36e5, cle: 'ludaro-essais', mem: null,
  lire() {
    let e = this.mem; const now = Date.now(); try { e = JSON.parse(localStorage.getItem(this.cle) || 'null') || e; } catch (x) { } e = e || {};
    const fin = Math.min(+e.fin || 0, now + this.PLAFOND);
    return { t: (Array.isArray(e.t) ? e.t : []).filter(x => x <= now && now - x < this.FENETRE), fin, n: now - fin < 864e5 ? Math.min(+e.n || 0, 9) : 0 };
  },
  noter(e) { this.mem = e; try { localStorage.setItem(this.cle, JSON.stringify(e)); } catch (x) { } },
  attente() { return Math.max(0, this.lire().fin - Date.now()); },
  faux() { // rend le nombre d'essais qui restent
    const e = this.lire(); e.t.push(Date.now()); const reste = this.MAX - e.t.length;
    if (reste <= 0) { e.fin = Date.now() + Math.min(this.PLAFOND, this.PAUSE * 2 ** e.n); e.n++; e.t = []; }
    this.noter(e); return Math.max(0, reste);
  },
  bon() { this.noter({ t: [], fin: 0, n: 0 }); },
  mot() { const m = Math.ceil(this.attente() / 60000); return (LANGUE==="en"?`Too many wrong codes. Try again in ${m} minute${m > 1 ? 's' : ''}.`:LANGUE==="es"?`Demasiados códigos erróneos. Prueba de nuevo en ${m} minuto${m > 1 ? 's' : ''}.`:LANGUE==="eo"?`Tro da malĝustaj kodoj. Reprovu post minutoj: ${m}.`:`Trop de codes faux. Réessaie dans ${m} minute${m > 1 ? 's' : ''}.`); }
};
const JETON = /^[a-z0-9]{16,60}$/, tirage = n => Array.from(crypto.getRandomValues(new Uint32Array(n))), secret = () => tirage(5).map(x => x.toString(36).padStart(7, '0')).join('');
/* ============================================================
   RELAIS DE SECOURS : quand la liaison directe échoue, les messages passent
   par un serveur MQTT public, chiffrés de bout en bout. Il n'est ouvert que dans ce cas.
   L'objet imite une liaison PeerJS, donc le reste du code ne change pas.
   ============================================================ */
const RELAIS = window.RELAIS_TEST || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
class Relais {
  constructor(jeton, hote, metadata, pret) { this.relais = true; this.open = false; this.metadata = metadata; this.hote = hote; this.pret = pret; this.f = {}; this.L = []; this.n = 0; this.vus = new Map(); this.file = this.lus = this.cles(jeton).then(() => { if (!this.mort) this.L = RELAIS.map(u => this.joindre(u)); }).catch(() => this.close(true)); this.t = setInterval(() => { for (const s of this.L) if (s.abonne) this.choisi ? s === this.choisi ? !this.open && this.pub(s, 0, hote ? 'oui' : 'choix') : 0 : hote && this.pub(s, 0, 'salut'); }, 400); this.vie = setInterval(() => { for (const s of this.L) if (s.abonne && s.w.readyState === 1) s.w.send(new Uint8Array([0xC0, 0])); }, 20000); }
  on(n, f) { (this.f[n] = this.f[n] || []).push(f); } dire(n, x) { for (const f of this.f[n] || []) f(x); }
  static champ(t) { const b = typeof t === 'string' ? new TextEncoder().encode(t) : t; return [b.length >> 8, b.length & 255, ...b]; }
  static paquet(tete, corps) { const n = [tete]; let l = corps.length; do { let o = l % 128; l = Math.floor(l / 128); if (l) o |= 128; n.push(o); } while (l); const p = new Uint8Array(n.length + corps.length); p.set(n); p.set(corps, n.length); return p; }
  joindre(u) {
    const s = { u, tampon: new Uint8Array(0), abonne: false }, R = Relais; let w; try { w = s.w = new WebSocket(u, 'mqtt'); } catch (e) { return { w: {}, abonne: false }; } w.binaryType = 'arraybuffer';
    w.onopen = () => w.send(R.paquet(0x10, [...R.champ('MQTT'), 4, 2, 0, 45, ...R.champ('ludaro' + tirage(2).map(x => x.toString(36)).join(''))]));
    w.onmessage = e => { const b = new Uint8Array(e.data), t = new Uint8Array(s.tampon.length + b.length); t.set(s.tampon); t.set(b, s.tampon.length); s.tampon = t; this.lire(s); }; w.onclose = () => { s.abonne = false; if (s === this.choisi && this.open) this.close(true); }; return s;
  }
  lire(s) {
    for (;;) { const b = s.tampon; if (b.length < 2) return; let l = 0, m = 1, i = 1, o; do { if (i >= b.length) return; if (i > 4) return s.w.close(); o = b[i++]; l += (o & 127) * m; m *= 128; } while (o & 128); if (l > 65536) return s.w.close(); if (b.length < i + l) return; const type = b[0] >> 4, c = b.slice(i, i + l); s.tampon = b.slice(i + l);
      if (type === 2) { if (c[1] === 0) s.w.send(Relais.paquet(0x82, [0, 1, ...Relais.champ(this.la), 0])); else s.w.close(); } else if (type === 9) s.abonne = true; else if (type === 3) { const n = c[0] << 8 | c[1], q = (b[0] >> 1 & 3) ? 2 : 0; this.recu(s, c.slice(2 + n + q)); } }
  }
  /* Rien ne passe en clair : du jeton, connu des deux appareils seulement, on tire l'adresse et la clé (AES-GCM).
     Chaque message porte son sens, son époque et son numéro, donc un message copié ou renvoyé est jeté. */
  async cles(jeton) {
    const brut = await crypto.subtle.importKey('raw', new TextEncoder().encode(jeton), 'HKDF', false, ['deriveBits', 'deriveKey']), o = info => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode(info) });
    const lieu = Array.from(new Uint8Array(await crypto.subtle.deriveBits(o('ludaro lieu'), brut, 128)), x => x.toString(16).padStart(2, '0')).join(''), c = sens => crypto.subtle.deriveKey(o('ludaro ' + sens), brut, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const [h, i] = await Promise.all([c('hote'), c('invite')]); this.kIci = this.hote ? h : i; this.kLa = this.hote ? i : h; this.ici = `ludaro/${lieu}/${this.hote ? 'h' : 'c'}`; this.la = `ludaro/${lieu}/${this.hote ? 'c' : 'h'}`; this.epoque = crypto.getRandomValues(new Uint8Array(8));
  }
  /* un message : époque (8) et numéro (4), qui font le vecteur, puis le texte chiffré. Dedans, premier octet : 0 poignée de main, 1 texte, 2 mesures, 3 fin */
  pub(s, genre, x) {
    if (!s || !s.w || s.w.readyState !== 1) return; const b = typeof x === 'string' ? new TextEncoder().encode(x) : new Uint8Array(x), clair = new Uint8Array(b.length + 1); clair[0] = genre; clair.set(b, 1); const iv = new Uint8Array(12); iv.set(this.epoque); new DataView(iv.buffer).setUint32(8, ++this.n);
    this.file = this.file.then(async () => { const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.kIci, clair)), t = Relais.champ(this.ici), p = new Uint8Array(t.length + 12 + c.length); p.set(t); p.set(iv, t.length); p.set(c, t.length + 12); if (s.w.readyState === 1) s.w.send(Relais.paquet(0x30, p)); }).catch(() => { });
  }
  recu(s, d) { if (d.length > 28 && !this.mort) this.lus = this.lus.then(() => this.ouvrirLettre(s, d)).catch(() => { }); }
  async ouvrirLettre(s, d) {
    const iv = d.slice(0, 12), e = s.u + Array.from(iv.slice(0, 8)), n = new DataView(iv.buffer).getUint32(8); let c; try { c = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, this.kLa, d.slice(12))); } catch (x) { return; }
    if (n <= (this.vus.get(e) || 0) || this.amiE && this.amiE !== e && s === this.choisi && this.open) return; this.vus.set(e, n); this.lettre(s, c); if (this.open && !this.amiE && s === this.choisi) this.amiE = e;
  }
  lettre(s, d) {
    const g = d[0], x = d.slice(1); if (g === 0) { const m = new TextDecoder().decode(x); if (!this.hote && m === 'salut' && !this.choisi) { this.choisi = s; this.pub(s, 0, 'choix'); } else if (this.hote && m === 'choix') { if (!this.choisi) this.choisi = s; if (s === this.choisi) { this.pub(s, 0, 'oui'); this.ouvrir(); } } else if (!this.hote && m === 'oui' && s === this.choisi) this.ouvrir(); return; }
    if (!this.open || s !== this.choisi) return; if (g === 1) { let m; try { m = JSON.parse(new TextDecoder().decode(x)); } catch (e) { return; } this.dire('data', m); } else if (g === 2 && this.mesure) this.mesure(x.buffer); else if (g === 3) this.close(true);
  }
  ouvrir() { if (this.open || this.mort) return; this.open = true; for (const s of this.L) if (s !== this.choisi && s.w.close) s.w.close(); this.pret(this); }
  send(m) { this.pub(this.choisi, 1, JSON.stringify(m)); }
  mesurer(buf) { const n = performance.now(); if (n - (this.tm || 0) < 95) return; this.tm = n; this.pub(this.choisi, 2, buf); }
  close(muet) { if (this.mort) return; this.mort = true; if (!muet && this.open) this.pub(this.choisi, 3, ''); const o = this.open; this.open = false; clearInterval(this.t); clearInterval(this.vie); setTimeout(() => { for (const s of this.L) if (s.w.close) s.w.close(); }, 200); if (o) this.dire('close'); }
}


class Net {
  constructor(prefixe, cle, max = 4) { // prefixe : le jeu ; cle : où garder la partie si la page se recharge
    this.prefixe = prefixe; this.cle = cle; this.max = max; this.lat = 0.03; this.change = () => { }; this.dit = () => { }; this.sauve = () => null; this.occupe = () => false; this.vider(); this.err = this.status = this.code = ''; this.voix = new Voix(this);
  }
  vider() { this.on = this.host = this.ferme = this.parRelais = false; this.jeton = ''; this.moi = 0; this.cut = 0; this.seq = 0; this.conn = this.f = null; this.places = new Map(); this.demandes = []; this.vu = -1; }

  /* ---------- qui est là : une place = { s, q identité, la reliée, pret, relais, geste, gesteT, seq } ; chez l'hôte, aussi j jeton, c liaison, f canal rapide, last, coupe ---------- */
  autres() { return [...this.places.values()].filter(p => p.s !== this.moi).sort((a, b) => a.s - b.s); }
  get n() { return this.autres().length + 1; }
  place(s) { return this.places.get(s); }
  nomDe(s) { const p = this.places.get(s); return s === this.moi ? (LANGUE==="en"?"You":LANGUE==="es"?"Tú":LANGUE==="eo"?"Vi":'Toi') : p && p.q.nom || (this.autres().length > 1 ? (LANGUE==="en"?`Player ${s + 1}`:LANGUE==="es"?`Jugador ${s + 1}`:LANGUE==="eo"?`Ludanto ${s + 1}`:`Joueur ${s + 1}`) : (LANGUE==="en"?"Your friend":LANGUE==="es"?"Tu amigo":LANGUE==="eo"?"Via amiko":'Ton ami')); }
  get vis() { return this.places.get(this.vu) || this.autres()[0]; } // celui que le jeu montre en ce moment
  get autre() { const p = this.vis; return p ? p.q : Id.inconnu(); }
  get geste() { const p = this.vis; return p ? p.geste : null; }
  get frais() { const p = this.vis; return !!(this.on && !this.cut && p && p.geste && performance.now() - p.gesteT < 1500); }
  get tousPrets() { const L = this.autres(); return L.length > 0 && L.every(p => p.la && p.pret); }
  retardataires() { return this.autres().filter(p => !p.la || !p.pret); }

  presenter() { if (!this.on) return; const q = Id.propre(Id.dire()), p = this.places.get(this.moi); if (p) p.q = q; if (this.host) this.publier(); else this.versHote({ k: 'moi', ...q }); }
  lib() { return window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = PEER_LIB; s.integrity = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu'; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.append(s); }); }
  set(st) { this.status = st; this.change(); }
  options() { return { ...(window.PEER_OPT || {}) }; }
  async open(id) {
    await this.lib(); return new Promise((ok, no) => {
      const p = new Peer(id, this.options()), t = setTimeout(() => { p.destroy(); no(new Error('delai')); }, 12000); this.peer = p;
      p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); no(e); if (this.peer === p && this.fail) this.fail(e); });
      p.on('disconnected', () => { if (this.peer === p && !p.destroyed) setTimeout(() => { try { if (p.disconnected && !p.destroyed) p.reconnect(); } catch (e) { } }, 800); });
      p.on('connection', c => this.arrive(c));
    });
  }

  /* ============ côté hôte ============ */
  async create() {
    this.close(true); this.host = true; this.places.set(0, { s: 0, q: Id.propre(Id.dire()), la: true }); this.set('ouverture');
    for (let k = 0; k < 4; k++) { const code = String(tirage(1)[0] % 1e6).padStart(6, '0'); try { await this.open(this.prefixe + code); this.code = code; clearInterval(this.beat); this.beat = setInterval(() => this.pulse(), 1000); this.tick = performance.now(); this.set('attente'); return; } catch (e) { if (this.peer) this.peer.destroy(); if (e.type !== 'unavailable-id') return this.error(e); } } this.error(new Error('code'));
  }
  // une liaison arrive : on ne lui dit rien, et rien ne s'affiche, tant qu'elle ne s'est pas présentée
  arrive(c) {
    if (!this.host) return c.close(); const m = c.metadata || {}; this.entrants = (this.entrants || []).filter(x => performance.now() - x < 10000); if (this.entrants.length > 12) return c.close(); this.entrants.push(performance.now());
    this.ecouter(c); if (JETON.test(m.r || '')) setTimeout(() => { if (this.host && !c.open && this.peer) this.ecouter(new Relais(m.r, true, m, q => q.dire('open'))); }, m.f ? 300 : 2500);
  }
  ecouter(c) {
    let qui = null, n = 0, t0 = performance.now(); const x = { c, id: secret(), f: null }, fini = setTimeout(() => { if (!qui) this.congedier(c); }, 40000);
    c.on('open', () => this.rapide(c, x, p => { if (qui && qui.c === c) this.gesteDe(qui, p); }));
    c.on('data', m => {
      if (!this.host || !m || typeof m !== 'object') return; const now = performance.now(); if (now - t0 > 1000) { t0 = now; n = 0; } if (++n > 150) return c.close(); // personne ne parle autant
      if (qui) { if (qui.c === c) this.message(qui, m); return; }
      if (m.k !== 'salut' || x.vu) return; x.vu = true; clearTimeout(fini); if (+m.p !== PROTO) return this.congedier(c, 'version');
      const p = JETON.test(m.j || '') && [...this.places.values()].find(q => q.j === m.j), asseoir = p2 => { qui = p2; this.asseoir(p2, x); };
      if (p) return asseoir(p); if (m.j) return this.congedier(c, 'exclu'); const non = this.refus(); if (non) return this.congedier(c, non);
      x.q = Id.propre(m); x.oui = () => { const s = [1, 2, 3].find(i => i < this.max && !this.places.has(i)); if (!s) return this.congedier(c, 'complet'); const p2 = { s, q: x.q, j: secret() }; this.places.set(s, p2); asseoir(p2); }; this.demandes.push(x); c.send({ k: 'patiente' }); this.dit({ k: '_demande' }); this.change();
    });
    c.on('close', () => { clearTimeout(fini); if (qui) { if (qui.c === c) this.couper(qui); } else this.oublierDemande(x); });
    c.on('error', () => { if (qui && qui.c === c) this.couper(qui); });
  }
  refus() { return this.occupe() ? 'encours' : this.places.size + this.demandes.length >= this.max ? 'complet' : this.ferme ? 'ferme' : ''; }
  congedier(c, k) { try { if (k && c.open) c.send({ k }); } catch (e) { } setTimeout(() => { try { c.close(); } catch (e) { } }, k ? 500 : 0); }
  oublierDemande(x) { const i = this.demandes.indexOf(x); if (i < 0) return; this.demandes.splice(i, 1); this.dit({ k: '_demande' }); this.change(); }
  accepter(x) { if (!this.demandes.includes(x)) return; this.oublierDemande(x); if (this.occupe()) this.congedier(x.c, 'encours'); else if (x.c.open) x.oui(); this.change(); }
  refuser(x) { if (!this.demandes.includes(x)) return; this.oublierDemande(x); this.congedier(x.c, 'refus'); }
  exclure(s) { const p = this.places.get(s); if (!this.host || !p || !s) return; this.congedier(p.c || { close() { } }, 'exclu'); this.sortir(p); }
  verrouiller(v) { this.ferme = !!v; this.change(); }
  asseoir(p, x) { // il s'assoit, ou il revient après une coupure
    const av = p.c, encore = p.deja; p.c = x.c; p.f = x.f; p.la = p.deja = true; p.pret = false; p.coupe = 0; p.seq = -1; p.geste = null; p.relais = !!x.c.relais; p.last = performance.now(); if (av && av !== x.c) try { av.close(); } catch (e) { }
    p.c.send({ k: 'bonjour', v: VERSION, p: PROTO, s: p.s, j: p.j }); const premier = !this.on; this.on = true; this.err = ''; this.publier(); if (premier) this.set('connecte'); this.voix.maj(); this.dit(premier && !encore ? { k: '_connecte', d: p.s } : { k: encore ? '_retour' : '_arrive', d: p.s }); this.change();
  }
  message(p, m) {
    p.last = performance.now(); const k = m.k; if (typeof k !== 'string' || k[0] === '_' || ['places', 'bonjour', 'fini', 'exclu'].includes(k)) return;
    if (k === 'vie') { if (Number.isFinite(m.t)) this.a(p, { k: 'echo', t: m.t }); return; } if (k === 'echo') return this.delai(m); if (k === 'adieu') return this.sortir(p); if (k === 'moi') { p.q = Id.propre(m); return this.publier(); }
    if (k === 'pret') { p.pret = !!m.v; p.info = m.i; this.publier(); return this.dit({ k: 'pret', v: p.pret, d: p.s }); }
    m.d = p.s; if (k === 'rtc') { if (m.a === 0) this.voix.signal(m); else { const q = this.places.get(m.a); if (q && q !== p) this.a(q, m); } return; }
    for (const q of this.autres()) if (q !== p) this.a(q, m); if (k === 'mic') this.voix.signal(m); else this.dit(m);
  }
  publier() { if (!this.host) return; const L = [...this.places.values()].map(p => ({ s: p.s, nom: p.q.nom, c: p.q.c, h: p.q.h, la: !!p.la, pret: p.s ? !!p.pret : !!this.ici, r: !!p.relais })); for (const p of this.autres()) this.a(p, { k: 'places', L }); this.dit({ k: '_identite' }); this.change(); }
  a(p, m) { if (p.c && p.c.open && p.la) try { p.c.send(m); } catch (e) { } }
  couper(p) { if (!p.la) return; const c = p.c; p.c = p.f = p.geste = null; p.la = p.pret = false; p.coupe = performance.now(); if (c) try { c.close(); } catch (e) { } this.voix.maj(); this.publier(); this.dit({ k: '_coupe', d: p.s }); }
  sortir(p) { // il ne reviendra pas
    if (!this.places.delete(p.s)) return; const c = p.c, q = p.q; p.c = null; p.la = false; if (c) setTimeout(() => { try { c.close(); } catch (e) { } }, 600); this.voix.maj(); this.publier(); if (!this.autres().length) { this.on = false; this.dit({ k: '_parti' }); this.oublier(); return this.set('attente'); } this.dit({ k: '_sorti', d: p.s, nom: q.nom || (LANGUE==="en"?`Player ${p.s + 1}`:LANGUE==="es"?`Jugador ${p.s + 1}`:LANGUE==="eo"?`Ludanto ${p.s + 1}`:`Joueur ${p.s + 1}`) }); this.change();
  }

  /* ============ côté invité ============ */
  async join(code) {
    if (ESSAIS.attente()) return this.error(new Error('pause'));
    this.close(true); this.code = code; this.set('recherche');
    try { const p = await this.open(undefined); this.fail = e => { if (this.on || e.type === 'webrtc' && (this.replier() || this.r)) return; this.error(e); }; this.appeler(p); this.timer = setTimeout(async () => { if (this.on || this.status !== 'recherche') return; const c = this.conn, d = await this.diagnostic(c); if (!this.on && this.conn === c) { this.error(new Error('direct')); this.detail = d; this.change(); } }, 24000); } catch (e) { this.error(e); }
  }
  appeler(p) { const r = secret(), ff = /Firefox/.test(navigator.userAgent); this.jr = r; this.link(p.connect(this.prefixe + this.code, { reliable: true, serialization: 'json', metadata: { p: PROTO, r, f: ff ? 1 : 0 } })); clearTimeout(this.tr); this.tr = setTimeout(() => this.replier(), ff ? 1500 : 5000); }
  replier() { clearTimeout(this.tr); if (this.on && !this.cut || !this.jr || this.conn && this.conn.open) return false; const r = this.jr; this.jr = ''; if (this.r) this.r.close(); this.r = new Relais(r, false, {}, q => { if (this.r !== q || this.conn && this.conn.open) return q.close(); this.link(q); q.dire('open'); }); this.change(); return true; }
  async diagnostic(c) { // types d'adresses trouvés de chaque côté, sans jamais montrer les adresses
    const p = c && c.peerConnection; if (!p) return (LANGUE==="en"?"no link":LANGUE==="es"?"sin conexión":LANGUE==="eo"?"neniu konekto":'aucune liaison'); const v = { 'local-candidate': new Set(), 'remote-candidate': new Set() };
    try { (await p.getStats()).forEach(s => { if (v[s.type]) v[s.type].add(s.candidateType || '?'); }); } catch (e) { } const m = s => [...s].join(' ') || 'rien';
    return `${p.iceConnectionState} · ici ${m(v['local-candidate'])} · en face ${m(v['remote-candidate'])}`;
  }
  link(c) {
    const av = this.conn; this.conn = c; if (av && av !== c) try { av.close(); } catch (e) { } const mien = () => this.conn === c;
    c.on('open', () => { if (!mien()) return; clearTimeout(this.timer); clearTimeout(this.tr); this.fail = null; this.rapide(c, this, p => { if (mien()) this.gesteRecu(p); }); this.last = performance.now(); c.send({ k: 'salut', p: PROTO, ...(this.jeton ? { j: this.jeton } : Id.propre(Id.dire())) }); });
    c.on('data', m => { if (mien() && m && typeof m === 'object') this.recevoir(c, m); });
    c.on('close', () => { if (!mien()) return; if (this.on) return this.drop(); this.conn = null; if (this.status === 'accord') this.error(new Error('perdu')); });
    c.on('error', () => { if (!mien()) return; if (this.on) return this.drop(); if (this.status === 'recherche') { if (this.replier() || this.r) return; this.error(new Error('direct')); } }); // Firefox et le casque ne lisent pas toujours l'adresse masquée l'un de l'autre
  }
  recevoir(c, m) {
    this.last = performance.now(); const k = m.k; if (typeof k !== 'string' || k[0] === '_') return;
    if (['version', 'complet', 'encours', 'ferme', 'refus'].includes(k)) return this.on ? this.fini() : this.error(new Error(k)); if (k === 'exclu') { const on = this.on; this.close(true); this.err = (LANGUE==="en"?"The host ended your participation.":LANGUE==="es"?"El anfitrión ha terminado tu participación.":LANGUE==="eo"?"La gastiganto finis vian partoprenon.":'L’hôte a mis fin à ta participation.'); this.set('erreur'); if (on) this.dit({ k: '_parti' }); return; }
    if (k === 'patiente') { ESSAIS.bon(); clearInterval(this.beat); return this.set('accord'); } if (k === 'fini') return this.fini();
    if (k === 'bonjour') { if (+m.p !== PROTO || !JETON.test(m.j || '') || ![1, 2, 3].includes(m.s)) return this.error(new Error('version')); ESSAIS.bon(); return this.installe(m); }
    if (!this.on) return; if (k === 'vie') { if (Number.isFinite(m.t)) this.versHote({ k: 'echo', t: m.t }); return; } if (k === 'echo') return this.delai(m); if (k === 'places') return this.placer(m.L);
    if (![0, 1, 2, 3].includes(m.d)) m.d = 0; if (k === 'mic' || k === 'rtc') this.voix.signal(m); else this.dit(m);
  }
  installe(m) { const encore = this.on; this.moi = m.s; this.jeton = m.j; this.parRelais = !!this.conn.relais; this.cut = 0; this.err = ''; this.on = true; this.last = this.tick = performance.now(); if (!this.places.has(m.s)) this.places.set(m.s, { s: m.s, q: Id.propre(Id.dire()), la: true }); if (!this.places.has(0)) this.places.set(0, { s: 0, q: Id.inconnu(), la: true }); clearInterval(this.beat); this.beat = setInterval(() => this.pulse(), 1000); this.set('connecte'); this.presenter(); this.voix.maj(); this.dit({ k: encore ? '_retour' : '_connecte', d: 0 }); }
  placer(L) {
    if (!Array.isArray(L) || L.length > 4) return; const vus = new Set(), av = this.places; for (const l of L) { const s = l && l.s; if (![0, 1, 2, 3].includes(s)) continue; vus.add(s); const p = av.get(s) || { s, seq: -1 }, neuf = !av.has(s), la = p.la; p.q = Id.propre(l); p.la = !!l.la; p.pret = !!l.pret; p.relais = !!l.r; if (!p.la) { p.geste = null; p.seq = -1; } av.set(s, p); if (s !== this.moi && s && neuf) this.dit({ k: '_arrive', d: s }); else if (s !== this.moi && s && la !== undefined && la !== p.la) this.dit({ k: p.la ? '_revenu' : '_coupe', d: s }); }
    for (const [s, p] of [...av]) if (!vus.has(s) && s !== this.moi) { av.delete(s); this.dit({ k: '_sorti', d: s, nom: p.q.nom || (LANGUE==="en"?`Player ${s + 1}`:LANGUE==="es"?`Jugador ${s + 1}`:LANGUE==="eo"?`Ludanto ${s + 1}`:`Joueur ${s + 1}`) }); } this.voix.maj(); this.dit({ k: '_identite' }); this.change();
  }
  versHote(m) { if (this.conn && this.conn.open) try { this.conn.send(m); } catch (e) { } }

  error(e) {
    const m = { complet: (LANGUE==="en"?"This game is already full.":LANGUE==="es"?"Esta partida ya está completa.":LANGUE==="eo"?"Ĉi tiu partio jam estas plena.":'Cette partie est déjà complète.'), encours: (LANGUE==="en"?"The game has already started. Ask the host to let you in at the end of the round.":LANGUE==="es"?"La partida ya ha empezado. Pide al anfitrión que te deje entrar al final de la ronda.":LANGUE==="eo"?"La partio jam komenciĝis. Petu la gastiganton enlasi vin fine de la raŭndo.":'La partie a déjà commencé. Demande à l’hôte de te faire entrer à la fin de la manche.'), ferme: (LANGUE==="en"?"The host has closed the game to new players.":LANGUE==="es"?"El anfitrión ha cerrado su partida a nuevos jugadores.":LANGUE==="eo"?"La gastiganto fermis sian partion al novaj ludantoj.":'L’hôte a fermé sa partie aux nouveaux joueurs.'), refus: (LANGUE==="en"?"The host did not accept your request.":LANGUE==="es"?"El anfitrión no ha aceptado tu petición.":LANGUE==="eo"?"La gastiganto ne akceptis vian peton.":'L’hôte n’a pas accepté ta demande.'), perdu: (LANGUE==="en"?"The host did not answer.":LANGUE==="es"?"El anfitrión no ha respondido.":LANGUE==="eo"?"La gastiganto ne respondis.":'L’hôte n’a pas répondu.'), direct: (LANGUE==="en"?"The two devices find each other but can’t talk. Turn off the VPN, avoid a guest Wi-Fi, or connect the headset to the phone’s hotspot.":LANGUE==="es"?"Los dos aparatos se encuentran pero no consiguen comunicarse. Quita la VPN, evita un wifi de invitados o conecta el visor a los datos compartidos del teléfono.":LANGUE==="eo"?"La du aparatoj trovas unu la alian sed ne sukcesas komuniki. Malŝaltu la VPN, evitu gastan Vifion, aŭ konektu la kaskon al la retdivido de la telefono.":'Les deux appareils se trouvent mais n’arrivent pas à se parler. Coupe le VPN, évite un Wi-Fi invité, ou connecte le casque au partage de connexion du téléphone.'), version: (LANGUE==="en"?"Your two pages don’t have the same version of the game. Reload both, then start again.":LANGUE==="es"?"Vuestras dos páginas no tienen la misma versión del juego. Recargad las dos y volved a empezar.":LANGUE==="eo"?"Viaj du paĝoj ne havas la saman version de la ludo. Reŝargu ambaŭ, poste rekomencu.":'Vos deux pages n’ont pas la même version du jeu. Rechargez-les toutes les deux, puis recommencez.') }[e && e.message];
    const reste = e && e.type === 'peer-unavailable' ? ESSAIS.faux() : -1;
    this.close(true); this.raison = String(e && (e.type || e.message) || '?'); this.detail = ''; this.err = e && e.message === 'pause' || reste === 0 ? ESSAIS.mot() : reste > 0 ? (LANGUE==="en"?`No game with this code. Check the digits, and that your friend has the page open.${reste < 3 ? ` ${reste} attempt${reste > 1 ? 's' : ''} left.` : ''}`:LANGUE==="es"?`No hay ninguna partida con ese código. Comprueba las cifras y que tu amigo tenga la página abierta.${reste < 3 ? ` Intentos restantes: ${reste}.` : ''}`:LANGUE==="eo"?`Neniu partio kun ĉi tiu kodo. Kontrolu la ciferojn, kaj ke via amiko havas sian paĝon malfermita.${reste < 3 ? ` Restantaj provoj: ${reste}.` : ''}`:`Aucune partie avec ce code. Vérifie les chiffres, et que ton ami a bien sa page ouverte.${reste < 3 ? (LANGUE==="en"?` ${reste} attempt${reste > 1 ? 's' : ''} left.`:LANGUE==="es"?` Intentos restantes: ${reste}.`:LANGUE==="eo"?` Restantaj provoj: ${reste}.`:` Encore ${reste} essai${reste > 1 ? 's' : ''}.`) : ''}`) : m || (LANGUE==="en"?"Matchmaking service unreachable. Try again in a moment.":LANGUE==="es"?"El servicio de conexión no responde. Prueba de nuevo en un momento.":LANGUE==="eo"?"La konekta servo ne respondas. Reprovu post momento.":'Service de mise en relation injoignable. Réessaie dans un instant.'); this.set('erreur');
  }

  /* ============ les deux côtés ============ */
  delai(m) { const l = (performance.now() - m.t) / 2000; if (l >= 0 && l < 2) this.lat += (l - this.lat) * (l < this.lat ? 0.6 : 0.2); }
  preparer(v, info) { this.ici = !!v; if (!this.on) return; if (this.host) { this.publier(); for (const p of this.autres()) this.a(p, { k: 'pret', v: !!v, d: 0 }); } else this.versHote({ k: 'pret', v: !!v, i: info }); }
  tell(m) { if (!this.on) return; if (this.host) { m = { ...m, d: 0 }; for (const p of this.autres()) this.a(p, m); } else this.versHote(m); }
  telA(s, m) { if (!this.on) return; if (!this.host) return this.versHote({ ...m, a: s }); const p = this.places.get(s); if (p) this.a(p, { ...m, a: s, d: 0 }); }
  /* coupures : la place est gardée trois minutes */
  pulse() {
    const now = performance.now(), dormi = now - this.tick > 3500; this.tick = now;
    if (this.host) { for (const p of this.autres()) { if (!p.la) { if (now - p.coupe > GARDE) this.sortir(p); continue; } if (dormi) p.last = Math.max(p.last, now - 3000); this.a(p, { k: 'vie', t: now }); if (now - p.last > 6000) this.couper(p); } if (this.on) this.garder(); if ((!this.peer || this.peer.destroyed) && !this.busy && now > (this.next || 0)) { this.busy = true; this.next = now + 5000; this.open(this.prefixe + this.code).catch(() => { if (this.peer) this.peer.destroy(); }).finally(() => { this.busy = false; }); } return; }
    if (this.cut) return this.retry(now); if (!this.on) return; if (dormi) this.last = Math.max(this.last, now - 3000); this.versHote({ k: 'vie', t: now }); this.garder(); if (now - this.last > 6000) this.drop();
  }
  drop() { if (!this.on || this.cut) return; const c = this.conn; this.conn = this.f = null; if (c) try { c.close(); } catch (e) { } this.cut = this.tick = performance.now(); this.next = 0; this.fail = null; for (const p of this.autres()) p.geste = null; this.voix.couper(); this.dit({ k: '_coupe', d: 0 }); this.change(); }
  async retry(now) {
    if (now - this.cut > GARDE) return this.fini(); if (now < this.next || this.busy) return; this.next = now + 9000; this.busy = true;
    try { let p = this.peer; if (!p || p.destroyed) p = await this.open(undefined); if (this.cut) this.appeler(p); } catch (e) { if (this.peer) this.peer.destroy(); } finally { this.busy = false; }
  }
  garder() { try { sessionStorage.setItem(this.cle, JSON.stringify({ v: VERSION, code: this.code, host: this.host, j: this.jeton, moi: this.moi, L: [...this.places.values()].map(p => ({ s: p.s, j: this.host ? p.j : undefined, ...p.q })), ferme: this.ferme, t: Date.now(), p: this.sauve() })); } catch (e) { } }
  oublier() { try { sessionStorage.removeItem(this.cle); } catch (e) { } }
  restore() { // page rechargée en pleine partie : rend ce qui était gardé, ou rien
    let r; try { r = JSON.parse(sessionStorage.getItem(this.cle) || 'null'); } catch (e) { } this.oublier(); if (!r || r.v !== VERSION || !/^\d{6}$/.test(r.code) || !(Date.now() - r.t < GARDE) || !Array.isArray(r.L)) return null; const now = performance.now();
    this.host = !!r.host; this.code = r.code; this.jeton = String(r.j || ''); this.moi = r.moi | 0; this.ferme = !!r.ferme; for (const l of r.L.slice(0, 4)) this.places.set(l.s, { s: l.s, q: Id.propre(l), j: l.j, la: l.s === this.moi, deja: true, coupe: now, seq: -1 }); this.on = true; this.status = 'connecte'; this.tick = now; if (!this.host) { this.cut = now; this.next = now + 600; } this.beat = setInterval(() => this.pulse(), 1000); return r;
  }
  fini(dire) { if (!this.on) return; if (dire) this.host ? this.tell({ k: 'fini' }) : this.versHote({ k: 'adieu' }); this.close(true); this.set('parti'); this.dit({ k: '_parti' }); }
  close(muet) {
    clearInterval(this.beat); clearTimeout(this.tr); clearTimeout(this.timer); this.jr = ''; const L = [this.conn, this.r, ...this.demandes.map(x => x.c), ...this.autres().map(p => p.c)], p = this.peer; this.peer = this.r = null; this.fail = null; this.voix.quit(); this.vider(); this.ici = false; this.err = ''; this.code = ''; this.oublier();
    setTimeout(() => { for (const c of L) if (c) try { c.close(); } catch (e) { } if (p) p.destroy(); }, 300); if (!muet) this.set('');
  }

  /* gestes : seule la dernière position compte, un paquet perdu n'est pas renvoyé. [siège, numéro, valeurs…] */
  rapide(c, x, f) { const bon = d => { if (!(d instanceof ArrayBuffer) || d.byteLength < 12 || d.byteLength > 400 || d.byteLength % 4) return; const p = new Float32Array(d); if (p.every(Number.isFinite)) f(p); }; if (c.relais) { x.f = { readyState: 'open', bufferedAmount: 0, send: b => c.mesurer(b) }; c.mesure = bon; return; } const q = x.f = c.peerConnection.createDataChannel('direct', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); q.binaryType = 'arraybuffer'; q.onmessage = e => bon(e.data); }
  pousser(f, p) { if (f && f.readyState === 'open' && f.bufferedAmount < 20000) try { f.send(p.buffer); } catch (e) { } }
  gesteDe(p, L) { p.last = performance.now(); if (L[1] <= p.seq) return; this.poserGeste(p, L); const m = L.slice(); m[0] = p.s; for (const q of this.autres()) if (q !== p && q.la) this.pousser(q.f, m); }
  gesteRecu(L) { this.last = performance.now(); const p = this.places.get(L[0]); if (p && p.s !== this.moi && L[1] > (p.seq === undefined ? -1 : p.seq)) this.poserGeste(p, L); }
  poserGeste(p, L) { p.seq = L[1]; p.geste = L.slice(1); p.gesteT = performance.now(); }
  montrer(L) { if (!this.on) return; const p = new Float32Array(L.length + 2); p[0] = this.moi; p[1] = ++this.seq; p.set(L, 2); if (this.host) { for (const q of this.autres()) if (q.la) this.pousser(q.f, p); } else this.pousser(this.f, p); }

  /* ---------- à l'écran : la liste du salon, et les demandes d'entrée ---------- */
  afficher(boite, voir) {
    if (!Net.css) { Net.css = document.head.appendChild(document.createElement('style')); Net.css.textContent = '.salon{list-style:none;margin:10px 0 0;padding:0}.salon li{display:flex;align-items:center;gap:10px;min-height:48px;border-bottom:1px solid var(--ui-filet)}.salon i{flex:none;width:16px;height:16px;border-radius:50%}.salon span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.salon small{font-size:15px;color:var(--ui-doux)}.salon button{flex:none;min-height:44px;padding:0 12px}#demande{position:fixed;z-index:60;top:calc(12px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(430px,calc(100vw - 24px));padding:16px 18px;border-radius:12px;background:var(--ui-fort);color:var(--ui-surfort);box-shadow:0 8px 30px rgba(0,0,0,.5);text-align:center;font:500 18px/1.35 var(--ui-police)}#demande[hidden]{display:none}#demande p{margin:0}#demande div{display:flex;gap:10px;margin-top:12px}#demande button{all:unset;box-sizing:border-box;cursor:pointer;flex:1;min-height:48px;border:1.5px solid currentColor;border-radius:10px;font-weight:600;text-align:center}#demande button:last-child{background:var(--ui-surfort);color:var(--ui-fort)}#demande button:focus-visible{outline:3px solid var(--ui-accent);outline-offset:2px}body.xr #demande{display:none}'; }
    const el = (t, o = {}, ...e) => { const n = Object.assign(document.createElement(t), o); n.append(...e); return n; }, st = this.status, cle = JSON.stringify([voir, st, this.on, this.host, this.moi, this.ferme, this.ici, this.max, [...this.places.values()].map(p => [p.s, p.q, p.la, p.pret])]); if (boite.dataset.cle !== cle) {
      boite.dataset.cle = cle; const F = []; if (voir && (this.on || this.host && st === 'attente')) { const L = [...this.places.values()].sort((a, b) => a.s - b.s); F.push(el('ul', { className: 'salon' }, ...L.map(p => { const i = el('i'), t = p.s === this.moi ? (Id.moi.nom || (LANGUE==="en"?"You":LANGUE==="es"?"Tú":LANGUE==="eo"?"Vi":'Toi')) + (Id.moi.nom ? (LANGUE==="en"?", you":LANGUE==="es"?", tú":LANGUE==="eo"?", vi":', toi') : '') : this.nomDe(p.s), e = p.s === this.moi ? (this.host ? (LANGUE==="en"?"host":LANGUE==="es"?"anfitrión":LANGUE==="eo"?"gastiganto":'hôte') : '') : !p.la ? (LANGUE==="en"?"disconnected, can come back":LANGUE==="es"?"desconectado, puede volver":LANGUE==="eo"?"malkonektita, povas reveni":'coupé, il peut revenir') : p.pret ? (LANGUE==="en"?"ready":LANGUE==="es"?"listo":LANGUE==="eo"?"preta":'prêt') : p.s ? (LANGUE==="en"?"not ready yet":LANGUE==="es"?"aún no está listo":LANGUE==="eo"?"ankoraŭ ne preta":'pas encore prêt') : (LANGUE==="en"?"host":LANGUE==="es"?"anfitrión":LANGUE==="eo"?"gastiganto":'hôte'); i.style.background = Id.hex(p.q); const li = el('li', {}, i, el('span', { textContent: t }), el('small', { textContent: e })); if (this.host && p.s) { const b = el('button', { type: 'button', textContent: (LANGUE==="en"?"Remove":LANGUE==="es"?"Expulsar":LANGUE==="eo"?"Forigi":'Exclure') }); b.onclick = () => this.exclure(p.s); li.append(b); } return li; })));
        if (this.host) { const b = el('button', { type: 'button', textContent: this.ferme ? (LANGUE==="en"?"Reopen to new players":LANGUE==="es"?"Abrir a nuevos jugadores":LANGUE==="eo"?"Remalfermi al novaj ludantoj":'Rouvrir aux nouveaux joueurs') : (LANGUE==="en"?"Close to new players":LANGUE==="es"?"Cerrar a nuevos jugadores":LANGUE==="eo"?"Fermi al novaj ludantoj":'Fermer aux nouveaux joueurs'), className: 'lien' }); b.onclick = () => this.verrouiller(!this.ferme); F.push(b); } }
      boite.replaceChildren(...F);
    }
    let d = this.el; if (!d) { d = this.el = el('div', { id: 'demande', hidden: true }); d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-label', (LANGUE==="en"?"Request to join":LANGUE==="es"?"Petición de entrada":LANGUE==="eo"?"Peto eniri":'Demande d’entrée')); document.body.append(d); } const x = this.demandes[0]; d.hidden = !x; if (x && d.dataset.id !== x.id) { d.dataset.id = x.id; const non = el('button', { type: 'button', textContent: (LANGUE==="en"?"Decline":LANGUE==="es"?"Rechazar":LANGUE==="eo"?"Rifuzi":'Refuser') }), oui = el('button', { type: 'button', textContent: (LANGUE==="en"?"Accept":LANGUE==="es"?"Aceptar":LANGUE==="eo"?"Akcepti":'Accepter') }); non.onclick = () => this.refuser(x); oui.onclick = () => this.accepter(x); d.replaceChildren(el('p', { textContent: `${x.q.nom || (LANGUE==="en"?"Someone with no name":LANGUE==="es"?"Alguien sin nombre":LANGUE==="eo"?"Iu sen nomo":'Quelqu’un sans prénom')} veut entrer dans ta partie.` }), el('div', {}, non, oui)); }
  }
}

/* ============================================================
   LES VOIX : une liaison directe par paire de joueurs. Le micro
   est coupé par défaut et n'est ouvert qu'une fois pour tous.
   ============================================================ */
class Voix {
  constructor(net) { this.net = net; this.L = new Map(); this.quit(); }
  peut(p) { return p && p.la && !p.relais && !this.net.parRelais; }
  lien(s) { let v = this.L.get(s); if (!v) { const net = this.net; v = new Voice({ get on() { return net.on; }, get cut() { return net.cut; }, get host() { return net.moi < s; }, get peer() { return net.peer; }, tell: m => net.telA(s, { k: 'rtc', x: m }) }); v.hear = this.hear !== false; this.L.set(s, v); } return v; }
  maj() { for (const [s, v] of [...this.L]) if (!this.peut(this.net.place(s))) { v.cut(); this.L.delete(s); } if (!this.stream) return; for (const p of this.net.autres()) if (this.peut(p)) { const v = this.lien(p.s); if (!v.stream) { v.stream = this.stream; v.attach(); this.net.telA(p.s, { k: 'rtc', mic: this.mic }); } } }
  async toggle() {
    if (!this.net.on || this.asking) return; this.err = '';
    if (!this.stream) {
      this.asking = true; let f; try { f = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { this.err = (LANGUE==="en"?"Microphone blocked. Allow it in your browser settings.":LANGUE==="es"?"Micrófono denegado. Autorízalo en los ajustes del navegador.":LANGUE==="eo"?"Mikrofono rifuzita. Permesu ĝin en la agordoj de la retumilo.":'Micro refusé. Autorise-le dans les réglages du navigateur.'); return this.net.change(); } finally { this.asking = false; }
      if (!this.net.on) { for (const t of f.getTracks()) t.stop(); return; } this.stream = f; this.mic = true; this.maj();
    } else this.mic = !this.mic;
    for (const t of this.stream.getTracks()) t.enabled = this.mic; this.net.tell({ k: 'mic', v: this.mic }); this.net.change();
  }
  signal(m) { if (!this.peut(this.net.place(m.d))) return; const v = this.lien(m.d); if (m.k === 'mic' || 'mic' in m) { v.foe = !!(m.k === 'mic' ? m.v : m.mic); return this.net.change(); } if (m.x && typeof m.x === 'object' && m.x.k === 'rtc') v.signal(m.x); }
  niveau() { const p = this.net.vis, v = p && this.L.get(p.s); return v ? v.niveau() : 0; }
  setHear(h) { this.hear = h; for (const v of this.L.values()) v.setHear(h); }
  couper() { for (const v of this.L.values()) v.cut(); this.L.clear(); }
  quit() { if (this.L) this.couper(); if (this.stream) for (const t of this.stream.getTracks()) t.stop(); this.stream = null; this.mic = false; this.err = ''; }
}
