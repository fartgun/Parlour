// Peaks: clear three peaks of cards by playing them one rank above or below
// the pile. Every card played without turning the stock keeps the run going,
// and the run is a combo with climbing chimes and spoken words. Rules and the
// solver live in rules.js; every deal is checked winnable before it's dealt.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { cardHTML, snap, placeCard } from '../solitaire/cards.js';
import { comboBanner, shatter } from '../mahjong/fx.js';
import { SLOTS, N, COVERS, ALL, LEVELS, PEAK_TOPS, isFree, fits, playable, solve, deal } from './rules.js';

const KEY = 'save.peaks';
// hints per deal (null = unlimited); each one comes from the solver, so they're strong
const HINTS = { easy: null, medium: 5, hard: 3 };

function newState(level) {
  const d = deal(level);
  return { level, peaks: d.peaks, stock: d.stock, sp: d.stock.length, waste: [d.waste], removed: 0,
    time: 0, started: false, won: false, draws: 0, run: 0, best: 0, hintsUsed: 0 };
}

export function mount(root, { exit }) {
  let S = store.get(KEY) || newState(store.get('peaks.level', 'easy'));
  let history = (store.get(KEY) && store.get(KEY + '.undo')) || [];
  let future = (store.get(KEY) && store.get(KEY + '.redo')) || [];
  let tick = null, closed = false, stuckShown = false;

  // ---------- DOM ----------
  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const pbar = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({ title: 'Peaks', onBack: exit, game: 'peaks',
    actions: [actionBtn('redeal', 'New game', () => confirmNew())] });
  const strip = streakStrip('peaks');
  bar.append(strip.el);
  const board = h('div', { class: 'sol-board pk-board' });
  root.append(bar, board, h('div', { class: 'sol-foot game-foot' }, levelSeg, pbar.el));

  const stockSlot = h('div', { class: 'sol-slot pk-stock-slot' });
  const wasteSlot = h('div', { class: 'sol-slot' });
  const stockCount = h('div', { class: 'pk-count mono' });
  const mid = h('div', { class: 'pk-mid' });
  const fx = h('div', { class: 'pk-fx' });
  board.append(stockSlot, wasteSlot, stockCount, mid, fx);
  stockSlot.addEventListener('pointerdown', (e) => { e.preventDefault(); draw(); });
  const combo = comboBanner(mid);

  const cardEls = [];
  for (let id = 0; id < 52; id++) {
    const el = h('div', { class: 'card', 'data-id': id, html: cardHTML(id) });
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); onTap(id); });
    el.addEventListener('animationend', () => el.classList.remove('pop', 'shake', 'hint'));
    board.append(el); cardEls.push(el);
  }

  // ---------- helpers ----------
  const lv = () => LEVELS[S.level];
  const wasteTop = () => S.waste[S.waste.length - 1];
  const faceUp = (i) => lv().open || COVERS[i].every(j => S.removed & (1 << j));
  const left = () => { let n = 0; for (let i = 0; i < N; i++) if (!(S.removed & (1 << i))) n++; return n; }; // cards still on the peaks
  const save = () => {
    store.set(KEY, S.won ? null : S);
    store.set(KEY + '.undo', S.won ? null : history.slice(-150));
    store.set(KEY + '.redo', S.won ? null : future.slice(-150));
  };
  const state = () => JSON.stringify({ removed: S.removed, sp: S.sp, waste: S.waste, draws: S.draws, run: S.run, best: S.best });
  // a new move starts a new future, so redo only replays what was undone
  const snapshot = () => { history.push(state()); if (history.length > 300) history.shift(); future = []; };
  function where(id) {
    const i = S.peaks.indexOf(id);
    if (i >= 0 && !(S.removed & (1 << i))) return { k: 'p', i };
    const s = S.stock.indexOf(id);
    if (s >= 0 && s < S.sp) return { k: 's', i: s };
    return { k: 'w', i: S.waste.indexOf(id) };
  }

  function startClock() {
    if (S.started || S.won) return;
    S.started = true;
    tick = everySecond(() => { S.time++; paintStats(); if (S.time % 5 === 0) save(); });
  }

  // ---------- moves ----------
  function onTap(id) {
    if (S.won) return;
    const at = where(id);
    if (at.k === 's') return draw();
    if (at.k !== 'p') return;
    const i = at.i;
    if (!isFree(S.removed, i)) { if (faceUp(i)) shake(id); return; }
    if (!fits(id, wasteTop(), lv().wrap)) { sfx.nope(); shake(id); return; }
    play(i);
  }

  function play(i) {
    snapshot(); startClock();
    const id = S.peaks[i];
    const hiddenBefore = SLOTS.map((_, j) => !faceUp(j));
    S.removed |= 1 << i;
    S.waste.push(id);
    S.run++; S.best = Math.max(S.best, S.run);
    combo.hit(S.run, { sound: sfx.run, buzz: false });
    layout(); pop(id);
    // cards turned over by this play
    const turned = SLOTS.map((_, j) => j).filter(j => !(S.removed & (1 << j)) && hiddenBefore[j] && faceUp(j));
    if (turned.length) setTimeout(() => sfx.flip(), 120);
    if (PEAK_TOPS.includes(i)) clearedPeak(i);
    afterMove();
  }

  function clearedPeak(i) {
    // the summit card goes: a burst of shards where it stood, a thump, a buzz
    const x = L.left + SLOTS[i].col * L.w / 2 + L.w / 2, y = L.top + L.ch / 2;
    setTimeout(() => { if (closed) return; shatter(fx, x, y, Math.max(6, S.run), L.w); sfx.peak(); haptic(30); }, 60);
    const done = PEAK_TOPS.filter(t => S.removed & (1 << t)).length;
    if (done < 3) toast(done === 1 ? 'One peak down' : 'Two peaks down');
  }

  function draw() {
    if (S.won) return;
    if (!S.sp) { sfx.nope(); return; }
    snapshot(); startClock();
    S.sp--;
    S.waste.push(S.stock[S.sp]);
    S.draws++;
    S.run = 0; combo.hide();
    sfx.flip(); sfx.deal();
    layout();
    afterMove();
  }

  function undo() {
    if (!history.length || S.won) return;
    future.push(state());
    Object.assign(S, JSON.parse(history.pop()));
    stuckShown = false; combo.hide();
    sfx.undo();
    layout(); paintStats(); save();
  }
  function redo() {
    if (!future.length || S.won) return;
    history.push(state());
    Object.assign(S, JSON.parse(future.pop()));
    combo.hide();
    sfx.redo();
    layout(); afterMove();
  }

  function afterMove() {
    paintStats(); save();
    if (S.removed === ALL) return win();
    if (!S.sp && !playable(S.peaks, S.removed, wasteTop(), lv().wrap).length) stuck();
  }

  function stuck() {
    if (stuckShown) return;
    stuckShown = true;
    setTimeout(() => {
      if (closed || S.won || S.sp || playable(S.peaks, S.removed, wasteTop(), lv().wrap).length) { stuckShown = false; return; }
      sfx.nope(); haptic(25);
      const n = left();
      modal({ owner: root, stamp: 'Out of cards', title: 'No moves left.',
        body: `${n} card${n === 1 ? '' : 's'} still on the peaks. This deal can be won, so an undo or two might find the way.`,
        buttons: [
          { label: 'Undo', kind: 'btn--teal', onClick: () => undo() },
          { label: 'New deal', deal: true, onClick: () => newGame() },
        ] });
    }, 600);
  }

  function win() {
    clearInterval(tick);
    S.won = true; combo.hide();
    const { rec, isBestTime, isFewest } = recordWin('peaks', S.level, S, { time: S.time, fewest: S.draws });
    save();
    board.classList.add('is-won');
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 300);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Cleared',
      title: 'All three peaks.',
      body: h('div', {},
        h('p', { class: 'mono' }, `${fmtTime(S.time)} · ${S.draws} draws · best run ${S.best}`),
        h('p', {}, `Best (${lv().label}): ${fmtTime(rec.bestTime)} · ${rec.fewest} draws`),
        h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Deal again', kind: 'btn--teal', deal: true, onClick: () => newGame() }, { label: 'Menu', onClick: exit }],
    }), 1100);
  }

  function newGame(level = S.level) {
    clearInterval(tick);
    if (S.started && !S.won) recordLoss('peaks', S.level, S);
    S = newState(level); history = []; future = []; stuckShown = false;
    combo.hide(); board.classList.remove('is-won');
    strip.paint(S.level); paintLevel(); paintStats(); save();
    dealAnimation();
  }

  function confirmNew() {
    if (!S.started || S.won) return newGame();
    modal({ owner: root, title: 'New deal?', body: 'This game will be thrown away.' + streakWarning('peaks', S.level), buttons: [
      { label: 'Deal', kind: 'btn--tomato', onClick: () => newGame() },
      { label: 'Keep playing', dismiss: true },
    ] });
  }

  function pickLevel(k) {
    sfx.tap();
    store.set('peaks.level', k);
    if (k === S.level) return;
    if (!S.started || S.won) return newGame(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'Changing difficulty starts a new deal.' + streakWarning('peaks', S.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => newGame(k) },
      { label: 'Cancel', dismiss: true, onClick: () => store.set('peaks.level', S.level) },
    ] });
  }

  // A real hint: the solver finds a winning line from here and points at its
  // first step, or says when undoing is the only way back to a win.
  function hint() {
    if (S.won) return;
    if (!hintsLeft(HINTS[S.level], S.hintsUsed)) return noHintsLeft(lv().label);
    const line = solve({ peaks: S.peaks, stock: S.stock, removed: S.removed, sp: S.sp, waste: wasteTop(), wrap: lv().wrap });
    if (!line) {
      const p = playable(S.peaks, S.removed, wasteTop(), lv().wrap);
      if (p.length) pulse(S.peaks[p[0]]);
      else if (S.sp) pulse(S.stock[S.sp - 1]);
      sfx.nope(); toast('No winning line from here. Try undo.');
      return;
    }
    S.hintsUsed = (S.hintsUsed || 0) + 1;
    sfx.hint(); paintStats(); save();
    if (line[0] === -1) { pulse(S.stock[S.sp - 1]); toast('Turn a card'); }
    else pulse(S.peaks[line[0]]);
  }

  // ---------- painting ----------
  function paintLevel() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === S.level)); }
  function paintStats() {
    stats.innerHTML = `<span><b>time</b>${fmtTime(S.time)}</span><span><b>run</b>${S.run}</span><span><b>left</b>${left()}</span>`;
    paintUndoRedo(pbar.btns, history.length && !S.won, future.length && !S.won);
    paintHint(pbar.btns.hint, hintsLeft(HINTS[S.level], S.hintsUsed));
    stockCount.textContent = S.sp ? `${S.sp} left` : 'empty';
    stockSlot.classList.toggle('is-empty', !S.sp);
  }

  let L = {};
  function measure() {
    const W = board.clientWidth, H = board.clientHeight;
    const pad = Math.max(8, W * 0.02);
    // ten cards across the bottom row of the peaks; the stock and pile below
    // use bigger cards when there's room, since that's where the eye goes
    let w = Math.floor(Math.min((W - pad * 2) / 10, 96, (H - pad * 2 - 140) / (1.42 * 3.6)));
    const ch = Math.round(w * 1.42);
    const step = Math.round(ch * 0.52);
    const peaksH = step * 3 + ch;
    const bw = Math.floor(Math.max(w, Math.min(w * 1.6, W * 0.24, (H - pad * 2 - peaksH - 140) / 1.42 / 1.1, 120)));
    const bh = Math.round(bw * 1.42);
    const gap = Math.max(110, Math.min(170, H - pad * 2 - peaksH - bh - 30));
    const total = peaksH + gap + bh + 26;
    const top = Math.max(pad, (H - total) * 0.38);
    L = { W, H, w, ch, bw, bh, step, pad, top, left: (W - w * 10) / 2, pileY: top + peaksH + gap, peaksH, gap };
    board.style.setProperty('--cw', w + 'px');
    board.style.setProperty('--ch', ch + 'px');
  }

  function layout() {
    measure();
    const { w, bw, bh, step, top, left: lx, pileY } = L;
    const wasteX = L.W / 2 + bw * 0.1;
    const stockL = Math.max(L.pad, lx);
    // the stock fans out to the left of the pile so its size reads at a glance
    const room = wasteX - bw * 0.45 - stockL - bw;
    const fan = Math.max(1, Math.min(bw * 0.12, room / Math.max(1, S.stock.length - 1)));
    const stockX = (i) => stockL + i * fan;
    const live = playable(S.peaks, S.removed, wasteTop(), lv().wrap);
    for (let id = 0; id < 52; id++) {
      const el = cardEls[id], at = where(id);
      let x, y, z, up, dim = false, big = false;
      if (at.k === 'p') {
        const s = SLOTS[at.i];
        x = lx + s.col * w / 2; y = top + s.row * step; z = 10 + s.row; up = faceUp(at.i);
        dim = lv().open && !live.includes(at.i);
      } else if (at.k === 's') {
        x = stockX(at.i); y = pileY; z = 50 + at.i; up = false; big = true;
      } else {
        // the last few waste cards peek out to the left of the top one
        const fromTop = S.waste.length - 1 - at.i;
        x = wasteX + (fromTop < 3 ? -fromTop * bw * 0.14 : -bw * 0.28); y = pileY; z = 100 + at.i; up = true; big = true;
      }
      // pile cards carry their own size; it animates as a card lands
      if (big) { el.style.setProperty('--cw', bw + 'px'); el.style.setProperty('--ch', bh + 'px'); }
      else { el.style.removeProperty('--cw'); el.style.removeProperty('--ch'); }
      placeCard(el, x, y, z);
      el.classList.toggle('up', up);
      el.classList.toggle('locked', dim);
    }
    const put = (el, x, y) => { el.style.transform = `translate(${snap(x)}px, ${snap(y)}px)`; };
    for (const el of [stockSlot, wasteSlot]) { el.style.setProperty('--cw', bw + 'px'); el.style.setProperty('--ch', bh + 'px'); }
    put(stockSlot, stockL, pileY);
    put(wasteSlot, wasteX, pileY);
    stockCount.style.transform = `translate(${snap(stockL)}px, ${snap(pileY + bh + 6)}px)`;
    mid.style.top = (top + L.peaksH) + 'px'; mid.style.height = L.gap + 'px';
  }

  function dealAnimation() {
    board.classList.add('no-anim');
    measure();
    const sx = Math.max(L.pad, L.left), sy = L.pileY;
    cardEls.forEach(el => { el.style.transform = `translate(${sx}px, ${sy}px)`; el.dataset.t = ''; el.classList.remove('up', 'locked'); });
    void board.offsetWidth;
    board.classList.remove('no-anim');
    // peaks row by row, top first, then the first waste card
    const order = [...S.peaks, S.waste[0]];
    order.forEach((id, i) => cardEls[id].style.transitionDelay = i * 26 + 'ms');
    sfx.shuffle();
    order.forEach((_, i) => i % 3 === 0 && setTimeout(() => !closed && sfx.deal(), i * 26));
    layout();
    setTimeout(() => cardEls.forEach(el => el.style.transitionDelay = ''), order.length * 26 + 400);
  }

  const restart = (id, cls) => { const el = cardEls[id]; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const pop = (id) => restart(id, 'pop');
  const shake = (id) => restart(id, 'shake');
  const pulse = (id) => restart(id, 'hint');

  // ---------- go ----------
  let seen = false;
  const ro = new ResizeObserver(() => { if (!seen) { seen = true; return; } board.classList.add('no-anim'); layout(); requestAnimationFrame(() => board.classList.remove('no-anim')); });
  ro.observe(board);
  paintLevel(); paintStats(); strip.paint(S.level);
  const fresh = !store.get(KEY);
  requestAnimationFrame(() => {
    if (fresh) { save(); dealAnimation(); }
    else {
      board.classList.add('no-anim'); layout(); requestAnimationFrame(() => board.classList.remove('no-anim'));
      if (S.started) { S.started = false; startClock(); }
      afterMove();
    }
  });

  return () => { closed = true; clearInterval(tick); ro.disconnect(); strip.dispose(); combo.hide(); save(); };
}
