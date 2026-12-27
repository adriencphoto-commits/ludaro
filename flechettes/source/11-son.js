/* ============================================================
   SONS : l'ambiance et la salle sont enregistrées, l'impact aussi
   quand le fichier est là ; sinon tout est synthétisé.
   ============================================================ */
const SONS = '@SONS@';
class Son {
  constructor() { this.on = true; this.fond = 0; this.e = {}; }
  init() {
    if (this.ctx) { this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(); document.addEventListener('visibilitychange', () => { this.dort = document.hidden; document.hidden ? c.suspend() : c.resume(); });
    this.out = c.createDynamicsCompressor(); this.out.connect(c.destination); const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    for (const s of SONS) fetch('sons/' + s + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(q => q && c.decodeAudioData(q)).then(q => { if (!q) return; this.e[s] = q; if (s === 'bistrot') { const a = c.createBufferSource(), g = c.createGain(); a.buffer = q; a.loop = true; g.gain.value = 0; a.connect(g).connect(this.out); a.start(); this.tapis = g.gain; this.ambiance(this.fond); } }).catch(() => { });
  }
  get ok() { return this.ctx && this.on; }
  jouer(n, o, g = 1, r = 1) { const b = this.e[n], c = this.ctx; if (!b) return false; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = r; a.gain.value = g; s.connect(a).connect(o); s.start(); return true; }
  ambiance(v) { this.fond = v; if (this.tapis) this.tapis.setTargetAtTime(this.on ? v : 0, this.ctx.currentTime, 0.7); }
  lieu(v) { const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.refDistance = 1.6; p.rolloffFactor = 0.6; if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); p.connect(this.out); setTimeout(() => p.disconnect(), 4000); return p; }
  listener(p, f, u) { if (!this.ctx) return; if (this.dort) { this.dort = false; this.ctx.resume(); } const l = this.ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  tone(dst, f, dur, g, type = 'sine', f1, delay = 0) { const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.002); a.gain.exponentialRampToValueAtTime(1e-4, t + dur); o.connect(a).connect(dst); o.start(t); o.stop(t + dur + 0.02); }
  burst(dst, f, q, dur, g, delay = 0) { const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.0015); a.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.connect(b).connect(a).connect(dst); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); }
  // la pointe dans le sisal : un coup sourd, un craquement de fibres, l'empennage qui vibre
  plante(v, fil) { if (!this.ok) return; const p = this.lieu(v), r = 0.93 + Math.random() * 0.14; if (!this.jouer('plante', p, 1.3, r)) { this.tone(p, 176 * r, 0.11, 0.95, 'sine', 88 * r); this.tone(p, 410 * r, 0.045, 0.40, 'triangle', 240 * r); this.burst(p, 1500 * r, 0.8, 0.030, 1.1); this.burst(p, 420 * r, 0.9, 0.06, 0.8); this.burst(p, 3600, 1.2, 0.012, 0.5); } this.tone(p, 62 * r, 0.20, 0.10, 'sawtooth', 48 * r, 0.02); if (fil) { this.tone(p, 3150 * r, 0.32, 0.10); this.tone(p, 4720 * r, 0.22, 0.06); } }
  mur(v) { if (!this.ok) return; const p = this.lieu(v); this.tone(p, 320, 0.06, 0.6, 'triangle', 190); this.burst(p, 2300, 1, 0.03, 1); this.tone(p, 2600, 0.12, 0.10); }
  sol(v, f = 1) { if (!this.ok) return; const p = this.lieu(v), r = 0.9 + Math.random() * 0.2; this.tone(p, 2350 * r, 0.10, 0.16 * f); this.tone(p, 3900 * r, 0.06, 0.10 * f); this.burst(p, 1700 * r, 1.4, 0.022, 0.6 * f); }
  souffle(v) { if (this.ok) this.burst(this.lieu(v), 1900, 0.7, 0.16, 0.14); }
  retire(v) { if (this.ok) for (let i = 0; i < 3; i++) this.burst(this.lieu(v), 900 + i * 160, 1.1, 0.04, 0.35, i * 0.09); }
  craie() { if (this.ok) for (let i = 0; i < 4; i++) this.burst(this.out, 3300 + Math.random() * 900, 1.6, 0.05, 0.05, i * 0.075); }
  tick(hi) { if (this.ok) this.tone(this.out, hi ? 1180 : 820, 0.05, 0.06, 'triangle'); }
  bon(n) { if (this.ok) for (let i = 0; i < n; i++) this.tone(this.out, [523, 659, 784, 1047][i], 0.24, 0.11, 'triangle', 0, i * 0.09); }
  rate() { if (this.ok) [330, 262].forEach((f, i) => this.tone(this.out, f, 0.28, 0.12, 'triangle', 0, i * 0.15)); }
  final(g) { if (this.ok && !this.jouer(Verdict.musique(this, g ? 'gagne' : 'perdu'), this.out, 0.8)) (g ? [392, 494, 587, 784] : [392, 349, 311, 262]).forEach((f, i) => this.tone(this.out, f, 0.4, 0.13, 'triangle', 0, i * 0.13)); }
}
