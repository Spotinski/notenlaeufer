/* Notenläufer – Fortschritt und Einstellungen im Browser speichern */
(function (root) {
  'use strict';
  const KEY = 'notenlaeufer.v1';
  const DEF = {
    stars: {}, coins: 0, notes: {}, plays: 0,
    settings: { sens: 9, sfx: true, a4: 440, test: false, gv: 3 }
  };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function load() {
    try {
      const raw = root.localStorage && root.localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        const o = clone(DEF);
        Object.keys(d).forEach(function (k) { o[k] = d[k]; });
        o.settings = Object.assign(clone(DEF.settings), d.settings || {});
        /* ältere Versionen hatten eine feste Schwelle, die für iPad-Mikrofone zu streng war */
        if (!(d.settings && d.settings.gv >= 3)) { delete o.settings.gate; o.settings.sens = DEF.settings.sens; o.settings.gv = 3; }
        return o;
      }
    } catch (e) { /* Speicher nicht verfügbar: dann nur für diese Sitzung */ }
    return clone(DEF);
  }
  const store = {
    data: load(),
    save: function () {
      try { root.localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* ignorieren */ }
    },
    resetProgress: function () {
      const s = this.data.settings;
      this.data = clone(DEF);
      this.data.settings = s;
      this.save();
    },
    stars: function (id) { return this.data.stars[id] || 0; },
    setStars: function (id, n) {
      if ((this.data.stars[id] || 0) < n) this.data.stars[id] = n;
      this.save();
    },
    addCoins: function (n) { this.data.coins += n; this.save(); },
    recordNote: function (id, ok, rt) {
      const s = this.data.notes[id] || (this.data.notes[id] = { seen: 0, ok: 0, rtSum: 0, rtN: 0 });
      s.seen++;
      if (ok) s.ok++;
      if (ok && rt > 0 && rt < 20) {
        /* gleitender Mittelwert: neuere Werte zählen mehr */
        if (s.rtN >= 12) { s.rtSum = s.rtSum * 11 / 12; s.rtN = 11; }
        s.rtSum += rt; s.rtN++;
      }
    },
    noteInfo: function (id) {
      const s = this.data.notes[id];
      if (!s || !s.seen) return { seen: 0, acc: null, rt: null, state: 'neu' };
      const acc = s.ok / s.seen;
      const rt = s.rtN ? s.rtSum / s.rtN : null;
      let state = 'übt noch';
      if (s.seen < 3) state = 'neu';
      else if (acc >= 0.85 && rt != null && rt <= 2.2) state = 'sitzt';
      return { seen: s.seen, acc: acc, rt: rt, state: state };
    },
    setSetting: function (k, v) { this.data.settings[k] = v; this.save(); }
  };
  root.NLStore = store;
})(typeof window !== 'undefined' ? window : globalThis);
