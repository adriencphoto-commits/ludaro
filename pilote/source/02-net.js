const VERSION = +'@V@' || 1;
/* ============================================================
   À DEUX EN LIGNE : liaison directe entre navigateurs (WebRTC).
   PeerJS ne sert qu'à se trouver avec un code à six chiffres.
   Deux canaux : un sûr pour ce qui compte, un rapide pour les gestes.
   La voix et l'identité passent aussi par ici.
   ============================================================ */
const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', GARDE = 180000;
/* à augmenter seulement quand les messages échangés changent : deux versions de même PROTO jouent ensemble */
const PROTO = 5;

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
/* ============================================================
   RELAIS DE SECOURS : quand la liaison directe échoue (Firefox, Wi-Fi qui isole les appareils),
   les messages passent par un serveur MQTT public, sans compte. Il n'est ouvert que dans ce cas.
   L'adresse et la clé viennent d'un jeton tiré au hasard par le téléphone, donné au casque par la mise en relation.
   Tout y est chiffré, l'original est dans ludaro/commun/salon.js. L'objet imite une liaison PeerJS, donc le reste du code ne change pas.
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
const tirage = n => { const a = crypto.getRandomValues(new Uint32Array(n)); return Array.from(a); };

class Net {
  constructor(prefixe, cle) { // prefixe : le jeu ; cle : où garder la partie si la page se recharge
    this.prefixe = prefixe; this.cle = cle; this.on = this.host = false; this.status = ''; this.code = ''; this.err = ''; this.jeton = ''; this.cut = 0; this.last = 0; this.lat = 0.03; this.autre = Id.inconnu(); this.geste = null; this.gesteT = 0; this.change = () => { }; this.dit = () => { }; this.sauve = () => null;
    this.voix = new Voice(this); this.voix.onChange = () => this.change();
  }
  get nom() { return this.autre.nom || 'Ton ami'; }
  presenter() { this.tell(Id.dire()); }
  lib() { return window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = PEER_LIB; s.integrity = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu'; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.append(s); }); }
  set(st) { this.status = st; this.change(); }
  async open(id) {
    await this.lib(); return new Promise((ok, no) => {
      const p = new Peer(id, window.PEER_OPT || {}), t = setTimeout(() => { p.destroy(); no(new Error('delai')); }, 12000); this.peer = p;
      p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); no(e); if (this.peer === p && this.fail) this.fail(e); });
      p.on('disconnected', () => { if (this.peer === p && !p.destroyed) setTimeout(() => { try { if (p.disconnected && !p.destroyed) p.reconnect(); } catch (e) { } }, 800); });
      p.on('connection', c => this.arrive(c));
    });
  }
  async create() {
    this.close(true); this.host = true; this.jeton = tirage(4).map(x => x.toString(36)).join(''); this.set('ouverture');
    for (let k = 0; k < 4; k++) { const code = String(tirage(1)[0] % 1e6).padStart(6, '0'); try { await this.open(this.prefixe + code); this.code = code; this.set('attente'); return; } catch (e) { if (this.peer) this.peer.destroy(); if (e.type !== 'unavailable-id') return this.error(e); } } this.error(new Error('code'));
  }
  arrive(c) { const m = c.metadata || {}; if (!this.host) return c.close(); const plein = () => this.on && !this.cut && this.conn && this.conn.open && performance.now() - this.last < 2500, occupe = plein(), parRelais = /^[a-z0-9]{16,60}$/.test(m.r || ''); // un essai avorté ou un téléphone parti ne bloque pas la place
    if (!(m.j && m.j === this.jeton) && occupe) { c.on('open', () => { c.send({ k: 'complet' }); setTimeout(() => c.close(), 400); }); if (parRelais) setTimeout(() => { if (!this.host || c.open) return; if (plein()) new Relais(m.r, true, m, q => { q.send({ k: 'complet' }); setTimeout(() => q.close(), 400); }); else this.secours(m.r, m); }, 3000); return; } this.link(c); if (parRelais) setTimeout(() => { if (this.host && !c.open && !(this.conn && this.conn.open)) this.secours(m.r, m); }, m.f ? 300 : 2500); }
  /* liaison par le relais, si la directe ne s'ouvre pas */
  secours(jeton, meta) { if (this.r) this.r.close(); const r = this.r = new Relais(jeton, this.host, meta, q => { if (this.r !== q || this.on && !this.cut && this.conn && this.conn.open && performance.now() - this.last < 2500) return q.close(); clearTimeout(this.timer); this.link(q); q.dire('open'); }); if (!this.host) this.change(); return r; }
  appeler(p, j) { const r = tirage(4).map(x => x.toString(36)).join(''), ff = /Firefox/.test(navigator.userAgent), m = { v: VERSION, p: PROTO, r, f: ff ? 1 : 0 }; if (j) m.j = j; this.jr = r; this.link(p.connect(this.prefixe + this.code, { reliable: true, serialization: 'json', metadata: m })); clearTimeout(this.tr); this.tr = setTimeout(() => this.replier(), ff ? 1200 : 5000); }
  replier() { clearTimeout(this.tr); if (this.on && !this.cut || !this.jr) return false; const r = this.jr; this.jr = ''; this.secours(r, {}); return true; }
  async join(code) {
    if (ESSAIS.attente()) return this.error(new Error('pause'));
    this.close(true); this.host = false; this.code = code; this.jeton = ''; this.set('recherche');
    try { const p = await this.open(undefined); this.fail = e => { if (!this.on) this.error(e); }; this.appeler(p); this.timer = setTimeout(async () => { if (this.on) return; const c = this.conn, d = await this.diagnostic(c); if (!this.on && this.conn === c) { this.error(new Error('direct')); this.detail = d; this.change(); } }, 24000); } catch (e) { this.error(e); }
  }
  /* pour comprendre un échec : types d'adresses trouvés de chaque côté, sans jamais montrer les adresses */
  async diagnostic(c) {
    const p = c && c.peerConnection; if (!p) return 'aucune liaison'; const v = { 'local-candidate': new Set(), 'remote-candidate': new Set() };
    try { (await p.getStats()).forEach(s => { if (v[s.type]) v[s.type].add(s.candidateType || '?'); }); } catch (e) { } const m = s => [...s].join(' ') || 'rien';
    return `${p.iceConnectionState} · ici ${m(v['local-candidate'])} · en face ${m(v['remote-candidate'])}`;
  }
  error(e) {
    const m = { complet: 'Cette partie est déjà complète.', direct: /Firefox/.test(navigator.userAgent) ? 'Firefox n’arrive pas à joindre le casque, même par le relais. Ouvre cette page dans Chrome sur ton téléphone.' : 'Les deux appareils se trouvent mais n’arrivent pas à se parler. Coupe le VPN, évite un Wi-Fi invité, ou connecte le casque au partage de connexion du téléphone.', version: 'Vos deux pages n’ont pas la même version du jeu. Rechargez-les toutes les deux, puis recommencez.' }[e && e.message];
    const reste = e && e.type === 'peer-unavailable' ? ESSAIS.faux() : -1;
    if (e && e.message !== 'complet' && e.message !== 'version' && !e.type && this.r && !this.r.mort && this.status === 'recherche' && e.message !== 'direct') return; this.close(true); this.raison = String(e && (e.type || e.message) || '?'); this.detail = ''; this.err = e && e.message === 'pause' || reste === 0 ? ESSAIS.mot() : reste > 0 ? `Aucune partie avec ce code. Vérifie les chiffres, et que ton ami a bien sa page ouverte.${reste < 3 ? ` Encore ${reste} essai${reste > 1 ? 's' : ''}.` : ''}` : m || 'Service de mise en relation injoignable. Réessaie dans un instant.'; this.set('erreur');
  }
  link(c) {
    const av = this.conn; this.conn = c; if (av && av !== c) try { av.close(); } catch (e) { } const mien = () => this.conn === c;
    c.on('open', () => { if (!mien()) return; this.rapide(c, mien); if (!this.host) return; if (+(c.metadata || {}).p !== PROTO) { c.send({ k: 'version' }); setTimeout(() => c.close(), 500); this.conn = null; this.err = 'Ton ami a une autre version du jeu. Rechargez vos deux pages.'; return this.change(); } c.send({ k: 'bonjour', v: VERSION, p: PROTO, j: this.jeton }); this.pret(); });
    c.on('data', m => { if (!mien() || !m || typeof m !== 'object') return; this.last = performance.now(); if (m.k === 'bonjour' && !this.host) { if (+m.p !== PROTO) return this.error(new Error('version')); ESSAIS.bon(); this.essai = 0; this.jeton = String(m.j || ''); this.pret(); } else if (m.k === 'complet' && !this.host && (this.essai = (this.essai || 0) + 1) < 5) { const code = this.code; this.conn = null; clearTimeout(this.timer); setTimeout(() => { if (!this.on && this.status === 'recherche') this.join(code); }, 2000); } else if (m.k === 'version' || m.k === 'complet') { this.essai = 0; this.error(new Error(m.k)); } else if (m.k === 'adieu') this.fini(); else if (m.k === 'vie') { if (Number.isFinite(m.t)) this.tell({ k: 'echo', t: m.t }); } else if (m.k === 'echo') { const l = (performance.now() - m.t) / 2000; if (l >= 0 && l < 2) this.lat += (l - this.lat) * (l < this.lat ? 0.6 : 0.2); } else if (m.k === 'mic' || m.k === 'rtc') this.voix.signal(m); else if (m.k === 'moi') { this.autre = Id.propre(m); this.dit({ k: '_identite' }); this.change(); } else if (this.on) this.dit(m); });
    c.on('close', () => { if (!mien()) return; this.on ? this.drop() : (this.conn = null); }); c.on('error', () => { if (!mien()) return; if (this.on) return this.drop(); if (!this.host && this.status === 'recherche') { if (this.replier() || this.r) return; this.error(new Error('direct')); this.detail = 'adresses injoignables'; this.change(); } }); // Firefox et le casque ne lisent pas toujours l'adresse masquée l'un de l'autre, et le micro n'y change rien
  }
  pret() { const encore = this.on; clearTimeout(this.timer); this.fail = null; this.cut = 0; this.err = ''; this.on = true; this.last = this.tick = performance.now(); clearInterval(this.beat); this.beat = setInterval(() => this.pulse(), 1000); this.seq = 0; this.rseq = -1; this.geste = null; this.set('connecte'); this.presenter(); if (encore) this.voix.back(); this.tell({ k: 'vie', t: this.last }); this.dit({ k: encore ? '_retour' : '_connecte' }); }
  /* coupures : la partie est gardée trois minutes */
  pulse() { const now = performance.now(), dormi = now - this.tick > 3500; this.tick = now; if (this.cut) return this.retry(now); if (dormi) this.last = Math.max(this.last, now - 3000); this.tell({ k: 'vie', t: now }); this.garder(); if (now - this.last > 6000) this.drop(); }
  drop() { if (!this.on || this.cut) return; const c = this.conn; this.conn = null; if (c) try { c.close(); } catch (e) { } this.cut = this.tick = performance.now(); this.next = 0; this.fail = null; this.f = null; this.geste = null; this.voix.cut(); this.dit({ k: '_coupe' }); this.change(); }
  async retry(now) {
    if (now - this.cut > GARDE) return this.fini(); if (now < this.next || this.busy) return; this.next = now + 9000; this.busy = true;
    try { let p = this.peer; if (!p || p.destroyed) p = await this.open(this.host ? this.prefixe + this.code : undefined); if (this.cut && !this.host) this.appeler(p, this.jeton); } catch (e) { if (this.peer) this.peer.destroy(); } finally { this.busy = false; }
  }
  garder() { try { sessionStorage.setItem(this.cle, JSON.stringify({ v: VERSION, code: this.code, host: this.host, j: this.jeton, t: Date.now(), p: this.sauve() })); } catch (e) { } }
  oublier() { try { sessionStorage.removeItem(this.cle); } catch (e) { } }
  restore() { // page rechargée en pleine partie : rend ce qui était gardé, ou rien
    let r; try { r = JSON.parse(sessionStorage.getItem(this.cle) || 'null'); } catch (e) { } this.oublier(); if (!r || r.v !== VERSION || !/^\d{6}$/.test(r.code) || !(Date.now() - r.t < GARDE)) return null;
    this.host = !!r.host; this.code = r.code; this.jeton = String(r.j); this.on = true; this.status = 'connecte'; this.cut = this.tick = performance.now(); this.next = this.cut + 600; this.beat = setInterval(() => this.pulse(), 1000); return r;
  }
  fini(dire) { if (!this.on) return; if (dire) this.tell({ k: 'adieu' }); this.close(true); this.set('parti'); this.dit({ k: '_parti' }); }
  close(muet) { clearInterval(this.beat); clearTimeout(this.tr); this.jr = ''; if (this.r) { this.r.close(); this.r = null; } this.voix.quit(); this.f = null; this.geste = null; this.autre = Id.inconnu(); clearTimeout(this.timer); this.on = false; this.cut = 0; this.fail = null; this.err = ''; this.oublier(); const c = this.conn, p = this.peer; this.conn = this.peer = null; setTimeout(() => { if (c) try { c.close(); } catch (e) { } if (p) p.destroy(); }, 250); this.code = ''; if (!muet) this.set(''); }
  tell(m) { if (this.on && this.conn && this.conn.open) this.conn.send(m); }
  /* gestes : seule la dernière position compte, un paquet perdu n'est pas renvoyé */
  rapide(c, mien) { if (c.relais) { this.f = { readyState: 'open', bufferedAmount: 0, send: b => c.mesurer(b) }; c.mesure = b => this.f.onmessage && this.f.onmessage({ data: b }); } const f = this.f = c.relais ? this.f : c.peerConnection.createDataChannel('direct', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); f.binaryType = 'arraybuffer'; f.onmessage = e => { if (!mien() || !(e.data instanceof ArrayBuffer) || e.data.byteLength < 8 || e.data.byteLength > 400 || e.data.byteLength % 4) return; const p = new Float32Array(e.data); if (!p.every(Number.isFinite) || p[0] <= this.rseq) return; this.rseq = p[0]; this.geste = p; this.gesteT = this.last = performance.now(); }; }
  montrer(L) { const f = this.f; if (!this.on || !f || f.readyState !== 'open' || f.bufferedAmount > 20000) return; const p = new Float32Array(L.length + 1); p[0] = ++this.seq; p.set(L, 1); try { f.send(p.buffer); } catch (e) { } }
  get frais() { return !!(this.on && !this.cut && this.geste && performance.now() - this.gesteT < 1500); }
}
