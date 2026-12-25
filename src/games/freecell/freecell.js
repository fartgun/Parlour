// FreeCell: every card face up, a few free cells to park cards in, and a
// solver behind every deal so each one can be won. Tap a card to send it
// to the best spot, or drag it. Runs move together when there's room.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { cardHTML, SUITS, suitSvg, snap, placeCard } from '../solitaire/cards.js';
import { LEVELS, newGame, clone, suitOf, rankOf, canFound, canStack, won, maxRun, runLen, autoPlay, take, put, solve } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 3 };
const nextNumber = (level) => store.get('freecell.next.' + level, 1);

function fresh(level, number = nextNumber(level)) {
  const { state, par } = newGame(level, number);
  return { level, number, par, s: state, moves: 0, time: 0, started: false, done: false, hintsUsed: 0 };
}

export function mount(root, { exit }) {
  let G = store.get('save.freecell');
  if (!G || !G.s) G = fresh(store.get('freecell.level', 'easy'));
  let history = (store.get('save.freecell') && store.get('save.freecell.undo')) || [];
  let future = (store.get('save.freecell') && store.get('save.freecell.redo')) || [];
  let tick = null, busy = false, closed = false;

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, v.label)));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({ title: 'FreeCell', onBack: exit, game: 'freecell', actions: [actionBtn('redeal', 'New deal', () => confirmNew())] });
  const strip = streakStrip('freecell');
  bar.append(strip.el);
  const board = h('div', { class: 'sol-board fc-board' });
  const foot = h('div', { class: 'sol-foot game-foot' }, levelSeg, play.el);
  root.append(bar, board, foot);

  // slots: free cells c0..c3, foundations f0..f3, columns t0..t7
  const slots = {};
  const slot = (key, html = '') => { const el = h('div', { class: 'sol-slot', 'data-pile': key, html }); board.append(el); slots[key] = el; return el; };
  [0, 1, 2, 3].forEach(i => slot('c' + i).classList.add('fc-cell'));
  [0, 1, 2, 3].forEach(i => slot('f' + i, suitSvg(SUITS[i], 'slot-suit')));
  [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => slot('t' + i));
  const tag = h('div', { class: 'fc-tag mono' });
  board.append(tag);

  const cardEls = [];
  for (let id = 0; id < 52; id++) {
    const el = h('div', { class: 'card up', 'data-id': id, html: cardHTML(id) });
    el.addEventListener('pointerdown', (e) => onDown(e, id));
    board.append(el); cardEls.push(el);
  }

  // ---------- state helpers ----------
  const S = () => G.s;
  const save = () => {
    store.set('save.freecell', G.done ? null : G);
    store.set('save.freecell.undo', G.done ? null : history.slice(-200));
    store.set('save.freecell.redo', G.done ? null : future.slice(-200));
  };
  const snapState = () => JSON.stringify({ s: G.s, moves: G.moves });
  function whereIs(id) {
    const s = S();
    const c = s.cells.indexOf(id); if (c >= 0) return ['c' + c, 0];
    for (let t = 0; t < 8; t++) { const i = s.cols[t].indexOf(id); if (i >= 0) return ['t' + t, i]; }
    return ['f' + suitOf(id), rankOf(id) - 1];
  }

  // where may the cards from (k, idx) go?
  function canMove(k, idx, to) {
    const s = S();
    if (k === to) return false;
    if (k[0] === 'f') return false;
    const ids = k[0] === 'c' ? [s.cells[+k[1]]] : s.cols[+k[1]].slice(idx);
    if (k[0] === 't' && ids.length > runLen(s.cols[+k[1]])) return false;
    if (to[0] === 'f') return ids.length === 1 && canFound(s, ids[0]) && +to[1] === suitOf(ids[0]);
    if (to[0] === 'c') return ids.length === 1 && s.cells[+to[1]] < 0;
    const col = s.cols[+to[1]];
    if (!canStack(col[col.length - 1], ids[0])) return false;
    return ids.length <= maxRun(s, !col.length);
  }

  function startClock() {
    if (G.started || G.done) return;
    G.started = true;
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }

  function move(k, idx, to) {
    history.push(snapState()); if (history.length > 400) history.shift();
    future = [];
    startClock();
    const s = S();
    const ids = k[0] === 'c' ? [s.cells[+k[1]]] : s.cols[+k[1]].slice(idx);
    if (k[0] === 'c') s.cells[+k[1]] = -1; else s.cols[+k[1]].splice(idx);
    if (to[0] === 'f') s.found[suitOf(ids[0])]++;
    else if (to[0] === 'c') s.cells[+to[1]] = ids[0];
    else s.cols[+to[1]].push(...ids);
    G.moves++;
    lastHint = null;
    if (to[0] === 'f') { sfx.score(rankOf(ids[0]) - 1); pop(ids[0]); }
    else if (to[0] === 'c') sfx.pick();
    else { sfx.place(); if (ids.length >= 4) haptic(14); }
    layout();
    afterMove();
  }

  // safe cards climb up one at a time so you can hear the scale
  function settle() {
    if (busy || closed) return;
    const s = S();
    const probe = clone(s);
    const first = autoPlay(probe)[0];
    if (!first) { paintStats(); save(); if (won(s)) win(); else checkStuck(); return; }
    busy = true;
    const g = G;
    setTimeout(() => {
      busy = false;
      if (closed || G !== g) return;
      const [from, id] = first;
      take(s, from); put(s, 'f', id);
      sfx.score(rankOf(id) - 1); pop(id);
      if (rankOf(id) === 13) haptic(24);
      layout();
      settle();
    }, 120);
  }
  function afterMove() { paintStats(); save(); settle(); }

  function checkStuck() {
    const s = S();
    const any = ['c0', 'c1', 'c2', 'c3', 't0', 't1', 't2', 't3', 't4', 't5', 't6', 't7'].some(k => {
      if (k[0] === 'c' && (+k[1] >= s.cells.length || s.cells[+k[1]] < 0)) return false;
      if (k[0] === 't' && !s.cols[+k[1]].length) return false;
      const idx = k[0] === 'c' ? 0 : s.cols[+k[1]].length - 1;
      return targets().some(t => canMove(k, idx, t));
    });
    if (!any) {
      sfx.nope(); haptic(60);
      modal({ owner: root, stamp: 'Stuck', title: 'No moves left.', body: 'Undo back to where it went wrong, or try a new deal.',
        buttons: [{ label: 'Undo', kind: 'btn--teal', onClick: () => undo() }, { label: 'New deal', deal: true, onClick: () => newDeal() }] });
    }
  }
  const targets = () => [...S().cells.map((_, i) => 'c' + i), 'f0', 'f1', 'f2', 'f3', 't0', 't1', 't2', 't3', 't4', 't5', 't6', 't7'];

  function undo() {
    if (busy || G.done || !history.length) return;
    future.push(snapState());
    Object.assign(G, JSON.parse(history.pop()));
    lastHint = null; sfx.undo(); layout(); paintStats(); save();
  }
  function redo() {
    if (busy || G.done || !future.length) return;
    history.push(snapState());
    Object.assign(G, JSON.parse(future.pop()));
    lastHint = null; sfx.redo(); layout(); afterMove();
  }

  // ---------- hints ----------
  // Ask the solver for the way out from here and show its first move. Its
  // moves are single cards; a whole run moving shows as its top card.
  let lastHint = null;
  function hint() {
    if (G.done || busy) return;
    if (!hintsLeft(HINTS[G.level], G.hintsUsed)) return noHintsLeft(LEVELS[G.level].label);
    const path = solve(S(), 30000);
    if (!path) { sfx.nope(); toast('No way through from here. Try undo.'); return; }
    if (!path.length) return;
    const [from, to] = path[0];
    const s = S();
    const id = from[0] === 'c' ? s.cells[+from[1]] : s.cols[+from[1]][s.cols[+from[1]].length - 1];
    const dest = to === 'f' ? 'f' + suitOf(id) : to;
    lastHint = { id, to: dest };
    G.hintsUsed++;
    sfx.hint();
    pulse(id);
    setTimeout(() => {
      const t = dest[0] === 't' ? s.cols[+dest[1]][s.cols[+dest[1]].length - 1] : null;
      t != null ? pulse(t) : flash(slots[dest]);
    }, 250);
    paintStats(); save();
  }
  const pulse = (id) => { const el = cardEls[id]; el.classList.remove('hint'); void el.offsetWidth; el.classList.add('hint'); };
  const flash = (el) => { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); };
  const pop = (id) => { const el = cardEls[id]; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); };
  const shake = (id) => { const el = cardEls[id]; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };

  function win() {
    clearInterval(tick);
    G.done = true;
    const { rec, isBestTime, isFewest } = recordWin('freecell', G.level, G, { time: G.time, fewest: G.moves });
    store.set('freecell.next.' + G.level, Math.max(nextNumber(G.level), G.number + 1));
    save(); strip.paint(G.level);
    board.classList.add('is-won');
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 200);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Cleared',
      title: `Deal ${G.number} done.`,
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(G.time)} · ${G.moves} moves`),
        h('p', {}, `Best on ${LEVELS[G.level].label}: ${fmtTime(rec.bestTime)} · ${rec.fewest} moves`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: `Deal ${nextNumber(G.level)}`, kind: 'btn--teal', deal: true, onClick: () => newDeal() }, { label: 'Menu', onClick: exit }],
    }), 1000);
  }

  function newDeal(level = G.level, number = nextNumber(level)) {
    clearInterval(tick);
    if (G.started && !G.done) recordLoss('freecell', G.level, G);
    G = fresh(level, number); history = []; future = []; lastHint = null;
    store.set('freecell.level', level);
    strip.paint(level); board.classList.remove('is-won');
    build(); save(); paintStats(); paintControls();
    dealAnimation();
  }
  function confirmNew() {
    if (!G.started || G.done) return newDeal();
    modal({ owner: root, title: 'New deal?', body: 'This game will be thrown away.' + streakWarning('freecell', G.level), buttons: [
      { label: 'Deal', kind: 'btn--tomato', onClick: () => newDeal() }, { label: 'Keep playing', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level) return;
    if (!G.started || G.done) return newDeal(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'Switching starts a new deal.' + streakWarning('freecell', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => newDeal(k) }, { label: 'Cancel', dismiss: true }] });
  }

  function paintStats() {
    stats.innerHTML = `<span><b>time</b>${fmtTime(G.time)}</span><span><b>moves</b>${G.moves}</span>`;
    paintUndoRedo(play.btns, history.length && !G.done, future.length && !G.done);
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
    play.btns.hint.disabled = G.done;
    tag.textContent = `${LEVELS[G.level].label} · deal ${G.number} · ${S().cells.length} cells`;
  }
  function paintControls() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level)); }
  function build() {
    [0, 1, 2, 3].forEach(i => { slots['c' + i].hidden = i >= S().cells.length; });
  }

  // ---------- layout ----------
  let L = {}, P = {};
  function measure() {
    const W = board.clientWidth, H = board.clientHeight;
    const pad = Math.max(6, W * 0.015), gap = Math.max(4, W * 0.011);
    const longest = Math.max(...S().cols.map(c => c.length), 8);
    let w = Math.min((W - pad * 2 - gap * 7) / 8, 104, (H - pad * 2 - 26) / (1.42 * (2.25 + (longest - 1) * 0.36)));
    w = Math.floor(w);
    const ch = Math.round(w * 1.42);
    const left = (W - (w * 8 + gap * 7)) / 2;
    L = { W, H, w, ch, gap, pad, col: (i) => left + i * (w + gap), topY: pad, tabY: pad + ch + 26 };
    board.style.setProperty('--cw', w + 'px'); board.style.setProperty('--ch', ch + 'px');
  }
  function positions() {
    const s = S(), pos = {};
    const { ch, col, topY, tabY, H, pad } = L;
    const nc = s.cells.length;
    // free cells on the left, foundations on the right, in one row of 8
    s.cells.forEach((id, i) => { if (id >= 0) pos[id] = { x: col(i), y: topY, z: 1 }; });
    for (let f = 0; f < 4; f++) for (let r = 1; r <= s.found[f]; r++) pos[f * 13 + r - 1] = { x: col(4 + f), y: topY, z: r };
    s.cols.forEach((c, t) => {
      let off = ch * 0.5; // roomy while it fits: taller strips are easier to tap
      const avail = H - tabY - pad - ch;
      if (c.length > 1 && (c.length - 1) * off > avail) off = Math.max(ch * 0.18, avail / (c.length - 1));
      c.forEach((id, i) => { pos[id] = { x: col(t), y: tabY + i * off, z: i }; });
    });
    return pos;
  }
  function layout() {
    measure();
    P = positions();
    for (let id = 0; id < 52; id++) {
      const p = P[id]; const [k] = whereIs(id);
      placeCard(cardEls[id], p.x, p.y, (k[0] === 't' ? 20 : 10) + p.z);
    }
    const place = (key, x, y) => { slots[key].style.transform = `translate(${snap(x)}px, ${snap(y)}px)`; };
    [0, 1, 2, 3].forEach(i => place('c' + i, L.col(i), L.topY));
    [0, 1, 2, 3].forEach(i => place('f' + i, L.col(4 + i), L.topY));
    for (let t = 0; t < 8; t++) place('t' + t, L.col(t), L.tabY);
    tag.style.transform = `translate(0, ${snap(L.topY + L.ch + 5)}px)`;
  }
  function dealAnimation() {
    board.classList.add('no-anim');
    measure();
    for (let id = 0; id < 52; id++) { cardEls[id].style.transform = `translate(${L.W / 2 - L.w / 2}px, ${L.H}px)`; cardEls[id].dataset.t = ''; }
    void board.offsetWidth;
    board.classList.remove('no-anim');
    const order = [];
    S().cols.forEach((c, t) => c.forEach((id, i) => order.push([i * 8 + t, id])));
    order.sort((a, b) => a[0] - b[0]);
    order.forEach(([, id], i) => { cardEls[id].style.transitionDelay = i * 14 + 'ms'; });
    sfx.shuffle();
    order.forEach((_, i) => i % 4 === 0 && setTimeout(() => sfx.deal(), i * 14));
    layout();
    setTimeout(() => cardEls.forEach(el => { el.style.transitionDelay = ''; }), order.length * 14 + 400);
  }

  // ---------- input ----------
  let drag = null;
  function onDown(e, id) {
    if (e.button > 0 || G.done || busy) return;
    const [k, idx] = whereIs(id);
    if (k[0] === 'f') return;
    e.preventDefault();
    const s = S();
    const ids = k[0] === 'c' ? [id] : s.cols[+k[1]].slice(idx);
    drag = { k, idx, ids, sx: e.clientX, sy: e.clientY, moved: false, pid: e.pointerId };
    const el = cardEls[id];
    el.setPointerCapture(e.pointerId);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    if (!drag.moved) {
      // only an ordered run can be picked up
      if (drag.k[0] === 't' && drag.ids.length > runLen(S().cols[+drag.k[1]])) { shake(drag.ids[0]); sfx.nope(); drag = null; return; }
      drag.moved = true; sfx.pick();
      drag.ids.forEach((id, i) => { cardEls[id].classList.add('dragging'); cardEls[id].style.zIndex = 900 + i; });
    }
    drag.dx = dx; drag.dy = dy;
    drag.ids.forEach(id => { const p = P[id]; cardEls[id].style.transform = `translate(${p.x + dx}px, ${p.y + dy}px) rotate(${Math.max(-4, Math.min(4, dx / 40))}deg)`; cardEls[id].dataset.t = ''; });
  }
  function onUp(e) {
    const el = e.currentTarget;
    el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp);
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag; drag = null;
    d.ids.forEach(id => cardEls[id].classList.remove('dragging'));
    if (!d.moved) return tapMove(d.k, d.idx);
    const p0 = P[d.ids[0]], cx = p0.x + d.dx, cy = p0.y + d.dy;
    let best = null, bestA = 0;
    for (const k of targets()) {
      if (!canMove(d.k, d.idx, k)) continue;
      let tx, ty;
      if (k[0] === 't') { const c = S().cols[+k[1]]; const t = c[c.length - 1]; tx = L.col(+k[1]); ty = t != null ? P[t].y : L.tabY; }
      else { tx = L.col(k[0] === 'c' ? +k[1] : 4 + +k[1]); ty = L.topY; }
      const ox = Math.max(0, Math.min(cx + L.w, tx + L.w) - Math.max(cx, tx));
      const oy = Math.max(0, Math.min(cy + L.ch, ty + L.ch) - Math.max(cy, ty));
      if (ox * oy > bestA) { bestA = ox * oy; best = k; }
    }
    if (best) move(d.k, d.idx, best);
    else {
      layout();
      if (Math.hypot(d.dx, d.dy) > 30) {
        sfx.nope();
        const room = maxRun(S());
        if (d.ids.length > room) toast(`Room to move ${room} card${room === 1 ? '' : 's'} at once`);
      }
    }
  }
  // a tap sends the card (or run) to the most useful legal spot
  function tapMove(k, idx) {
    const s = S();
    const id = k[0] === 'c' ? s.cells[+k[1]] : s.cols[+k[1]][idx];
    if (lastHint && lastHint.id === id && canMove(k, idx, lastHint.to)) return move(k, idx, lastHint.to);
    const isTop = k[0] === 'c' || idx === s.cols[+k[1]].length - 1;
    if (isTop && canMove(k, idx, 'f' + suitOf(id))) return move(k, idx, 'f' + suitOf(id));
    const cols = [0, 1, 2, 3, 4, 5, 6, 7].map(t => 't' + t).filter(t => canMove(k, idx, t));
    const onCard = cols.find(t => s.cols[+t[1]].length);
    if (onCard) return move(k, idx, onCard);
    // a whole column moving into an empty one gets nowhere
    const empty = cols.find(t => !s.cols[+t[1]].length);
    if (empty && !(k[0] === 't' && idx === 0)) return move(k, idx, empty);
    if (isTop && k[0] === 't') { const c = s.cells.indexOf(-1); if (c >= 0) return move(k, idx, 'c' + c); }
    sfx.nope(); shake(id);
    if (k[0] === 't' && !isTop && s.cols[+k[1]].length - idx > runLen(s.cols[+k[1]])) toast('Only an ordered run moves together');
    else if (k[0] === 't' && !isTop) { const room = maxRun(s); if (s.cols[+k[1]].length - idx > room) toast(`Room to move ${room} card${room === 1 ? '' : 's'} at once`); }
  }

  // ---------- go ----------
  let seen = false;
  const ro = new ResizeObserver(() => { if (!seen) { seen = true; return; } board.classList.add('no-anim'); layout(); requestAnimationFrame(() => board.classList.remove('no-anim')); });
  ro.observe(board);
  build(); paintStats(); paintControls(); strip.paint(G.level);
  const isFresh = !store.get('save.freecell');
  requestAnimationFrame(() => {
    if (isFresh) { save(); dealAnimation(); }
    else { board.classList.add('no-anim'); layout(); requestAnimationFrame(() => board.classList.remove('no-anim')); if (G.started) { G.started = false; startClock(); } }
  });

  return () => { closed = true; clearInterval(tick); ro.disconnect(); strip.dispose(); save(); };
}
