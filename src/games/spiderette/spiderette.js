// Spiderette: Spider's little sister, one deck on seven columns. Rules live in
// rules.js; hints are Spider's own, so they only use what you can see.
import { h, modal, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, isScoped, fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { cardHTML, snap, placeCard } from '../solitaire/cards.js';
import { bestLine, keyOf, isDead } from '../spider/hint.js';
import { LEVELS, COLS, suit, facesFor, opening, pickSeed, runOK, canDrop, complete, move, deal, won, forHint } from './rules.js';

const HINTS = { easy: null, medium: 8, hard: 4 };
const MIN_UP = .36; // smallest gap between face-up cards, as a share of their height
const clone = (o) => JSON.parse(JSON.stringify(o));

const usable = (g) => g.piles && Array.isArray(g.piles.t6) && Array.isArray(g.up) && LEVELS[g.level];
function fresh(level) {
  const key = 'spiderette.dealt.' + level, daily = isScoped(), late = daily ? [] : store.get(key) || [];
  const seed = pickSeed(level, late);
  if (!daily) store.set(key, [...late, seed].slice(-200));
  return { level, seed, ...opening(seed), moves: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 };
}

const mini = (...ks) => `<div class="intro-row se-mini">${ks.map(k => `<div class="card up">${cardHTML(k)}</div>`).join('')}</div>`;
const INTRO = [
  { art: mini(8, 7, 6), text: 'Build down in any suit. A run in one suit moves together.' },
  { art: mini(12, 11, 10), text: 'King down to ace in one suit goes home by itself. Four sets clear the table.' },
  { art: '<div class="intro-row se-mini"><div class="card"><div class="card-inner"><div class="face back"></div></div></div></div>', text: 'Out of moves? Tap the stock for a new card on every column.' },
];

export function mount(root, { exit }) {
  let G = loadGame('spiderette', usable, fresh);
  let L = {}, P = {}, drag = null, plan = [], lastHint = null, told = false, timers = [], seen = new Set();
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const cards = [], slots = {};

  const board = h('div', { class: 'sol-board' });
  const slot = (k, cls) => { slots[k] = h('div', { class: 'sol-slot ' + cls }); board.append(slots[k]); };
  COLS.forEach(k => slot(k, ''));
  slot('done', 'spider-done-slot'); slot('s', 'sol-slot--stock');
  slots.s.addEventListener('pointerdown', (e) => { e.preventDefault(); dealOut(); });

  const sh = gameShell(root, {
    id: 'spiderette', title: 'Spiderette', noun: 'deal', levels: LEVELS, exit, field: board,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO, busy: () => !!drag,
    snap: () => clone({ piles: G.piles, up: G.up, moves: G.moves }),
    restore: (s) => { Object.assign(G, s); plan = []; lastHint = null; told = false; layout(); },
    stats: () => [['time', fmtTime(G.time)], ['moves', G.moves], ['sets', `${G.piles.done.length / 13}/4`]],
    onNew: () => { timers.forEach(clearTimeout); timers = []; drag = null; plan = []; lastHint = null; told = false; seen = new Set(); buildCards(); dealAnimation(); },
  });

  const face = (k) => facesFor(G.level)[k], top = (key) => G.piles[key].at(-1);
  const whereIs = (k) => { for (const key in G.piles) { const i = G.piles[key].indexOf(k); if (i >= 0) return [key, i]; } };
  function buildCards() {
    cards.forEach(el => el.remove()); cards.length = 0;
    for (let k = 0; k < 52; k++) {
      const el = h('div', { class: 'card', 'data-id': k, html: cardHTML(face(k)) });
      el.addEventListener('pointerdown', (e) => onDown(e, k));
      board.append(el); cards.push(el);
    }
  }

  // ---------- playing ----------
  const sameMove = (m, from, idx, to) => m && m.from === from && m.idx === idx && m.to === to;
  function go(from, idx, to) {
    // still on the hint's line? then the next hint carries on from here,
    // unless this turns a card over: that's worth thinking again
    const reveals = idx > 0 && !G.up[G.piles[from][idx - 1]];
    if (!reveals && sameMove(plan[0], from, idx, to)) plan.shift(); else plan = [];
    seen.add(keyOf(forHint(G))); lastHint = null;
    sh.mark(); G.moves++;
    sfx.place(); haptic(6);
    if (move(G, from, idx, to)) later(() => sfx.flip(), 90);
    settle([to]);
  }
  function dealOut() {
    if (!sh.live()) return;
    if (!G.piles.s.length) { sfx.nope(); toast('No cards left to deal'); return; }
    plan = []; lastHint = null; seen = new Set();
    sh.mark(); G.moves++;
    const got = deal(G);
    got.forEach((c, i) => { cards[c].style.transitionDelay = i * 45 + 'ms'; later(() => sfx.deal(), i * 45); later(() => { cards[c].style.transitionDelay = ''; }, i * 45 + 320); });
    haptic(10);
    layout(); sh.paint(); sh.save();
    // a set finished by the deal goes home once the cards have landed
    if (COLS.some(k => complete({ ...G, piles: clone(G.piles), up: G.up.slice() }, k))) settle(COLS, got.length * 45 + 300); else checkStuck();
  }
  function settle(keys, wait = 0) {
    const sets = keys.map(k => complete(G, k)).filter(Boolean);
    const show = () => {
      sets.forEach((set) => set.forEach((k, i) => { cards[k].style.transitionDelay = i * 45 + 'ms'; later(() => sfx.score(Math.floor(i / 1.3)), i * 45); later(() => { cards[k].style.transitionDelay = ''; }, i * 45 + 320); }));
      if (sets.length) haptic(30);
      layout();
    };
    if (wait) later(show, wait); else show();
    if (won(G)) { sh.win({ title: 'Neatly spun.', fewest: G.moves, countName: 'moves', delay: wait + 900 }); return; }
    sh.paint(); sh.save(); checkStuck();
  }
  // say so once when nothing on the table can go anywhere useful any more
  let stuckTimer = null;
  function checkStuck() {
    clearTimeout(stuckTimer);
    if (G.piles.s.length || told || !sh.live()) return;
    stuckTimer = setTimeout(() => {
      if (sh.closed() || !sh.live() || G.piles.s.length || drag || !isDead(forHint(G))) return;
      told = true; sfx.nope(); haptic(20);
      modal({ owner: root, title: 'Stuck fast.', body: 'No move from here can turn a card or finish a set. This deal can be won, so it’s worth going back a few moves.', buttons: [
        { label: 'Undo a move', kind: 'btn--teal', onClick: () => sh.play.btns.undo.click() }, { label: 'New deal', deal: true, onClick: () => sh.newGame() }, { label: 'Look around', dismiss: true }] });
    }, 700);
  }

  function hint() {
    if (!plan.length) plan = bestLine(forHint(G), seen);
    const m = plan[0];
    if (!m) {
      if (!G.piles.s.length) { sfx.nope(); toast('No useful moves left. Try undo.'); return false; }
      replay(slots.s, 'flash'); replay(cards[top('s')], 'hint'); toast('Deal from the stock');
      return;
    }
    lastHint = { ...m, card: G.piles[m.from][m.idx] };
    G.piles[m.from].slice(m.idx).forEach(k => replay(cards[k], 'hint'));
    const t = top(m.to);
    later(() => (t != null ? replay(cards[t], 'hint') : replay(slots[m.to], 'flash')), 250);
  }

  // ---------- layout ----------
  function measure() {
    const W = board.clientWidth, H = board.clientHeight, pad = Math.max(7, W * .02), gap = Math.max(4, W * .012);
    // shrink the cards when the tallest column wouldn't fit with readable ranks
    const rows = Math.max(...COLS.map(k => { const p = G.piles[k], d = p.filter(c => !G.up[c]).length; return .06 * d + MIN_UP * Math.max(0, p.length - d - 1); }));
    const w = Math.floor(Math.min((W - pad * 2 - gap * 6) / 7, 112, H / 4.6, (H - pad * 2 - gap * 2.5) / (1.42 * (2 + rows)))), ch = Math.round(w * 1.42);
    // cards made small by a tall column still spread over the table
    const g = Math.min((W - pad * 2 - w * 7) / 6, w * .35), left = (W - (w * 7 + g * 6)) / 2;
    L = { W, H, w, ch, pad, col: (i) => left + i * (w + g), topY: pad, tabY: pad + ch + gap * 2.5 };
    board.style.setProperty('--cw', w + 'px'); board.style.setProperty('--ch', ch + 'px');
  }
  function layout() {
    measure();
    const { w, ch, col, topY, tabY, H, pad } = L;
    P = {};
    // the stock is a little fan with one back for each deal left
    G.piles.s.forEach((k, i) => { P[k] = { x: col(6) - Math.floor(i / 7) * w * .2, y: topY, z: i, layer: 300 }; });
    G.piles.done.forEach((k, i) => { P[k] = { x: col(0) + Math.floor(i / 13) * w * .42, y: topY, z: i, layer: 5 }; });
    COLS.forEach((key, c) => {
      const p = G.piles[key], downs = p.filter(k => !G.up[k]).length, ups = p.length - downs, avail = H - tabY - pad - ch;
      let dOff = ch * .13, uOff = ch * .42;
      if (downs * dOff + Math.max(0, ups - 1) * uOff > avail) {
        dOff = Math.max(ch * .06, Math.min(dOff, (avail - Math.max(0, ups - 1) * ch * .36) / Math.max(1, downs)));
        if (ups > 1) uOff = Math.max(ch * MIN_UP, (avail - downs * dOff) / (ups - 1));
      }
      let y = tabY, free = p.length - 1;
      while (free > 0 && runOK(G, key, free - 1)) free--;
      p.forEach((k, i) => { P[k] = { x: col(c), y, z: i, layer: 20, dim: G.up[k] && i < free }; y += G.up[k] ? uOff : dOff; });
    });
    cards.forEach((el, k) => {
      const p = P[k];
      placeCard(el, p.x, p.y, p.layer + p.z);
      el.classList.toggle('locked', !!p.dim); el.classList.toggle('up', G.up[k]);
    });
    COLS.forEach((k, i) => { slots[k].style.transform = `translate(${snap(col(i))}px, ${snap(tabY)}px)`; });
    slots.s.style.transform = `translate(${snap(col(6))}px, ${snap(topY)}px)`;
    slots.done.style.transform = `translate(${snap(col(0))}px, ${snap(topY)}px)`;
    slots.s.classList.toggle('is-empty', !G.piles.s.length);
  }
  function still() { board.classList.add('no-anim'); layout(); requestAnimationFrame(() => board.classList.remove('no-anim')); }
  function dealAnimation() {
    board.classList.add('no-anim'); measure();
    cards.forEach(el => { el.style.transform = `translate(${L.col(6)}px, ${L.topY}px)`; el.dataset.t = ''; el.classList.remove('up'); });
    void board.offsetWidth; board.classList.remove('no-anim');
    const order = [];
    for (let r = 0; r < 7; r++) COLS.forEach(key => { const c = G.piles[key][r]; if (c != null) order.push(c); });
    order.forEach((k, i) => { cards[k].style.transitionDelay = i * 26 + 'ms'; if (i % 3 === 0) later(() => sfx.deal(), i * 26); });
    layout();
    later(() => cards.forEach(el => { el.style.transitionDelay = ''; }), order.length * 26 + 400);
  }

  // ---------- fingers ----------
  function onDown(e, k) {
    if (e.button > 0 || !sh.live() || drag) return;
    const [key, idx] = whereIs(k);
    e.preventDefault();
    if (key === 's') { dealOut(); return; }
    if (key === 'done') return;
    if (!runOK(G, key, idx)) { if (G.up[k]) { sfx.nope(); replay(cards[k], 'shake'); } return; }
    const el = cards[k];
    drag = { key, idx, ids: G.piles[key].slice(idx), sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, moved: false, pid: e.pointerId, el };
    el.setPointerCapture(e.pointerId);
    el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    if (!drag.moved) { drag.moved = true; sfx.pick(); haptic(6); drag.ids.forEach((k, i) => { cards[k].classList.add('dragging'); cards[k].style.zIndex = 900 + i; }); }
    drag.dx = dx; drag.dy = dy;
    drag.ids.forEach(k => { const p = P[k]; cards[k].style.transform = `translate(${p.x + dx}px, ${p.y + dy}px) rotate(${Math.max(-4, Math.min(4, dx / 40))}deg)`; cards[k].dataset.t = ''; });
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag, el = d.el; drag = null;
    el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp);
    d.ids.forEach(k => cards[k].classList.remove('dragging'));
    if (!d.moved) return tap(d.key, d.idx);
    // dropped on whichever column it covers most
    const p0 = P[d.ids[0]], cx = p0.x + d.dx, cy = p0.y + d.dy;
    let best = null, most = 0;
    COLS.forEach((to, i) => {
      if (to === d.key || !canDrop(G, d.ids[0], to)) return;
      const t = top(to), ox = L.w - Math.abs(cx - L.col(i)), oy = L.ch - Math.abs(cy - (t != null ? P[t].y : L.tabY));
      if (ox > 0 && oy > 0 && ox * oy > most) { most = ox * oy; best = to; }
    });
    if (best && e.type !== 'pointercancel') go(d.key, d.idx, best);
    else { layout(); if (Math.hypot(d.dx, d.dy) > 30) sfx.nope(); }
  }
  // A tapped run goes to the hint's place if it was just shown, or else onto
  // its own suit, then another suit, then an empty column.
  function tap(key, idx) {
    const k = G.piles[key][idx];
    if (lastHint && lastHint.card === k && lastHint.from === key && canDrop(G, k, lastHint.to)) return go(key, idx, lastHint.to);
    const far = (to) => Math.abs(COLS.indexOf(to) - COLS.indexOf(key));
    const can = COLS.filter(to => to !== key && canDrop(G, k, to)).sort((a, b) => far(a) - far(b));
    const own = (to) => { let i = G.piles[to].length - 1; while (i > 0 && runOK(G, to, i - 1)) i--; return G.piles[to].length - i; };
    const to = can.filter(t => top(t) != null && suit(face(top(t))) === suit(face(k))).sort((a, b) => own(b) - own(a))[0]
      || can.find(t => top(t) != null) || (idx > 0 ? can[0] : null);
    if (to) return go(key, idx, to);
    sfx.nope(); haptic(4); replay(cards[k], 'shake');
  }

  let first = true;
  const ro = new ResizeObserver(() => { if (first) { first = false; return; } if (!drag) still(); });
  buildCards(); sh.paint(); ro.observe(board);
  requestAnimationFrame(() => { if (sh.closed()) return; if (G.state === 'ready' && !G.moves) dealAnimation(); else still(); });
  return () => { timers.forEach(clearTimeout); clearTimeout(stuckTimer); ro.disconnect(); sh.dispose(); };
}
