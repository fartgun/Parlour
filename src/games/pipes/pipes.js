// Ink Pipes: turn the pipe pieces until ink from the pot reaches every
// piece and no pipe is left open. Tap a piece to turn it a quarter clockwise.
// Rules and the board maker live in rules.js.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { LEVELS, DIRS, turn, arms, flow, newBoard, current } from './rules.js';

const KEY = 'save.pipes';
const HINTS = { easy: null, medium: 5, hard: 3 };

function fresh(level) {
  return { level, ...newBoard(level), taps: 0, time: 0, state: 'ready', hintsUsed: 0, undo: [], redo: [] };
}

// One piece drawn from its arms: an ink outline under a paper (or inked)
// pipe, so neighbouring pieces join without a seam.
function pieceSVG(mask, isSrc) {
  const ends = { 1: [50, 0], 2: [100, 50], 4: [50, 100], 8: [0, 50] };
  const segs = [1, 2, 4, 8].filter(a => mask & a).map(a => `M50 50L${ends[a][0]} ${ends[a][1]}`).join('');
  const leaf = arms(mask) === 1 && !isSrc;
  const hub = isSrc
    ? '<rect class="pp-pot-o" x="24" y="24" width="52" height="52" rx="10"/><rect class="pp-pot" x="31" y="31" width="38" height="38" rx="6"/><circle class="pp-pot-dot" cx="50" cy="50" r="7"/>'
    : leaf ? '<circle class="pp-ho" cx="50" cy="50" r="24"/><circle class="pp-well" cx="50" cy="50" r="15"/>'
    : '<circle class="pp-ho" cx="50" cy="50" r="17"/><circle class="pp-hi" cx="50" cy="50" r="9"/>';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path class="pp-o" d="${segs}"/><path class="pp-in" d="${segs}"/>${hub}</svg>`;
}

export function mount(root, { exit }) {
  let G = store.get(KEY);
  if (!G || !G.sol) G = fresh(store.get('pipes.level', 'easy'));
  let tick = null, lastOn = null;

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({ title: 'Ink Pipes', onBack: exit, game: 'pipes', actions: [actionBtn('redeal', 'New board', () => confirmNew())] });
  const strip = streakStrip('pipes');
  bar.append(strip.el);
  const grid = h('div', { class: 'pp-grid' });
  const frame = h('div', { class: 'pp-frame' }, grid);
  const field = h('div', { class: 'pp-field' }, frame);
  root.append(bar, field, h('div', { class: 'pp-foot game-foot' }, levelSeg, play.el));

  const live = () => G.state === 'ready' || G.state === 'playing';
  const save = () => store.set(KEY, live() ? G : null);
  let cells = [];

  function build() {
    const n = G.n;
    grid.style.setProperty('--n', n);
    cells = G.sol.map((m, i) => {
      const el = h('button', { class: 'pp-cell' + (i === G.src ? ' is-src' : '') + (arms(m) === 1 && i !== G.src ? ' is-leaf' : ''), 'data-i': i, 'aria-label': 'Pipe piece' },
        h('div', { class: 'pp-spin', html: pieceSVG(m, i === G.src) }));
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(i); });
      el.addEventListener('animationend', () => el.classList.remove('pp-hint', 'pp-in-anim', 'pp-fill', 'pp-wave'));
      return el;
    });
    grid.replaceChildren(...cells);
    grid.classList.add('no-anim');
    cells.forEach((_, i) => paintTurn(i));
    void grid.offsetWidth; grid.classList.remove('no-anim');
    lastOn = null;
    fit(); paintFlow(false); paintStats(); paintLevel();
  }
  function fit() {
    const W = field.clientWidth - 40, H = field.clientHeight - 40;
    const s = Math.floor(Math.min(W / G.n, H / G.n, 76));
    frame.style.setProperty('--s', s + 'px');
  }
  const paintTurn = (i) => { cells[i].firstChild.style.transform = `rotate(${G.turns[i] * 90}deg)`; };

  // ink runs out from the pot; pieces it newly reaches fill in a ripple
  function paintFlow(fx = true) {
    const now = current(G.sol, G.turns), f = flow(now, G.n, G.src);
    let newLeaves = 0, newOn = 0;
    f.on.forEach((on, i) => {
      const was = lastOn ? lastOn[i] : on;
      cells[i].classList.toggle('is-on', on);
      const ways = ['up', 'right', 'down', 'left'].filter((_, k) => now[i] & (1 << k)).join(' and ');
      cells[i].setAttribute('aria-label', `${i === G.src ? 'Ink pot' : 'Pipe'} open ${ways}, ${on ? 'inked' : 'dry'}`);
      if (fx && on && !was) {
        newOn++;
        if (cells[i].classList.contains('is-leaf')) { newLeaves++; restart(cells[i], 'pp-fill'); }
      }
    });
    lastOn = f.on;
    if (fx && newOn) {
      sfx.pour(Math.min(newOn, 4), 0);
      if (newLeaves) {
        // each well that fills rings a note higher than the last
        const wells = cells.filter((el, i) => f.on[i] && el.classList.contains('is-leaf')).length;
        sfx.score(Math.min(wells - 1, 14)); haptic(newLeaves > 1 ? 22 : 12);
      }
    }
    return f;
  }
  function paintStats() {
    const lit = lastOn ? lastOn.filter(Boolean).length : 0;
    stats.innerHTML = `<span><b>time</b>${fmtTime(G.time)}</span><span><b>taps</b>${G.taps}</span><span><b>inked</b>${Math.round(100 * lit / (G.n * G.n))}%</span>`;
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
    play.btns.hint.disabled = !live();
    paintUndoRedo(play.btns, live() && G.undo.length > 0, live() && G.redo.length > 0);
  }
  function paintLevel() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level)); }

  function startClock() {
    if (G.state !== 'ready') return;
    G.state = 'playing';
    clearInterval(tick);
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }

  // ---------- moves ----------
  function pushUndo() { G.undo.push(G.turns.slice()); if (G.undo.length > 300) G.undo.shift(); G.redo = []; }
  function tap(i) {
    if (!live()) return;
    // a piece that looks the same every way round (a cross) never needs turning
    if (turn(G.sol[i], 1) === G.sol[i]) { sfx.nope(); return; }
    startClock();
    pushUndo();
    G.turns[i]++; G.taps++;
    paintTurn(i);
    sfx.clack();
    after();
  }
  function after() {
    const f = paintFlow();
    paintStats(); save();
    if (f.solved) win();
  }
  function undo() {
    if (!live() || !G.undo.length) return;
    G.redo.push(G.turns.slice());
    const prev = G.undo.pop();
    // the pieces spin back anticlockwise
    G.turns = prev;
    cells.forEach((_, i) => paintTurn(i));
    sfx.undo(); paintFlow(false); paintStats(); save();
  }
  function redo() {
    if (!live() || !G.redo.length) return;
    G.undo.push(G.turns.slice());
    G.turns = G.redo.pop();
    cells.forEach((_, i) => paintTurn(i));
    sfx.redo(); after();
  }

  // A hint turns one wrong piece the right way round, starting next to the
  // ink so the flow grows from the pot.
  function hint() {
    if (!live()) return;
    if (!hintsLeft(HINTS[G.level], G.hintsUsed)) return noHintsLeft(LEVELS[G.level].label);
    const cur = current(G.sol, G.turns);
    const wrong = cur.map((m, i) => m !== G.sol[i] ? i : -1).filter(i => i >= 0);
    if (!wrong.length) return;
    const on = lastOn || [];
    const n = G.n;
    const nearInk = (i) => { const r = Math.floor(i / n), c = i % n; return DIRS.some(([, dr, dc]) => { const rr = r + dr, cc = c + dc; return rr >= 0 && cc >= 0 && rr < n && cc < n && on[rr * n + cc]; }); };
    const i = wrong.find(nearInk) ?? wrong[0];
    G.hintsUsed++;
    startClock(); pushUndo();
    let k = 0; while (turn(G.sol[i], G.turns[i]) !== G.sol[i] && k++ < 4) G.turns[i]++;
    paintTurn(i);
    restart(cells[i], 'pp-hint');
    sfx.hint();
    after();
  }

  function win() {
    G.state = 'won'; clearInterval(tick);
    const { rec, isBestTime, isFewest } = recordWin('pipes', G.level, G, { time: G.time, fewest: G.taps });
    save(); paintStats(); strip.paint(G.level);
    // a wave of ink washes out from the pot
    const n = G.n, sr = Math.floor(G.src / n), sc = G.src % n;
    frame.classList.add('is-won');
    cells.forEach((el, i) => { const d = Math.abs(Math.floor(i / n) - sr) + Math.abs(i % n - sc); el.style.animationDelay = d * 45 + 'ms'; restart(el, 'pp-wave'); });
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, n * 45);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Flowing',
      title: 'Every pipe inked.',
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(G.time)} · ${G.taps} taps`),
        h('p', {}, `Best on ${LEVELS[G.level].label}: ${fmtTime(rec.bestTime)} · ${rec.fewest} taps`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Next board', kind: 'btn--teal', deal: true, onClick: () => start(G.level) }, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: exit }],
    }), n * 45 + 900);
  }

  function start(level) {
    clearInterval(tick);
    G = fresh(level); store.set('pipes.level', level);
    frame.classList.remove('is-won');
    strip.paint(level); save(); build(); sfx.shuffle();
    const n = G.n;
    cells.forEach((el, i) => { el.style.animationDelay = (Math.floor(i / n) + i % n) * 18 + 'ms'; el.classList.add('pp-in-anim'); });
  }
  function confirmNew() {
    if (G.state !== 'playing') return start(G.level);
    modal({ owner: root, title: 'New board?', body: 'This board will be thrown away.' + streakWarning('pipes', G.level), buttons: [
      { label: 'New board', kind: 'btn--tomato', onClick: () => { recordLoss('pipes', G.level, G); start(G.level); } }, { label: 'Keep going', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level) return;
    if (G.state !== 'playing') return start(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'This board will be abandoned.' + streakWarning('pipes', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => { recordLoss('pipes', G.level, G); start(k); } }, { label: 'Cancel', dismiss: true }] });
  }
  function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  const ro = new ResizeObserver(() => fit());
  ro.observe(field);
  strip.paint(G.level);
  requestAnimationFrame(() => { build(); save(); if (G.state === 'playing') { G.state = 'ready'; startClock(); } });

  return () => { clearInterval(tick); ro.disconnect(); strip.dispose(); save(); };
}
