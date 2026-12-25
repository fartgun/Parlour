// Pyramid: pair cards that add up to 13 to take the pyramid apart. Kings go
// on their own. Pairs made without turning the stock build a combo. Rules
// and the solver live in rules.js; every deal is checked winnable first.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { cardHTML, snap, placeCard } from '../solitaire/cards.js';
import { comboBanner, shatter } from '../mahjong/fx.js';
import { SLOTS, N, ROWS, ALL, LEVELS, isFree, isKing, sums, moves, wasteTop, stockNext, solve, deal } from './rules.js';

const KEY = 'save.pyramid';
// hints per deal (null = unlimited); each comes from the solver
const HINTS = { easy: null, medium: 5, hard: 3 };

function newState(level) {
  const d = deal(level);
  return { level, pyr: d.pyr, deck: d.deck, removed: 0, gone: Array(d.deck.length).fill(0), p: 0, pass: 1,
    discard: [], time: 0, started: false, won: false, draws: 0, run: 0, best: 0, hintsUsed: 0 };
}

export function mount(root, { exit }) {
  let S = store.get(KEY) || newState(store.get('pyramid.level', 'easy'));
  let history = (store.get(KEY) && store.get(KEY + '.undo')) || [];
  let future = (store.get(KEY) && store.get(KEY + '.redo')) || [];
  let tick = null, closed = false, stuckShown = false, sel = null;

  // ---------- DOM ----------
  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const pbar = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({ title: 'Pyramid', onBack: exit, game: 'pyramid',
    actions: [actionBtn('redeal', 'New game', () => confirmNew())] });
  const strip = streakStrip('pyramid');
  bar.append(strip.el);
  const board = h('div', { class: 'sol-board pk-board py-board' });
  root.append(bar, board, h('div', { class: 'sol-foot game-foot' }, levelSeg, pbar.el));

  const stockSlot = h('div', { class: 'sol-slot sol-slot--stock' });
  const wasteSlot = h('div', { class: 'sol-slot' });
  const doneSlot = h('div', { class: 'sol-slot py-done-slot' });
  const stockCount = h('div', { class: 'pk-count mono' });
  const doneCount = h('div', { class: 'pk-count mono' });
  const mid = h('div', { class: 'pk-mid' });
  const fx = h('div', { class: 'pk-fx' });
  board.append(stockSlot, wasteSlot, doneSlot, stockCount, doneCount, mid, fx);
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
  const has = (mask, i) => Math.floor(mask / 2 ** i) % 2 === 1;
  const left = () => { let n = 0; for (let i = 0; i < N; i++) if (!has(S.removed, i)) n++; return n; };
  const canRedeal = () => S.pass < lv().passes && S.gone.some(g => !g);
  const save = () => {
    store.set(KEY, S.won ? null : S);
    store.set(KEY + '.undo', S.won ? null : history.slice(-150));
    store.set(KEY + '.redo', S.won ? null : future.slice(-150));
  };
  const state = () => JSON.stringify({ removed: S.removed, gone: S.gone, p: S.p, pass: S.pass, discard: S.discard, draws: S.draws, run: S.run, best: S.best });
  // a new move starts a new future, so redo only replays what was undone
  const snapshot = () => { history.push(state()); if (history.length > 300) history.shift(); future = []; };
  // where a card is: pyramid 'p', stock 's', waste 'w' or done 'd'
  function where(id) {
    const i = S.pyr.indexOf(id);
    if (i >= 0) return has(S.removed, i) ? { k: 'd' } : { k: 'p', i };
    const k = S.deck.indexOf(id);
    if (S.gone[k]) return { k: 'd' };
    return k < S.p ? { k: 'w', i: k } : { k: 's', i: k };
  }
  // a spot a card can be picked from, in rules.js terms, or null
  function spotOf(id) {
    const at = where(id);
    if (at.k === 'p' && isFree(S.removed, at.i)) return { k: 'p', i: at.i };
    if (at.k === 'w' && at.i === wasteTop(S.gone, S.p)) return { k: 'w', i: at.i };
    return null;
  }
  const idOf = (s) => s.k === 'p' ? S.pyr[s.i] : S.deck[s.i];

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
    if (at.k === 'd') return;
    const spot = spotOf(id);
    if (!spot) { shake(id); return; }
    if (isKing(id)) { select(null); return take({ a: spot, b: null }); }
    if (sel == null) { select(id); sfx.pick(); return; }
    if (sel === id) { select(null); sfx.tap(); return; }
    if (sums(sel, id)) { const a = spotOf(sel); select(null); return take({ a, b: spot }); }
    // not a pair: the new card is picked instead
    sfx.nope(); shake(sel); select(id);
  }

  function select(id) {
    if (sel != null) cardEls[sel].classList.remove('py-sel');
    sel = id;
    if (sel != null) cardEls[sel].classList.add('py-sel');
  }

  function take(m) {
    snapshot(); startClock();
    const ids = [m.a, m.b].filter(Boolean).map(idOf);
    const tops = [m.a, m.b].filter(s => s && s.k === 'p' && SLOTS[s.i].row === 0).length;
    for (const s of [m.a, m.b]) {
      if (!s) continue;
      if (s.k === 'p') S.removed += 2 ** s.i; else S.gone[s.i] = 1;
    }
    // the shards burst where the cards were
    const pts = ids.map(id => { const r = cardEls[id].getBoundingClientRect(), b = board.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; });
    const x = pts.reduce((s, p) => s + p[0], 0) / pts.length, y = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    S.discard.push(...ids);
    S.run++; S.best = Math.max(S.best, S.run);
    combo.hit(S.run, { sound: sfx.match });
    shatter(fx, x, y, S.run, L.w);
    layout();
    ids.forEach(pop);
    if (tops) setTimeout(() => { if (!closed) { sfx.peak(); haptic(30); } }, 80);
    afterMove();
  }

  function draw() {
    if (S.won) return;
    select(null);
    const nx = stockNext(S.gone, S.p, S.deck.length);
    if (nx >= 0) {
      snapshot(); startClock();
      S.p = nx + 1; S.draws++;
      S.run = 0; combo.hide();
      sfx.flip(); sfx.deal();
    } else if (canRedeal()) {
      snapshot(); startClock();
      S.p = 0; S.pass++;
      S.run = 0; combo.hide();
      sfx.shuffle();
      const n = lv().passes - S.pass;
      toast(n ? `Stock turned over · ${n} more after this` : 'Stock turned over · last time through');
    } else { sfx.nope(); shake(null); return; }
    layout();
    afterMove();
  }

  function undo() {
    if (!history.length || S.won) return;
    future.push(state());
    Object.assign(S, JSON.parse(history.pop()));
    stuckShown = false; combo.hide(); select(null);
    sfx.undo();
    layout(); paintStats(); save();
  }
  function redo() {
    if (!future.length || S.won) return;
    history.push(state());
    Object.assign(S, JSON.parse(future.pop()));
    combo.hide(); select(null);
    sfx.redo();
    layout(); afterMove();
  }

  const anyMoves = () => moves(S.pyr, S.removed, S.deck, S.gone, S.p).length > 0;
  function afterMove() {
    paintStats(); save();
    if (S.removed === ALL) return win();
    if (stockNext(S.gone, S.p, S.deck.length) < 0 && !canRedeal() && !anyMoves()) stuck();
  }

  function stuck() {
    if (stuckShown) return;
    stuckShown = true;
    setTimeout(() => {
      if (closed || S.won || stockNext(S.gone, S.p, S.deck.length) >= 0 || canRedeal() || anyMoves()) { stuckShown = false; return; }
      sfx.nope(); haptic(25);
      const n = left();
      modal({ owner: root, stamp: 'Out of cards', title: 'No pairs left.',
        body: `${n} card${n === 1 ? '' : 's'} still in the pyramid. This deal can be won, so an undo or two might find the way.`,
        buttons: [
          { label: 'Undo', kind: 'btn--teal', onClick: () => undo() },
          { label: 'New deal', deal: true, onClick: () => newGame() },
        ] });
    }, 600);
  }

  function win() {
    clearInterval(tick);
    S.won = true; combo.hide(); select(null);
    const { rec, isBestTime, isFewest } = recordWin('pyramid', S.level, S, { time: S.time, fewest: S.draws });
    save();
    board.classList.add('is-won');
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 300);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Cleared',
      title: 'Pyramid down.',
      body: h('div', {},
        h('p', { class: 'mono' }, `${fmtTime(S.time)} · ${S.draws} draws · best run ${S.best}`),
        h('p', {}, `Best (${lv().label}): ${fmtTime(rec.bestTime)} · ${rec.fewest} draws`),
        h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Deal again', kind: 'btn--teal', deal: true, onClick: () => newGame() }, { label: 'Menu', onClick: exit }],
    }), 1100);
  }

  function newGame(level = S.level) {
    clearInterval(tick);
    if (S.started && !S.won) recordLoss('pyramid', S.level, S);
    S = newState(level); history = []; future = []; stuckShown = false;
    combo.hide(); select(null); board.classList.remove('is-won');
    strip.paint(S.level); paintLevel(); paintStats(); save();
    dealAnimation();
  }

  function confirmNew() {
    if (!S.started || S.won) return newGame();
    modal({ owner: root, title: 'New deal?', body: 'This game will be thrown away.' + streakWarning('pyramid', S.level), buttons: [
      { label: 'Deal', kind: 'btn--tomato', onClick: () => newGame() },
      { label: 'Keep playing', dismiss: true },
    ] });
  }

  function pickLevel(k) {
    sfx.tap();
    store.set('pyramid.level', k);
    if (k === S.level) return;
    if (!S.started || S.won) return newGame(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'Changing difficulty starts a new deal.' + streakWarning('pyramid', S.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => newGame(k) },
      { label: 'Cancel', dismiss: true, onClick: () => store.set('pyramid.level', S.level) },
    ] });
  }

  // A real hint: the solver finds a winning line from here and points at its
  // first step, or says when undoing is the only way back to a win.
  function hint() {
    if (S.won) return;
    if (!hintsLeft(HINTS[S.level], S.hintsUsed)) return noHintsLeft(lv().label);
    select(null);
    const line = solve({ pyr: S.pyr, deck: S.deck, removed: S.removed, gone: S.gone, p: S.p, pass: S.pass, passes: lv().passes }, 30000);
    if (!line) { sfx.nope(); toast('No winning line from here. Try undo.'); return; }
    S.hintsUsed = (S.hintsUsed || 0) + 1;
    sfx.hint(); paintStats(); save();
    const step = line[0];
    if (step === 'draw') { pulse(S.deck[stockNext(S.gone, S.p, S.deck.length)]); toast('Turn a card'); }
    else if (step === 'redeal') { stockSlot.classList.remove('flash'); void stockSlot.offsetWidth; stockSlot.classList.add('flash'); toast('Turn the stock over'); }
    else [step.a, step.b].filter(Boolean).forEach(s => pulse(idOf(s)));
  }

  // ---------- painting ----------
  function paintLevel() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === S.level)); }
  function paintStats() {
    stats.innerHTML = `<span><b>time</b>${fmtTime(S.time)}</span><span><b>pass</b>${S.pass}/${lv().passes}</span><span><b>left</b>${left()}</span>`;
    paintUndoRedo(pbar.btns, history.length && !S.won, future.length && !S.won);
    paintHint(pbar.btns.hint, hintsLeft(HINTS[S.level], S.hintsUsed));
    const inStock = S.deck.filter((_, k) => k >= S.p && !S.gone[k]).length;
    stockCount.textContent = inStock ? `${inStock} left` : canRedeal() ? 'turn over' : 'empty';
    stockSlot.classList.toggle('can-recycle', !inStock && canRedeal());
    stockSlot.classList.toggle('is-empty', !inStock && !canRedeal());
    doneCount.textContent = S.discard.length ? `${S.discard.length} out` : '';
  }

  let L = {};
  function measure() {
    const W = board.clientWidth, H = board.clientHeight;
    const pad = Math.max(8, W * 0.02);
    const step = 0.44; // rows overlap so each card's rank strip still shows
    // seven cards across the bottom row; the stock and pile below
    const byW = (W - pad * 2) / (ROWS + 0.6);
    const byH = (H - pad * 2 - 64) / (1.42 * (1 + (ROWS - 1) * step + 1.15));
    const w = Math.floor(Math.min(byW, byH, 92));
    const ch = Math.round(w * 1.42);
    const rs = Math.round(ch * step);
    const gapX = Math.round(w * 0.08);
    const pyrH = rs * (ROWS - 1) + ch;
    const bw = Math.floor(Math.min(w * 1.15, (W - pad * 2) / 4.4));
    const bh = Math.round(bw * 1.42);
    const gap = Math.max(40, Math.min(110, H - pad * 2 - pyrH - bh - 24));
    const total = pyrH + gap + bh + 22;
    const top = Math.max(pad, (H - total) * 0.4);
    const pw = ROWS * w + (ROWS - 1) * gapX;
    L = { W, H, w, ch, bw, bh, rs, gapX, pad, top, left: (W - pw) / 2, pileY: top + pyrH + gap, pyrH, gap };
    board.style.setProperty('--cw', w + 'px');
    board.style.setProperty('--ch', ch + 'px');
  }

  function layout() {
    measure();
    const { w, bw, bh, rs, gapX, top, left: lx, pileY } = L;
    const half = (w + gapX) / 2;
    const cx = L.W / 2;
    const stockX = cx - bw * 2.1, wasteX = cx - bw / 2 + bw * 0.12, doneX = cx + bw * 1.05;
    const wt = wasteTop(S.gone, S.p);
    const waste = []; for (let k = 0; k < S.p; k++) if (!S.gone[k]) waste.push(k);
    for (let id = 0; id < 52; id++) {
      const el = cardEls[id], at = where(id);
      let x, y, z, big = false, dim = false;
      if (at.k === 'p') {
        const s = SLOTS[at.i];
        x = lx + s.col * half; y = top + s.row * rs; z = 10 + s.row;
        dim = !isFree(S.removed, at.i);
      } else if (at.k === 's') {
        x = stockX; y = pileY; z = 50 + (S.deck.length - at.i); big = true;
      } else if (at.k === 'w') {
        // the last few waste cards peek out to the left of the top one
        const fromTop = waste.length - 1 - waste.indexOf(at.i);
        x = wasteX + (fromTop < 3 ? -fromTop * bw * 0.16 : -bw * 0.32); y = pileY; z = 100 + at.i; big = true;
        dim = at.i !== wt;
      } else {
        const n = S.discard.indexOf(id);
        x = doneX + Math.min(n, 26) * 0.6; y = pileY - Math.min(n, 26) * 0.6; z = 200 + n; big = true;
      }
      if (big) { el.style.setProperty('--cw', bw + 'px'); el.style.setProperty('--ch', bh + 'px'); }
      else { el.style.removeProperty('--cw'); el.style.removeProperty('--ch'); }
      placeCard(el, x, y, z);
      el.classList.toggle('up', at.k !== 's');
      el.classList.toggle('locked', dim);
    }
    const put = (el, x, y) => { el.style.transform = `translate(${snap(x)}px, ${snap(y)}px)`; };
    for (const el of [stockSlot, wasteSlot, doneSlot]) { el.style.setProperty('--cw', bw + 'px'); el.style.setProperty('--ch', bh + 'px'); }
    put(stockSlot, stockX, pileY); put(wasteSlot, wasteX, pileY); put(doneSlot, doneX, pileY);
    stockCount.style.transform = `translate(${snap(stockX)}px, ${snap(pileY + bh + 6)}px)`;
    doneCount.style.transform = `translate(${snap(doneX)}px, ${snap(pileY + bh + 6)}px)`;
    mid.style.top = (top + L.pyrH) + 'px'; mid.style.height = L.gap + 'px';
  }

  function dealAnimation() {
    board.classList.add('no-anim');
    measure();
    const sx = L.W / 2 - L.bw * 2.1, sy = L.pileY;
    cardEls.forEach(el => { el.style.transform = `translate(${sx}px, ${sy}px)`; el.dataset.t = ''; el.classList.remove('up', 'locked', 'py-sel'); });
    void board.offsetWidth;
    board.classList.remove('no-anim');
    // the pyramid builds from the top down
    S.pyr.forEach((id, i) => cardEls[id].style.transitionDelay = i * 28 + 'ms');
    sfx.shuffle();
    S.pyr.forEach((_, i) => i % 3 === 0 && setTimeout(() => !closed && sfx.deal(), i * 28));
    layout();
    setTimeout(() => cardEls.forEach(el => el.style.transitionDelay = ''), N * 28 + 400);
  }

  const restart = (id, cls) => { const el = cardEls[id]; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const pop = (id) => restart(id, 'pop');
  const shake = (id) => { if (id != null) restart(id, 'shake'); };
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
