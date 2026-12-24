import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { cardHTML, suitOf, rankOf, isRed, SUITS, suitSvg, snap, placeCard } from './cards.js';

const TAB = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'];
const FND = ['f0', 'f1', 'f2', 'f3'];
// Difficulty: Easy turns one card at a time, Medium three, and Hard three
// with only three passes through the stock. `rec` keys the records (Draw 1
// and Draw 3 records from before carry straight over to Easy and Medium).
// hints per deal, null = unlimited
const MODES = {
  easy:   { label: 'Easy',   sub: 'draw 1',   draw: 1, passes: null, rec: '1',    hints: null },
  medium: { label: 'Medium', sub: 'draw 3',   draw: 3, passes: null, rec: '3',    hints: 5 },
  hard:   { label: 'Hard',   sub: '3 passes', draw: 3, passes: 3,    rec: 'hard', hints: 3 },
};
const savedMode = () => { const m = store.get('solitaire.mode'); return MODES[m] ? m : store.get('solitaire.draw', 1) === 3 ? 'medium' : 'easy'; };

function shuffled() {
  const a = [...Array(52).keys()];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function newState(mode) {
  const draw = MODES[mode].draw;
  const deck = shuffled();
  const piles = { s: [], w: [] };
  FND.forEach(k => piles[k] = []);
  TAB.forEach((k, i) => { piles[k] = deck.splice(0, i + 1); });
  piles.s = deck;
  const up = Array(52).fill(false);
  TAB.forEach(k => { const p = piles[k]; up[p[p.length - 1]] = true; });
  return { piles, up, mode, draw, pass: 1, moves: 0, time: 0, started: false, won: false, hintsUsed: 0 };
}

export function mount(root, { exit }) {
  let S = store.get('save.solitaire') || newState(savedMode());
  if (!S.mode) S.mode = S.draw === 3 ? 'medium' : 'easy'; // saves from before difficulties
  if (!S.pass) S.pass = 1;
  const M = () => MODES[S.mode];
  // undo history is saved with the game, so leaving and coming back keeps it
  let history = (store.get('save.solitaire') && store.get('save.solitaire.undo')) || [];
  let future = (store.get('save.solitaire') && store.get('save.solitaire.redo')) || [];
  let tick = null;
  let auto = null;
  let closed = false; // set once the player leaves this screen

  // ---------- DOM ----------
  const drawSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Difficulty' },
    ...Object.entries(MODES).map(([k, v]) =>
      h('button', { 'data-level': k, onclick: () => setDraw(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({
    title: 'Solitaire', onBack: exit, game: 'solitaire',
    actions: [actionBtn('redeal', 'New game', () => confirmNew())],
  });
  const strip = streakStrip('solitaire');
  bar.append(strip.el);
  const board = h('div', { class: 'sol-board' });
  const foot = h('div', { class: 'sol-foot game-foot' }, drawSeg, play.el);
  root.append(bar, board, foot);

  const slots = {};
  const slotFor = (key, label) => {
    const el = h('div', { class: 'sol-slot', 'data-pile': key }, label || '');
    board.append(el); slots[key] = el; return el;
  };
  slotFor('s').classList.add('sol-slot--stock');
  FND.forEach((k, i) => slotFor(k).innerHTML = suitSvg(SUITS[i], 'slot-suit'));
  TAB.forEach(k => slotFor(k));
  slots.s.addEventListener('pointerdown', (e) => { e.preventDefault(); drawCards(); });

  const cardEls = [];
  for (let id = 0; id < 52; id++) {
    const el = h('div', { class: 'card', 'data-id': id, html: cardHTML(id) });
    el.addEventListener('pointerdown', (e) => onDown(e, id));
    board.append(el); cardEls.push(el);
  }

  // ---------- helpers ----------
  const top = (k) => { const p = S.piles[k]; return p[p.length - 1]; };
  const whereIs = (id) => { for (const k in S.piles) { const i = S.piles[k].indexOf(id); if (i >= 0) return [k, i]; } };
  const save = () => {
    store.set('save.solitaire', S.won ? null : S);
    store.set('save.solitaire.undo', S.won ? null : history.slice(-150));
    store.set('save.solitaire.redo', S.won ? null : future.slice(-150));
  };
  const state = () => JSON.stringify({ piles: S.piles, up: S.up, moves: S.moves, pass: S.pass });
  // a new move starts a new future, so redo only replays what was undone
  const snapshot = () => { history.push(state()); if (history.length > 300) history.shift(); future = []; };

  function canFound(id, k) {
    const t = top(k);
    if (t == null) return rankOf(id) === 1;
    return suitOf(t) === suitOf(id) && rankOf(id) === rankOf(t) + 1;
  }
  function canTab(id, k) {
    const t = top(k);
    if (t == null) return rankOf(id) === 13;
    return S.up[t] && isRed(t) !== isRed(id) && rankOf(id) === rankOf(t) - 1;
  }
  function canMove(from, idx, to) {
    const p = S.piles[from];
    const id = p[idx];
    if (!S.up[id] || from === to) return false;
    if (to.startsWith('f')) return idx === p.length - 1 && canFound(id, to);
    if (to.startsWith('t')) return canTab(id, to);
    return false;
  }

  function startClock() {
    if (S.started || S.won) return;
    S.started = true;
    tick = everySecond(() => { S.time++; paintStats(); if (S.time % 5 === 0) save(); });
  }

  function move(from, idx, to, { record = true } = {}) {
    if (record) snapshot();
    startClock();
    const moving = S.piles[from].splice(idx);
    S.piles[to].push(...moving);
    S.moves++;
    let flipped = null;
    if (from.startsWith('t')) {
      const t = top(from);
      if (t != null && !S.up[t]) { S.up[t] = true; flipped = t; }
    }
    if (to.startsWith('f')) { sfx.score(rankOf(moving[0]) - 1); haptic(12); pop(moving[0]); }
    else sfx.place();
    if (flipped != null) setTimeout(() => sfx.flip(), 90);
    layout();
    afterMove();
  }

  function drawCards() {
    if (S.won || auto) return;
    if (!S.piles.s.length && !S.piles.w.length) return;
    if (!S.piles.s.length && M().passes && S.pass >= M().passes) {
      sfx.nope(); toast(`No more passes on ${M().label}`); return;
    }
    snapshot();
    startClock();
    if (!S.piles.s.length) {
      S.piles.s = S.piles.w.reverse(); S.piles.w = [];
      S.piles.s.forEach(id => S.up[id] = false);
      S.pass++;
      if (M().passes) toast(S.pass >= M().passes ? 'Last pass through the stock' : `Pass ${S.pass} of ${M().passes}`);
      sfx.shuffle();
    } else {
      const n = Math.min(S.draw, S.piles.s.length);
      for (let i = 0; i < n; i++) { const id = S.piles.s.pop(); S.up[id] = true; S.piles.w.push(id); sfx.deal(i); }
      setTimeout(() => sfx.flip(), 40);
    }
    S.moves++;
    layout();
    afterMove();
  }

  function undo() {
    if (auto || S.won || !history.length) return;
    future.push(state());
    Object.assign(S, JSON.parse(history.pop()));
    lastHint = null;
    sfx.undo();
    layout(); paintStats(); save();
  }
  function redo() {
    if (auto || S.won || !future.length) return;
    history.push(state());
    Object.assign(S, JSON.parse(future.pop()));
    lastHint = null;
    sfx.redo();
    layout(); afterMove();
  }

  // ---------- hints ----------
  // Moves worth making, best first: up to a foundation, turning over a
  // face-down card, emptying a column for a King, playing the waste card.
  // Shuffling a run between two equal spots is never suggested.
  function findMoves() {
    const out = [];
    const seen = new Set(history.map(x => JSON.stringify(JSON.parse(x).piles)));
    const after = (from, idx, to) => JSON.stringify({ ...S.piles, [from]: S.piles[from].slice(0, idx), [to]: [...S.piles[to], ...S.piles[from].slice(idx)] });
    const sources = [...TAB, 'w'];
    for (const from of sources) {
      const p = S.piles[from];
      if (!p.length) continue;
      const first = from === 'w' ? p.length - 1 : p.findIndex(id => S.up[id]);
      for (let idx = p.length - 1; idx >= first; idx--) {
        const id = p[idx], isTop = idx === p.length - 1;
        const under = p[idx - 1];
        const opens = from !== 'w' && under != null && !S.up[under];
        const empties = from !== 'w' && idx === 0;
        if (isTop) {
          const f = FND.find(fk => canFound(id, fk));
          // aces and twos always go up; higher cards too when they turn something over or come off the waste
          if (f) out.push({ from, idx, to: f, score: 10 + (opens ? 3 : 0) - rankOf(id) * 0.1 });
        }
        for (const to of TAB) {
          if (to === from || !canTab(id, to)) continue;
          const toEmpty = !S.piles[to].length;
          let score;
          if (from === 'w') score = 4;
          else if (opens) score = 6 + idx * 0.1;
          else if (empties && !toEmpty) score = 5; // frees a column for a King
          else continue; // same spot, different column: no progress
          if (toEmpty && from !== 'w' && !opens) continue;
          if (seen.has(after(from, idx, to))) continue;
          out.push({ from, idx, to, score: score - (toEmpty ? 1 : 0) });
        }
      }
    }
    return out.sort((a, b) => b.score - a.score);
  }
  let lastHint = null;
  function hint() {
    if (S.won || auto) return;
    const left = hintsLeft(M().hints, S.hintsUsed);
    if (!left) return noHintsLeft(M().label);
    const m = findMoves()[0];
    if (m) {
      lastHint = { ...m, card: S.piles[m.from][m.idx] };
      S.piles[m.from].slice(m.idx).forEach(id => pulse(id));
      const t = top(m.to);
      setTimeout(() => t != null ? pulse(t) : flash(slots[m.to]), 250);
    } else if (S.piles.s.length || (S.piles.w.length && !(M().passes && S.pass >= M().passes))) {
      lastHint = null;
      flash(slots.s);
      if (S.piles.s.length) pulse(top('s'));
      toast(S.piles.s.length ? 'Draw from the stock' : 'Turn the waste back over');
    } else { sfx.nope(); toast('No moves left. Try undo.'); return; }
    S.hintsUsed = (S.hintsUsed || 0) + 1;
    sfx.hint(); paintStats(); save();
  }
  function pulse(id) { const el = cardEls[id]; el.classList.remove('hint'); void el.offsetWidth; el.classList.add('hint'); }
  function flash(el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

  function afterMove() {
    paintStats(); save();
    if (FND.every(k => S.piles[k].length === 13)) return win();
    maybeFinish();
  }
  // every card showing: play the rest up to the foundations
  function maybeFinish() {
    const allOpen = !S.piles.s.length && !S.piles.w.length && TAB.every(k => S.piles[k].every(id => S.up[id]));
    if (allOpen && !auto && !S.won && !closed) autoFinish();
  }

  function autoFinish() {
    auto = setInterval(() => {
      // lowest available card goes up first, so the climb sounds like a scale
      let best = null;
      for (const k of TAB) {
        const t = top(k); if (t == null) continue;
        const f = FND.find(fk => canFound(t, fk));
        if (f && (!best || rankOf(t) < rankOf(best.id))) best = { id: t, k, f };
      }
      if (!best) { clearInterval(auto); auto = null; return; }
      move(best.k, S.piles[best.k].length - 1, best.f, { record: false });
    }, 110);
  }

  function win() {
    clearInterval(tick); clearInterval(auto); auto = null;
    S.won = true; save();
    const { rec, isBestTime, isFewest } = recordWin('solitaire', M().rec, S, { time: S.time, fewest: S.moves });
    save();
    board.classList.add('is-won');
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 250);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Cleared',
      title: 'You did it.',
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(S.time)} · ${S.moves} moves`), h('p', {}, `Best (${M().label}): ${fmtTime(rec.bestTime)} · ${rec.fewest} moves`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Deal again', kind: 'btn--teal', onClick: () => newGame() }, { label: 'Menu', onClick: exit }],
    }), 1100);
  }

  function newGame(mode = S.mode) {
    clearInterval(tick); clearInterval(auto); auto = null;
    if (S.started && !S.won) recordLoss('solitaire', M().rec, S);
    S = newState(mode); history = []; future = []; lastHint = null;
    strip.paint(M().rec);
    board.classList.remove('is-won');
    save(); paintStats(); paintDraw();
    dealAnimation();
  }

  function confirmNew() {
    if (!S.started || S.won) return newGame();
    modal({ owner: root, title: 'New deal?', body: 'This game will be thrown away.' + streakWarning('solitaire', M().rec), buttons: [
      { label: 'Deal', kind: 'btn--tomato', onClick: () => newGame() },
      { label: 'Keep playing', dismiss: true },
    ] });
  }

  function setDraw(n) {
    sfx.tap();
    store.set('solitaire.mode', n);
    if (n === S.mode) return;
    if (!S.started) newGame(n); else { paintDraw(); confirmDraw(n); }
  }
  function confirmDraw(n) {
    modal({ owner: root, title: `Switch to ${MODES[n].label}?`, body: 'Switching difficulty starts a new deal.' + streakWarning('solitaire', M().rec), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => newGame(n) },
      { label: 'Cancel', dismiss: true, onClick: () => store.set('solitaire.mode', S.mode) },
    ] });
  }

  function paintDraw() {
    [...drawSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === S.mode));
  }
  function paintStats() {
    stats.innerHTML = `<span><b>time</b>${fmtTime(S.time)}</span><span><b>moves</b>${S.moves}</span>`
      + (M().passes ? `<span><b>pass</b>${Math.min(S.pass, M().passes)}/${M().passes}</span>` : '');
    paintUndoRedo(play.btns, history.length && !S.won, future.length && !S.won);
    paintHint(play.btns.hint, hintsLeft(M().hints, S.hintsUsed));
    slots.s.classList.toggle('is-empty', !S.piles.s.length);
    slots.s.classList.toggle('can-recycle', !S.piles.s.length && S.piles.w.length > 0 && !(M().passes && S.pass >= M().passes));
  }

  // ---------- layout ----------
  let L = {};
  function measure() {
    const W = board.clientWidth, H = board.clientHeight;
    const pad = Math.max(8, W * 0.02);
    const gap = Math.max(5, W * 0.014);
    // shrink cards when the tallest column wouldn't fit with readable ranks
    const rows = Math.max(...TAB.map(k => { const p = S.piles[k], d = p.filter(c => !S.up[c]).length; return 0.1 * d + 0.36 * Math.max(0, p.length - d - 1); }));
    let w = Math.min((W - pad * 2 - gap * 6) / 7, 112, H / 4.9, (H - pad * 2 - gap * 2.2) / (1.42 * (2 + rows)));
    w = Math.floor(w);
    const ch = Math.round(w * 1.42);
    const left = (W - (w * 7 + gap * 6)) / 2;
    const col = (i) => left + i * (w + gap);
    L = { W, H, w, ch, gap, pad, col, topY: pad, tabY: pad + ch + gap * 2.2 };
    board.style.setProperty('--cw', w + 'px');
    board.style.setProperty('--ch', ch + 'px');
  }

  function positions() {
    const pos = {};
    const { w, ch, col, topY, tabY, H, pad } = L;
    // stock
    const sp = S.piles.s;
    sp.forEach((id, i) => pos[id] = { x: col(0) - Math.min(i, 6) * 0, y: topY - Math.floor(i / 8) * 1.2, z: i });
    // waste: fan the top 1 or 3
    const wp = S.piles.w;
    const fanN = S.draw === 3 ? Math.min(3, wp.length) : 1;
    wp.forEach((id, i) => {
      const fromTop = wp.length - 1 - i;
      const slot = fromTop < fanN ? fanN - 1 - fromTop : 0;
      pos[id] = { x: col(1) + slot * w * 0.32, y: topY, z: i };
    });
    FND.forEach((k, f) => S.piles[k].forEach((id, i) => pos[id] = { x: col(3 + f), y: topY, z: i }));
    TAB.forEach((k, c) => {
      const p = S.piles[k];
      const downs = p.filter(id => !S.up[id]).length, ups = p.length - downs;
      let dOff = ch * 0.1, uOff = ch * 0.4;
      const avail = H - tabY - pad - ch;
      const need = downs * dOff + Math.max(0, ups - 1) * uOff;
      if (need > avail && ups > 1) uOff = Math.max(ch * 0.36, (avail - downs * dOff) / (ups - 1));
      let y = tabY;
      p.forEach((id, i) => { pos[id] = { x: col(c), y, z: i }; y += S.up[id] ? uOff : dOff; });
    });
    return pos;
  }

  let P = {};
  function layout() {
    measure();
    P = positions();
    for (let id = 0; id < 52; id++) {
      const el = cardEls[id], p = P[id];
      const [k] = whereIs(id);
      placeCard(el, p.x, p.y, (k.startsWith('t') ? 20 : 10) + p.z);
      el.classList.toggle('up', S.up[id]);
    }
    const place = (key, x, y) => { slots[key].style.transform = `translate(${snap(x)}px, ${snap(y)}px)`; };
    place('s', L.col(0), L.topY);
    FND.forEach((k, i) => place(k, L.col(3 + i), L.topY));
    TAB.forEach((k, i) => place(k, L.col(i), L.tabY));
  }

  function dealAnimation() {
    board.classList.add('no-anim');
    measure();
    const sx = L.col(0), sy = L.topY;
    for (let id = 0; id < 52; id++) {
      cardEls[id].style.transform = `translate(${sx}px, ${sy}px)`; cardEls[id].dataset.t = '';
      cardEls[id].classList.remove('up');
    }
    void board.offsetWidth;
    board.classList.remove('no-anim');
    // order: deal row by row like a person would
    const order = [];
    for (let r = 0; r < 7; r++) for (let c = r; c < 7; c++) order.push(S.piles[TAB[c]][r]);
    const delay = {};
    order.forEach((id, i) => delay[id] = i * 28);
    cardEls.forEach((el, id) => el.style.transitionDelay = (delay[id] ?? 0) + 'ms');
    sfx.shuffle();
    order.forEach((_, i) => i % 3 === 0 && setTimeout(() => sfx.deal(), i * 28));
    layout();
    setTimeout(() => cardEls.forEach(el => el.style.transitionDelay = ''), order.length * 28 + 400);
  }

  function pop(id) {
    const el = cardEls[id];
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }
  function shake(id) {
    const el = cardEls[id];
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  }

  // ---------- input: drag + tap ----------
  let drag = null;
  function onDown(e, id) {
    if (e.button > 0 || S.won || auto) return;
    const [k, idx] = whereIs(id);
    if (k === 's') { e.preventDefault(); drawCards(); return; }
    if (!S.up[id]) return;
    if (k === 'w' && idx !== S.piles.w.length - 1) return;
    if (k.startsWith('f') && idx !== S.piles[k].length - 1) return;
    e.preventDefault();
    const ids = S.piles[k].slice(idx);
    drag = { k, idx, ids, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, pid: e.pointerId };
    cardEls[id].setPointerCapture(e.pointerId);
    cardEls[id].addEventListener('pointermove', onMove);
    cardEls[id].addEventListener('pointerup', onUp);
    cardEls[id].addEventListener('pointercancel', onUp);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    if (!drag.moved) {
      drag.moved = true; sfx.pick(); haptic(6);
      drag.ids.forEach((id, i) => { cardEls[id].classList.add('dragging'); cardEls[id].style.zIndex = 900 + i; });
    }
    drag.dx = dx; drag.dy = dy;
    drag.ids.forEach(id => { const p = P[id]; cardEls[id].style.transform = `translate(${p.x + dx}px, ${p.y + dy}px) rotate(${Math.max(-4, Math.min(4, dx / 40))}deg)`; cardEls[id].dataset.t = ''; });
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const el = e.currentTarget;
    el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp);
    const d = drag; drag = null;
    d.ids.forEach(id => cardEls[id].classList.remove('dragging'));
    if (!d.moved) return tapMove(d.k, d.idx);
    // find the valid pile the dragged card overlaps most
    const p0 = P[d.ids[0]];
    const cx = p0.x + d.dx, cy = p0.y + d.dy;
    let best = null, bestA = 0;
    for (const k of [...FND, ...TAB]) {
      if (!canMove(d.k, d.idx, k)) continue;
      const t = top(k);
      const tx = t != null ? P[t].x : slotX(k), ty = t != null ? P[t].y : slotY(k);
      const ox = Math.max(0, Math.min(cx + L.w, tx + L.w) - Math.max(cx, tx));
      const oy = Math.max(0, Math.min(cy + L.ch, ty + L.ch) - Math.max(cy, ty));
      if (ox * oy > bestA) { bestA = ox * oy; best = k; }
    }
    if (best) move(d.k, d.idx, best);
    else { layout(); if (Math.hypot(d.dx, d.dy) > 30) sfx.nope(); }
  }
  const slotX = (k) => k.startsWith('f') ? L.col(3 + +k[1]) : L.col(+k[1]);
  const slotY = (k) => k.startsWith('f') ? L.topY : L.tabY;

  function tapMove(k, idx) {
    const id = S.piles[k][idx];
    // follow the hint's choice for this card when it has one
    if (lastHint && lastHint.card === id && lastHint.from === k && lastHint.idx === idx && canMove(k, idx, lastHint.to)) return move(k, idx, lastHint.to);
    const isTop = idx === S.piles[k].length - 1;
    if (isTop && !k.startsWith('f')) {
      const f = FND.find(fk => canMove(k, idx, fk));
      if (f) return move(k, idx, f);
    }
    // prefer building on a real card; only use an empty column if it actually helps
    const targets = TAB.filter(t => t !== k && canMove(k, idx, t));
    const filled = targets.find(t => S.piles[t].length);
    const empty = targets.find(t => !S.piles[t].length);
    const to = filled || (empty && !(k.startsWith('t') && idx === 0) ? empty : null);
    if (to) return move(k, idx, to);
    sfx.nope(); haptic(4); shake(id);
  }

  // ---------- go ----------
  let seen = false; // first callback fires on observe(); the deal handles that one
  const ro = new ResizeObserver(() => { if (!seen) { seen = true; return; } board.classList.add('no-anim'); measure(); layout(); requestAnimationFrame(() => board.classList.remove('no-anim')); });
  ro.observe(board);
  paintDraw(); paintStats(); strip.paint(M().rec);
  const fresh = !store.get('save.solitaire');
  requestAnimationFrame(() => {
    measure();
    if (fresh) { save(); dealAnimation(); }
    else { board.classList.add('no-anim'); layout(); requestAnimationFrame(() => board.classList.remove('no-anim')); if (S.started) { S.started = false; startClock(); } setTimeout(maybeFinish, 400); }
  });

  return () => { closed = true; clearInterval(tick); clearInterval(auto); ro.disconnect(); strip.dispose(); save(); };
}
