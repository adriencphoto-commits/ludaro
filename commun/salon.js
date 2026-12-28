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
  mot() { const m = Math.ceil(this.attente() / 60000); return `Trop de codes faux. Réessaie dans ${m} minute${m > 1 ? 's' : ''}.`; }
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

/* Masquer son adresse : on ne propose que des chemins relayés, donc les autres joueurs voient l'adresse du relais.
   Si ce relais ne répond pas, on passe par le relais chiffré ci-dessus, jamais par une liaison directe. */
const MASQUE = { cle: 'ludaro-masque', get on() { try { return localStorage.getItem(this.cle) === '1'; } catch (e) { return !!this.v; } }, set on(v) { this.v = v; try { localStorage.setItem(this.cle, v ? '1' : '0'); } catch (e) { } } };

class Net {
  constructor(prefixe, cle, max = 4) { // prefixe : le jeu ; cle : où garder la partie si la page se recharge
    this.prefixe = prefixe; this.cle = cle; this.max = max; this.lat = 0.03; this.change = () => { }; this.dit = () => { }; this.sauve = () => null; this.occupe = () => false; this.vider(); this.err = this.status = this.code = ''; this.voix = new Voix(this);
  }
  vider() { this.on = this.host = this.ferme = this.parRelais = false; this.jeton = ''; this.moi = 0; this.cut = 0; this.seq = 0; this.conn = this.f = null; this.places = new Map(); this.demandes = []; this.vu = -1; }

  /* ---------- qui est là : une place = { s, q identité, la reliée, pret, relais, geste, gesteT, seq } ; chez l'hôte, aussi j jeton, c liaison, f canal rapide, last, coupe ---------- */
  autres() { return [...this.places.values()].filter(p => p.s !== this.moi).sort((a, b) => a.s - b.s); }
  get n() { return this.autres().length + 1; }
  place(s) { return this.places.get(s); }
  nomDe(s) { const p = this.places.get(s); return s === this.moi ? 'Toi' : p && p.q.nom || (this.autres().length > 1 ? `Joueur ${s + 1}` : 'Ton ami'); }
  get vis() { return this.places.get(this.vu) || this.autres()[0]; } // celui que le jeu montre en ce moment
  get autre() { const p = this.vis; return p ? p.q : Id.inconnu(); }
  get geste() { const p = this.vis; return p ? p.geste : null; }
  get frais() { const p = this.vis; return !!(this.on && !this.cut && p && p.geste && performance.now() - p.gesteT < 1500); }
  get tousPrets() { const L = this.autres(); return L.length > 0 && L.every(p => p.la && p.pret); }
  retardataires() { return this.autres().filter(p => !p.la || !p.pret); }

  presenter() { if (!this.on) return; const q = Id.propre(Id.dire()), p = this.places.get(this.moi); if (p) p.q = q; if (this.host) this.publier(); else this.versHote({ k: 'moi', ...q }); }
  lib() { return window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = PEER_LIB; s.integrity = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu'; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.append(s); }); }
  set(st) { this.status = st; this.change(); }
  options() { const o = { ...(window.PEER_OPT || {}) }; if (MASQUE.on) { const d = o.config || (window.peerjs && window.peerjs.util && window.peerjs.util.defaultConfig) || {}; o.config = { ...d, iceTransportPolicy: 'relay' }; } return o; }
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
    if (!this.places.delete(p.s)) return; const c = p.c, q = p.q; p.c = null; p.la = false; if (c) setTimeout(() => { try { c.close(); } catch (e) { } }, 600); this.voix.maj(); this.publier(); if (!this.autres().length) { this.on = false; this.dit({ k: '_parti' }); this.oublier(); return this.set('attente'); } this.dit({ k: '_sorti', d: p.s, nom: q.nom || `Joueur ${p.s + 1}` }); this.change();
  }

