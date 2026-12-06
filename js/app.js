/* Notenläufer – Bildschirme und Spielablauf */
(function () {
  'use strict';
  const M = window.NLMusic, C = window.NLContent, P = window.NLPitch, store = window.NLStore;
  const I = M.ICON;
  const appEl = document.getElementById('app');
  const ovEl = document.getElementById('overlay');
  const listener = new P.Listener();
  const synth = new window.NLSynth.Synth(function () { return listener.ensureContext(); });
  listener.setSensitivity(sensToK(store.data.settings.sens));
  listener.setA4(store.data.settings.a4);
  synth.sfxOn = store.data.settings.sfx;

  /* ---------- Hilfsfunktionen ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function letter(id) { return M.parse(id).letter; }
  function sounding(id) { return M.parse(id).midi - 12; }
  function freqOf(id) { return P.midiToFreq(sounding(id), store.data.settings.a4); }
  function fmtS(x) { return x == null ? '–' : x.toFixed(1).replace('.', ',') + ' s'; }
  function pct(x) { return Math.round(x * 100) + ' %'; }
  const timers = new Set();
  function later(fn, ms) { const t = setTimeout(function () { timers.delete(t); fn(); }, ms); timers.add(t); return t; }
  function clearTimers() { timers.forEach(clearTimeout); timers.clear(); }
  function sfx(name) { const ms = synth.sfx(name); if (ms) listener.suppress(ms + 120); }
  function playNote(id) {
    listener.ensureContext();
    const ms = synth.pluck(freqOf(id));
    listener.suppress(ms + 200);
  }
  let wl = null;
  function wakeLock(on) {
    try {
      if (on && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { wl = l; }).catch(function () {});
      else if (!on && wl) { wl.release(); wl = null; }
    } catch (e) { /* nicht unterstützt */ }
  }
  /* Nach dem Neuaufbau der Audio-Engine gehören alte Klangpuffer zum alten Kontext */
  listener.onRebuild = function () { synth.cache = {}; };
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      if (listener.running) listener.revive();
      else if (listener.ctx && listener.ctx.state !== 'running' && listener.ctx.state !== 'closed') listener.ctx.resume().catch(function () {});
    }
  });
  document.addEventListener('pointerdown', function () {
    if (listener.ctx && listener.ctx.state !== 'running' && listener.ctx.state !== 'closed') listener.ctx.resume().catch(function () {});
    if (listener.running && listener.trackEnded) listener.revive();
  });
  /* Pegelanzeige: der erste Balken leuchtet schon unterhalb der Schwelle, damit man sieht, dass etwas ankommt */
  function meterLevels() { const g = listener.effGate(); return [g * 0.35, g, g * 3, g * 8]; }
  let silentWarned = false;
  function checkSilent(label) {
    if (!listener.silentInput) {
      if (label && label.textContent === 'kein Signal') label.textContent = 'hört zu';
      return false;
    }
    if (label) label.textContent = 'kein Signal';
    if (!silentWarned && !ovEl.classList.contains('open')) { silentWarned = true; showSilentHelp(); }
    return true;
  }
  function showSilentHelp() {
    const d = openOverlay(
      '<h2>Vom Mikrofon kommt nichts an</h2>' +
      '<p>Die Freigabe hat geklappt, aber das Mikrofon liefert nur Stille. Das liegt fast immer an iOS selbst. Diese Schritte helfen meistens:</p>' +
      '<ol class="steps"><li>Andere Apps schließen, die gerade das Mikrofon nutzen, etwa Anrufe, FaceTime, Sprachmemos oder eine Stimm-App.</li>' +
      '<li>In den iPad-Einstellungen unter Safari → Mikrofon „Fragen“ oder „Erlauben“ wählen.</li>' +
      '<li>Bluetooth-Kopfhörer trennen, damit das eingebaute Mikrofon benutzt wird.</li>' +
      '<li>Die Seite neu laden und das Mikrofon noch einmal freigeben.</li></ol>' +
      '<p class="dim small" id="diag"></p>' +
      '<div class="row end"><button class="btn" data-a="reload">Seite neu laden</button><button class="btn primary" data-a="close">Verstanden</button></div>');
    const st = listener.status();
    d.querySelector('#diag').textContent = 'Technik: Audio ' + st.ctx + ', ' + st.sr + ' Hz · Mikrofonspur ' + st.track + (st.label ? ' (' + st.label + ')' : '');
    d.addEventListener('click', function (e) {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.getAttribute('data-a') === 'reload') location.reload();
      if (b.getAttribute('data-a') === 'close') closeOverlay();
    });
  }

  /* ---------- Fortschritt ---------- */
  function worldUnlocked(wi) {
    if (wi === 0) return true;
    const prev = C.WORLDS[wi - 1];
    return store.stars(prev.levels[prev.levels.length - 1].id) > 0;
  }
  function levelUnlocked(l) {
    if (!worldUnlocked(l.world.index)) return false;
    return l.index === 0 || store.stars(l.world.levels[l.index - 1].id) > 0;
  }
  function nextLevel(w) {
    for (let i = 0; i < w.levels.length; i++) { const l = w.levels[i]; if (levelUnlocked(l) && !store.stars(l.id)) return l; }
    return null;
  }
  function lastWorld() { let wi = 0; C.WORLDS.forEach(function (w, i) { if (worldUnlocked(i)) wi = i; }); return wi; }
  function learnedSpots() {
    const out = [];
    C.LEVELS.forEach(function (l) { if (l.type === 'neu' && store.stars(l.id)) out.push(l.spot); });
    return out;
  }
  function worldNotes(w) {
    let pool = [];
    w.levels.forEach(function (l) { if (store.stars(l.id)) pool = l.pool; });
    return C.uniqNotes(pool);
  }
  function spotFor(note, spots) {
    for (let i = 0; i < spots.length; i++) if (C.spotNote(spots[i]) === note) return spots[i];
    return null;
  }
  function showRange(spot, world) {
    if (world && spot[1] >= world.show[0] && spot[1] <= world.show[1]) return world.show;
    for (let i = 0; i < C.WORLDS.length; i++) { const w = C.WORLDS[i]; if (spot[1] >= w.frets[0] && spot[1] <= w.frets[1]) return w.show; }
    return [0, 4];
  }

  /* ---------- Bildschirme und Dialoge ---------- */
  let current = null;
  function go(fn, a, b) {
    if (current && current.destroy) current.destroy();
    clearTimers();
    closeOverlay();
    appEl.innerHTML = '';
    window.scrollTo(0, 0);
    current = fn(a, b) || {};
  }
  function openOverlay(html, cls) {
    ovEl.innerHTML = '<div class="ov-back"></div><div class="dialog ' + (cls || '') + '" role="dialog" aria-modal="true">' + html + '</div>';
    ovEl.classList.add('open');
    const d = ovEl.querySelector('.dialog');
    const f = d.querySelector('.btn.primary') || d.querySelector('button');
    if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 30);
    return d;
  }
  function closeOverlay() { ovEl.classList.remove('open'); ovEl.innerHTML = ''; }
  let toastT = null;
  function toast(msg) {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  function micError(e) {
    const framed = window.top !== window.self;
    if (!listener.supported || !window.isSecureContext) return 'Dieser Browser gibt das Mikrofon hier nicht frei. Öffne die App über ihre https-Adresse in Safari.';
    if (framed) return 'Die App läuft gerade eingebettet in einer Vorschau. Dort sperrt der Browser das Mikrofon. Öffne sie über ihre eigene Adresse, oder probiere sie hier ohne Mikrofon aus.';
    if (e && e.name === 'NotAllowedError') return 'Der Zugriff wurde abgelehnt. In Safari erlaubst du ihn über „aA“ in der Adressleiste, dann Website-Einstellungen und Mikrofon. Danach die Seite neu laden.';
    if (e && e.name === 'NotFoundError') return 'Es wurde kein Mikrofon gefunden.';
    if (e && e.name === 'NotReadableError') return 'Das Mikrofon ist gerade belegt, vermutlich von einer anderen App. Schließ sie und versuch es noch einmal.';
    return 'Das Mikrofon ließ sich nicht starten (' + ((e && (e.name || e.message)) || 'unbekannter Fehler') + ').';
  }

  /* Mikrofon anfragen, bevor ein Level oder das Stimmgerät startet */
  function needMic(onReady, always) {
    /* Das Stimmgerät braucht das Mikrofon auch im Testmodus */
    if (listener.running || (store.data.settings.test && !always)) { onReady(); return; }
    const d = openOverlay(
      '<div class="dlg-plek">' + M.plek({ arms: 'wave', mood: 'happy' }) + '</div>' +
      '<h2>Plek braucht das Mikrofon</h2>' +
      '<p>So hört Plek, welchen Ton du auf der Gitarre spielst. Der Klang wird nur hier auf dem Gerät ausgewertet, nichts wird aufgenommen oder verschickt.</p>' +
      '<p class="err" id="micerr" role="alert"></p>' +
      '<div class="row"><button class="btn primary" data-a="ok">Mikrofon einschalten</button>' + (always ? '' : '<button class="btn" data-a="test">Ohne Mikrofon ausprobieren</button>') + '<button class="btn ghost" data-a="cancel">Abbrechen</button></div>');
    d.querySelector('[data-a=ok]').onclick = function () {
      listener.start().then(function () { closeOverlay(); onReady(); }).catch(function (e) {
        d.querySelector('#micerr').textContent = micError(e);
      });
    };
    if (!always) d.querySelector('[data-a=test]').onclick = function () { store.setSetting('test', true); closeOverlay(); toast('Testmodus: Töne tippst du unten auf dem Bildschirm.'); onReady(); };
    d.querySelector('[data-a=cancel]').onclick = closeOverlay;
  }

  /* ================= KARTE ================= */
  let mapWorld = null;
  function MapScreen() {
    if (mapWorld == null) mapWorld = lastWorld();
    const w = C.WORLDS[mapWorld];
    const total = C.LEVELS.reduce(function (a, l) { return a + store.stars(l.id); }, 0);
    appEl.innerHTML =
      '<div class="scr map">' +
      '<header class="topbar">' +
        '<div class="brand">' + M.plek({ cls: 'brand-plek' }) + '<div><h1>Notenläufer</h1><span class="sub">' + w.name + ' · ' + w.lage + ' · Bund ' + w.frets[0] + ' bis ' + w.frets[1] + '</span></div></div>' +
        '<div class="tb-right">' +
          '<div class="chip" title="Sterne">' + I.star(true, 20) + '<b>' + total + '</b><span class="dim">von ' + C.LEVELS.length * 3 + '</span></div>' +
          '<div class="chip" title="Münzen">' + I.coin + '<b>' + store.data.coins + '</b></div>' +
          '<button class="btn" data-a="tuner">' + I.fork + '<span>Stimmgerät</span></button>' +
          '<button class="icon-btn" data-a="settings" aria-label="Einstellungen">' + I.sliders + '</button>' +
        '</div>' +
      '</header>' +
      '<nav class="worlds" aria-label="Welten">' + C.WORLDS.map(worldTab).join('') + '</nav>' +
      '<main class="map-main">' +
        '<section class="card map-card" aria-label="Level von ' + w.name + '"><div class="path" id="path"></div></section>' +
        '<aside class="card side" id="side"></aside>' +
      '</main></div>';
    const pathEl = appEl.querySelector('#path');
    const ro = new ResizeObserver(function () { drawPath(pathEl, w); });
    ro.observe(pathEl);
    drawSide(appEl.querySelector('#side'), w);
    appEl.querySelector('.scr').addEventListener('click', function (e) {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.getAttribute('data-a');
      if (a === 'tuner') needMic(function () { go(TunerScreen); }, true);
      if (a === 'settings') openSettings();
      if (a === 'world') {
        const wi = +b.getAttribute('data-w');
        if (!worldUnlocked(wi)) { toast('Diese Welt öffnet sich nach dem Auftritt von ' + C.WORLDS[wi - 1].name + '.'); return; }
        mapWorld = wi; go(MapScreen);
      }
      if (a === 'level') {
        const l = C.BY_ID[b.getAttribute('data-l')];
        if (!levelUnlocked(l)) { toast('Schaff zuerst das Level davor.'); return; }
        startLevel(l);
      }
      if (a === 'training') startTraining();
    });
    const cur = appEl.querySelector('.node.cur');
    if (cur) later(function () { cur.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 120);
    return { destroy: function () { ro.disconnect(); } };
  }
  function worldTab(w, i) {
    const open = worldUnlocked(i);
    const got = w.levels.reduce(function (a, l) { return a + store.stars(l.id); }, 0);
    return '<button class="world' + (i === mapWorld ? ' on' : '') + (open ? '' : ' locked') + '" data-a="world" data-w="' + i + '"' + (i === mapWorld ? ' aria-current="true"' : '') + '>' +
      '<span class="wt">' + w.name + ' · ' + w.lage + '</span>' +
      (open ? '<span class="ws">' + w.levels.length + ' Level · Bund ' + w.frets[0] + ' bis ' + w.frets[1] + '</span><span class="bar"><i style="width:' + Math.round(got / (w.levels.length * 3) * 100) + '%"></i></span>'
            : '<span class="ws">' + I.lock + ' nach ' + C.WORLDS[i - 1].name + '</span>') + '</button>';
  }
  function nodeLabel(l) {
    if (l.type === 'neu') return l.spot[0] + '-Saite, ' + (l.spot[1] === 0 ? 'leer' : l.spot[1] + '. Bund');
    if (l.type === 'uebung') return 'Übung';
    if (l.type === 'melodie') return l.song ? C.SONGS[l.song].title : 'Kleine Melodie';
    return 'Auftritt';
  }
  function drawPath(el, w) {
    const W = el.clientWidth;
    if (!W) return;
    const cols = Math.max(3, Math.min(6, Math.floor((W - 30) / 132)));
    const padX = W < 520 ? 52 : 70, rowH = 150, top = 76;
    const nodeW = Math.min(132, Math.floor((W - 2 * padX) / (cols - 1)) - 4);
    const pts = w.levels.map(function (l, i) {
      const row = Math.floor(i / cols); let col = i % cols;
      if (row % 2) col = cols - 1 - col;
      return { x: padX + col * (W - 2 * padX) / (cols - 1), y: top + row * rowH, row: row };
    });
    const H = top + (pts[pts.length - 1].row + 1) * rowH - 40;
    let d = 'M' + pts[0].x + ' ' + pts[0].y;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (a.row === b.row) d += 'L' + b.x + ' ' + b.y;
      else { const dx = a.row % 2 ? -64 : 64; d += 'C' + (a.x + dx) + ' ' + a.y + ' ' + (b.x + dx) + ' ' + b.y + ' ' + b.x + ' ' + b.y; }
    }
    const next = nextLevel(w);
    let html = '<svg class="path-svg" width="' + W + '" height="' + H + '" aria-hidden="true">' +
      '<path d="' + d + '" fill="none" stroke="#1F2340" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="#F1DDB0" stroke-width="23" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="#FFF" stroke-width="3" stroke-dasharray="2 16" stroke-linecap="round"/></svg>';
    w.levels.forEach(function (l, i) {
      const p = pts[i];
      const stars = store.stars(l.id);
      const st = stars ? 'done' : (l === next ? 'cur' : (levelUnlocked(l) ? 'open' : 'locked'));
      let inner;
      if (l.type === 'neu') inner = '<span class="nl">' + letter(l.note) + '</span>';
      else if (l.type === 'uebung') inner = I.practice;
      else if (l.type === 'melodie') inner = I.note;
      else inner = I.stage;
      html += '<div class="node-wrap" style="width:' + nodeW + 'px;left:' + (p.x - nodeW / 2) + 'px;top:' + (p.y - (st === 'cur' ? 46 : 38)) + 'px">' +
        '<button class="node ' + st + (l.type === 'auftritt' ? ' big' : '') + '" data-a="level" data-l="' + l.id + '" aria-label="Level ' + (i + 1) + ': ' + esc(l.title) + (st === 'locked' ? ', gesperrt' : '') + (stars ? ', ' + stars + ' Sterne' : '') + '">' +
        inner + (st === 'locked' ? '<span class="lockb">' + I.lock + '</span>' : '') + '</button>' +
        (stars ? '<span class="stars">' + [1, 2, 3].map(function (k) { return I.star(k <= stars, 16); }).join('') + '</span>' : '') +
        '<span class="nlabel">' + esc(nodeLabel(l)) + '</span></div>';
      if (st === 'cur') {
        const px = p.x + 94 > W - 8 ? p.x - 94 : p.x + 40;
        html += '<div class="map-plek" style="left:' + px + 'px;top:' + (p.y - 62) + 'px">' + M.plek({ arms: 'wave' }) + '</div>';
      }
    });
    el.style.height = H + 'px';
    el.innerHTML = html;
  }
  function drawSide(el, w) {
    const next = nextLevel(w);
    let html = '';
    if (next) {
      html += '<span class="eyebrow">Als Nächstes · Level ' + (next.index + 1) + '</span><h2>' + esc(next.title) + '</h2>';
      if (next.type === 'neu') html += '<div class="side-staff">' + M.singleStaff({ note: next.note, bg: '#F7F4EC', aria: 'Die neue Note' }) + '</div>';
      html += '<p>' + esc(C.describe(next)) + '</p><button class="btn primary big" data-a="level" data-l="' + next.id + '">Los geht’s</button>';
    } else if (worldUnlocked(w.index)) {
      const nw = C.WORLDS[w.index + 1];
      html += '<span class="eyebrow">' + w.name + '</span><h2>Welt geschafft!</h2><p>Alle Level dieser Lage sind gespielt. Mehr Sterne holst du, wenn du Level ohne Fehler wiederholst.</p>' +
        (nw ? '<button class="btn primary big" data-a="world" data-w="' + (w.index + 1) + '">Weiter zu ' + nw.name + '</button>' : '');
    } else {
      html += '<span class="eyebrow">' + w.name + '</span><h2>Noch gesperrt</h2><p>Diese Welt öffnet sich nach dem Auftritt am Ende der Welt davor.</p>';
    }
    const notes = worldNotes(w);
    html += '<hr><span class="eyebrow">Deine Noten in dieser Welt</span>';
    if (notes.length) {
      html += '<div class="note-chips">' + notes.map(function (id) {
        const inf = store.noteInfo(id);
        const weak = inf.state === 'übt noch';
        return '<span class="nchip' + (weak ? ' weak' : '') + '" title="' + letter(id) + ': ' + inf.state + '">' + M.miniStaff(id, weak ? '#FDEBD9' : '#FFF') +
          '<b>' + letter(id) + '</b><small>' + (inf.acc == null ? 'neu' : pct(inf.acc)) + '</small></span>';
      }).join('') + '</div>';
    } else html += '<p class="dim">Noch keine. Starte mit Level 1.</p>';
    const all = C.uniqNotes(learnedSpots());
    html += '<div class="train"><div><b>Training</b><span>20 gemischte Noten aus allem, was du kannst. Schwache Noten kommen öfter.</span></div>' +
      '<button class="btn" data-a="training"' + (all.length < 2 ? ' disabled' : '') + '>Starten</button></div>';
    el.innerHTML = html;
  }

  function startLevel(l) { needMic(function () { go(LevelScreen, l); }); }
  function startTraining() {
    const spots = learnedSpots();
    const l = { id: 'training', type: 'training', title: 'Training', world: C.WORLDS[lastWorld()], pool: spots, focus: [], index: -1 };
    needMic(function () { go(LevelScreen, l); });
  }

  /* ================= LEVEL ================= */
  function LevelScreen(level) {
    const plan = C.buildTasks(level, store.data.notes);
    const isSong = plan.kind === 'song';
    const isTraining = level.type === 'training';
    const test = store.data.settings.test;
    const tasks = isSong ? plan.layout.notes.map(function (n) { return { note: n.id, dur: n.dur, phase: 'melodie' }; }) : plan.tasks;
    const lines = isSong ? plan.layout.lines : null;
    const lineOf = [];
    if (isSong) lines.forEach(function (ln, li) { ln.forEach(function (bar) { bar.forEach(function (n) { lineOf[n.i] = li; }); }); });
    const st = { i: 0, hearts: isTraining ? 0 : 3, coins: 0, streak: 0, best: 0, busy: false, over: false, wrong: 0, hint: 0, t0: 0, ghost: null, results: [], wrongLog: [], line: -1, xs: [] };
    const world = level.world;

    const phases = level.type === 'neu'
      ? '<ol class="phases" aria-label="Ablauf"><li data-p="zeigen">1 · Zeigen</li><li data-p="finden">2 · Selbst finden</li>' + (tasks.some(function (t) { return t.phase === 'mischen'; }) ? '<li data-p="mischen">3 · Mischen</li>' : '') + '</ol>'
      : '<div class="prog"><span id="progt"></span><span class="bar"><i id="progb"></i></span></div>';
    const sub = isTraining ? 'Training · keine Herzen' : (world.name + ' · Level ' + (level.index + 1) + (isSong && plan.song.by ? ' · ' + esc(plan.song.by) : ''));
    appEl.innerHTML =
      '<div class="scr level' + (isSong ? ' song' : '') + (test ? ' testing' : '') + '">' +
      '<header class="hud">' +
        '<div class="hud-l"><button class="icon-btn" data-a="quit" aria-label="Level verlassen">' + I.back + '</button>' +
        '<div class="hud-title"><h1>' + esc(isSong ? plan.song.title : level.title) + '</h1><span>' + sub + '</span></div></div>' +
        phases +
        '<div class="hud-r">' + (isTraining ? '' : '<div class="hearts" id="hearts" aria-label="Herzen"></div>') +
        '<div class="chip" title="Münzen">' + I.coin + '<b id="coins">0</b></div>' +
        '<div class="chip mic" id="mic">' + I.mic + '<span class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span id="mict">' + (test ? 'Testmodus' : 'hört zu') + '</span></div></div>' +
      '</header>' +
      '<div class="stage"><section class="scene" id="scene"></section>' +
      '<section class="card staff-card" aria-live="polite">' +
        '<div class="staff-head"><span class="eyebrow" id="sh-l">' + (isSong ? 'Lies mit, Plek springt bei jedem richtigen Ton' : 'Diese Note spielen') + '</span><span class="eyebrow" id="sh-r"></span></div>' +
        '<div class="staff" id="staff"></div>' +
        '<div class="staff-foot"><span id="nname" class="nname"></span>' +
        '<button class="btn small" data-a="listen">' + I.speaker + '<span>' + (isSong ? 'Zeile anhören' : 'Ton anhören') + '</span></button></div>' +
        '<div class="fb" id="fb" role="status"></div>' +
      '</section></div>' +
      '<section class="bottom" id="bottom"></section>' +
      (test ? '<section class="pad" id="pad" aria-label="Testmodus: Ton antippen"></section>' : '') +
      '</div>';
    const $ = function (s) { return appEl.querySelector(s); };
    const scene = $('#scene'), staffEl = $('#staff'), bottom = $('#bottom');
    const unsub = [];
    unsub.push(listener.onNote(onNote));
    unsub.push(listener.onFrame(onFrame));
    listener.resetDetector();
    wakeLock(true);
    drawHearts(false);
    /* für automatische Tests: welche Note gerade gesucht ist */
    if (window.NL) window.NL.current = function () { const t = tasks[st.i]; return t && !st.over ? t.note : null; };

    /* ----- Szene ----- */
    const SEG = 420, GROUND = 300;
    let sceneW = 0;
    if (!isSong) {
      let segs = '';
      for (let k = 0; k <= tasks.length; k++) {
        const x = k * SEG;
        segs += '<div class="ground" style="left:' + x + 'px;width:' + GROUND + 'px"></div>';
        if (k < tasks.length) segs += '<div class="water" style="left:' + (x + GROUND - 4) + 'px;width:' + (SEG - GROUND + 8) + 'px"></div><div class="plank" id="pl' + k + '" style="left:' + (x + GROUND) + 'px;width:' + (SEG - GROUND) + 'px"></div>';
      }
      segs += '<div class="flag" style="left:' + (tasks.length * SEG + 150) + 'px"><i></i><b></b></div>';
      scene.innerHTML = decoHTML() + '<div class="hills"></div><div class="track" id="track">' + segs +
        '<div class="frog-wrap" id="frog">' + M.frog(false) + '</div></div>' +
        '<div class="plek-wrap" id="plek">' + M.plek({ mood: 'think' }) + '</div>' +
        '<div class="cloud-wrap" id="cloud">' + M.rainCloud() + '</div>' +
        '<div class="say" id="say"></div><div class="coinpop" id="coinpop">+1</div>';
    } else {
      scene.innerHTML = decoHTML() + '<div class="river"></div><div class="shore l"></div><div class="shore r"><div class="flag"><i></i><b></b></div></div><div id="stones"></div>' +
        '<div class="plek-wrap" id="plek">' + M.plek({ mood: 'idle' }) + '</div>' +
        '<div class="cloud-wrap" id="cloud">' + M.rainCloud() + '</div>' +
        '<div class="fish-wrap" id="fish">' + M.fish() + '</div>' +
        '<div class="say" id="say"></div>';
    }
    const plekEl = $('#plek'), say = $('#say'), fb = $('#fb'), card = $('.staff-card'), stageEl = $('.stage');
    function decoHTML() {
      return '<svg class="clouds" viewBox="0 0 1200 200" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><g fill="#FFF" stroke="#1F2340" stroke-width="3">' +
        '<path d="M70 120a26 26 0 0 1 40-30a32 32 0 0 1 58 8a22 22 0 0 1 10 42H82a22 22 0 0 1-12-20z"/>' +
        '<path d="M960 90a22 22 0 0 1 34-24a28 28 0 0 1 50 6a20 20 0 0 1 8 36h-80a20 20 0 0 1-12-18z"/></g></svg>';
    }
    function plekX() {
      if (stageEl.classList.contains('dock')) return Math.round((sceneW - card.offsetWidth - 24) * 0.48) - 32;
      return Math.round(sceneW * 0.3) - 32;
    }
    function placeTrack(k, animate) {
      const tr = $('#track'); if (!tr) return;
      tr.classList.toggle('anim', !!animate);
      tr.style.transform = 'translateX(' + (plekX() + 32 - (k * SEG + GROUND - 70)) + 'px)';
      const fr = $('#frog'); if (fr) fr.style.left = ((k + 1) * SEG + 34) + 'px';
    }
    function setPlek(o) { plekEl.innerHTML = M.plek(o); }
    function sayText(t) { say.textContent = t || ''; say.classList.toggle('show', !!t); }
    function feedback(kind, html) {
      fb.className = 'fb show ' + kind; fb.innerHTML = html;
      later(function () { fb.classList.remove('show'); }, kind === 'bad' ? 2600 : 1400);
    }
    function layoutScene() {
      sceneW = scene.clientWidth;
      if (!isSong) {
        /* Reicht die Höhe nicht für Karte, Wolke und Plek übereinander, rückt die Notenkarte nach rechts */
        stageEl.classList.remove('dock');
        const gh = parseFloat(getComputedStyle(scene).getPropertyValue('--gh')) || 84;
        if (sceneW >= 760 && scene.clientHeight < card.offsetHeight + 12 + 110 + 77 + gh) stageEl.classList.add('dock');
        const px = plekX();
        plekEl.style.left = px + 'px'; placeTrack(st.i, false); positionCloud();
        if (px - 20 >= 200) {
          say.classList.remove('above'); say.style.left = ''; say.style.bottom = '';
          say.style.right = (sceneW - px + 10) + 'px';
          say.style.maxWidth = Math.min(300, px - 20) + 'px';
        } else {
          /* wenig Platz links von Plek: Sprechblase über Plek */
          say.classList.add('above'); say.style.right = 'auto';
          say.style.left = '10px'; say.style.maxWidth = (sceneW - 20) + 'px';
          say.style.bottom = (gh + 77 + 16) + 'px';
          say.style.setProperty('--tail', Math.max(16, px + 24 - 10) + 'px');
        }
      }
      else { drawStones(); placePlekOnStone(false); }
    }
    function positionCloud() {
      const c = $('#cloud');
      c.style.left = (parseFloat(plekEl.style.left) - 28) + 'px';
      c.style.top = (parseFloat(getComputedStyle(plekEl).top) - 96) + 'px';
    }
    const ro = new ResizeObserver(function () { layoutScene(); if (isSong) renderStaff(); });
    ro.observe(scene);

    /* ----- Fluss mit Steinen für Melodien ----- */
    function drawStones() {
      const el = $('#stones'); if (!el || !st.xs.length) return;
      const svg = staffEl.querySelector('svg'); if (!svg) return;
      const sr = scene.getBoundingClientRect(), vr = svg.getBoundingClientRect();
      const Hs = scene.clientHeight;
      const steps = st.xs.map(function (p) { return M.parse(p.id).step; });
      const lo = Math.min.apply(null, steps), hi = Math.max.apply(null, steps);
      const water = Hs - 64;
      const minTop = card.getBoundingClientRect().bottom - sr.top + 88;
      const span = Math.max(24, Math.min(Hs * 0.5, 230, water - 18 - minTop));
      let gap = 1e9;
      for (let k = 1; k < st.xs.length; k++) gap = Math.min(gap, (st.xs[k].x - st.xs[k - 1].x) / 1100 * vr.width);
      const sw = Math.round(Math.max(16, Math.min(44, gap * 0.8)));
      el.innerHTML = st.xs.map(function (p, k) {
        const x = vr.left - sr.left + (p.x / 1100) * vr.width;
        const top = water - 18 - (hi === lo ? 0.5 : (steps[k] - lo) / (hi - lo)) * span;
        p.sx = x; p.top = top;
        const state = p.i < st.i ? ' done' : (p.i === st.i ? ' cur' : '');
        return '<div class="stone' + state + '" data-k="' + k + '" style="left:' + (x - sw / 2) + 'px;width:' + sw + 'px;top:' + top + 'px"></div>' +
          (p.i > st.i ? '<div class="scoin" style="left:' + (x - 10) + 'px;top:' + (top - 30) + 'px"></div>' : '');
      }).join('');
    }
    function placePlekOnStone(animate) {
      plekEl.classList.toggle('glide', !!animate);
      const k = st.xs.findIndex(function (p) { return p.i === st.i - 1; });
      let x, top;
      if (k < 0 || !st.xs[k].sx) { x = 26; top = scene.clientHeight - 64 - 77; }
      else { x = st.xs[k].sx - 32; top = st.xs[k].top - 77; }
      plekEl.style.left = x + 'px'; plekEl.style.top = top + 'px';
      say.classList.add('above');
      const sl = Math.max(10, Math.min(x - 6, scene.clientWidth - 310));
      say.style.left = sl + 'px'; say.style.bottom = (scene.clientHeight - top + 14) + 'px';
      say.style.maxWidth = Math.min(300, scene.clientWidth - 20) + 'px';
      say.style.setProperty('--tail', Math.max(16, x + 24 - sl) + 'px');
      if (animate) { plekEl.classList.remove('hop'); void plekEl.offsetWidth; plekEl.classList.add('hop'); }
      positionCloud();
    }

    /* ----- Notenanzeige ----- */
    function renderStaff() {
      if (st.over && !isSong) return;
      const t = tasks[Math.min(st.i, tasks.length - 1)];
      if (isSong) {
        const li = lineOf[Math.min(st.i, tasks.length - 1)];
        const r = M.melodyLine(lines[li], {
          first: li === 0, last: li === lines.length - 1, time: plan.song.time, ghost: st.ghost,
          state: function (i) { return i < st.i ? 'done' : (i === st.i ? 'cur' : 'todo'); },
          aria: 'Notenzeile ' + (li + 1) + ' von ' + lines.length
        });
        staffEl.innerHTML = r.svg;
        st.xs = r.xs;
        $('#sh-r').textContent = 'Zeile ' + (li + 1) + ' von ' + lines.length;
        return;
      }
      const preview = (t.phase === 'mischen') ? tasks.slice(st.i + 1, st.i + 3).map(function (x) { return x.note; }) : [];
      staffEl.innerHTML = M.singleStaff({ note: t.note, ghost: st.ghost, preview: preview, aria: 'Die gesuchte Note' + (st.ghost ? ', daneben grau die gespielte' : '') });
      $('#sh-r').textContent = preview.length ? 'als Nächstes' : '';
    }
    function nameLine() {
      const t = tasks[st.i]; if (!t) return '';
      if (t.phase === 'zeigen' || st.hint >= 1) return 'Das ist das <b>' + letter(t.note) + '</b>';
      return '';
    }
    function renderBottom() {
      const t = tasks[st.i]; if (!t) return;
      if (isSong) {
        bottom.innerHTML = '<div class="hintbar"><div class="hb-text"><b>Lesen ohne Hilfe</b><span>' + (st.hint ? 'Gesucht ist das ' + letter(t.note) + '.' : 'Spiel in deinem Tempo. Bei zwei Fehlern zeigt Plek den Namen.') + '</span></div>' +
          '<div class="row"><button class="btn" data-a="hint1"' + (st.hint ? ' disabled' : '') + '>' + I.bulb + '<span>Name zeigen</span></button></div></div>';
        return;
      }
      const spots = isTraining ? level.pool : level.pool.concat(level.known || []);
      const spot = level.type === 'neu' && t.note === level.note ? level.spot : spotFor(t.note, spots);
      const showBoard = t.phase === 'zeigen' || t.phase === 'finden' || st.hint >= 2;
      if (showBoard && spot) {
        const range = showRange(spot, world);
        let marks = [];
        if (t.phase === 'zeigen') {
          (level.known || []).forEach(function (sp) { if (sp[1] >= range[0] && sp[1] <= range[1]) marks.push({ string: sp[0], fret: sp[1], kind: 'known', label: letter(C.spotNote(sp)) }); });
          marks.push({ string: spot[0], fret: spot[1], kind: 'target', label: letter(t.note) });
        } else if (st.hint >= 2) marks.push({ string: spot[0], fret: spot[1], kind: 'target', label: letter(t.note) });
        const head = t.phase === 'zeigen' ? 'Hier liegt das ' + letter(t.note) + ': ' + M.spotPhrase(spot[0], spot[1])
          : (t.phase === 'finden' ? 'Finde die Stelle jetzt selbst' : 'Tipp: ' + M.spotPhrase(spot[0], spot[1]));
        bottom.innerHTML = '<div class="board"><div class="board-head"><b>' + esc(head) + '</b>' +
          (t.phase === 'zeigen' ? '<span class="legend"><i class="lg t"></i>neue Note<i class="lg k"></i>schon gelernt</span>' : '<span class="dim">Griffbrett · ' + (level.type === 'training' ? 'Übersicht' : world.lage) + '</span>') +
          '</div>' + M.fretboard({ from: range[0], to: range[1], marks: marks, aria: head }) + '</div>';
        return;
      }
      bottom.innerHTML = '<div class="hintbar"><div class="hb-text"><b>Griffbrett-Hilfe ist aus</b><span>Lies die Note und spiel sie. Ein Tipp kostet dich die Münze für diese Note.</span></div>' +
        '<div class="row"><button class="btn" data-a="hint1"' + (st.hint >= 1 ? ' disabled' : '') + '>' + I.bulb + '<span>Name zeigen</span></button>' +
        '<button class="btn" data-a="hint2"' + (!spot ? ' disabled' : '') + '><span>Stelle zeigen</span></button></div></div>';
    }
    function renderPad() {
      const pad = $('#pad'); if (!pad) return;
      const ids = C.uniqNotes(isSong ? [] : level.pool);
      let set = ids.slice();
      if (isSong) set = Array.from(new Set(tasks.map(function (t) { return t.note; })));
      set.sort(function (a, b) { return M.parse(a).midi - M.parse(b).midi; });
      const lo = M.parse(set[0]).midi, hi = M.parse(set[set.length - 1]).midi;
      const below = M.idFromMidi(lo - 1) || M.idFromMidi(lo - 2), above = M.idFromMidi(hi + 1) || M.idFromMidi(hi + 2);
      if (below && M.parse(below).step >= -7) set.unshift(below);
      if (above && M.parse(above).step <= 13) set.push(above);
      pad.innerHTML = '<span class="pad-l">Testmodus</span>' + set.map(function (id) {
        return '<button class="padbtn" data-a="pad" data-n="' + id + '" aria-label="' + letter(id) + ' spielen">' + M.miniStaff(id) + '<b>' + letter(id) + '</b></button>';
      }).join('');
    }
    function drawHearts(breakOne) {
      const el = $('#hearts'); if (!el) return;
      let s = '';
      for (let k = 0; k < 3; k++) s += I.heart(k < st.hearts);
      el.innerHTML = s;
      el.setAttribute('aria-label', st.hearts + ' von 3 Herzen');
      if (breakOne) { const lost = el.querySelectorAll('.heart')[st.hearts]; if (lost) lost.classList.add('break'); }
    }
    function updateHUD() {
      $('#coins').textContent = st.coins;
      if (level.type === 'neu') {
        const ph = (tasks[st.i] || tasks[tasks.length - 1]).phase;
        appEl.querySelectorAll('.phases li').forEach(function (li) { li.classList.toggle('on', li.getAttribute('data-p') === ph); });
      } else {
        $('#progt').textContent = (isSong ? 'Ton ' : 'Note ') + Math.min(st.i + 1, tasks.length) + ' von ' + tasks.length;
        $('#progb').style.width = Math.round(st.i / tasks.length * 100) + '%';
      }
    }
    function speech() {
      const t = tasks[st.i]; const prev = tasks[st.i - 1];
      if (!t) return '';
      const L = letter(t.note);
      if (t.phase === 'zeigen') {
        const left = tasks.filter(function (x, k) { return k >= st.i && x.phase === 'zeigen'; }).length;
        const where = level.spot ? M.spotPhrase(level.spot[0], level.spot[1]) : '';
        return (st.i === 0 ? (level.pitchKnown ? 'Das ' + L + ' kennst du schon. In der ' + world.lage + ' spielst du es ' + where + '. ' : 'Das ist das ' + L + '. Spiel es ' + where + '. ') : '') + 'Noch ' + left + '×';
      }
      if (t.phase === 'finden' && (!prev || prev.phase !== 'finden')) return 'Jetzt ohne Markierung. Findest du die Stelle selbst?';
      if (t.phase === 'mischen' && prev && prev.phase !== 'mischen') return 'Jetzt gemischt mit den Noten, die du schon kennst.';
      if (st.i === 0 && level.type === 'uebung') return 'Lies die Note und spiel sie. Ich warte an der Brücke.';
      if (st.i === 0 && isTraining) return 'Training: Hier gibt es keine Herzen, nur Übung.';
      if (st.i === 0 && level.type === 'auftritt') return 'Dein Auftritt! Drei Herzen, ein ganzes Lied.';
      if (st.i === 0 && isSong) return 'Spiel in deinem Tempo. Ich springe bei jedem richtigen Ton.';
      return '';
    }
    function startTask() {
      st.wrong = 0; st.hint = 0; st.ghost = null;
      if (isSong && lineOf[st.i] !== st.line) {
        st.line = lineOf[st.i];
        renderStaff(); layoutScene();
      } else renderStaff();
      $('#nname').innerHTML = isSong ? '' : nameLine();
      renderBottom(); updateHUD();
      sayText(speech());
      if (!isSong) setPlek({ mood: 'think' });
      st.t0 = performance.now();
    }

    /* ----- Mikrofon ----- */
    const meterBars = appEl.querySelectorAll('#mic .meter i');
    function onFrame(f) {
      const lv = meterLevels();
      for (let k = 0; k < 4; k++) meterBars[k].classList.toggle('on', f.rms >= lv[k]);
      if (!test) checkSilent($('#mict'));
    }
    function onNote(ev) {
      if (st.over) return;
      $('#mict').textContent = 'erkannt: ' + M.pcName(ev.midi);
      if (st.busy) return;
      const t = tasks[st.i];
      const target = M.parse(t.note).midi;
      const played = ev.midi + 12;
      if (played === target) correct(); else wrong(played, ev.midi);
    }

    /* ----- Richtig ----- */
    function correct() {
      const t = tasks[st.i];
      const rt = (performance.now() - st.t0) / 1000;
      const first = st.wrong === 0 && st.hint === 0;
      st.results.push({ note: t.note, first: first, rt: rt, phase: t.phase });
      if (t.phase !== 'zeigen') store.recordNote(t.note, first, rt);
      if (first) { st.coins++; st.streak++; if (st.streak % 5 === 0) st.coins += 2; } else st.streak = 0;
      st.best = Math.max(st.best, st.streak);
      st.ghost = null;
      st.busy = true;
      sayText('');
      const praise = ['Richtig!', 'Genau!', 'Super!', 'Klasse!', 'Treffer!'][Math.floor(Math.random() * 5)];
      feedback('ok', I.check + '<span>' + praise + ' Das war das ' + letter(t.note) + '.' + (st.streak >= 5 && st.streak % 5 === 0 ? ' ' + st.streak + ' am Stück, +2 Münzen!' : '') + '</span>');
      if (!isSong) {
        sfx('coin');
        const pl = $('#pl' + st.i); if (pl) pl.classList.add('down');
        if (first) { const cp = $('#coinpop'); cp.style.left = (plekX() + 20) + 'px'; cp.classList.remove('go'); void cp.offsetWidth; cp.classList.add('go'); }
        setPlek({ mood: 'happy', arms: 'up', jump: true });
        later(function () {
          plekEl.classList.remove('hop'); void plekEl.offsetWidth; plekEl.classList.add('hop');
          placeTrack(st.i + 1, true);
        }, 260);
        later(function () { st.i++; st.busy = false; updateHUD(); if (st.i >= tasks.length) finish(); else startTask(); }, 980);
      } else {
        st.i++;
        updateHUD();
        if (st.i >= tasks.length) { renderStaff(); drawStones(); placePlekOnStone(true); st.busy = false; later(finish, 500); return; }
        const newLine = lineOf[st.i] !== st.line;
        renderStaff(); drawStones(); placePlekOnStone(true);
        later(function () { st.busy = false; startTask(); }, newLine ? 700 : 140);
      }
    }

    /* ----- Falsch ----- */
    function wrong(played, sound) {
      const t = tasks[st.i];
      st.wrong++; st.streak = 0;
      st.wrongLog.push({ target: t.note, played: played });
      const gid = M.idFromMidi(played);
      st.ghost = gid && M.parse(gid).step >= -7 && M.parse(gid).step <= 13 ? gid : null;
      renderStaff();
      if (isSong) drawStones();
      const target = M.parse(t.note).midi;
      let tip;
      if (Math.abs(played - target) === 12) tip = 'Richtiger Name, aber eine Oktave zu ' + (played > target ? 'hoch' : 'tief') + '.';
      else tip = 'Gesucht ist ein ' + (played > target ? 'tieferer' : 'höherer') + ' Ton.';
      if (!isTraining) { st.hearts--; drawHearts(true); }
      sfx('wrong');
      feedback('bad', '<span>Das war ' + M.pcName(sound) + '. ' + tip + '</span>');
      setPlek({ mood: 'sad' });
      if (say.classList.contains('above')) sayText('');
      const cloud = $('#cloud'); positionCloud(); cloud.classList.remove('show'); void cloud.offsetWidth; cloud.classList.add('show');
      if (!isSong) {
        const fr = $('#frog'); fr.innerHTML = M.frog(true); fr.classList.add('laugh');
        later(function () { fr.innerHTML = M.frog(false); fr.classList.remove('laugh'); }, 1500);
      } else {
        const fish = $('#fish'); const k = st.xs.findIndex(function (p) { return p.i === st.i; });
        if (k >= 0) fish.style.left = (st.xs[k].sx - 22) + 'px';
        fish.classList.remove('jump'); void fish.offsetWidth; fish.classList.add('jump');
        const stone = appEl.querySelector('.stone.cur'); if (stone) { stone.classList.remove('wobble'); void stone.offsetWidth; stone.classList.add('wobble'); }
      }
      if (!isTraining && st.hearts <= 0) { fail(); return; }
      later(function () { if (!st.over) setPlek({ mood: isSong ? 'idle' : 'think' }); }, 1500);
      if (st.wrong >= 2 && st.hint < 1) { st.hint = 1; $('#nname').innerHTML = nameLine(); renderBottom(); if (isSong) feedback('bad', '<span>Tipp: Gesucht ist das ' + letter(t.note) + '.</span>'); }
    }
    function useHint(level2) {
      const t = tasks[st.i]; if (!t || st.busy) return;
      st.hint = Math.max(st.hint, level2 ? 2 : 1);
      $('#nname').innerHTML = nameLine();
      renderBottom();
      if (isSong) feedback('ok', '<span>Gesucht ist das ' + letter(t.note) + '.</span>');
    }

    /* ----- Ende ----- */
    function fail() {
      st.over = true;
      sayText('');
      plekEl.classList.remove('hop'); plekEl.classList.add('fall');
      setPlek({ mood: 'shock', arms: 'up' });
      later(function () { sfx('splash'); scene.classList.add('splash'); }, 650);
      if (st.coins) store.addCoins(st.coins);
      later(showFail, 1500);
    }
    function finish() {
      st.over = true;
      sayText('');
      setPlek({ mood: 'cheer', arms: 'up' });
      plekEl.classList.remove('hop'); void plekEl.offsetWidth; plekEl.classList.add('hop');
      sfx('win');
      let stars;
      if (isTraining) {
        const firsts = st.results.filter(function (r) { return r.first; }).length / Math.max(1, st.results.length);
        stars = firsts >= 0.95 ? 3 : (firsts >= 0.8 ? 2 : 1);
      } else {
        stars = st.hearts;
        store.setStars(level.id, stars);
      }
      store.addCoins(st.coins);
      store.data.plays++; store.save();
      later(function () { showResult(stars); }, 1100);
    }
    function nextAfter() {
      if (isTraining) return null;
      const l = world.levels[level.index + 1];
      if (l && levelUnlocked(l)) return l;
      if (!l) { const nw = C.WORLDS[world.index + 1]; if (nw && worldUnlocked(nw.index)) return nw.levels[0]; }
      return null;
    }
    function perNoteTable() {
      const by = {};
      st.results.forEach(function (r) {
        if (r.phase === 'zeigen') return;
        const b = by[r.note] || (by[r.note] = { n: 0, ok: 0, rt: 0, rtN: 0 });
        b.n++; if (r.first) { b.ok++; b.rt += r.rt; b.rtN++; }
      });
      const ids = Object.keys(by).sort(function (a, b) { return M.parse(a).midi - M.parse(b).midi; });
      if (!ids.length) return '';
      return '<table class="ntable"><thead><tr><th>Note</th><th>Zeit bis zum richtigen Ton (Skala 0 bis 5 s)</th><th>Treffer</th><th>Stand</th></tr></thead><tbody>' +
        ids.map(function (id) {
          const b = by[id]; const rt = b.rtN ? b.rt / b.rtN : null;
          const inf = store.noteInfo(id);
          const good = inf.state === 'sitzt', fresh = inf.state === 'neu';
          return '<tr class="' + (good || fresh ? '' : 'weak') + '"><td class="nt">' + M.miniStaff(id) + '<b>' + letter(id) + '</b></td>' +
            '<td><span class="rbar"><i style="width:' + (rt == null ? 0 : Math.min(100, rt / 5 * 100)) + '%"></i><span>' + fmtS(rt) + '</span></span></td>' +
            '<td>' + b.ok + ' von ' + b.n + '</td>' +
            '<td><span class="state">' + (good ? I.check + 'sitzt' : (fresh ? I.note + 'noch frisch' : I.repeat + 'öfter üben')) + '</span></td></tr>';
        }).join('') + '</tbody></table>';
    }
    function showResult(stars) {
      const real = st.results.filter(function (r) { return r.phase !== 'zeigen'; });
      const firsts = real.filter(function (r) { return r.first; });
      const avg = firsts.length ? firsts.reduce(function (a, r) { return a + r.rt; }, 0) / firsts.length : null;
      const nx = nextAfter();
      const d = openOverlay(
        '<div class="res-grid"><div class="res-main">' +
        '<div class="dlg-plek big">' + M.plek({ mood: 'cheer', arms: 'up' }) + '</div>' +
        '<h2>' + (isTraining ? 'Training beendet' : 'Level geschafft!') + '</h2>' +
        '<div class="bigstars" aria-label="' + stars + ' von 3 Sternen">' + [1, 2, 3].map(function (k) { return I.star(k <= stars, 52); }).join('') + '</div>' +
        '<p class="dim">' + (isTraining ? 'Sterne nach Treffern im ersten Versuch' : (stars === 3 ? 'Ohne Fehler, alle drei Herzen behalten.' : 'Ein Stern pro übrigem Herz. Ohne Fehler gibt es drei.')) + '</p>' +
        '<div class="tiles"><div><b>' + firsts.length + '<small> / ' + real.length + '</small></b><span>Treffer im ersten Versuch</span></div>' +
        '<div><b>' + fmtS(avg) + '</b><span>im Schnitt bis zum richtigen Ton</span></div>' +
        '<div><b>' + st.best + '</b><span>richtige Töne am Stück</span></div>' +
        '<div><b>+' + st.coins + '</b><span>Münzen</span></div></div></div>' +
        '<div class="res-side">' + (perNoteTable() || '<p class="dim">Hier wurden nur Noten gezeigt, die Auswertung beginnt beim selbst Finden.</p>') + '</div></div>' +
        '<div class="row end"><button class="btn" data-a="map">Zur Karte</button><button class="btn" data-a="again">Nochmal</button>' +
        (nx ? '<button class="btn primary" data-a="next">Weiter: ' + esc(nx.title) + '</button>' : '') + '</div>', 'result');
      d.addEventListener('click', function (e) {
        const b = e.target.closest('[data-a]'); if (!b) return;
        const a = b.getAttribute('data-a');
        if (a === 'map') { if (nx) mapWorld = nx.world.index; go(MapScreen); }
        if (a === 'again') go(LevelScreen, level);
        if (a === 'next') go(LevelScreen, nx);
      });
    }
    function showFail() {
      const seen = {};
      const rows = st.wrongLog.filter(function (w) { const k = w.target + w.played; if (seen[k]) return false; seen[k] = 1; return true; }).slice(-4).map(function (w) {
        const pid = M.idFromMidi(w.played);
        return '<div class="mix"><div class="mix-s">' + M.miniStaff(w.target) + '<span>gesucht <b>' + letter(w.target) + '</b></span></div>' +
          '<div class="mix-s ghost">' + (pid ? M.miniStaff(pid) : '') + '<span>gespielt <b>' + M.pcName(w.played - 12) + '</b></span></div></div>';
      }).join('');
      const d = openOverlay(
        '<div class="dlg-plek">' + M.plek({ mood: 'sad' }) + '</div><h2>Platsch!</h2>' +
        '<p>Alle drei Herzen sind weg, und Plek ist ins Wasser gefallen. Das Level beginnt von vorn.</p>' +
        (rows ? '<span class="eyebrow">Hier lagst du daneben</span><div class="mixes">' + rows + '</div>' : '') +
        '<div class="row end"><button class="btn" data-a="map">Zur Karte</button><button class="btn primary" data-a="again">Nochmal versuchen</button></div>', 'fail');
      d.addEventListener('click', function (e) {
        const b = e.target.closest('[data-a]'); if (!b) return;
        if (b.getAttribute('data-a') === 'map') go(MapScreen); else go(LevelScreen, level);
      });
    }

    /* ----- Bedienung ----- */
    function playLine() {
      const li = lineOf[Math.min(st.i, tasks.length - 1)];
      let t = 0; const beat = 0.62;
      listener.ensureContext();
      lines[li].forEach(function (bar) { bar.forEach(function (n) { if (n.i >= st.i) { synth.pluck(freqOf(n.id), t, 1.2); t += M.BEATS[n.dur] * beat; } }); });
      listener.suppress(t * 1000 + 1300);
    }
    appEl.querySelector('.scr').addEventListener('click', function (e) {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.getAttribute('data-a');
      if (a === 'quit') {
        if (st.over) { go(MapScreen); return; }
        const d = openOverlay('<h2>Level verlassen?</h2><p>Dein Fortschritt in diesem Level geht verloren.</p><div class="row end"><button class="btn" data-a="stay">Weiterspielen</button><button class="btn primary" data-a="leave">Zur Karte</button></div>', 'small');
        d.querySelector('[data-a=stay]').onclick = closeOverlay;
        d.querySelector('[data-a=leave]').onclick = function () { go(MapScreen); };
      }
      if (a === 'listen') { if (isSong) playLine(); else if (tasks[st.i]) playNote(tasks[st.i].note); }
      if (a === 'hint1') useHint(false);
      if (a === 'hint2') useHint(true);
      if (a === 'pad') listener.inject(sounding(b.getAttribute('data-n')));
    });

    renderPad();
    layoutScene();
    startTask();
    return {
      destroy: function () {
        unsub.forEach(function (u) { u(); });
        ro.disconnect();
        wakeLock(false);
      }
    };
  }

  /* ================= STIMMGERÄT ================= */
  function TunerScreen() {
    const OPEN = [
      { k: 'E', m: 40, d: 'tiefe E-Saite' }, { k: 'A', m: 45, d: 'A-Saite' }, { k: 'D', m: 50, d: 'd-Saite' },
      { k: 'G', m: 55, d: 'g-Saite' }, { k: 'H', m: 59, d: 'h-Saite' }, { k: 'e', m: 64, d: 'hohe e-Saite' }
    ];
    const a4 = function () { return store.data.settings.a4; };
    let target = -1, hist = [], cents = 0, shown = 0, lastValid = 0, inTune = 0, raf = 0, active = false;
    const tuned = {};
    let ticks = '';
    for (let c = -50; c <= 50; c += 10) {
      const ang = (c / 50) * 80 * Math.PI / 180;
      const r1 = c === 0 ? 132 : 142, r2 = 160;
      ticks += '<path d="M' + (200 + r1 * Math.sin(ang)) + ' ' + (210 - r1 * Math.cos(ang)) + 'L' + (200 + r2 * Math.sin(ang)) + ' ' + (210 - r2 * Math.cos(ang)) + '" stroke="#1F2340" stroke-width="' + (c === 0 ? 4 : 2.5) + '" stroke-linecap="round"/>';
    }
    function arc(c1, c2, r) {
      const a1 = (c1 / 50) * 80 * Math.PI / 180, a2 = (c2 / 50) * 80 * Math.PI / 180;
      return 'M' + (200 + r * Math.sin(a1)) + ' ' + (210 - r * Math.cos(a1)) + 'A' + r + ' ' + r + ' 0 0 1 ' + (200 + r * Math.sin(a2)) + ' ' + (210 - r * Math.cos(a2));
    }
    appEl.innerHTML =
      '<div class="scr tuner">' +
      '<header class="hud"><div class="hud-l"><button class="icon-btn" data-a="back" aria-label="Zurück zur Karte">' + I.back + '</button>' +
      '<div class="hud-title"><h1>Stimmgerät</h1><span>Standardstimmung E A D G H e</span></div></div>' +
      '<div class="hud-r"><div class="chip mic">' + I.mic + '<span class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>hört zu</span></div></div></header>' +
      '<main class="tuner-main">' +
        '<section class="card tuner-card" aria-live="polite">' +
          '<svg viewBox="0 0 400 236" class="gauge" role="img" aria-label="Stimmanzeige von minus 50 bis plus 50 Cent">' +
            '<path d="' + arc(-50, 50, 176) + '" fill="none" stroke="#E4E8EE" stroke-width="22" stroke-linecap="round"/>' +
            '<path d="' + arc(-6, 6, 176) + '" fill="none" stroke="#2E9E5B" stroke-width="22"/>' + ticks +
            '<g font-family="Nunito, sans-serif" font-weight="800" font-size="15" fill="#4A5070" text-anchor="middle"><text x="48" y="226">zu tief</text><text x="352" y="226">zu hoch</text></g>' +
            '<g id="needle" style="transform-origin:200px 210px"><path d="M200 210L200 56" stroke="#F28B30" stroke-width="7" stroke-linecap="round"/><path d="M200 210L200 56" stroke="#1F2340" stroke-width="2"/></g>' +
            '<circle cx="200" cy="210" r="12" fill="#1F2340"/></svg>' +
          '<div class="t-read"><div class="t-note" id="tnote">–</div><div class="t-sub" id="tsub">Zupf eine leere Saite</div></div>' +
          '<div class="t-status" id="tstat">Plek hört zu.</div>' +
        '</section>' +
        '<section class="card tuner-side">' +
          '<span class="eyebrow">Saite</span>' +
          '<div class="strings" role="group" aria-label="Saite wählen">' +
            '<button class="sbtn on" data-a="auto" aria-pressed="true"><b>Auto</b><span>erkennt die Saite</span></button>' +
            OPEN.map(function (o, i) { return '<button class="sbtn" data-a="str" data-i="' + i + '" aria-pressed="false"><b>' + o.k + '</b><span>' + o.d + '</span><i class="tick" aria-hidden="true"></i></button>'; }).join('') +
          '</div>' +
          '<button class="btn" data-a="ref" id="refbtn" disabled>' + I.speaker + '<span>Referenzton anhören</span></button>' +
          '<div class="a4"><span>Kammerton a</span><button class="icon-btn small" data-a="a4-" aria-label="Kammerton tiefer">−</button><b id="a4v">' + a4() + ' Hz</b><button class="icon-btn small" data-a="a4+" aria-label="Kammerton höher">+</button></div>' +
          '<p class="dim">Zupf eine Saite einzeln und lass sie klingen. Dreh am Wirbel, bis die Nadel in der Mitte steht. Grün heißt gestimmt.</p>' +
        '</section>' +
      '</main></div>';
    const $ = function (s) { return appEl.querySelector(s); };
    const needle = $('#needle'), tnote = $('#tnote'), tsub = $('#tsub'), tstat = $('#tstat');
    const bars = appEl.querySelectorAll('.mic .meter i');
    function median(a) { const b = a.slice().sort(function (x, y) { return x - y; }); return b[Math.floor(b.length / 2)]; }
    function onFrame(f) {
      /* fürs Stimmen reicht ein klarer Ton knapp über dem Rauschen: lange klingende Saiten bleiben sichtbar */
      const g = Math.min(listener.effGate(), Math.max(5e-5, (f.floor || 0) * 2));
      meterLevels().forEach(function (lv, k) { bars[k].classList.toggle('on', f.rms >= lv); });
      checkSilent(appEl.querySelector('.tuner .mic span:last-child'));
      if (f.rms < g || !f.freq || f.clarity < 0.85) {
        if (performance.now() - lastValid > 900 && active) { active = false; tstat.textContent = 'Plek hört zu.'; tstat.className = 't-status'; inTune = 0; }
        return;
      }
      hist.push(f.freq); if (hist.length > 5) hist.shift();
      const fr = median(hist);
      lastValid = performance.now(); active = true;
      const mf = P.freqToMidiFloat(fr, a4());
      let ti = target;
      if (ti < 0) { let best = 1e9; OPEN.forEach(function (o, i) { const dd = Math.abs(mf - o.m); if (dd < best) { best = dd; ti = i; } }); }
      const o = OPEN[ti];
      cents = (mf - o.m) * 100;
      tnote.textContent = M.pcName(Math.round(mf));
      tsub.textContent = fr.toFixed(1).replace('.', ',') + ' Hz · Ziel: ' + o.d;
      appEl.querySelectorAll('.sbtn[data-i]').forEach(function (b) { b.classList.toggle('hit', +b.getAttribute('data-i') === ti); });
      const ac = Math.abs(cents);
      if (ac > 150) { tstat.textContent = 'Das ist weit weg von ' + o.k + '. Spiel die Saite leer, ohne zu greifen.'; tstat.className = 't-status far'; inTune = 0; return; }
      if (ac <= 5) {
        if (!inTune) inTune = performance.now();
        tstat.innerHTML = I.check + ' Gestimmt (' + (cents >= 0 ? '+' : '−') + Math.round(ac) + ' Cent)';
        tstat.className = 't-status ok';
        if (performance.now() - inTune > 700 && !tuned[ti]) { tuned[ti] = 1; const b = appEl.querySelector('.sbtn[data-i="' + ti + '"]'); if (b) b.classList.add('done'); }
      } else {
        inTune = 0;
        tstat.textContent = cents < 0 ? 'Zu tief um ' + Math.round(ac) + ' Cent: Saite etwas fester spannen' : 'Zu hoch um ' + Math.round(ac) + ' Cent: Saite etwas lockern';
        tstat.className = 't-status ' + (cents < 0 ? 'low' : 'high');
      }
    }
    function anim() {
      raf = requestAnimationFrame(anim);
      const goal = active ? Math.max(-50, Math.min(50, cents)) : 0;
      shown += (goal - shown) * 0.25;
      needle.style.transform = 'rotate(' + (shown / 50 * 80) + 'deg)';
      needle.style.opacity = active ? 1 : 0.35;
    }
    anim();
    const off = listener.onFrame(onFrame);
    wakeLock(true);
    appEl.querySelector('.scr').addEventListener('click', function (e) {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.getAttribute('data-a');
      if (a === 'back') go(MapScreen);
      if (a === 'auto' || a === 'str') {
        target = a === 'auto' ? -1 : +b.getAttribute('data-i');
        appEl.querySelectorAll('.sbtn').forEach(function (x) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        $('#refbtn').disabled = target < 0;
        hist = [];
      }
      if (a === 'ref' && target >= 0) {
        listener.ensureContext();
        const ms = synth.pluck(P.midiToFreq(OPEN[target].m, a4()), 0, 2.2);
        listener.suppress(ms + 250);
      }
      if (a === 'a4-' || a === 'a4+') {
        const v = Math.max(430, Math.min(450, a4() + (a === 'a4+' ? 1 : -1)));
        store.setSetting('a4', v); listener.setA4(v); $('#a4v').textContent = v + ' Hz';
      }
    });
    return { destroy: function () { cancelAnimationFrame(raf); off(); wakeLock(false); } };
  }

  /* ================= EINSTELLUNGEN ================= */
  /* Regler 1 bis 12: ein Ton muss das 40-fache (+32 dB) bis 2-fache (+6 dB) des Grundrauschens erreichen */
  function sensToK(v) { return 40 * Math.pow(0.05, (Math.max(1, Math.min(12, v || 9)) - 1) / 11); }
  function openSettings() {
    const s = store.data.settings;
    const d = openOverlay(
      '<h2>Einstellungen</h2>' +
      '<div class="set"><label for="sens"><b>Mikrofon-Empfindlichkeit</b><span>Die App misst das Grundrauschen deines Mikrofons selbst. Höher stellen, wenn Plek leise Töne überhört. Niedriger, wenn Stimmen oder Geräusche als Töne zählen.</span></label>' +
        '<input type="range" id="sens" min="1" max="12" step="1" value="' + (s.sens || 9) + '">' +
        '<div class="lvl" aria-hidden="true"><i id="lvl"></i><b id="gmark"></b></div>' +
        '<div class="mictest"><span class="dim small" id="lvlt"></span><button class="btn small" data-a="mictest" id="mtbtn">' + I.mic + '<span>Mikrofon testen</span></button></div>' +
        '<span class="diag" id="diag"></span></div>' +
      '<div class="set row-set"><label for="sfx"><b>Soundeffekte</b><span>Kurze Klänge bei richtigen und falschen Tönen.</span></label><input type="checkbox" class="switch" id="sfx"' + (s.sfx ? ' checked' : '') + '></div>' +
      '<div class="set row-set"><label for="tm"><b>Testmodus ohne Mikrofon</b><span>Töne tippst du auf dem Bildschirm an. Zum Ausprobieren, wenn keine Gitarre greifbar ist.</span></label><input type="checkbox" class="switch" id="tm"' + (s.test ? ' checked' : '') + '></div>' +
      '<div class="set"><b>Gut zu wissen</b><span>Plek hört nur die Tonhöhe, nicht die Saite oder den Bund. In den höheren Lagen spielst du die Noten trotzdem an der gezeigten Stelle, damit du das Griffbrett kennenlernst.</span></div>' +
      '<div class="set row-set"><div><b>Fortschritt zurücksetzen</b><span>Sterne, Münzen und Notenstatistik werden gelöscht.</span></div><button class="btn" data-a="reset">Zurücksetzen</button></div>' +
      '<div class="row end"><button class="btn primary" data-a="close">Fertig</button></div>', 'settings');
    const sens = d.querySelector('#sens'), lvl = d.querySelector('#lvl'), gm = d.querySelector('#gmark');
    /* Pegel in dB anzeigen: −80 dB links, −10 dB rechts */
    function dbPos(x) { return Math.max(0, Math.min(100, ((x > 0 ? 20 * Math.log10(x) : -120) + 80) / 70 * 100)); }
    function markGate() { gm.style.left = dbPos(listener.effGate()) + '%'; }
    markGate();
    sens.oninput = function () { store.setSetting('sens', +sens.value); listener.setSensitivity(sensToK(+sens.value)); markGate(); };
    const lvlt = d.querySelector('#lvlt'), diag = d.querySelector('#diag'), mtbtn = d.querySelector('#mtbtn');
    let lastDiag = 0, lastNote = '';
    function micState() {
      mtbtn.hidden = listener.running;
      lvlt.textContent = listener.running ? 'Zupf eine Saite: Der Balken sollte deutlich über die Markierung gehen.' : 'Das Mikrofon ist noch aus.';
    }
    micState();
    const off = listener.onFrame(function (f) {
      lvl.style.width = dbPos(f.rms) + '%';
      markGate();
      if (f.freq && f.clarity > 0.85 && f.rms >= listener.effGate()) lastNote = M.pcName(Math.round(P.freqToMidiFloat(f.freq, store.data.settings.a4))) + ' (' + f.freq.toFixed(1).replace('.', ',') + ' Hz)';
      if (f.t - lastDiag < 400) return;
      lastDiag = f.t;
      const st = listener.status();
      const dB = function (x) { return x > 0 ? Math.round(20 * Math.log10(x)) + ' dB' : 'Stille'; };
      diag.textContent = (st.silent ? 'Vom Mikrofon kommt nur Stille an. ' : '') + 'Erkannt: ' + (lastNote || '–') + ' · Spitze ' + dB(f.peak) + ' · Rauschen ' + dB(f.floor) + ' · Schwelle ' + dB(listener.effGate()) + ' · Audio ' + st.ctx + ', ' + st.sr + ' Hz · Spur ' + st.track;
    });
    d.querySelector('#sfx').onchange = function (e) { store.setSetting('sfx', e.target.checked); synth.sfxOn = e.target.checked; };
    d.querySelector('#tm').onchange = function (e) { store.setSetting('test', e.target.checked); };
    d.addEventListener('click', function (e) {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.getAttribute('data-a');
      if (a === 'close') { off(); closeOverlay(); go(MapScreen); }
      if (a === 'mictest') {
        listener.start().then(function () { store.setSetting('test', false); d.querySelector('#tm').checked = false; micState(); })
          .catch(function (err) { lvlt.textContent = micError(err); });
      }
      if (a === 'reset') { b.textContent = 'Wirklich löschen?'; b.setAttribute('data-a', 'reset2'); b.classList.add('danger'); }
      else if (a === 'reset2') { store.resetProgress(); mapWorld = 0; off(); closeOverlay(); go(MapScreen); toast('Fortschritt gelöscht.'); }
    });
  }

  /* Start */
  go(MapScreen);
  if ('serviceWorker' in navigator && window.isSecureContext && window.top === window.self && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
  window.NL = { listener: listener, store: store, go: go };
})();
