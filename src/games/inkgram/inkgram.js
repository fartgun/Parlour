// Inkgram: a picture-grid logic puzzle. The numbers by each row and column
// are the runs of filled squares in that line, in order. Fill the right
// squares and the picture prints in colour. Every puzzle can be finished
// by logic alone; squares are given at the start where it would otherwise
// need a guess.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, setPlayBtn, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { INK_VARS } from '../inkbelt/pictures.js';
import { LEVELS, UNK, newGame, nextDeduction } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 3 };
const nextNumber = (level) => store.get('inkgram.next.' + level, 1);

function fresh(level, number = nextNumber(level)) {
  const P = newGame(level, number);
  return { level, number, P, marks: P.given.slice(), wrong: [], mistakes: 0, time: 0, state: 'ready', hintsUsed: 0, undo: [], redo: [] };
}

export function mount(root, { exit }) {
  let G = store.get('save.inkgram');
  if (!G || !G.P) G = fresh(store.get('inkgram.level', 'easy'));
  let mode = 'fill', tick = null;

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, v.label)));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'mode', icon: 'square', label: 'Filling', onClick: () => toggleMode() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({ title: 'Inkgram', onBack: exit, game: 'inkgram', actions: [actionBtn('redeal', 'Restart puzzle', () => confirmRestart())] });
  const strip = streakStrip('inkgram');
  bar.append(strip.el);

  const colClues = h('div', { class: 'ig-cols' });
  const rowClues = h('div', { class: 'ig-rows' });
  const grid = h('div', { class: 'ig-grid' });
  const corner = h('div', { class: 'ig-corner mono' });
  const puzzle = h('div', { class: 'ig-puzzle' }, corner, colClues, rowClues, grid);
  const field = h('div', { class: 'ig-field' }, puzzle);
  const foot = h('div', { class: 'ig-foot game-foot' }, levelSeg, play.el);
  root.append(bar, field, foot);

  const save = () => store.set('save.inkgram', G.state === 'won' || G.state === 'lost' ? null : G);
  const snap = () => ({ marks: G.marks.slice(), wrong: G.wrong.slice() });

  // ---------- building and painting ----------
  let cells = [], rowEls = [], colEls = [];
  const n = () => G.P.n;
  function build() {
    const N = n();
    grid.style.setProperty('--n', N);
    cells = Array.from({ length: N * N }, (_, i) => h('div', { class: 'ig-cell', 'data-i': i }));
    // a thicker rule every 5 squares, to help counting
    cells.forEach((el, i) => { const r = Math.floor(i / N), c = i % N; if (c % 5 === 4 && c < N - 1) el.classList.add('rb'); if (r % 5 === 4 && r < N - 1) el.classList.add('bb'); });
    grid.replaceChildren(...cells);
    colEls = G.P.cols.map(cl => h('div', { class: 'ig-clue' }, ...(cl.length ? cl : [0]).map(v => h('span', {}, v))));
    rowEls = G.P.rows.map(cl => h('div', { class: 'ig-clue' }, ...(cl.length ? cl : [0]).map(v => h('span', {}, v))));
    colClues.replaceChildren(...colEls); rowClues.replaceChildren(...rowEls);
    fit(); paintAll(); paintStats(); paintControls();
  }
  function fit() {
    const N = n();
    const maxR = Math.max(...G.P.rows.map(c => c.length || 1)), maxC = Math.max(...G.P.cols.map(c => c.length || 1));
    // room for the field's padding plus the frame's padding, border and shadow
    const W = field.clientWidth - 36, H = field.clientHeight - 36;
    const s = Math.floor(Math.min(W / (N + maxR * .62 + .3), H / (N + maxC * .66 + .3), 46));
    puzzle.style.setProperty('--s', s + 'px');
    puzzle.style.setProperty('--rw', Math.ceil(maxR * s * .62 + s * .3) + 'px');
    puzzle.style.setProperty('--ch', Math.ceil(maxC * s * .66 + s * .3) + 'px');
  }
  function paint(i) {
    const el = cells[i], m = G.marks[i];
    el.className = el.className.replace(/ ?(is-fill|is-cross|is-wrong|is-given)/g, '');
    if (m === 1) el.classList.add('is-fill');
    else if (m === 0) el.classList.add('is-cross');
    if (G.wrong.includes(i)) el.classList.add('is-wrong');
  }
  function paintAll() { cells.forEach((_, i) => paint(i)); paintClues(); }
  function lineDone(kind, k) {
    const N = n();
    for (let j = 0; j < N; j++) {
      const i = kind === 'r' ? k * N + j : j * N + k;
      if (G.P.sol[i] && G.marks[i] !== 1) return false;
    }
    return true;
  }
  function paintClues() {
    rowEls.forEach((el, r) => el.classList.toggle('is-done', lineDone('r', r)));
    colEls.forEach((el, c) => el.classList.toggle('is-done', lineDone('c', c)));
  }
  function paintStats() {
    const lim = LEVELS[G.level].mistakes;
    stats.innerHTML = `<span><b>mistakes</b>${G.mistakes}${lim ? '/' + lim : ''}</span><span><b>time</b>${fmtTime(G.time)}</span>`;
    corner.textContent = `#${G.number}`;
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
    const live = G.state === 'ready' || G.state === 'playing';
    play.btns.hint.disabled = !live; play.btns.mode.disabled = !live;
    paintUndoRedo(play.btns, live && G.undo.length > 0, live && G.redo.length > 0);
  }
  function paintControls() {
    [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level));
    setPlayBtn(play.btns.mode, { icon: mode === 'fill' ? 'square' : 'close', label: mode === 'fill' ? 'Filling' : 'Crossing' });
    play.btns.mode.setAttribute('aria-pressed', mode === 'cross');
  }

  // ---------- moves ----------
  function startClock() {
    if (G.state !== 'ready') return;
    G.state = 'playing';
    clearInterval(tick);
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }
  // Mark one square. Returns false when it was a mistake (which ends a drag).
  function mark(i, action) {
    const m = G.marks[i];
    if (action === 'erase') { if (m === 0 && !G.wrong.includes(i)) { G.marks[i] = UNK; paint(i); } return true; }
    if (m !== UNK) return true;
    startClock();
    const truth = G.P.sol[i];
    const want = action === 'fill' ? 1 : 0;
    if (want !== truth) {
      // wrong: show what it really is, with a red mark, and count it
      G.marks[i] = truth; G.wrong.push(i); G.mistakes++;
      paint(i); bump(cells[i], 'ig-oops');
      sfx.nope(); haptic(40);
      afterLine(i);
      paintStats();
      const lim = LEVELS[G.level].mistakes;
      if (lim && G.mistakes >= lim) { lose(); return false; }
      return false;
    }
    G.marks[i] = want; paint(i);
    if (want) { sfx.ink(); bump(cells[i], 'ig-pop'); } else sfx.pencil();
    afterLine(i);
    return true;
  }
  // a finished line crosses off its leftover squares and plays a note
  let lineRun = 0;
  function afterLine(i) {
    const N = n(), r = Math.floor(i / N), c = i % N;
    let finished = 0;
    for (const [kind, k] of [['r', r], ['c', c]]) {
      const el = kind === 'r' ? rowEls[k] : colEls[k];
      if (el.classList.contains('is-done') || !lineDone(kind, k)) continue;
      finished++;
      for (let j = 0; j < N; j++) {
        const x = kind === 'r' ? k * N + j : j * N + k;
        if (G.marks[x] === UNK) { G.marks[x] = 0; paint(x); }
      }
      el.classList.add('is-done'); bump(el, 'ig-ding');
    }
    if (finished) { sfx.score(Math.min(lineRun++, 10)); haptic(finished > 1 ? 26 : 14); }
    paintClues();
    if (G.P.sol.every((v, x) => !v || G.marks[x] === 1)) win();
  }
  function bump(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  function undo() {
    if (!G.undo.length || G.state === 'won' || G.state === 'lost') return;
    G.redo.push(snap());
    Object.assign(G, G.undo.pop());
    sfx.undo(); paintAll(); paintStats(); save();
  }
  function redo() {
    if (!G.redo.length || G.state === 'won' || G.state === 'lost') return;
    G.undo.push(snap());
    Object.assign(G, G.redo.pop());
    sfx.redo(); paintAll(); paintStats(); save();
  }
  function pushUndo() { G.undo.push(snap()); if (G.undo.length > 150) G.undo.shift(); G.redo = []; }

  function hint() {
    if (G.state === 'won' || G.state === 'lost') return;
    if (!hintsLeft(HINTS[G.level], G.hintsUsed)) return noHintsLeft(LEVELS[G.level].label);
    const d = nextDeduction(G.P.rows, G.P.cols, G.marks);
    if (!d) return;
    G.hintsUsed++;
    sfx.hint();
    const el = d.line[0] === 'r' ? rowEls[d.line[1]] : colEls[d.line[1]];
    bump(el, 'ig-hint');
    pushUndo();
    mark(d.i, d.v ? 'fill' : 'cross');
    bump(cells[d.i], 'ig-hinted');
    paintStats(); save();
  }

  function win() {
    G.state = 'won'; clearInterval(tick);
    const { rec, isBestTime, isFewest } = recordWin('inkgram', G.level, G, { time: G.time, fewest: G.mistakes });
    store.set('inkgram.next.' + G.level, Math.max(nextNumber(G.level), G.number + 1));
    save(); paintStats(); strip.paint(G.level);
    // the picture prints in colour, sweeping in from the top corner
    const N = n();
    puzzle.classList.add('is-won');
    cells.forEach((el, i) => {
      const r = Math.floor(i / N), c = i % N;
      el.style.setProperty('--pic', INK_VARS[G.P.inks[i]]);
      el.style.animationDelay = (r + c) * 28 + 'ms';
      el.classList.add('ig-print');
    });
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, N * 30);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime ? 'New best' : G.mistakes === 0 ? 'Clean' : isFewest ? 'Tidy' : 'Printed',
      title: `${G.P.name}.`,
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(G.time)} · ${G.mistakes} mistake${G.mistakes === 1 ? '' : 's'}`),
        h('p', {}, `Best on ${LEVELS[G.level].label}: ${fmtTime(rec.bestTime)}`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: `Puzzle ${nextNumber(G.level)}`, kind: 'btn--teal', onClick: () => start(G.level, nextNumber(G.level)) }, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: exit }],
    }), N * 60 + 900);
  }
  function lose() {
    G.state = 'lost'; clearInterval(tick);
    recordLoss('inkgram', G.level, G);
    save(); paintStats(); strip.paint(G.level);
    sfx.boom(); haptic(100);
    puzzle.classList.add('ig-shake');
    setTimeout(() => modal({ owner: root, stamp: 'Smudged', title: 'Out of mistakes.',
      body: `${LEVELS[G.level].label} allows ${LEVELS[G.level].mistakes}. Streak reset.`,
      buttons: [{ label: 'Try again', kind: 'btn--tomato', onClick: () => start(G.level, G.number) }, { label: 'Menu', onClick: exit }] }), 700);
  }

  function start(level, number) {
    clearInterval(tick);
    G = fresh(level, number); store.set('inkgram.level', level);
    puzzle.classList.remove('is-won', 'ig-shake');
    lineRun = 0; strip.paint(level); save(); build(); sfx.shuffle();
    cells.forEach((el, i) => { el.style.animationDelay = (Math.floor(i / n()) + i % n()) * 10 + 'ms'; el.classList.add('ig-in'); });
  }
  const started = () => G.state === 'playing';
  function confirmRestart() {
    if (!started()) return start(G.level, G.number);
    modal({ owner: root, title: `Restart puzzle ${G.number}?`, body: 'Your marks will be wiped.' + streakWarning('inkgram', G.level), buttons: [
      { label: 'Restart', kind: 'btn--tomato', onClick: () => { recordLoss('inkgram', G.level, G); start(G.level, G.number); } }, { label: 'Keep going', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level) return;
    if (!started()) return start(k, nextNumber(k));
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'This puzzle will be abandoned.' + streakWarning('inkgram', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => { recordLoss('inkgram', G.level, G); start(k, nextNumber(k)); } }, { label: 'Cancel', dismiss: true }] });
  }
  function toggleMode() { mode = mode === 'fill' ? 'cross' : 'fill'; sfx.tap(); paintControls(); }

  // ---------- input ----------
  // Press and drag along a row or column to mark several squares. The first
  // square decides the action: fill, cross, or rub out a cross.
  let press = null;
  const cellAt = (x, y) => { const el = document.elementFromPoint(x, y)?.closest?.('.ig-cell'); return el && grid.contains(el) ? +el.dataset.i : null; };
  grid.addEventListener('contextmenu', (e) => e.preventDefault());
  grid.addEventListener('pointerdown', (e) => {
    if (G.state === 'won' || G.state === 'lost') return;
    const i = cellAt(e.clientX, e.clientY); if (i == null) return;
    e.preventDefault();
    const m = G.marks[i];
    const want = e.button === 2 ? 'cross' : mode;
    const action = m === 0 && want === 'cross' ? 'erase' : want;
    if (m === 1 || (m === 0 && action !== 'erase')) { if (m === 0 && want === 'fill') { sfx.tap(); } return; }
    pushUndo();
    press = { i0: i, action, axis: null, last: i, id: e.pointerId };
    grid.setPointerCapture(e.pointerId);
    if (!mark(i, action)) press = null;
    paintStats(); save();
  });
  grid.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i == null || i === press.last) return;
    const N = n(), r0 = Math.floor(press.i0 / N), c0 = press.i0 % N, r = Math.floor(i / N), c = i % N;
    if (!press.axis) press.axis = r === r0 ? 'r' : c === c0 ? 'c' : null;
    if (!press.axis) return;
    // stay on the line the drag started along; fill any squares skipped over
    const target = press.axis === 'r' ? r0 * N + c : r * N + c0;
    const [a, b] = press.axis === 'r' ? [press.last % N, c] : [Math.floor(press.last / N), r];
    const step = b > a ? 1 : -1;
    for (let k = a + step; k !== b + step; k += step) {
      const x = press.axis === 'r' ? r0 * N + k : k * N + c0;
      if (!mark(x, press.action)) { press = null; break; }
    }
    if (press) press.last = target;
    paintStats(); save();
  });
  const end = () => { press = null; };
  grid.addEventListener('pointerup', end);
  grid.addEventListener('pointercancel', end);

  const ro = new ResizeObserver(() => fit());
  ro.observe(field);
  strip.paint(G.level);
  requestAnimationFrame(() => { build(); save(); if (G.state === 'playing') { G.state = 'ready'; startClock(); } });

  return () => { clearInterval(tick); ro.disconnect(); strip.dispose(); save(); };
}