  /* ============ côté invité ============ */
  async join(code) {
    if (ESSAIS.attente()) return this.error(new Error('pause'));
    this.close(true); this.code = code; this.set('recherche');
    try { const p = await this.open(undefined); this.fail = e => { if (this.on || e.type === 'webrtc' && (this.replier() || this.r)) return; this.error(e); }; this.appeler(p); this.timer = setTimeout(async () => { if (this.on || this.status !== 'recherche') return; const c = this.conn, d = await this.diagnostic(c); if (!this.on && this.conn === c) { this.error(new Error('direct')); this.detail = d; this.change(); } }, 24000); } catch (e) { this.error(e); }
  }
  appeler(p) { const r = secret(), ff = /Firefox/.test(navigator.userAgent), presse = ff || MASQUE.on; this.jr = r; this.link(p.connect(this.prefixe + this.code, { reliable: true, serialization: 'json', metadata: { p: PROTO, r, f: ff ? 1 : 0 } })); clearTimeout(this.tr); this.tr = setTimeout(() => this.replier(), presse ? 1500 : 5000); }
  replier() { clearTimeout(this.tr); if (this.on && !this.cut || !this.jr || this.conn && this.conn.open) return false; const r = this.jr; this.jr = ''; if (this.r) this.r.close(); this.r = new Relais(r, false, {}, q => { if (this.r !== q || this.conn && this.conn.open) return q.close(); this.link(q); q.dire('open'); }); this.change(); return true; }
  async diagnostic(c) { // types d'adresses trouvés de chaque côté, sans jamais montrer les adresses
    const p = c && c.peerConnection; if (!p) return 'aucune liaison'; const v = { 'local-candidate': new Set(), 'remote-candidate': new Set() };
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
    if (['version', 'complet', 'encours', 'ferme', 'refus'].includes(k)) return this.on ? this.fini() : this.error(new Error(k)); if (k === 'exclu') { const on = this.on; this.close(true); this.err = 'L’hôte a mis fin à ta participation.'; this.set('erreur'); if (on) this.dit({ k: '_parti' }); return; }
    if (k === 'patiente') { ESSAIS.bon(); clearInterval(this.beat); return this.set('accord'); } if (k === 'fini') return this.fini();
    if (k === 'bonjour') { if (+m.p !== PROTO || !JETON.test(m.j || '') || ![1, 2, 3].includes(m.s)) return this.error(new Error('version')); ESSAIS.bon(); return this.installe(m); }
    if (!this.on) return; if (k === 'vie') { if (Number.isFinite(m.t)) this.versHote({ k: 'echo', t: m.t }); return; } if (k === 'echo') return this.delai(m); if (k === 'places') return this.placer(m.L);
    if (![0, 1, 2, 3].includes(m.d)) m.d = 0; if (k === 'mic' || k === 'rtc') this.voix.signal(m); else this.dit(m);
  }
  installe(m) { const encore = this.on; this.moi = m.s; this.jeton = m.j; this.parRelais = !!this.conn.relais; this.cut = 0; this.err = ''; this.on = true; this.last = this.tick = performance.now(); if (!this.places.has(m.s)) this.places.set(m.s, { s: m.s, q: Id.propre(Id.dire()), la: true }); if (!this.places.has(0)) this.places.set(0, { s: 0, q: Id.inconnu(), la: true }); clearInterval(this.beat); this.beat = setInterval(() => this.pulse(), 1000); this.set('connecte'); this.presenter(); this.voix.maj(); this.dit({ k: encore ? '_retour' : '_connecte', d: 0 }); }
  placer(L) {
    if (!Array.isArray(L) || L.length > 4) return; const vus = new Set(), av = this.places; for (const l of L) { const s = l && l.s; if (![0, 1, 2, 3].includes(s)) continue; vus.add(s); const p = av.get(s) || { s, seq: -1 }, neuf = !av.has(s), la = p.la; p.q = Id.propre(l); p.la = !!l.la; p.pret = !!l.pret; p.relais = !!l.r; if (!p.la) { p.geste = null; p.seq = -1; } av.set(s, p); if (s !== this.moi && s && neuf) this.dit({ k: '_arrive', d: s }); else if (s !== this.moi && s && la !== undefined && la !== p.la) this.dit({ k: p.la ? '_revenu' : '_coupe', d: s }); }
    for (const [s, p] of [...av]) if (!vus.has(s) && s !== this.moi) { av.delete(s); this.dit({ k: '_sorti', d: s, nom: p.q.nom || `Joueur ${s + 1}` }); } this.voix.maj(); this.dit({ k: '_identite' }); this.change();
  }
  versHote(m) { if (this.conn && this.conn.open) try { this.conn.send(m); } catch (e) { } }

