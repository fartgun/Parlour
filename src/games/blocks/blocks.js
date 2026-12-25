// Blockprint: drag printed blocks onto an 8x8 board. Fill a row or a column
// to clear it. Clears in a row build a combo. Reach the target for a win,
// then keep going for a best score until no piece fits.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { comboBanner, shatter } from '../mahjong/fx.js';
import { N, SHAPES, LEVELS, blankBoard, fits, place, deal, anyMove, bestMove } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 3 };
// a combo survives this many placements without a clear
const GRACE = 3;
const LIFT = 70; // px the dragged piece floats above the finger

function fresh(level) {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const board = blankBoard();
  return { level, seed, n: 1, board, tray: deal(level, seed, 0, board), score: 0, combo: 0, dry: 0,
    time: 0, state: 'ready', reached: false, hintsUsed: 0, undo: [], redo: [] };
}

export function mount(root, { exit }) {
  let G = store.get('save.blocks');
  if (!G || !G.tray) G = fresh(store.get('blocks.level', 'easy'));
  let tick = null, drag = null;
  const best = (lv = G.level) => store.get('blocks.best.' + lv, 0);

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, v.label)));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({ title: 'Blockprint', onBack: exit, game: 'blocks', actions: [actionBtn('redeal', 'New game', () => confirmNew())] });
  const strip = streakStrip('blocks');
  bar.append(strip.el);

  const scoreNum = h('b', { class: 'bk-score-num' });
  const meter = h('i', {});
  const meterLabel = h('span', { class: 'mono' });
  const scoreRow = h('div', { class: 'bk-scorebox' }, scoreNum,
    h('div', { class: 'bk-meter' }, h('div', { class: 'bk-meter-bar' }, meter), meterLabel));
  const grid = h('div', { class: 'bk-grid' });
  const fx = h('div', { class: 'bk-fx' });
  const frame = h('div', { class: 'bk-frame' }, grid, fx);
  const trayEl = h('div', { class: 'bk-tray' });
  const field = h('div', { class: 'bk-field' }, scoreRow, frame, trayEl);
  const foot = h('div', { class: 'bk-foot game-foot' }, levelSeg, play.el);
  root.append(bar, field, foot);
  const combo = comboBanner(field);

  const cells = Array.from({ length: N * N }, (_, i) => h('div', { class: 'bk-cell', 'data-i': i }));
  grid.replaceChildren(...cells);

  const save = () => store.set('save.blocks', G.state === 'over' ? null : G);
  const snap = () => ({ board: G.board, tray: G.tray, score: G.score, combo: G.combo, dry: G.dry, n: G.n, reached: G.reached });

  // ---------- painting ----------
  function paintBoard() {
    G.board.forEach((ink, i) => {
      const el = cells[i];
      el.className = 'bk-cell' + (ink >= 0 ? ` is-on ink-${ink}` : '');
    });
  }
  function pieceEl(p, cls = 'bk-piece') {
    const cs = SHAPES[p.shape];
    const rows = Math.max(...cs.map(c => c[0])) + 1, cols = Math.max(...cs.map(c => c[1])) + 1;
    const el = h('div', { class: `${cls} ink-${p.ink}` });
    el.style.setProperty('--rows', rows); el.style.setProperty('--cols', cols);
    cs.forEach(([r, c]) => { const b = h('i', {}); b.style.gridRow = r + 1; b.style.gridColumn = c + 1; el.append(b); });
    return el;
  }
  function paintTray(fresh = false) {
    trayEl.replaceChildren(...G.tray.map((p, slot) => {
      const s = h('div', { class: 'bk-slot', 'data-slot': slot });
      if (p) {
        const el = pieceEl(p);
        el.dataset.slot = slot;
        if (!fitsSomewhere(p)) el.classList.add('is-dead');
        if (fresh) { el.classList.add('bk-dealt'); el.style.animationDelay = slot * 70 + 'ms'; }
        s.append(el);
      }
      return s;
    }));
  }
  const fitsSomewhere = (p) => { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(G.board, p.shape, r, c)) return true; return false; };
  function paintStats() {
    stats.innerHTML = `<span><b>best</b>${Math.max(best(), G.score)}</span><span><b>time</b>${fmtTime(G.time)}</span>`;
    scoreNum.textContent = G.score;
    const T = LEVELS[G.level].target;
    meter.style.width = Math.min(100, 100 * G.score / T) + '%';
    meterLabel.textContent = G.reached ? 'target hit · go for best' : `target ${T}`;
    scoreRow.classList.toggle('is-reached', G.reached);
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
    play.btns.hint.disabled = G.state === 'over';
    paintUndoRedo(play.btns, G.undo.length > 0 && G.state !== 'over', G.redo.length > 0 && G.state !== 'over');
  }
  function paintControls() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level)); }
  function paintAll(dealt = false) { paintBoard(); paintTray(dealt); paintStats(); paintControls(); }

  // ---------- moves ----------
  function startClock() {
    clearInterval(tick);
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }

  function commit(slot, r, c) {
    const p = G.tray[slot];
    if (G.state === 'ready') { G.state = 'playing'; startClock(); }
    G.undo.push(snap()); if (G.undo.length > 60) G.undo.shift();
    G.redo = [];
    apply(slot, r, c, true);
  }

  // `live` plays the effects; redo replays quietly
  function apply(slot, r, c, live) {
    const p = G.tray[slot];
    const res = place(G.board, p.shape, r, c, p.ink, G.combo);
    G.board = res.board; G.score += res.points;
    if (res.lines) { G.combo = res.run; G.dry = 0; }
    else if (++G.dry >= GRACE) { if (G.combo >= 2 && live) toast('Combo over'); G.combo = 0; G.dry = 0; }
    G.tray = G.tray.map((q, k) => k === slot ? null : q);
    let dealt = false;
    if (G.tray.every(q => !q)) { G.tray = deal(G.level, G.seed, G.n++, G.board); dealt = true; }
    if (live) effects(res);
    paintBoard();
    res.placed.forEach(i => { if (G.board[i] >= 0) bump(cells[i], 'bk-drop'); });
    paintTray(dealt);
    if (dealt && live) sfx.deal(0);
    if (!G.reached && G.score >= LEVELS[G.level].target) reach();
    if (G.score > best()) store.set('blocks.best.' + G.level, G.score);
    paintStats();
    if (!anyMove(G.board, G.tray)) return over();
    save();
  }

  function effects(res) {
    if (!res.lines) { sfx.clack(); return; }
    // the placed piece shows for a beat, then the lines burst cell by cell
    const ink = new Map(res.cleared);
    res.cleared.forEach(([i]) => {
      const el = cells[i];
      el.className = `bk-cell is-on ink-${ink.get(i)} bk-clear`;
      const r = Math.floor(i / N), c = i % N;
      const along = res.rows.includes(r) ? c : r;
      el.style.animationDelay = Math.abs(along - 3.5) * 28 + 'ms';
      el.addEventListener('animationend', () => { el.style.animationDelay = ''; paintCell(i); }, { once: true });
    });
    combo.hit(G.combo, { sound: (k) => sfx.match(k) });
    if (res.lines >= 2) haptic([18, 40, 26]);
    const cs = frame.clientWidth / N;
    res.rows.forEach(r => shatter(fx, frame.clientWidth / 2, (r + .5) * cs + gridOff(), G.combo, cs * 1.4));
    res.cols.forEach(c => shatter(fx, (c + .5) * cs + gridOff(), frame.clientHeight / 2, G.combo, cs * 1.4));
    if (res.lines >= 2) toast(`${res.lines} lines · +${res.points}`);
    if (res.empty) { toast(`Clean board · +300`); confetti(40); }
    frame.classList.remove('bk-thump'); void frame.offsetWidth; frame.classList.add('bk-thump');
  }
  const gridOff = () => grid.offsetLeft;
  function paintCell(i) { const ink = G.board[i]; cells[i].className = 'bk-cell' + (ink >= 0 ? ` is-on ink-${ink}` : ''); }
  function bump(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  function reach() {
    G.reached = true;
    const { rec, isBestTime } = recordWin('blocks', G.level, G, { time: G.time });
    sfx.win(); confetti(); haptic(40);
    strip.paint(G.level);
    toast(isBestTime ? `Target hit in ${fmtTime(G.time)} · new best time` : `Target hit · keep going`);
    G.recLine = streakLine(rec);
  }

  function over() {
    G.state = 'over'; clearInterval(tick);
    if (!G.reached) recordLoss('blocks', G.level, G);
    save(); paintStats();
    const top = best(), isBest = G.score >= top && G.score > 0;
    G.reached ? sfx.win() : sfx.boom();
    haptic(G.reached ? 40 : 90);
    frame.classList.add('bk-over');
    cells.forEach((el, i) => { if (G.board[i] >= 0) { el.style.animationDelay = (Math.floor(i / N) * 40) + 'ms'; el.classList.add('bk-grey'); } });
    setTimeout(() => modal({ owner: root,
      stamp: isBest ? 'New best' : G.reached ? 'Cleared' : 'Stuck',
      title: G.reached ? `${G.score} points.` : 'No room left.',
      body: h('div', {},
        h('p', { class: 'mono' }, `${G.score} points · ${fmtTime(G.time)}`),
        h('p', {}, `Best on ${LEVELS[G.level].label}: ${top}`),
        G.reached ? null : h('p', {}, `The target was ${LEVELS[G.level].target}. Streak reset.`)),
      buttons: [{ label: 'Again', kind: G.reached ? 'btn--teal' : 'btn--tomato', deal: true, onClick: () => newGame() },
        ...(G.undo.length ? [{ label: 'Undo last', onClick: () => { frame.classList.remove('bk-over'); G.state = 'playing'; undo(); startClock(); } }] : []),
        { label: 'Menu', onClick: exit }],
    }), 800);
  }

  function undo() {
    if (!G.undo.length) return;
    if (drag) return;
    G.redo.push(snap());
    Object.assign(G, G.undo.pop());
    sfx.undo();
    paintAll(); save();
  }
  function redo() {
    if (!G.redo.length || G.state === 'over') return;
    G.undo.push(snap());
    Object.assign(G, G.redo.pop());
    sfx.redo();
    paintAll(); save();
    if (!anyMove(G.board, G.tray)) over();
  }

  function hint() {
    if (G.state === 'over' || drag) return;
    if (!hintsLeft(HINTS[G.level], G.hintsUsed)) return noHintsLeft(LEVELS[G.level].label);
    const m = bestMove(G.board, G.tray, G.combo);
    if (!m) return;
    G.hintsUsed++;
    sfx.hint();
    const [slot, r, c] = m;
    const p = G.tray[slot];
    SHAPES[p.shape].forEach(([dr, dc]) => bump(cells[(r + dr) * N + c + dc], 'bk-hint'));
    const el = trayEl.querySelector(`.bk-piece[data-slot="${slot}"]`);
    if (el) bump(el, 'bk-hint-piece');
    paintStats(); save();
  }

  function newGame(level = G.level) {
    clearInterval(tick);
    if (G.state === 'playing' && !G.reached) recordLoss('blocks', G.level, G);
    G = fresh(level); store.set('blocks.level', level);
    strip.paint(level);
    frame.classList.remove('bk-over');
    cells.forEach(el => { el.style.animationDelay = ''; });
    combo.hide();
    save(); paintAll(true); sfx.shuffle();
  }
  const playing = () => G.state === 'playing' && !G.reached;
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level && G.state === 'ready') return;
    if (!playing()) return newGame(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'This board will be abandoned.' + streakWarning('blocks', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => newGame(k) }, { label: 'Cancel', dismiss: true }] });
  }
  function confirmNew() {
    if (!playing()) return newGame();
    modal({ owner: root, title: 'New board?', body: 'This board will be abandoned.' + streakWarning('blocks', G.level), buttons: [
      { label: 'New board', kind: 'btn--tomato', onClick: () => newGame() }, { label: 'Keep going', dismiss: true }] });
  }

  // ---------- dragging ----------
  // The piece is lifted above the finger at board size, and snaps to the
  // nearest spot it fits; the rows and columns it would clear light up.
  function cellSize() { return cells[1].getBoundingClientRect().left - cells[0].getBoundingClientRect().left; }
  trayEl.addEventListener('pointerdown', (e) => {
    const slotEl = e.target.closest('.bk-slot'); if (!slotEl || G.state === 'over' || drag) return;
    const slot = +slotEl.dataset.slot, p = G.tray[slot]; if (!p) return;
    e.preventDefault();
    const src = slotEl.querySelector('.bk-piece');
    const cs = cellSize();
    const ghost = pieceEl(p, 'bk-piece bk-drag');
    ghost.style.setProperty('--cell', cs + 'px');
    document.body.append(ghost);
    const w = ghost.offsetWidth, ht = ghost.offsetHeight;
    drag = { slot, p, src, ghost, w, ht, cs, id: e.pointerId, at: null };
    src.classList.add('is-lifted');
    sfx.pick();
    move(e);
    trayEl.setPointerCapture?.(e.pointerId);
  });
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const lift = e.pointerType === 'mouse' ? drag.ht / 2 : LIFT + drag.ht / 2;
    const x = e.clientX - drag.w / 2, y = e.clientY - lift - drag.ht / 2;
    drag.ghost.style.transform = `translate(${x}px, ${y}px)`;
    const g = cells[0].getBoundingClientRect();
    const c = Math.round((x - g.left) / drag.cs), r = Math.round((y - g.top) / drag.cs);
    const at = fits(G.board, drag.p.shape, r, c) ? [r, c] : null;
    if (String(at) !== String(drag.at)) { drag.at = at; preview(at); }
  }
  function preview(at) {
    cells.forEach(el => el.classList.remove('bk-ghost', 'bk-will'));
    if (!at) return;
    const [r, c] = at;
    const b = G.board.slice();
    SHAPES[drag.p.shape].forEach(([dr, dc]) => { const i = (r + dr) * N + c + dc; b[i] = drag.p.ink; cells[i].classList.add('bk-ghost'); cells[i].dataset.ghost = drag.p.ink; });
    for (let k = 0; k < N; k++) {
      let rf = true, cf = true;
      for (let j = 0; j < N; j++) { if (b[k * N + j] < 0) rf = false; if (b[j * N + k] < 0) cf = false; }
      for (let j = 0; j < N; j++) { if (rf) cells[k * N + j].classList.add('bk-will'); if (cf) cells[j * N + k].classList.add('bk-will'); }
    }
  }
  function drop(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    preview(null);
    if (d.at && e.type !== 'pointercancel') {
      d.ghost.remove();
      commit(d.slot, d.at[0], d.at[1]);
    } else {
      // fly back to the tray
      const s = d.src.getBoundingClientRect();
      d.ghost.animate([{}, { transform: `translate(${s.left}px, ${s.top}px) scale(${s.width / d.w})`, opacity: .4 }], { duration: 160, easing: 'ease-in' })
        .finished.then(() => d.ghost.remove(), () => d.ghost.remove());
      d.src.classList.remove('is-lifted');
      if (e.type !== 'pointercancel') sfx.nope();
    }
  }
  trayEl.addEventListener('pointermove', move);
  trayEl.addEventListener('pointerup', drop);
  trayEl.addEventListener('pointercancel', drop);

  function fit() {
    // the board takes what's left after the score row and the tray
    // height: score row, board (8 cells + gaps + frame) and tray (2.6 cells)
    const W = field.clientWidth - 24 - 12, H = field.clientHeight - scoreRow.offsetHeight - 20 - 24 - 12 - 14;
    const s = Math.max(24, Math.floor(Math.min(W / (N + .25), H / (N + 2.85), 56)));
    root.style.setProperty('--bk-cell', s + 'px');
  }
  const ro = new ResizeObserver(fit);
  ro.observe(field);
  strip.paint(G.level);
  paintAll(G.state === 'ready');
  save();
  fit();
  if (G.state === 'playing') startClock();

  return () => { clearInterval(tick); ro.disconnect(); strip.dispose(); drag?.ghost.remove(); save(); };
}
