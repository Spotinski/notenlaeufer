/* Notenläufer – Welten, Lieder und Level */
(function (root) {
  'use strict';
  const M = root.NLMusic;

  function shift(str, d) { return str.replace(/([CDEFGAH])(\d)/g, function (_, l, o) { return l + (+o + d); }); }
  const S = {
    ode: 'E5q E5q F5q G5q G5q F5q E5q D5q C5q C5q D5q E5q E5qd D5e D5h E5q E5q F5q G5q G5q F5q E5q D5q C5q C5q D5q E5q D5qd C5e C5h',
    haenschen: 'G5q E5q E5h F5q D5q D5h C5q D5q E5q F5q G5q G5q G5h G5q E5q E5h F5q D5q D5h C5q E5q G5q G5q C5w D5q D5q D5q D5q D5q E5q F5h E5q E5q E5q E5q E5q F5q G5h G5q E5q E5h F5q D5q D5h C5q E5q G5q G5q C5w',
    entchenG: 'G4q A4q H4q C5q D5h D5h E5q E5q E5q E5q D5w E5q E5q E5q E5q D5w C5q C5q C5q C5q H4h H4h A4q A4q A4q A4q G4w',
    jakobG: 'G4q A4q H4q G4q G4q A4q H4q G4q H4q C5q D5h H4q C5q D5h D5e E5e D5e C5e H4q G4q D5e E5e D5e C5e H4q G4q G4q D4q G4h G4q D4q G4h',
    twinkleC4: 'C4q C4q G4q G4q A4q A4q G4h F4q F4q E4q E4q D4q D4q C4h G4q G4q F4q F4q E4q E4q D4h G4q G4q F4q F4q E4q E4q D4h C4q C4q G4q G4q A4q A4q G4h F4q F4q E4q E4q D4q D4q C4h',
    jingle: 'E5q E5q E5h E5q E5q E5h E5q G5q C5qd D5e E5w F5q F5q F5qd F5e F5q E5q E5q E5e E5e E5q D5q D5q E5q D5h G5h E5q E5q E5h E5q E5q E5h E5q G5q C5qd D5e E5w F5q F5q F5q F5q F5q E5q E5q E5e E5e G5q G5q F5q D5q C5w',
    amazing: 'G4q C5h E5e C5e E5h D5q C5h A4q G4h G4q C5h E5e C5e E5h D5q G5h E5q G5h E5e C5e E5h D5q C5h A4q G4h G4q C5h E5e C5e E5h D5q C5hd'
  };
  const SONGS = {
    ode: { title: 'Ode an die Freude', by: 'Ludwig van Beethoven', time: [4, 4], notes: S.ode },
    odeLow: { title: 'Ode an die Freude (tief)', by: 'Ludwig van Beethoven', time: [4, 4], notes: shift(S.ode, -1) },
    haenschen: { title: 'Hänschen klein', by: 'Volkslied', time: [4, 4], notes: S.haenschen },
    haenschenC4: { title: 'Hänschen klein (tief)', by: 'Volkslied', time: [4, 4], notes: shift(S.haenschen, -1) },
    entchenG: { title: 'Alle meine Entchen', by: 'Volkslied', time: [4, 4], notes: S.entchenG },
    jakobG: { title: 'Bruder Jakob', by: 'Volkslied', time: [4, 4], notes: S.jakobG },
    twinkleC4: { title: 'Morgen kommt der Weihnachtsmann', by: 'Volkslied', time: [4, 4], notes: S.twinkleC4 },
    twinkleC5: { title: 'Morgen kommt der Weihnachtsmann', by: 'Volkslied', time: [4, 4], notes: shift(S.twinkleC4, 1) },
    jingle: { title: 'Jingle Bells', by: 'James Lord Pierpont', time: [4, 4], notes: S.jingle },
    jingleC4: { title: 'Jingle Bells (tief)', by: 'James Lord Pierpont', time: [4, 4], notes: shift(S.jingle, -1) },
    amazing: { title: 'Amazing Grace', by: 'Volksweise', time: [3, 4], pickup: 1, notes: S.amazing }
  };
  Object.keys(SONGS).forEach(function (k) { SONGS[k].id = k; SONGS[k].notes = SONGS[k].notes.split(' '); });

  const WORLDS = [
    { id: 'w1', name: 'Welt 1', lage: 'I. Lage', frets: [0, 3], show: [0, 4],
      groups: [
        { title: 'Die hohe e-Saite', spots: [['e', 0], ['e', 1], ['e', 3]], song: null },
        { title: 'Die h-Saite', spots: [['h', 0], ['h', 1], ['h', 3]], song: 'ode' },
        { title: 'Die g-Saite', spots: [['g', 0], ['g', 2]], song: 'entchenG' },
        { title: 'Die d-Saite', spots: [['d', 0], ['d', 2], ['d', 3]], song: 'jakobG' },
        { title: 'Die A-Saite', spots: [['A', 0], ['A', 2], ['A', 3]], song: 'twinkleC4' },
        { title: 'Die tiefe E-Saite', spots: [['E', 0], ['E', 1], ['E', 3]], song: null }
      ], finale: 'amazing' },
    { id: 'w2', name: 'Welt 2', lage: 'II. Lage', frets: [2, 5], show: [1, 6],
      groups: [
        { title: 'e- und h-Saite', spots: [['e', 5], ['h', 5]], song: null },
        { title: 'g- und d-Saite', spots: [['g', 4], ['g', 5], ['d', 5]], song: 'entchenG' },
        { title: 'A- und E-Saite', spots: [['A', 5], ['E', 5]], song: 'haenschenC4' }
      ], finale: 'jingleC4' },
    { id: 'w3', name: 'Welt 3', lage: 'V. Lage', frets: [5, 8], show: [4, 9],
      groups: [
        { title: 'e- und h-Saite', spots: [['e', 7], ['e', 8], ['h', 6], ['h', 8]], song: null },
        { title: 'g- und d-Saite', spots: [['g', 7], ['d', 7]], song: 'ode' },
        { title: 'A- und E-Saite', spots: [['A', 7], ['A', 8], ['E', 7], ['E', 8]], song: 'odeLow' }
      ], finale: 'twinkleC5' },
    { id: 'w4', name: 'Welt 4', lage: 'VII. Lage', frets: [7, 10], show: [6, 11],
      groups: [
        { title: 'e- und h-Saite', spots: [['e', 10], ['h', 10]], song: null },
        { title: 'g- und d-Saite', spots: [['g', 9], ['g', 10], ['d', 9], ['d', 10]], song: 'haenschen' },
        { title: 'A- und E-Saite', spots: [['A', 10], ['E', 10]], song: 'jakobG' }
      ], finale: 'jingle' }
  ];

  function spotNote(sp) { return M.idFromMidi(M.spotMidi(sp[0], sp[1])); }
  function noteLetter(id) { return M.parse(id).letter; }

  const LEVELS = [];
  const BY_ID = {};
  (function build() {
    const learned = [];
    const seenPitch = {};
    WORLDS.forEach(function (w, wi) {
      w.index = wi;
      w.levels = [];
      function inRange(sp) { return sp[1] >= w.frets[0] && sp[1] <= w.frets[1] && !(w.frets[0] > 0 && sp[1] === 0); }
      const pool = learned.filter(inRange);
      function add(l) {
        l.world = w; l.index = w.levels.length; l.id = w.id + '-' + (l.index + 1);
        w.levels.push(l); LEVELS.push(l); BY_ID[l.id] = l;
      }
      w.groups.forEach(function (g) {
        const fresh = [];
        g.spots.forEach(function (sp) {
          const id = spotNote(sp);
          const known = pool.slice();
          pool.push(sp); learned.push(sp); fresh.push(sp);
          const pitchKnown = !!seenPitch[id];
          seenPitch[id] = true;
          add({ type: 'neu', spot: sp, note: id, known: known, pool: pool.slice(), pitchKnown: pitchKnown,
            title: (pitchKnown ? 'Neue Stelle: ' : 'Neue Note: ') + noteLetter(id), group: g.title });
        });
        add({ type: 'uebung', pool: pool.slice(), focus: fresh.slice(), title: 'Übung', group: g.title });
        add({ type: 'melodie', pool: pool.slice(), focus: fresh.slice(), song: g.song,
          title: g.song ? SONGS[g.song].title : 'Kleine Melodie', group: g.title });
      });
      add({ type: 'auftritt', pool: pool.slice(), focus: [], song: w.finale, title: 'Auftritt: ' + SONGS[w.finale].title, group: 'Abschluss' });
    });
  })();

  /* ---------- Aufgaben erzeugen ---------- */
  function noteWeight(id, stats) {
    const st = stats[id];
    if (!st || !st.seen) return 2.2;
    const acc = (st.ok + 1) / (st.seen + 2);
    const rt = st.rtN ? st.rtSum / st.rtN : 2.5;
    return 1 + 2.4 * (1 - acc) + Math.max(0, Math.min(2, (rt - 1.2) / 1.4));
  }
  function weightedSequence(ids, n, weightFn) {
    const out = [];
    let prev = null;
    for (let k = 0; k < n; k++) {
      const cand = ids.length > 1 ? ids.filter(function (x) { return x !== prev; }) : ids;
      const ws = cand.map(weightFn);
      let r = Math.random() * ws.reduce(function (a, b) { return a + b; }, 0);
      let pick = cand[cand.length - 1];
      for (let i = 0; i < cand.length; i++) { r -= ws[i]; if (r <= 0) { pick = cand[i]; break; } }
      out.push(pick); prev = pick;
    }
    return out;
  }
  function uniqNotes(spots) {
    const seen = {}; const out = [];
    spots.forEach(function (sp) { const id = spotNote(sp); if (!seen[id]) { seen[id] = 1; out.push(id); } });
    return out.sort(function (a, b) { return M.parse(a).midi - M.parse(b).midi; });
  }

  function genMelody(poolIds, focusIds) {
    const sorted = poolIds.slice().sort(function (a, b) { return M.parse(a).midi - M.parse(b).midi; });
    const BARS = [['q', 'q', 'q', 'q'], ['q', 'q', 'h'], ['h', 'q', 'q'], ['q', 'q', 'q', 'q'], ['h', 'h']];
    const rhythm = [];
    for (let b = 0; b < 3; b++) Array.prototype.push.apply(rhythm, BARS[Math.floor(Math.random() * BARS.length)]);
    Array.prototype.push.apply(rhythm, Math.random() < 0.6 ? ['q', 'q', 'h'] : ['h', 'h']);
    let best = null, bestScore = -1;
    for (let t = 0; t < 40; t++) {
      const startId = focusIds.length ? focusIds[Math.floor(Math.random() * focusIds.length)] : sorted[Math.floor(sorted.length / 2)];
      let i = sorted.indexOf(startId);
      const seq = [sorted[i]];
      for (let k = 1; k < rhythm.length; k++) {
        const steps = sorted.length > 4 ? [-2, -1, -1, 1, 1, 2] : [-1, 1];
        let ni = i + steps[Math.floor(Math.random() * steps.length)];
        if (ni < 0 || ni >= sorted.length) ni = i + (ni < 0 ? 1 : -1);
        if (ni < 0 || ni >= sorted.length) ni = i;
        i = ni; seq.push(sorted[i]);
      }
      let score = 0;
      focusIds.forEach(function (f) { score += Math.min(3, seq.filter(function (x) { return x === f; }).length); });
      score += new Set(seq).size * 0.3;
      if (score > bestScore) { bestScore = score; best = seq; }
    }
    const notes = best.map(function (id, k) { return id + rhythm[k]; });
    return { id: 'gen', title: 'Kleine Melodie', by: 'Plek', time: [4, 4], notes: notes };
  }

  /* Aufgabenliste für ein Level. stats: Notenstatistik aus dem Speicher */
  function buildTasks(level, stats) {
    const pool = uniqNotes(level.pool);
    const focus = uniqNotes(level.focus || []);
    if (level.type === 'neu') {
      const t = [];
      for (let i = 0; i < 3; i++) t.push({ note: level.note, phase: 'zeigen' });
      for (let i = 0; i < 2; i++) t.push({ note: level.note, phase: 'finden' });
      if (pool.length > 1) {
        const others = pool.filter(function (x) { return x !== level.note; });
        const o = weightedSequence(others, 3, function (id) { return noteWeight(id, stats); });
        const mix = [o[0], level.note, o[1], level.note, o[2], level.note];
        mix.forEach(function (id) { t.push({ note: id, phase: 'mischen' }); });
      }
      return { kind: 'notes', tasks: t };
    }
    if (level.type === 'uebung' || level.type === 'training') {
      const n = level.type === 'training' ? 20 : 16;
      const seq = weightedSequence(pool, n, function (id) {
        return noteWeight(id, stats) * (focus.indexOf(id) >= 0 ? 2.2 : 1);
      });
      return { kind: 'notes', tasks: seq.map(function (id) { return { note: id, phase: 'mischen' }; }) };
    }
    const song = level.song ? SONGS[level.song] : genMelody(pool, focus);
    return { kind: 'song', song: song, layout: M.layoutSong(song) };
  }

  function describe(level) {
    if (level.type === 'neu') {
      const where = M.spotPhrase(level.spot[0], level.spot[1]);
      return level.pitchKnown
        ? 'Das ' + noteLetter(level.note) + ' kennst du schon. In der ' + level.world.lage + ' spielst du es ' + where + '.'
        : 'Plek zeigt dir, wo das ' + noteLetter(level.note) + ' liegt: ' + where + '. Danach findest du es selbst.';
    }
    if (level.type === 'uebung') return 'Gemischte Noten ohne Griffbrett. Neue Noten kommen öfter dran.';
    if (level.type === 'melodie') return level.song ? 'Ein Lied zum Mitlesen: ' + SONGS[level.song].title + '.' : 'Eine kurze Melodie mit deinen neuen Noten.';
    return 'Der große Abschluss dieser Welt: ' + SONGS[level.song].title + ' am Stück.';
  }

  const api = {
    SONGS: SONGS, WORLDS: WORLDS, LEVELS: LEVELS, BY_ID: BY_ID,
    buildTasks: buildTasks, describe: describe, spotNote: spotNote, uniqNotes: uniqNotes, noteWeight: noteWeight, genMelody: genMelody
  };
  root.NLContent = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
