import { h, topBar, actionBtn, modal, confetti, toast, playBar, setPlayBtn, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { generate, LEVELS } from './generator.js';

// a hint fills in a square, so even Easy has a limit (per puzzle)
const HINTS = { easy: 10, medium: 5, hard: 3, expert: 2 };
const ROW = (i) => Math.floor(i / 9), COL = (i) => i % 9, BOX = (i) => Math.floor(ROW(i) / 3) * 3 + Math.floor(COL(i) / 3);
const PEERS = [...Array(81).keys()].map(i => [...Array(81).keys()].filter(j => j !== i && (ROW(j) === ROW(i) || COL(j) === COL(i) || BOX(j) === BOX(i))));
const UNITS = [
  ...[...Array(9).keys()].map(r => [...Array(9).keys()].map(c => r * 9 + c)),
  ...[...Array(9).keys()].map(c => [...Array(9).keys()].map(r => r * 9 + c)),
  ...[...Array(9).keys()].map(b => [...Array(81).keys()].filter(i => BOX(i) === b)),
];

function newGame(level) {
  const { puzzle, solution } = generate(level);
  return { level, puzzle, solution, vals: puzzle.slice(), notes: Array(81).fill(0), mistakes: 0, hints: 0, time: 0, started: false, done: false, sel: 40 };
}

export function mount(root, { exit }) {
  let G = store.get('save.sudoku');
  // undo history is saved with the game, so leaving and coming back keeps it
  let history = (G && store.get('save.sudoku.undo')) || [];
  let future = (G && store.get('save.sudoku.redo')) || [];
  let notesMode = false;
  // 'cell': tap a square, then a number. 'number': pick a number, then tap
  // squares to drop it in (or pencil it in, with notes on).
  let mode = store.get('sudoku.mode', 'cell');
  let armed = 0; // the picked number in number-first mode
  let tick = null;

  const levelSeg = h('div', { class: 'seg seg--wide' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, v.label)));
  const { bar, stats } = topBar({ title: 'Sudoku', onBack: exit, game: 'sudoku', actions: [actionBtn('redeal', 'New puzzle', () => confirmNew())] });
  const strip = streakStrip('sudoku');
  bar.append(strip.el);

  const cells = [];
  const boxes = [...Array(9).keys()].map(() => h('div', { class: 'sd-box' }));
  for (let i = 0; i < 81; i++) {
    const el = h('button', { class: 'sd-cell', 'data-i': i });
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); tapCell(i); });
    cells.push(el);
  }
  // place cells into their box so the 3x3 borders come from the layout itself
  for (let b = 0; b < 9; b++) for (let i = 0; i < 81; i++) if (BOX(i) === b) boxes[b].append(cells[i]);
  const grid = h('div', { class: 'sd-grid' }, ...boxes);
  const printing = h('div', { class: 'sd-printing mono' }, 'printing puzzle…');
  const wrap = h('div', { class: 'sd-wrap' }, h('div', { class: 'sd-frame' }, grid, printing));

  const padBtns = [...Array(9).keys()].map(n => h('button', { class: 'sd-key', onclick: () => tapKey(n + 1) }, h('span', {}, n + 1), h('small', {})));
  const play = playBar([
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
    { id: 'erase', icon: 'eraser', label: 'Erase', onClick: () => erase() },
    { id: 'notes', icon: 'pencil', label: 'Notes', onClick: () => { notesMode = !notesMode; sfx.tap(); paintTools(); } },
    // number-first: pick a number, then tap squares
    { id: 'mode', icon: 'keypad', label: 'Num 1st', onClick: () => setMode(mode === 'number' ? 'cell' : 'number') },
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
  ]);
  const notesBtn = play.btns.notes;
  const pad = h('div', { class: 'sd-pad' }, ...padBtns);
  root.append(bar, wrap, h('div', { class: 'sd-controls' }, levelSeg, play.el, pad));

  const save = () => { if (!G) return; store.set('save.sudoku', G.done ? null : G); store.set('save.sudoku.undo', G.done ? null : history.slice(-150)); store.set('save.sudoku.redo', G.done ? null : future.slice(-150)); };
  const state = () => JSON.stringify({ vals: G.vals, notes: G.notes, mistakes: G.mistakes });
  // a new entry starts a new future, so redo only replays what was undone
  const snapshot = () => { history.push(state()); if (history.length > 400) history.shift(); future = []; };
  const given = (i) => G.puzzle[i] !== 0;
  const locked = (i) => given(i) || G.vals[i] === G.solution[i];

  function startClock() {
    if (G.started || G.done) return;
    G.started = true;
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }

  function select(i) {
    if (!G || G.done) return;
    G.sel = i; sfx.tap(); paint();
  }

  // a tap on a square: select it, or in number-first mode, drop the picked number in
  function tapCell(i) {
    if (!G || G.done) return;
    if (mode !== 'number') return select(i);
    G.sel = i;
    const v = G.vals[i];
    // a filled square picks up its number, so you can switch numbers from the board
    if (locked(i)) { armed = v; sfx.tap(); return paint(); }
    if (!armed) { if (v) armed = v; sfx.tap(); return paint(); }
    // tapping your own wrong guess with the same number lifts it back out
    if (!notesMode && v === armed) return erase();
    input(armed);
  }
  function tapKey(n) {
    if (!G || G.done) return;
    if (mode !== 'number') return input(n);
    armed = armed === n ? 0 : n;
    sfx.tap(); paint();
  }
  function setMode(m) {
    mode = m; armed = 0; store.set('sudoku.mode', m);
    sfx.tap(); paint();
    toast(m === 'number' ? 'Number first: pick a number, then tap squares' : 'Square first: tap a square, then a number');
  }

  function input(n) {
    if (!G || G.done) return;
    const i = G.sel;
    if (locked(i)) { sfx.nope(); bump(i); return; }
    startClock();
    if (notesMode) {
      if (G.vals[i]) return;
      snapshot();
      G.notes[i] ^= 1 << n;
      sfx.pencil(); haptic(3);
      paint(); save(); return;
    }
    snapshot();
    G.vals[i] = n; G.notes[i] = 0;
    if (n === G.solution[i]) {
      PEERS[i].forEach(j => G.notes[j] &= ~(1 << n)); // tidy pencil marks
      const finished = UNITS.filter(u => u.includes(i) && u.every(j => G.vals[j] === G.solution[j]));
      sfx.ink(); haptic(8);
      paint(); pop(i);
      if (finished.length) celebrate(i, finished);
      if (G.vals.every((v, j) => v === G.solution[j])) return win();
    } else {
      G.mistakes++;
      sfx.nope(); haptic([20, 40, 20]);
      paint(); bump(i);
    }
    save();
  }

  function erase() {
    if (!G || G.done) return;
    const i = G.sel;
    if (locked(i) || (!G.vals[i] && !G.notes[i])) { sfx.nope(); return; }
    snapshot();
    G.vals[i] = 0; G.notes[i] = 0;
    sfx.undo(); paint(); save();
  }

  function hint() {
    if (!G || G.done) return;
    if (!hintsLeft(HINTS[G.level], G.hints)) return noHintsLeft(LEVELS[G.level].label);
    let i = G.sel;
    if (locked(i)) {
      const empties = [...Array(81).keys()].filter(j => !locked(j));
      // pick the empty cell with the fewest candidates: the most useful hint
      i = empties.sort((a, b) => cands(a) - cands(b))[0];
    }
    if (i == null) return;
    G.sel = i; G.hints++;
    const keep = notesMode; notesMode = false;
    input(G.solution[i]);
    notesMode = keep;
    sfx.hint();
    const left = hintsLeft(HINTS[G.level], G.hints);
    toast(left ? `Hint used · ${left} left` : 'That was your last hint');
    paint(); save();
  }
  const cands = (i) => { const used = new Set(PEERS[i].map(j => G.vals[j])); let c = 0; for (let d = 1; d <= 9; d++) if (!used.has(d)) c++; return c; };

  function undo() {
    if (!G || !history.length || G.done) return;
    future.push(state());
    Object.assign(G, JSON.parse(history.pop()));
    sfx.undo(); paint(); save();
  }
  function redo() {
    if (!G || !future.length || G.done) return;
    history.push(state());
    Object.assign(G, JSON.parse(future.pop()));
    sfx.redo(); paint(); save();
    if (G.vals.every((v, j) => v === G.solution[j])) win();
  }

  // a ripple through each row/column/box you just completed
  function celebrate(from, units) {
    const all = new Set(units.flat());
    [...all].forEach(j => {
      const d = Math.abs(ROW(j) - ROW(from)) + Math.abs(COL(j) - COL(from));
      setTimeout(() => { cells[j].classList.remove('wave'); void cells[j].offsetWidth; cells[j].classList.add('wave'); }, d * 40);
    });
    units.forEach((_, k) => setTimeout(() => sfx.score(4 + k * 2), 80 + k * 120));
  }

  function win() {
    G.done = true; clearInterval(tick); save();
    const { rec, isBestTime, isFewest } = recordWin('sudoku', G.level, G, { time: G.time, fewest: G.mistakes });
    paint();
    cells.forEach((c, j) => setTimeout(() => c.classList.add('wave'), (ROW(j) + COL(j)) * 30));
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 300);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Solved', title: 'Solved.',
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(G.time)} · ${G.mistakes} mistakes · ${G.hints} hints`), h('p', {}, `Best on ${LEVELS[G.level].label}: ${fmtTime(rec.bestTime)}`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Next puzzle', kind: 'btn--teal', deal: true, onClick: () => start(G.level) }, { label: 'Menu', onClick: exit }],
    }), 1200);
  }

  function start(level) {
    clearInterval(tick);
    if (G && G.started && !G.done) recordLoss('sudoku', G.level, G);
    store.set('sudoku.level', level);
    strip.paint(level);
    printing.classList.add('on'); grid.classList.add('fading');
    paintLevel(level);
    // let the "printing" state draw before the generator blocks the thread
    setTimeout(() => {
      G = newGame(level); history = []; future = [];
      save();
      printing.classList.remove('on'); grid.classList.remove('fading');
      paint();
      cells.forEach((c, j) => { c.style.animationDelay = (ROW(j) + COL(j)) * 14 + 'ms'; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); });
      sfx.shuffle();
    }, 60);
  }
  function confirmNew() {
    if (!G || !G.started || G.done) return start(G?.level || 'easy');
    modal({ owner: root, title: 'New puzzle?', body: 'This one will be thrown away.' + streakWarning('sudoku', G.level), buttons: [
      { label: 'New puzzle', kind: 'btn--tomato', onClick: () => start(G.level) }, { label: 'Keep going', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (!G || !G.started || G.done) return start(k);
    if (k === G.level) return;
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'This puzzle will be thrown away.' + streakWarning('sudoku', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => start(k) }, { label: 'Cancel', dismiss: true }] });
  }

  // ---------- painting ----------
  function paint() {
    if (!G) return;
    const s = G.sel;
    // the number being looked at: the picked number, or the selected square's
    const sv = mode === 'number' ? armed : G.vals[s];
    for (let i = 0; i < 81; i++) {
      const el = cells[i], v = G.vals[i];
      el.className = 'sd-cell' + (el.classList.contains('in') ? ' in' : '');
      if (given(i)) el.classList.add('given');
      else if (v && v !== G.solution[i]) el.classList.add('wrong');
      else if (v) el.classList.add('mine');
      if (i === s) el.classList.add('sel');
      // row, column and box tint: only when you're working square by square
      else if (mode === 'cell' && (ROW(i) === ROW(s) || COL(i) === COL(s) || BOX(i) === BOX(s))) el.classList.add('peer');
      if (sv && v === sv && (i !== s || mode === 'number')) el.classList.add('same');
      if (v) el.textContent = v;
      else if (G.notes[i]) {
        // pencil marks sit in fixed 3x3 spots; only a note that's really there
        // and matches the number being looked at gets marked
        const has = (d) => G.notes[i] & (1 << d);
        if (sv && has(sv)) el.classList.add('has-note');
        el.innerHTML = '<div class="sd-notes">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d =>
          !has(d) ? '<i></i>' : `<i${sv === d ? ' class="hl"' : ''}>${d}</i>`).join('') + '</div>';
      } else el.textContent = '';
      el.setAttribute('aria-label', `Row ${ROW(i) + 1}, column ${COL(i) + 1}, ` + (!v ? 'empty' : v + (given(i) ? ', given' : v !== G.solution[i] ? ', wrong' : '')));
    }
    // keypad shows how many of each digit are still to place
    const left = Array(10).fill(9);
    G.vals.forEach((v, i) => { if (v && v === G.solution[i]) left[v]--; });
    padBtns.forEach((b, n) => { b.querySelector('small').textContent = left[n + 1] || ''; b.classList.toggle('done', !left[n + 1]); b.setAttribute('aria-pressed', mode === 'number' && armed === n + 1); });
    play.btns.mode.setAttribute('aria-pressed', mode === 'number');
    grid.classList.toggle('picking', mode === 'number' && !!armed);
    paintStats(); paintTools(); paintLevel(G.level);
    paintUndoRedo(play.btns, history.length && !G.done, future.length && !G.done);
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hints));
  }
  function paintStats() {
    if (!G) return;
    stats.innerHTML = `<span><b>time</b>${fmtTime(G.time)}</span><span><b>mistakes</b>${G.mistakes}</span>`;
  }
  function paintTools() {
    setPlayBtn(notesBtn, { label: notesMode ? 'Notes on' : 'Notes' });
    notesBtn.setAttribute('aria-pressed', notesMode);
    pad.classList.toggle('notes', notesMode);
  }
  function paintLevel(level) { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === level)); }
  function pop(i) { cells[i].classList.remove('pop'); void cells[i].offsetWidth; cells[i].classList.add('pop'); }
  function bump(i) { cells[i].classList.remove('bump'); void cells[i].offsetWidth; cells[i].classList.add('bump'); }

  // keyboard, for playing on a computer
  function onKey(e) {
    if (!G || document.querySelector('.modal-wrap')) return;
    const k = e.key;
    if (k >= '1' && k <= '9') input(+k);
    else if (k === 'Backspace' || k === 'Delete' || k === '0') erase();
    else if (k === 'n' || k === 'N') { notesMode = !notesMode; paintTools(); }
    else if (k.startsWith('Arrow')) {
      const r = ROW(G.sel), c = COL(G.sel);
      const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
      select(((r + dr + 9) % 9) * 9 + (c + dc + 9) % 9);
      cells[G.sel].focus({ preventScroll: true });
    } else if ((e.ctrlKey || e.metaKey) && (k === 'y' || (e.shiftKey && (k === 'z' || k === 'Z')))) redo();
    else if ((e.ctrlKey || e.metaKey) && k === 'z') undo();
    else return;
    e.preventDefault();
  }
  document.addEventListener('keydown', onKey);

  if (G) { strip.paint(G.level); paint(); if (G.started) { G.started = false; startClock(); } }
  else start(store.get('sudoku.level', 'easy'));

  return () => { clearInterval(tick); document.removeEventListener('keydown', onKey); strip.dispose(); save(); };
}