  error(e) {
    const m = { complet: 'Cette partie est déjà complète.', encours: 'La partie a déjà commencé. Demande à l’hôte de te faire entrer à la fin de la manche.', ferme: 'L’hôte a fermé sa partie aux nouveaux joueurs.', refus: 'L’hôte n’a pas accepté ta demande.', perdu: 'L’hôte n’a pas répondu.', direct: MASQUE.on ? 'La liaison n’aboutit pas avec ton adresse IP masquée. Réessaie, ou désactive cette option.' : 'Les deux appareils se trouvent mais n’arrivent pas à se parler. Coupe le VPN, évite un Wi-Fi invité, ou connecte le casque au partage de connexion du téléphone.', version: 'Vos deux pages n’ont pas la même version du jeu. Rechargez-les toutes les deux, puis recommencez.' }[e && e.message];
    const reste = e && e.type === 'peer-unavailable' ? ESSAIS.faux() : -1;
    this.close(true); this.raison = String(e && (e.type || e.message) || '?'); this.detail = ''; this.err = e && e.message === 'pause' || reste === 0 ? ESSAIS.mot() : reste > 0 ? `Aucune partie avec ce code. Vérifie les chiffres, et que ton ami a bien sa page ouverte.${reste < 3 ? ` Encore ${reste} essai${reste > 1 ? 's' : ''}.` : ''}` : m || 'Service de mise en relation injoignable. Réessaie dans un instant.'; this.set('erreur');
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
    if (!Net.css) { Net.css = document.head.appendChild(document.createElement('style')); Net.css.textContent = '.salon{list-style:none;margin:10px 0 0;padding:0}.salon li{display:flex;align-items:center;gap:10px;min-height:48px;border-bottom:1px solid var(--ui-filet)}.salon i{flex:none;width:16px;height:16px;border-radius:50%}.salon span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.salon small{font-size:15px;color:var(--ui-doux)}.salon button{flex:none;min-height:44px;padding:0 12px}.masque{display:flex;gap:10px;align-items:center;min-height:48px;cursor:pointer}.masque input{width:22px;height:22px;flex:none;accent-color:var(--ui-accent)}.masque small{display:block;color:var(--ui-doux);font-size:15px;line-height:1.3}#demande{position:fixed;z-index:60;top:calc(12px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(430px,calc(100vw - 24px));padding:16px 18px;border-radius:12px;background:var(--ui-fort);color:var(--ui-surfort);box-shadow:0 8px 30px rgba(0,0,0,.5);text-align:center;font:500 18px/1.35 var(--ui-police)}#demande[hidden]{display:none}#demande p{margin:0}#demande div{display:flex;gap:10px;margin-top:12px}#demande button{all:unset;box-sizing:border-box;cursor:pointer;flex:1;min-height:48px;border:1.5px solid currentColor;border-radius:10px;font-weight:600;text-align:center}#demande button:last-child{background:var(--ui-surfort);color:var(--ui-fort)}#demande button:focus-visible{outline:3px solid var(--ui-accent);outline-offset:2px}body.xr #demande{display:none}'; }
    const el = (t, o = {}, ...e) => { const n = Object.assign(document.createElement(t), o); n.append(...e); return n; }, st = this.status, cle = JSON.stringify([voir, st, this.on, this.host, this.moi, this.ferme, this.ici, MASQUE.on, this.max, [...this.places.values()].map(p => [p.s, p.q, p.la, p.pret])]); if (boite.dataset.cle !== cle) {
      boite.dataset.cle = cle; const F = []; if (voir && (this.on || this.host && st === 'attente')) { const L = [...this.places.values()].sort((a, b) => a.s - b.s); F.push(el('ul', { className: 'salon' }, ...L.map(p => { const i = el('i'), t = p.s === this.moi ? (Id.moi.nom || 'Toi') + (Id.moi.nom ? ', toi' : '') : this.nomDe(p.s), e = p.s === this.moi ? (this.host ? 'hôte' : '') : !p.la ? 'coupé, il peut revenir' : p.pret ? 'prêt' : p.s ? 'pas encore prêt' : 'hôte'; i.style.background = Id.hex(p.q); const li = el('li', {}, i, el('span', { textContent: t }), el('small', { textContent: e })); if (this.host && p.s) { const b = el('button', { type: 'button', textContent: 'Exclure' }); b.onclick = () => this.exclure(p.s); li.append(b); } return li; })));
        if (this.host) { const b = el('button', { type: 'button', textContent: this.ferme ? 'Rouvrir aux nouveaux joueurs' : 'Fermer aux nouveaux joueurs', className: 'lien' }); b.onclick = () => this.verrouiller(!this.ferme); F.push(b); } }
      if (voir && !this.on && !['attente', 'ouverture', 'recherche', 'accord'].includes(st)) { const c = el('input', { type: 'checkbox', checked: MASQUE.on }); c.onchange = () => { MASQUE.on = c.checked; this.change(); }; F.push(el('label', { className: 'masque' }, c, el('span', {}, 'Masquer mon adresse IP', el('small', { textContent: 'Les autres joueurs ne la voient plus. La voix peut ne pas marcher.' })))); } boite.replaceChildren(...F);
    }
    let d = this.el; if (!d) { d = this.el = el('div', { id: 'demande', hidden: true }); d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-label', 'Demande d’entrée'); document.body.append(d); } const x = this.demandes[0]; d.hidden = !x; if (x && d.dataset.id !== x.id) { d.dataset.id = x.id; const non = el('button', { type: 'button', textContent: 'Refuser' }), oui = el('button', { type: 'button', textContent: 'Accepter' }); non.onclick = () => this.refuser(x); oui.onclick = () => this.accepter(x); d.replaceChildren(el('p', { textContent: `${x.q.nom || 'Quelqu’un sans prénom'} veut entrer dans ta partie.` }), el('div', {}, non, oui)); }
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
      this.asking = true; let f; try { f = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { this.err = 'Micro refusé. Autorise-le dans les réglages du navigateur.'; return this.net.change(); } finally { this.asking = false; }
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
