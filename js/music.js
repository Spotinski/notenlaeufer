/* Notenläufer – Musiktheorie, Notensatz, Griffbrett und Figuren (alles als SVG-Text) */
(function (root) {
  'use strict';

  const INK = '#1F2340';
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'H'];
  const SEMI = [0, 2, 4, 5, 7, 9, 11];
  const PC_NAMES = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'];
  const BEATS = { e: 0.5, q: 1, qd: 1.5, h: 2, hd: 3, w: 4 };
  const WEIGHT = { e: 0.8, q: 1, qd: 1.25, h: 1.45, hd: 1.7, w: 2.1 };

  /* Saiten von oben (hohe e-Saite) nach unten, Grundton als notierte MIDI-Tonhöhe */
  const STRINGS = [
    { key: 'e', open: 76, label: 'e-Saite' },
    { key: 'h', open: 71, label: 'h-Saite' },
    { key: 'g', open: 67, label: 'g-Saite' },
    { key: 'd', open: 62, label: 'd-Saite' },
    { key: 'A', open: 57, label: 'A-Saite' },
    { key: 'E', open: 52, label: 'E-Saite' }
  ];
  const STRING_BY_KEY = {};
  STRINGS.forEach(function (s, i) { s.index = i; STRING_BY_KEY[s.key] = s; });
  STRINGS[0].label = 'hohen e-Saite';
  STRINGS[5].label = 'tiefen E-Saite';

  const cache = {};
  function parse(id) {
    if (cache[id]) return cache[id];
    const m = /^([CDEFGAH])(\d)$/.exec(id);
    if (!m) throw new Error('Unbekannte Note ' + id);
    const li = LETTERS.indexOf(m[1]);
    const oct = +m[2];
    const n = { id: id, letter: m[1], octave: oct, li: li, midi: (oct + 1) * 12 + SEMI[li], step: oct * 7 + li - 30 };
    cache[id] = n;
    return n;
  }
  function idFromMidi(midi) {
    const pc = ((midi % 12) + 12) % 12;
    const li = SEMI.indexOf(pc);
    if (li < 0) return null;
    return LETTERS[li] + (Math.floor(midi / 12) - 1);
  }
  function pcName(midi) { return PC_NAMES[((midi % 12) + 12) % 12]; }
  function spotMidi(stringKey, fret) { return STRING_BY_KEY[stringKey].open + fret; }
  function spotPhrase(stringKey, fret) {
    const s = STRING_BY_KEY[stringKey];
    if (fret === 0) return 'auf der leeren ' + s.label;
    return 'auf der ' + s.label + ' im ' + fret + '. Bund';
  }

  /* ---------- Notensystem ---------- */
  const BOTTOM = 106;          /* y der untersten Linie (E4 notiert) */
  const HALF = 7;              /* halber Linienabstand */
  const CLEF = 'M314 801Q300 854 291 906Q282 958 282 1012Q282 1059 288.5 1100.5Q295 1142 307 1177Q320 1217 341 1252.5Q362 1288 385.5 1311Q409 1334 427 1334Q451 1334 493 1249Q514 1206 524 1156Q534 1106 534 1049Q534 978 515 907.5Q496 837 459.5 775Q423 713 372 666L407 498Q422 500 432 501Q442 502 447 502Q508 502 556 467.5Q604 433 632.5 377Q661 321 661 254Q661 177 621.5 115.5Q582 54 503 25Q508 8 532 -117Q538 -147 541 -164.5Q544 -182 545 -195Q546 -208 546 -225Q546 -275 521.5 -314.5Q497 -354 455.5 -376Q414 -398 363 -398Q311 -398 271 -378.5Q231 -359 208 -324.5Q185 -290 185 -245Q185 -197 211.5 -165Q238 -133 287 -133Q329 -133 355.5 -163.5Q382 -194 382 -236Q382 -272 357 -299Q332 -326 292 -326H282Q308 -365 364 -365Q433 -365 472 -320Q511 -275 511 -205Q511 -188 507 -159.5Q503 -131 493 -91Q483 -51 477.5 -25Q472 1 470 12Q436 2 390 2Q304 2 222 52Q142 102 96 184Q50 266 50 361Q50 451 91 530Q132 609 192.5 675Q253 741 314 801ZM341 826Q364 838 390 870.5Q416 903 440 945Q464 987 479 1029.5Q494 1072 494 1106Q494 1142 483 1163Q472 1184 445 1184Q421 1184 398.5 1162Q376 1140 358.5 1103.5Q341 1067 331 1022Q321 977 321 930Q321 898 327.5 872Q334 846 341 826ZM398 379Q371 373 347 353.5Q323 334 308.5 306.5Q294 279 294 248Q294 223 307 196.5Q320 170 339 154Q352 142 365 136Q380 129 380 123Q380 120 370 117Q332 126 301.5 151Q271 176 253.5 211.5Q236 247 236 287Q236 330 253.5 370Q271 410 302.5 442Q334 474 374 490L345 641Q229 547 174.5 456.5Q120 366 120 277Q120 212 154 156Q188 100 247 65.5Q306 31 380 31Q400 31 420.5 35Q441 39 464 45ZM495 55Q593 97 593 227Q593 270 571 305.5Q549 341 512 362Q475 383 429 383Z';
  function stepY(step) { return BOTTOM - step * HALF; }
  function staffLines(x1, x2) {
    let d = '';
    for (let i = 0; i < 5; i++) d += 'M' + x1 + ' ' + (BOTTOM - i * 14) + 'H' + x2;
    return '<path d="' + d + '" stroke="' + INK + '" stroke-width="1.6" fill="none"/>';
  }
  function clef(x) {
    return '<path d="' + CLEF + '" transform="translate(' + x + ' 106.7) scale(0.0574 -0.0574)" fill="' + INK + '"/>' +
      '<text x="' + (x + 15) + '" y="148" font-family="Fredoka, sans-serif" font-size="17" font-weight="600" fill="' + INK + '">8</text>';
  }
  function ledgers(x, step, color) {
    let d = '';
    for (let s = -2; s >= step; s -= 2) d += 'M' + (x - 17) + ' ' + stepY(s) + 'H' + (x + 17);
    for (let s = 10; s <= step; s += 2) d += 'M' + (x - 17) + ' ' + stepY(s) + 'H' + (x + 17);
    return d ? '<path d="' + d + '" stroke="' + (color || INK) + '" stroke-width="1.6"/>' : '';
  }
  function head(x, y, kind, color, bg) {
    if (kind === 'whole') {
      return '<ellipse cx="' + x + '" cy="' + y + '" rx="11" ry="7.5" fill="' + color + '"/>' +
        '<ellipse cx="' + x + '" cy="' + y + '" rx="4.6" ry="6.3" transform="rotate(-40 ' + x + ' ' + y + ')" fill="' + bg + '"/>';
    }
    let s = '<ellipse cx="' + x + '" cy="' + y + '" rx="9.6" ry="6.9" transform="rotate(-20 ' + x + ' ' + y + ')" fill="' + color + '"/>';
    if (kind === 'half') s += '<ellipse cx="' + x + '" cy="' + y + '" rx="6.2" ry="3" transform="rotate(-20 ' + x + ' ' + y + ')" fill="' + bg + '"/>';
    return s;
  }
  /* Eine Note mit Hals, Fähnchen und Punkt */
  function noteGlyph(x, id, dur, color, bg) {
    const n = parse(id);
    const y = stepY(n.step);
    let s = ledgers(x, n.step, color === INK ? INK : color);
    if (dur === 'w') return s + head(x, y, 'whole', color, bg);
    s += head(x, y, (dur === 'h' || dur === 'hd') ? 'half' : 'filled', color, bg);
    const up = n.step < 4;
    if (up) {
      const sx = x + 8.8, end = Math.min(y - 49, stepY(4));
      s += '<path d="M' + sx + ' ' + (y - 2) + 'V' + end + '" stroke="' + color + '" stroke-width="2.2"/>';
      if (dur === 'e') s += '<path d="M' + sx + ' ' + end + 'C' + (sx + 2) + ' ' + (end + 12) + ' ' + (sx + 17) + ' ' + (end + 16) + ' ' + (sx + 12) + ' ' + (end + 32) + '" fill="none" stroke="' + color + '" stroke-width="3" stroke-linecap="round"/>';
    } else {
      const sx = x - 8.8, end = Math.max(y + 49, stepY(4));
      s += '<path d="M' + sx + ' ' + (y + 2) + 'V' + end + '" stroke="' + color + '" stroke-width="2.2"/>';
      if (dur === 'e') s += '<path d="M' + sx + ' ' + end + 'C' + (sx + 2) + ' ' + (end - 12) + ' ' + (sx + 17) + ' ' + (end - 16) + ' ' + (sx + 12) + ' ' + (end - 32) + '" fill="none" stroke="' + color + '" stroke-width="3" stroke-linecap="round"/>';
    }
    if (dur === 'qd' || dur === 'hd') {
      const dy = n.step % 2 === 0 ? y - 4 : y;
      s += '<circle cx="' + (x + 17) + '" cy="' + dy + '" r="2.8" fill="' + color + '"/>';
    }
    return s;
  }

  /* Notensystem mit einer Einzelnote (ganze Note), optional falsch gespielter Note und Vorschau */
  function singleStaff(o) {
    const bg = o.bg || '#FFF';
    let s = '<svg viewBox="0 0 420 176" class="staff-svg" role="img" aria-label="' + (o.aria || 'Notenzeile') + '">';
    s += staffLines(10, 410) + clef(18);
    if (o.preview && o.preview.length) {
      s += '<path d="M282 36V120" stroke="#C9CDD6" stroke-width="2" stroke-dasharray="4 4"/>';
      s += '<g opacity=".32">';
      o.preview.forEach(function (id, i) { s += noteGlyph(325 + i * 52, id, 'w', INK, bg); });
      s += '</g>';
    }
    if (o.note) s += noteGlyph(o.ghost ? 182 : 200, o.note, 'w', INK, bg);
    if (o.ghost) s += noteGlyph(236, o.ghost, 'w', '#8D94A6', bg);
    return s + '</svg>';
  }

  /* Melodie in Zeilen aufteilen */
  function layoutSong(song) {
    const num = song.time[0];
    const notes = song.notes.map(function (t, i) {
      const m = /^([CDEFGAH]\d)(qd|hd|q|h|w|e)$/.exec(t);
      return { id: m[1], dur: m[2], i: i };
    });
    /* Takte bilden */
    const bars = [];
    let cur = [], beats = 0, cap = song.pickup || num;
    notes.forEach(function (n) {
      cur.push(n); beats += BEATS[n.dur];
      if (beats >= cap - 1e-6) { bars.push(cur); cur = []; beats = 0; cap = num; }
    });
    if (cur.length) bars.push(cur);
    const perLine = num === 3 ? 5 : 4;
    const lines = [];
    for (let b = 0; b < bars.length;) {
      const take = (b === 0 && song.pickup) ? perLine + 1 : perLine;
      lines.push(bars.slice(b, b + take));
      b += take;
    }
    return { notes: notes, lines: lines, time: song.time };
  }

  /* Eine Zeile zeichnen; liefert SVG und die x-Positionen der Noten (0..1100) */
  function melodyLine(lineBars, o) {
    const first = !!o.first, last = !!o.last;
    const left = first ? 128 : 78, right = 1084, gap = 14;
    let sumW = 0, count = 0;
    lineBars.forEach(function (bar) { bar.forEach(function (n) { sumW += WEIGHT[n.dur]; count++; }); });
    const unit = (right - left - gap * lineBars.length) / sumW;
    let x = left;
    const xs = [];
    let marks = '', notes = '', bars = '';
    lineBars.forEach(function (bar, bi) {
      bar.forEach(function (n) {
        const nx = x + Math.min(22, unit * 0.45);
        xs.push({ i: n.i, x: nx, id: n.id });
        const state = o.state ? o.state(n.i) : 'todo';
        let color = INK;
        if (state === 'done') color = '#2F6FDB';
        if (state === 'cur') marks += '<rect x="' + (nx - 22) + '" y="8" width="44" height="160" rx="12" fill="#FDEBD9" stroke="#F28B30" stroke-width="2.5"/>';
        notes += noteGlyph(nx, n.id, n.dur, color, state === 'cur' ? '#FDEBD9' : '#FFF');
        if (state === 'cur' && o.ghost) notes += '<g opacity=".9">' + noteGlyph(nx + 26, o.ghost, 'q', '#8D94A6', '#FFF') + '</g>';
        x += WEIGHT[n.dur] * unit;
      });
      const isLast = bi === lineBars.length - 1;
      if (isLast && last) bars += '<path d="M' + (right - 7) + ' 50V106" stroke="' + INK + '" stroke-width="2"/><rect x="' + (right - 3) + '" y="50" width="6" height="56" fill="' + INK + '"/>';
      else bars += '<path d="M' + (x + 4) + ' 50V106" stroke="' + INK + '" stroke-width="2"/>';
      x += gap;
    });
    let s = '<svg viewBox="0 0 1100 176" class="staff-svg" role="img" aria-label="' + (o.aria || 'Notenzeile') + '">';
    s += marks + staffLines(10, right + 3) + clef(18);
    if (first) s += '<g font-family="Fredoka, sans-serif" font-size="40" font-weight="700" fill="' + INK + '" text-anchor="middle"><text x="92" y="77">' + o.time[0] + '</text><text x="92" y="105">' + o.time[1] + '</text></g>';
    s += bars + notes + '</svg>';
    return { svg: s, xs: xs };
  }


  /* Kleines Notensystem ohne Schlüssel, z. B. für Notenchips */
  function miniStaff(id, bg) {
    return '<svg viewBox="0 -4 80 176" class="mini-staff" aria-hidden="true">' + staffLines(0, 80) + noteGlyph(40, id, 'w', INK, bg || '#FFF') + '</svg>';
  }

  /* ---------- Griffbrett ---------- */
  function fretboard(o) {
    const from = o.from, to = o.to;
    const W = 1100, H = 214;
    const ys = STRINGS.map(function (_, i) { return 22 + i * 30; });
    const hasOpen = from === 0;
    const startX = hasOpen ? 92 : 46;
    const cells = hasOpen ? to : to - from + 1;
    const fw = (W - 8 - startX) / cells;
    function cellX(fret) {
      if (hasOpen) return fret === 0 ? 62 : startX + (fret - 0.5) * fw;
      return startX + (fret - from + 0.5) * fw;
    }
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="fret-svg" role="img" aria-label="' + (o.aria || 'Griffbrett') + '">';
    s += '<rect x="' + startX + '" y="6" width="' + (W - 8 - startX) + '" height="182" rx="4" fill="#6B4A33"/>';
    let wires = '';
    for (let c = 1; c <= cells; c++) wires += 'M' + (startX + c * fw) + ' 6V188';
    if (!hasOpen) wires += 'M' + startX + ' 6V188';
    s += '<path d="' + wires + '" stroke="#C9CDD6" stroke-width="4"/>';
    [3, 5, 7, 9, 15].forEach(function (f) {
      if (f >= Math.max(1, from) && f <= to) s += '<circle cx="' + cellX(f) + '" cy="97" r="9" fill="#E8DCC4"/>';
    });
    if (12 >= Math.max(1, from) && 12 <= to) s += '<circle cx="' + cellX(12) + '" cy="67" r="8" fill="#E8DCC4"/><circle cx="' + cellX(12) + '" cy="127" r="8" fill="#E8DCC4"/>';
    STRINGS.forEach(function (st, i) {
      s += '<path d="M' + (hasOpen ? 38 : startX) + ' ' + ys[i] + 'H' + (W - 8) + '" stroke="#D8CCB4" stroke-width="' + (1.6 + i * 0.6) + '"/>';
    });
    if (hasOpen) s += '<rect x="' + (startX - 6) + '" y="4" width="10" height="186" fill="#F3EBDD" stroke="' + INK + '" stroke-width="2"/>';
    s += '<g font-family="Nunito, sans-serif" font-size="17" font-weight="800" fill="#4A5070" text-anchor="middle">';
    STRINGS.forEach(function (st, i) { s += '<text x="' + (hasOpen ? 16 : 20) + '" y="' + (ys[i] + 6) + '">' + st.key + '</text>'; });
    s += '</g><g font-family="Nunito, sans-serif" font-size="15" font-weight="800" fill="#4A5070" text-anchor="middle">';
    if (hasOpen) s += '<text x="62" y="209">leer</text>';
    for (let f = Math.max(1, from); f <= to; f++) s += '<text x="' + cellX(f) + '" y="209">' + f + '</text>';
    s += '</g>';
    (o.marks || []).forEach(function (mk) {
      const st = STRING_BY_KEY[mk.string];
      const cx = cellX(mk.fret), cy = ys[st.index];
      if (mk.kind === 'target') {
        s += '<circle cx="' + cx + '" cy="' + cy + '" r="22" fill="none" stroke="#F28B30" stroke-width="3" class="pulse"/>';
        s += '<circle cx="' + cx + '" cy="' + cy + '" r="15" fill="#F28B30" stroke="' + INK + '" stroke-width="3"/>';
        s += '<text x="' + cx + '" y="' + (cy + 6) + '" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="17" font-weight="600" fill="' + INK + '">' + mk.label + '</text>';
      } else {
        s += '<circle cx="' + cx + '" cy="' + cy + '" r="12" fill="#E4E8EE" stroke="#8D94A6" stroke-width="2"/>';
        s += '<text x="' + cx + '" y="' + (cy + 5) + '" text-anchor="middle" font-family="Nunito, sans-serif" font-size="13" font-weight="800" fill="#3F4660">' + mk.label + '</text>';
      }
    });
    return s + '</svg>';
  }

  /* ---------- Figuren ---------- */
  function plek(o) {
    o = o || {};
    const mood = o.mood || 'idle';
    const arms = o.arms || 'down';
    let a = 'M12 42L5 56M68 42l7 14';
    if (arms === 'up') a = 'M12 36L4 16M68 36l8-20';
    if (arms === 'wave') a = 'M12 42L5 56M68 40l9-14';
    let legs = 'M32 74l-3 14M48 74l3 14';
    let feet = '<ellipse cx="25" cy="90" rx="9" ry="4.5" fill="' + INK + '"/><ellipse cx="55" cy="90" rx="9" ry="4.5" fill="' + INK + '"/>';
    if (o.jump) { legs = 'M32 74l-8 8M48 74l10 6'; feet = ''; }
    let eyes = '<ellipse cx="30" cy="32" rx="7" ry="8.5" fill="#FFF" stroke="' + INK + '" stroke-width="2.5"/><ellipse cx="50" cy="32" rx="7" ry="8.5" fill="#FFF" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<circle cx="32" cy="33" r="3.5" fill="' + INK + '"/><circle cx="52" cy="33" r="3.5" fill="' + INK + '"/>';
    if (mood === 'cheer') eyes = '<path d="M24 32q6-7 12 0M44 32q6-7 12 0" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round" fill="none"/>';
    let mouth = '<path d="M32 48q8 8 16 0" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round" fill="none"/>';
    if (mood === 'happy' || mood === 'cheer') mouth = '<path d="M29 45q11 14 22 0z" fill="' + INK + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>';
    if (mood === 'sad') mouth = '<path d="M32 53q8-7 16 0" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round" fill="none"/><path d="M61 38q4 8 0 10q-4-2 0-10z" fill="#5FA9D6" stroke="' + INK + '" stroke-width="1.5"/>';
    if (mood === 'shock') mouth = '<ellipse cx="40" cy="51" rx="5" ry="6" fill="' + INK + '"/>';
    if (mood === 'think') mouth = '<path d="M34 50h12" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 80 96" class="' + (o.cls || 'plek') + '" role="img" aria-label="Plek">' +
      '<g stroke="' + INK + '" stroke-width="5" stroke-linecap="round" fill="none"><path d="' + legs + '"/><path d="' + a + '"/></g>' + feet +
      '<path d="M40 80C26 72 6 46 6 26C6 10 20 4 40 4s34 6 34 22c0 20-20 46-34 54z" fill="#F28B30" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M16 22c2-6 8-9 16-10" stroke="#FFF" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/>' +
      eyes + mouth + '</svg>';
  }
  function frog(laugh) {
    return '<svg viewBox="0 0 74 62" class="frog" aria-hidden="true"><ellipse cx="37" cy="42" rx="32" ry="18" fill="#59B36A" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="22" cy="20" r="12" fill="#59B36A" stroke="' + INK + '" stroke-width="3"/><circle cx="52" cy="20" r="12" fill="#59B36A" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="22" cy="20" r="6" fill="#FFF"/><circle cx="52" cy="20" r="6" fill="#FFF"/><circle cx="23" cy="21" r="3" fill="' + INK + '"/><circle cx="51" cy="21" r="3" fill="' + INK + '"/>' +
      (laugh ? '<path d="M20 40q17 18 34 0z" fill="' + INK + '"/>' : '<path d="M24 44q13 6 26 0" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>') + '</svg>';
  }
  function rainCloud() {
    return '<svg viewBox="0 0 120 84" class="raincloud" aria-hidden="true"><path d="M20 46a18 18 0 0 1 24-22a24 24 0 0 1 44 4a16 16 0 0 1 8 30H28a16 16 0 0 1-8-12z" fill="#8D94A6" stroke="' + INK + '" stroke-width="3"/>' +
      '<g class="drops" stroke="#5FA9D6" stroke-width="4" stroke-linecap="round"><path d="M38 64l-4 10"/><path d="M58 64l-4 10"/><path d="M78 64l-4 10"/></g></svg>';
  }
  function fish() {
    return '<svg viewBox="0 0 44 26" class="fish" aria-hidden="true"><path d="M2 13q14-14 28 0q-14 14-28 0z" fill="#F28B30" stroke="' + INK + '" stroke-width="2.5"/><path d="M30 13l9-8v16z" fill="#F28B30" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/><circle cx="9" cy="11" r="2" fill="' + INK + '"/></svg>';
  }
  const ICON = {
    heart: function (full) {
      return '<svg viewBox="0 0 24 24" class="ic heart' + (full ? '' : ' lost') + '" aria-hidden="true"><path d="M12 20.5s-8-4.8-8-11A4.5 4.5 0 0 1 12 6.6 4.5 4.5 0 0 1 20 9.5c0 6.2-8 11-8 11z" fill="' + (full ? '#E2483D' : '#E4E8EE') + '" stroke="' + (full ? INK : '#8D94A6') + '" stroke-width="2" stroke-linejoin="round"/>' + (full ? '' : '<path d="M12 7.5l-1.5 4 2.5 1.5-1.5 4" fill="none" stroke="#8D94A6" stroke-width="1.8" stroke-linejoin="round"/>') + '</svg>';
    },
    star: function (fill, size) {
      return '<svg viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" fill="' + (fill ? '#F5C542' : '#FFF') + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    },
    coin: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#F5C542" stroke="' + INK + '" stroke-width="2"/><path d="M12 7v10" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/></svg>',
    mic: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/></svg>',
    fork: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M8 3v7a4 4 0 0 0 8 0V3M12 14v7"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 6h9M19 6h1M4 12h3M13 12h7M4 18h11M21 18h-1"/><circle cx="16" cy="6" r="2.5"/><circle cx="10" cy="12" r="2.5"/><circle cx="18" cy="18" r="2.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19.5 6a8 8 0 0 1 0 12"/></svg>',
    check: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="#1F6B3E" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    repeat: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="#B4530A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3M19 3v4h-4M20 12a8 8 0 0 1-14 5.3M5 21v-4h4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="#3F4660" stroke-width="3" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    note: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
    practice: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3M19 3v4h-4M20 12a8 8 0 0 1-14 5.3M5 21v-4h4"/></svg>',
    stage: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/></svg>',
    pause: '<svg viewBox="0 0 24 24" class="ic" fill="' + INK + '" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" class="ic" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>'
  };

  const api = {
    INK: INK, LETTERS: LETTERS, STRINGS: STRINGS, STRING_BY_KEY: STRING_BY_KEY, BEATS: BEATS,
    parse: parse, idFromMidi: idFromMidi, pcName: pcName, spotMidi: spotMidi, spotPhrase: spotPhrase,
    singleStaff: singleStaff, miniStaff: miniStaff, layoutSong: layoutSong, melodyLine: melodyLine, fretboard: fretboard,
    plek: plek, frog: frog, rainCloud: rainCloud, fish: fish, ICON: ICON
  };
  root.NLMusic = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
