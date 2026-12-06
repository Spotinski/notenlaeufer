/* Notenläufer – Referenztöne (gezupfte Saite) und kurze Effektklänge */
(function (root) {
  'use strict';
  class Synth {
    constructor(getCtx) { this.getCtx = getCtx; this.sfxOn = true; this.cache = {}; }
    _ctx() { try { return this.getCtx(); } catch (e) { return null; } }
    /* Karplus-Strong: klingt wie eine gezupfte Saite */
    _pluckBuffer(ctx, freq, dur) {
      const key = Math.round(freq * 10) + '-' + dur;
      if (this.cache[key]) return this.cache[key];
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const out = buf.getChannelData(0);
      const N = Math.max(2, Math.round(sr / freq));
      const line = new Float32Array(N);
      let seed = 12345;
      for (let i = 0; i < N; i++) { seed = (seed * 16807) % 2147483647; line[i] = (seed / 2147483647) * 2 - 1; }
      let idx = 0, prev = 0;
      const decay = freq < 150 ? 0.998 : 0.996;
      for (let i = 0; i < len; i++) {
        const v = line[idx];
        line[idx] = decay * 0.5 * (v + prev);
        prev = v;
        idx = (idx + 1) % N;
        const fade = i > len - 2000 ? (len - i) / 2000 : 1;
        out[i] = v * 0.6 * fade;
      }
      this.cache[key] = buf;
      return buf;
    }
    pluck(freq, when, dur) {
      const ctx = this._ctx(); if (!ctx) return 0;
      dur = dur || 1.6;
      const src = ctx.createBufferSource();
      src.buffer = this._pluckBuffer(ctx, freq, dur);
      const g = ctx.createGain(); g.gain.value = 0.7;
      src.connect(g); g.connect(ctx.destination);
      src.start(ctx.currentTime + (when || 0));
      return dur * 1000;
    }
    _tone(ctx, type, f1, f2, t0, len, vol) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + len);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0); o.stop(t0 + len + 0.02);
    }
    /* Liefert die Dauer in ms, damit das Mikrofon so lange weghört */
    sfx(name) {
      if (!this.sfxOn) return 0;
      const ctx = this._ctx(); if (!ctx) return 0;
      const t = ctx.currentTime + 0.01;
      if (name === 'coin') { this._tone(ctx, 'square', 1976, null, t, 0.07, 0.06); this._tone(ctx, 'square', 2637, null, t + 0.07, 0.12, 0.06); return 220; }
      if (name === 'wrong') { this._tone(ctx, 'triangle', 330, 150, t, 0.3, 0.25); return 340; }
      if (name === 'splash') {
        const len = 0.5, sr = ctx.sampleRate, b = ctx.createBuffer(1, Math.floor(sr * len), sr), d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2) * 0.5;
        const s = ctx.createBufferSource(); s.buffer = b;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8;
        s.connect(f); f.connect(ctx.destination); s.start(t);
        return 560;
      }
      if (name === 'win') {
        [1568, 1976, 2349, 3136].forEach((f, i) => this._tone(ctx, 'square', f, null, t + i * 0.11, 0.16, 0.05));
        return 650;
      }
      return 0;
    }
  }
  root.NLSynth = { Synth: Synth };
})(typeof window !== 'undefined' ? window : globalThis);
