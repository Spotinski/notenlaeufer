/* Notenläufer – Tonerkennung
   YIN-Verfahren für die Grundfrequenz, dazu eine Anschlagserkennung,
   damit jeder gespielte Ton genau einmal gewertet wird. */
(function (root) {
  'use strict';

  /* YIN (de Cheveigné & Kawahara 2002).
     buf: Samples, offset/W: Analysefenster, d: Arbeitsspeicher (Float32Array). */
  function yin(buf, offset, W, sr, minF, maxF, thr, d) {
    const maxTau = Math.min(Math.floor(sr / minF), buf.length - offset - W, d.length - 2);
    const minTau = Math.max(2, Math.floor(sr / maxF));
    if (maxTau <= minTau + 2) return null;
    d[0] = 1;
    let running = 0;
    for (let tau = 1; tau <= maxTau; tau++) {
      let s = 0;
      for (let j = 0; j < W; j++) {
        const v = buf[offset + j] - buf[offset + j + tau];
        s += v * v;
      }
      running += s;
      d[tau] = running > 0 ? (s * tau) / running : 1;
    }
    let found = -1;
    let bestTau = -1;
    let bestVal = Infinity;
    for (let tau = minTau; tau < maxTau; tau++) {
      if (d[tau] < thr) {
        while (tau + 1 < maxTau && d[tau + 1] < d[tau]) tau++;
        found = tau;
        break;
      }
      if (d[tau] < bestVal) { bestVal = d[tau]; bestTau = tau; }
    }
    let tau = found;
    if (tau < 0) {
      if (bestVal < 0.3) tau = bestTau; else return null;
    }
    let t = tau;
    if (tau > 1 && tau < maxTau) {
      const a = d[tau - 1], b = d[tau], c = d[tau + 1];
      const den = a - 2 * b + c;
      if (den > 0) t = tau + (0.5 * (a - c)) / den;
    }
    return { freq: sr / t, clarity: 1 - d[tau] };
  }

  function freqToMidiFloat(f, a4) { return 69 + 12 * Math.log2(f / (a4 || 440)); }
  function midiToFreq(m, a4) { return (a4 || 440) * Math.pow(2, (m - 69) / 12); }

  /* Macht aus einem Strom von Analyse-Frames einzelne Ton-Ereignisse.
     Ein Ton zählt, wenn er nach einem Anschlag (oder nach Stille) einige Frames stabil ist. */
  class NoteDetector {
    constructor(o) {
      o = o || {};
      this.gate = o.gate != null ? o.gate : 0.01;
      this.stableNeeded = o.stableNeeded || 3;
      this.onsetRatio = o.onsetRatio || 1.8;
      this.minMidi = o.minMidi || 38;
      this.maxMidi = o.maxMidi || 90;
      this.a4 = o.a4 || 440;
      this.reset();
    }
    reset() {
      this.armed = true;
      this.requireArm = false;
      this.cand = null;
      this.count = 0;
      this.silent = 0;
      this.hist = [];
      this.lastEmit = null;
      this.lastEmitT = -1e9;
      this.suppressUntil = 0;
    }
    suppress(untilTime) {
      this.suppressUntil = Math.max(this.suppressUntil, untilTime);
    }
    process(f) {
      const h = this.hist;
      let minRecent = Infinity;
      for (let i = Math.max(0, h.length - 6); i < h.length; i++) if (h[i] < minRecent) minRecent = h[i];
      if (!isFinite(minRecent)) minRecent = 0;
      h.push(f.rms);
      if (h.length > 12) h.shift();

      if (f.t < this.suppressUntil) {
        this.cand = null; this.count = 0; this.armed = false; this.requireArm = true;
        return null;
      }
      const gate = this.gate;
      if (f.rms < gate) {
        this.silent++;
        if (this.silent >= 2) { this.armed = true; this.requireArm = false; }
        this.cand = null; this.count = 0;
        return null;
      }
      this.silent = 0;
      /* Anschlag: neu scharf schalten. Ist der Detektor schon scharf, läuft die Zählung weiter,
         sonst würden leise, kurz klingende Töne nie die nötigen stabilen Frames erreichen. */
      if (!this.armed && f.t - this.lastEmitT > 120 && f.rms > minRecent * this.onsetRatio && f.rms - minRecent > gate * 0.5) {
        this.armed = true; this.requireArm = false; this.cand = null; this.count = 0;
      }
      if (!f.freq || f.clarity < 0.82) { this.cand = null; this.count = 0; return null; }
      const mf = freqToMidiFloat(f.freq, this.a4);
      const m = Math.round(mf);
      if (m < this.minMidi || m > this.maxMidi) { this.cand = null; this.count = 0; return null; }
      if (m === this.cand) this.count++; else { this.cand = m; this.count = 1; }

      if (this.armed) {
        if (this.count >= this.stableNeeded) return this._emit(m, mf, f);
      } else if (!this.requireArm && m !== this.lastEmit && this.count >= this.stableNeeded + 3 &&
                 f.clarity >= 0.9 && f.rms >= gate * 1.5) {
        /* Tonwechsel ohne deutlichen Anschlag, z. B. Aufschlagen mit dem Finger */
        return this._emit(m, mf, f);
      }
      return null;
    }
    _emit(m, mf, f) {
      this.armed = false;
      this.lastEmit = m;
      /* Vergleichsbasis für den nächsten Anschlag ist der Pegel ab jetzt, nicht die Stille davor */
      this.hist = [f.rms];
      this.lastEmitT = f.t;
      this.count = -100000;
      return { midi: m, cents: Math.round((mf - m) * 100), freq: f.freq, t: f.t };
    }
  }

  /* Mikrofon-Anbindung über die Web-Audio-API */
  class Listener {
    constructor() {
      this.ctx = null;
      this.stream = null;
      this.analyser = null;
      this.running = false;
      this.detector = new NoteDetector();
      this.frameHandlers = new Set();
      this.noteHandlers = new Set();
      this.minF = 70;
      this.maxF = 1400;
      this.lastT = 0;
      this._loop = this._loop.bind(this);
    }
    get supported() {
      return !!(root.navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia &&
        (root.AudioContext || root.webkitAudioContext));
    }
    ensureContext() {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AC = root.AudioContext || root.webkitAudioContext;
        this.ctx = new AC();
      }
      /* Safari kennt neben "suspended" auch "interrupted" (z. B. nach einem Anruf) */
      if (this.ctx.state !== 'running') this.ctx.resume().catch(function () {});
      return this.ctx;
    }
    async start() {
      if (this.running) return;
      if (!this.supported) throw new Error('unsupported');
      /* iOS 17+: Wiedergabe und Aufnahme in derselben Audiositzung */
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { /* älteres iOS */ }
      this.ensureContext(); /* noch innerhalb der Berührung entsperren */
      this.stream = await this._getStream(false);
      this._watchTrack();
      this._build(true);
      this.running = true;
      this.healStep = 0;
      this.silentInput = false;
      requestAnimationFrame(this._loop);
    }
    async _getStream(plain) {
      const c = plain ? { audio: true } : { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } };
      try { return await navigator.mediaDevices.getUserMedia(c); }
      catch (e) {
        if (!plain && e && (e.name === 'OverconstrainedError' || e.name === 'TypeError')) return navigator.mediaDevices.getUserMedia({ audio: true });
        throw e;
      }
    }
    _watchTrack() {
      const tr = this.stream && this.stream.getAudioTracks()[0];
      this.trackEnded = false;
      if (tr) tr.addEventListener('ended', () => { this.trackEnded = true; });
    }
    /* Verbindet Mikrofon und Analyse. Safari auf iOS liefert über einen Audio-Kontext,
       der vor dem Mikrofon entstanden ist, häufig nur Stille. Deshalb wird er hier neu angelegt. */
    _build(fresh) {
      if (fresh && this.ctx) {
        const old = this.ctx; this.ctx = null;
        try { old.close(); } catch (e) { /* schon zu */ }
      }
      const ctx = this.ensureContext();
      this.src = ctx.createMediaStreamSource(this.stream);
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 4096;
      this.analyser.smoothingTimeConstant = 0;
      /* stummer Abfluss zum Ausgang, damit Safari den Zweig sicher berechnet */
      this.sink = ctx.createGain();
      this.sink.gain.value = 0;
      /* nur den Tonbereich der Gitarre durchlassen: weniger Rauschen, Brummen und Griffgeräusche */
      this.hp = ctx.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 60; this.hp.Q.value = 0.7;
      this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 2000; this.lp.Q.value = 0.7;
      this.src.connect(this.hp); this.hp.connect(this.lp); this.lp.connect(this.analyser);
      this.analyser.connect(this.sink);
      this.sink.connect(ctx.destination);
      this.buf = new Float32Array(this.analyser.fftSize);
      this.d = new Float32Array(1400);
      this.zeroSince = performance.now();
      this.warmUntil = performance.now() + 450; /* Puffer füllt sich, das Mikrofon regelt sich ein */
      this.heard = false;
      if (ctx.state !== 'running') ctx.resume().catch(function () {});
      if (this.onRebuild) this.onRebuild(ctx);
    }
    /* Kommt nach dem Start nur exakte Stille an, ist die Verbindung kaputt (ein echtes Mikrofon rauscht immer).
       Stufe 1: Audio-Kontext neu, Stufe 2: Mikrofon ohne Sonderwünsche neu anfordern, danach melden. */
    async _heal() {
      if (this.healing) return;
      this.healing = true;
      try {
        this.healStep = (this.healStep || 0) + 1;
        if (this.healStep === 1) this._build(true);
        else if (this.healStep === 2) {
          if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); });
          this.stream = await this._getStream(true);
          this._watchTrack();
          this._build(true);
        } else this.silentInput = true;
      } catch (e) { this.silentInput = true; }
      this.zeroSince = performance.now();
      this.healing = false;
    }
    /* Nach einem App-Wechsel beendet iOS die Mikrofon-Spur: dann neu verbinden */
    async revive() {
      if (!this.running) return;
      if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(function () {});
      const tr = this.stream && this.stream.getAudioTracks()[0];
      if (this.trackEnded || !tr || tr.readyState === 'ended') {
        try {
          this.stream = await this._getStream(false);
          this._watchTrack();
          this._build(true);
          this.healStep = 0; this.silentInput = false;
        } catch (e) { this.silentInput = true; }
      }
    }
    status() {
      const tr = this.stream && this.stream.getAudioTracks()[0];
      let set = {};
      try { set = tr && tr.getSettings ? tr.getSettings() : {}; } catch (e) { /* egal */ }
      return {
        ctx: this.ctx ? this.ctx.state : 'keiner', sr: this.ctx ? this.ctx.sampleRate : 0,
        track: tr ? tr.readyState + (tr.muted ? ', stumm' : '') + (tr.enabled ? '' : ', aus') : 'keine',
        label: tr ? tr.label : '', micRate: set.sampleRate || null,
        heard: !!this.heard, step: this.healStep || 0, silent: !!this.silentInput
      };
    }
    stop() {
      this.running = false;
      if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); });
      this.stream = null;
    }
    setGate(g) { this.detector.gate = g; }
    /* Empfindlichkeit als Abstand zum Grundrauschen (Faktor auf den Rauschpegel) */
    setSensitivity(k) { this.sensK = k; }
    setA4(a) { this.detector.a4 = a; }
    suppress(ms) { this.detector.suppress(performance.now() + ms); }
    resetDetector() { const g = this.detector.gate, a = this.detector.a4; this.detector.reset(); this.detector.gate = g; this.detector.a4 = a; }
    /* Schwelle, ab der ein Signal als Ton zählt */
    effGate() { return this.detector.gate; }
    onFrame(fn) { this.frameHandlers.add(fn); return () => this.frameHandlers.delete(fn); }
    onNote(fn) { this.noteHandlers.add(fn); return () => this.noteHandlers.delete(fn); }
    _loop(now) {
      if (!this.running) return;
      requestAnimationFrame(this._loop);
      if (now - this.lastT < 28) return;
      this.lastT = now;
      if (!this.frameHandlers.size && !this.noteHandlers.size) return;
      this._analyze(performance.now());
    }
    _analyze(t) {
      const buf = this.buf;
      this.analyser.getFloatTimeDomainData(buf);
      const n = buf.length;
      let sum = 0, peak = 0;
      for (let i = n - 1024; i < n; i++) { const v = buf[i]; sum += v * v; const a = v < 0 ? -v : v; if (a > peak) peak = a; }
      const rms = Math.sqrt(sum / 1024);
      if (peak > 1e-6) { this.heard = true; this.silentInput = false; this.healStep = 0; this.zeroSince = t; }
      else if (!this.healing && t - this.zeroSince > 2000) this._heal();
      const sr = this.ctx.sampleRate;
      let res = null;
      /* Grundrauschen verfolgen: sinkt schnell, steigt nur langsam (damit klingende Töne es kaum anheben) */
      /* Grundrauschen: sinkt zügig, wenn es länger leise ist, steigt nur sehr langsam.
         Kurze Einbrüche und die Anlaufphase nach dem Start zählen nicht mit. */
      if (peak > 1e-6 && !(t < this.warmUntil)) {
        const fl = this.floor > 0 ? this.floor : rms;
        this.floor = Math.max(1e-6, rms < fl ? fl + (rms - fl) * 0.08 : Math.min(fl * 1.0008, 0.05));
      }
      /* Schwelle folgt dem Rauschen: so passt sie zu jedem Mikrofon, auch zum leisen iPad-Eingang */
      if (this.sensK) this.detector.gate = this.floor > 0 ? Math.max(5e-5, this.floor * this.sensK) : 0.002;
      if (rms >= this.effGate() * 0.6) {
        const maxTau = Math.floor(sr / this.minF) + 2;
        const W = 2048;
        res = yin(buf, n - W - maxTau, W, sr, this.minF, this.maxF, 0.12, this.d);
      }
      const frame = { t: t, rms: rms, peak: peak, floor: this.floor, freq: res ? res.freq : null, clarity: res ? res.clarity : 0 };
      this.frameHandlers.forEach(function (fn) { fn(frame); });
      const ev = this.detector.process(frame);
      if (ev) this.noteHandlers.forEach(function (fn) { fn(ev); });
    }
    /* Für den Testmodus: Ton direkt einspeisen */
    inject(midi) {
      const ev = { midi: midi, cents: 0, freq: midiToFreq(midi, this.detector.a4), t: performance.now() };
      this.noteHandlers.forEach(function (fn) { fn(ev); });
    }
  }

  const api = { yin: yin, NoteDetector: NoteDetector, Listener: Listener, freqToMidiFloat: freqToMidiFloat, midiToFreq: midiToFreq };
  root.NLPitch = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
