
/* SONS : tout est synthétisé */
const son = {
  init() { if (this.c) return this.c.resume(); const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(); this.s = c.createGain(); this.s.gain.value = 0.7; const k = c.createDynamicsCompressor(); this.s.connect(k); k.connect(c.destination); const b = this.b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.temps = 0; this.pas = 0; },
  note(f, d, g = 0.2, type = 'sine', f1 = f, del = 0, filtre = 0) { if (!this.c) return; const c = this.c, t = c.currentTime + del, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(1e-4, t); a.gain.linearRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(1e-4, t + d); let s = o; if (filtre) { const l = c.createBiquadFilter(); l.type = 'bandpass'; l.frequency.value = filtre; l.Q.value = 3; o.connect(l); s = l; } s.connect(a).connect(this.s); o.start(t); o.stop(t + d + 0.03); },
  bruit(d, g, f) { if (!this.c) return; const c = this.c, t = c.currentTime, q = c.createBufferSource(), l = c.createBiquadFilter(), a = c.createGain(); q.buffer = this.b; l.type = 'bandpass'; l.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(1e-4, t + d); q.connect(l).connect(a).connect(this.s); q.start(t); q.stop(t + d); },
  couic() { this.note(1250, 0.1, 0.5, 'triangle', 2300, 0); this.note(2100, 0.16, 0.5, 'triangle', 1300, 0.1); }, clin() { this.note(700, 0.07, 0.35, 'triangle', 1500); this.note(1500, 0.09, 0.35, 'triangle', 800, 0.08); }, cran() { this.bruit(0.025, 0.35, 2400); },
  prout() { this.note(130, 0.5, 0.7, 'sawtooth', 62, 0, 300); this.note(137, 0.45, 0.5, 'square', 58, 0.02, 420); },
  poulet() { for (let i = 0; i < 4; i++) this.note(620 + i * 60, 0.75, 0.6, 'sawtooth', 1150 - i * 120, i * 0.85, 1500); },
  bip(i = 0) { this.note([330, 392, 494, 587][i], 0.18, 0.25, 'triangle'); }, vu() { this.note(880, 0.12, 0.25, 'square', 1200, 0, 1400); },
  bravo() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.note(f, 0.3, 0.25, 'triangle', f, i * 0.13)); },
  perdu() { [392, 370, 349, 294].forEach((f, i) => this.note(f, i === 3 ? 1.1 : 0.32, 0.4, 'sawtooth', f * 0.94, 0.9 + i * 0.34, 700)); for (let i = 0; i < 4; i++) this.note(600, 0.22, 0.25, 'square', 950, i * 0.22, 1000); this.bruit(0.4, 0.8, 500); },
  clac() { this.bruit(0.12, 0.5, 1800); }, neige() { this.bruit(0.25, 0.25, 3500); },
  /* pas de loup en pizzicato, qui s'emballent avec l'alarme */
  musique(alarme, fuite) { if (!this.c) return; const t = this.c.currentTime; if (t < this.temps) return; this.temps = t + (fuite ? 0.2 : 0.3) * (1 - 0.35 * alarme); const L = [110, 0, 131, 0, 139, 0, 147, 156, 165, 0, 156, 0, 147, 0, 131, 0], f = L[this.pas++ % 16]; if (f) { this.note(f, 0.2, 0.3, 'triangle'); this.note(f * 2, 0.09, 0.09, 'square', f * 2, 0, 700); } if (this.pas % 4 === 0) this.bruit(0.02, 0.22, this.pas % 8 ? 2600 : 3400); }
};
