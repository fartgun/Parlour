// Kakuro: fill the white squares with 1 to 9 so each run adds up to its
// clue, with no digit twice in a run. Every puzzle has one answer.
// The puzzle maker lives in rules.js.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, setPlayBtn, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, newPuzzle, cluesOf, combosFor } from './rules.js';

const KEY = 'save.kakuro';
// a hint fills a square, so even Easy has a limit (per puzzle)
const HINTS = { easy: 8, medium: 5, hard: 3 };

function fresh(level) {
  const p = newPuzzle(level);
  return { level, n: p.n, white: p.white, runs: p.runs, solution: p.solution,
    vals: Array(p.n * p.n).fill(0), notes: Array(p.n * p.n).fill(0), mistakes: 0, hints: 0, time: 0, started: false, done: false,
    sel: p.white.indexOf(true) };
}

export function mount(root, { exit }) {
  let G = store.get(KEY);
  if (G && !G.runs) G = null;
  let history = (G && store.get(KEY + '.undo')) || [];
  let future = (G && store.get(KEY + '.redo')) || [];
  let notesMode = false, tick = null, cells = [];

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const { bar, stats } = topBar({ title: 'Kakuro', onBack: exit, game: 'kakuro', actions: [actionBtn('redeal', 'New puzzle', () => confirmNew())] });
  const strip = streakStrip('kakuro');
  bar.append(strip.el);

  const grid = h('div', { class: 'kk-grid' });
  const printing = h('div', { class: 'kk-printing mono' }, 'printing puzzle…');
  const frame = h('div', { class: 'kk-frame' }, grid, printing);
  const info = h('p', { class: 'kk-info mono', 'aria-live': 'polite' });
  const field = h('div', { class: 'kk-field' }, frame);

  const padBtns = [...Array(9).keys()].map(n => h('button', { class: 'sd-key kk-key', onclick: () => input(n + 1) }, h('span', {}, n + 1)));
  const pad = h('div', { class: 'sd-pad kk-pad' }, ...padBtns);
  const play = playBar([
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
    { id: 'erase', icon: 'eraser', label: 'Erase', onClick: () => erase() },
    { id: 'notes', icon: 'pencil', label: 'Notes', onClick: () => { notesMode = !notesMode; sfx.tap(); paintTools(); } },
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
  ]);
  root.append(bar, field, h('div', { class: 'sd-controls kk-controls' }, info, levelSeg, play.el, pad));

  const save = () => {
    if (!G) return;
    store.set(KEY, G.done ? null : G);
    store.set(KEY + '.undo', G.done ? null : history.slice(-150));
    store.set(KEY + '.redo', G.done ? null : future.slice(-150));
  };
  const state = () => JSON.stringify({ vals: G.vals, notes: G.notes, mistakes: G.mistakes });
  const snapshot = () => { history.push(state()); if (history.length > 300) history.shift(); future = []; };
  const right = (i) => G.vals[i] && G.vals[i] === G.solution[i];
  const runsAt = (i) => G.runs.filter(r => r.cells.includes(i));
  const solved = () => G.white.every((w, i) => !w || right(i));

  function startClock() {
    if (G.started || G.done) return;
    G.started = true;
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }

  // ---------- board ----------
  function build() {
    const n = G.n, clues = cluesOf(G.runs);
    grid.style.setProperty('--n', n);
    cells = G.white.map((w, i) => {
      if (!w) {
        const c = clues[i];
        const el = h('div', { class: 'kk-clue' + (c ? '' : ' is-blank') });
        if (c) {
          el.innerHTML = '<svg viewBox="0 0 10 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0L10 10"/></svg>' +
            (c.across ? `<b class="kk-a">${c.across}</b>` : '') + (c.down ? `<b class="kk-d">${c.down}</b>` : '');
          el.setAttribute('aria-label', [c.across && `across ${c.across}`, c.down && `down ${c.down}`].filter(Boolean).join(', '));
        }
        return el;
      }
      const el = h('button', { class: 'kk-cell', 'data-i': i, 'aria-label': 'Square' });
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); select(i); });
      el.addEventListener('animationend', () => el.classList.remove('kk-pop', 'kk-bump', 'kk-wave', 'kk-in', 'kk-hint'));
      return el;
    });
    grid.replaceChildren(...cells);
    fit(); paint();
  }
  function fit() {
    if (!G) return;
    const W = field.clientWidth - 24, H = field.clientHeight - 24;
    const s = Math.max(22, Math.floor(Math.min(W / G.n, H / G.n, 62)));
    frame.style.setProperty('--s', s + 'px');
  }

  function select(i) {
    if (!G || G.done || !G.white[i]) return;
    if (G.sel === i) return;
    G.sel = i; sfx.tap(); paint();
  }

  function input(d) {
    if (!G || G.done) return;
    const i = G.sel;
    if (!G.white[i]) return;
    if (right(i)) { sfx.nope(); bump(i); return; }
    startClock();
    if (notesMode) {
      if (G.vals[i]) return;
      snapshot();
      G.notes[i] ^= 1 << d;
      sfx.pencil();
      paint(); save(); return;
    }
    snapshot();
    G.vals[i] = d; G.notes[i] = 0;
    if (d === G.solution[i]) {
      // tidy pencil marks of this digit along both runs
      runsAt(i).forEach(r => r.cells.forEach(j => { G.notes[j] &= ~(1 << d); }));
      sfx.ink(); haptic(8);
      const done = runsAt(i).filter(r => r.cells.every(right));
      paint(); pop(i);
      if (done.length) celebrate(i, done);
      if (solved()) return win();
      // move on to the next empty square of the run you're in
      const next = runsAt(i).flatMap(r => r.cells).find(j => !G.vals[j]);
      if (next != null && !done.length) { G.sel = next; paint(); }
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
    if (right(i) || (!G.vals[i] && !G.notes[i])) { sfx.nope(); return; }
    snapshot();
    G.vals[i] = 0; G.notes[i] = 0;
    sfx.undo(); paint(); save();
  }

  // a hint fills the selected square, or the empty square with the fewest
  // possible digits
  function hint() {
    if (!G || G.done) return;
    if (!hintsLeft(HINTS[G.level], G.hints)) return noHintsLeft(LEVELS[G.level].label);
    let i = G.sel;
    if (right(i)) {
      const empties = G.white.map((w, j) => w && !right(j) ? j : -1).filter(j => j >= 0);
      i = empties.sort((a, b) => options(a) - options(b))[0];
    }
    if (i == null) return;
    G.sel = i; G.hints++;
    const keep = notesMode; notesMode = false;
    input(G.solution[i]);
    notesMode = keep;
    sfx.hint();
    if (!G.done) {
      cells[i].classList.add('kk-hint');
      const left = hintsLeft(HINTS[G.level], G.hints);
      toast(left === Infinity ? 'Hint used' : left ? `Hint used · ${left} left` : 'That was your last hint');
    }
    paint(); save();
  }
  function allowed(i) {
    let m = 0x3fe;
    for (const r of runsAt(i)) {
      let used = 0, ok = 0;
      for (const j of r.cells) if (j !== i && right(j)) used |= 1 << G.vals[j];
      for (const c of combosFor(r.cells.length, r.sum)) if ((c & used) === used) ok |= c;
      m &= ok & ~used;
    }
    return m;
  }
  const options = (i) => { let m = allowed(i), c = 0; while (m) { m &= m - 1; c++; } return c; };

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
    if (solved()) win();
  }

  // a ripple along every run you just completed, each a note higher
  function celebrate(from, runs) {
    const n = G.n, fr = Math.floor(from / n), fc = from % n;
    runs.forEach((r, k) => {
      r.cells.forEach(j => {
        const d = Math.abs(Math.floor(j / n) - fr) + Math.abs(j % n - fc);
        setTimeout(() => restart(cells[j], 'kk-wave'), d * 45);
      });
      setTimeout(() => sfx.score(3 + k * 2 + Math.min(r.cells.length, 6)), 70 + k * 120);
    });
    haptic(runs.length > 1 ? 24 : 14);
  }

  function win() {
    G.done = true; clearInterval(tick); save();
    const { rec, isBestTime, isFewest } = recordWin('kakuro', G.level, G, { time: G.time, fewest: G.mistakes });
    if (G.level === 'hard' && !G.hints) noteFeat('kakuro.unaided', 1);
    paint();
    const n = G.n;
    cells.forEach((c, j) => { if (G.white[j]) setTimeout(() => restart(c, 'kk-wave'), (Math.floor(j / n) + j % n) * 35); });
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 300);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Added up', title: 'Every sum adds up.',
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(G.time)} · ${G.mistakes} mistakes · ${G.hints} hints`),
        h('p', {}, `Best on ${LEVELS[G.level].label}: ${fmtTime(rec.bestTime)}`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Next puzzle', kind: 'btn--teal', deal: true, onClick: () => start(G.level) }, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: exit }],
    }), 1300);
  }

  function start(level) {
    clearInterval(tick);
    if (G && G.started && !G.done) recordLoss('kakuro', G.level, G);
    store.set('kakuro.level', level);
    strip.paint(level); paintLevel(level);
    printing.classList.add('on'); grid.classList.add('fading');
    // let "printing" draw before the puzzle maker blocks the thread
    setTimeout(() => {
      G = fresh(level); history = []; future = [];
      save();
      printing.classList.remove('on'); grid.classList.remove('fading');
      build();
      const n = G.n;
      cells.forEach((c, j) => { c.style.animationDelay = (Math.floor(j / n) + j % n) * 16 + 'ms'; restart(c, 'kk-in'); });
      sfx.shuffle();
    }, 60);
  }
  function confirmNew() {
    if (!G || !G.started || G.done) return start(G?.level || 'easy');
    modal({ owner: root, title: 'New puzzle?', body: 'This one will be thrown away.' + streakWarning('kakuro', G.level), buttons: [
      { label: 'New puzzle', kind: 'btn--tomato', onClick: () => start(G.level) }, { label: 'Keep going', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (G && k === G.level) return;
    if (!G || !G.started || G.done) return start(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'This puzzle will be thrown away.' + streakWarning('kakuro', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => start(k) }, { label: 'Cancel', dismiss: true }] });
  }

  // ---------- painting ----------
  function paint() {
    if (!G || !cells.length) return;
    const s = G.sel, mine = new Set(runsAt(s).flatMap(r => r.cells));
    const clueOf = new Set(runsAt(s).map(r => r.clue));
    G.white.forEach((w, i) => {
      const el = cells[i];
      if (!w) { el.classList.toggle('is-on', clueOf.has(i)); return; }
      const v = G.vals[i];
      el.classList.toggle('is-sel', i === s);
      el.classList.toggle('is-run', i !== s && mine.has(i));
      el.classList.toggle('is-right', !!v && v === G.solution[i]);
      el.classList.toggle('is-wrong', !!v && v !== G.solution[i]);
      if (v) el.textContent = v;
      else if (G.notes[i]) el.innerHTML = '<div class="sd-notes kk-notes">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => G.notes[i] & (1 << d) ? `<i>${d}</i>` : '<i></i>').join('') + '</div>';
      else el.textContent = '';
      el.setAttribute('aria-label', runsAt(i).map(r => `${r.dir} ${r.sum}`).join(', ') + (!v ? ', empty' : `, holds ${v}` + (v === G.solution[i] ? '' : ', wrong')));
    });
    // what the selected square is part of, and the digits that could fit
    const rs = runsAt(s);
    const label = rs.map(r => `${r.dir} ${r.sum} in ${r.cells.length}`).join(' · ');
    const can = allowed(s);
    info.innerHTML = G.done ? 'Solved' : `<span>${label}</span>`;
    padBtns.forEach((b, k) => b.classList.toggle('is-out', !G.done && !right(s) && !(can & (1 << (k + 1))) && G.level === 'easy'));
    paintStats(); paintTools(); paintLevel(G.level);
    paintUndoRedo(play.btns, history.length && !G.done, future.length && !G.done);
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hints));
  }
  function paintStats() {
    if (!G) return;
    stats.innerHTML = `<span><b>time</b>${fmtTime(G.time)}</span><span><b>mistakes</b>${G.mistakes}</span>`;
  }
  function paintTools() {
    setPlayBtn(play.btns.notes, { label: notesMode ? 'Notes on' : 'Notes' });
    play.btns.notes.setAttribute('aria-pressed', notesMode);
    pad.classList.toggle('notes', notesMode);
  }
  function paintLevel(level) { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === level)); }
  function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  const pop = (i) => restart(cells[i], 'kk-pop');
  const bump = (i) => restart(cells[i], 'kk-bump');

  // keyboard, for playing on a computer
  function onKey(e) {
    if (!G || document.querySelector('.modal-wrap')) return;
    const k = e.key;
    if (k >= '1' && k <= '9') input(+k);
    else if (k === 'Backspace' || k === 'Delete' || k === '0') erase();
    else if (k === 'n' || k === 'N') { notesMode = !notesMode; paintTools(); }
    else if (k.startsWith('Arrow')) {
      const n = G.n, [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
      let r = Math.floor(G.sel / n), c = G.sel % n;
      for (let step = 0; step < n; step++) {
        r = (r + dr + n) % n; c = (c + dc + n) % n;
        if (G.white[r * n + c]) { select(r * n + c); cells[G.sel].focus({ preventScroll: true }); break; }
      }
    } else if ((e.ctrlKey || e.metaKey) && (k === 'y' || (e.shiftKey && (k === 'z' || k === 'Z')))) redo();
    else if ((e.ctrlKey || e.metaKey) && k === 'z') undo();
    else return;
    e.preventDefault();
  }
  document.addEventListener('keydown', onKey);

  const ro = new ResizeObserver(() => fit());
  ro.observe(field);
  if (G) {
    strip.paint(G.level);
    requestAnimationFrame(() => { build(); if (G.started) { G.started = false; startClock(); } });
  } else start(store.get('kakuro.level', 'easy'));

  return () => { clearInterval(tick); ro.disconnect(); document.removeEventListener('keydown', onKey); strip.dispose(); save(); };
}
