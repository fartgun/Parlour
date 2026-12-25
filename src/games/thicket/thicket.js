// Thicket: swap neighbouring animals to line up three of a kind and clear the
// undergrowth they're standing in. Rules live in rules.js; it works out a
// whole swap at once, and this file plays it back step by step.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { noteFeat } from '../../core/achievements.js';
import { comboBanner, shatter } from '../mahjong/fx.js';
import { W, H, SIZE, KINDS, LEVELS, ROW, COL, BURST, WHEEL, beside, works, swap, newBoard, bestSwap } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 3 };
const UNDOS = { easy: null, medium: 5, hard: 2 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const SWAP = 170, CLEAR = 230, FALL = 300;

const LEAF = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M6 52Q8 22 34 22 28 46 6 52zM94 50Q92 78 66 80 70 56 94 50zM30 96Q18 76 34 60 46 80 30 96zM70 4Q82 22 68 38 56 20 70 4z"/><path class="tk-vein" d="M10 49 28 28M90 53 71 74M30 91 34 67M70 9 68 31"/></svg>';
// the ring behind a special animal shows what it will do
const RING = {
  [ROW]: '<circle cx="50" cy="50" r="40"/><path d="M16 36 2 50l14 14M84 36l14 14-14 14"/>',
  [COL]: '<circle cx="50" cy="50" r="40"/><path d="M36 16 50 2l14 14M36 84l14 14 14-14"/>',
  [BURST]: '<path d="M50 2l11 14 17-6 2 18 18 5-7 17 7 17-18 5-2 18-17-6-11 14-11-14-17 6-2-18-18-5 7-17-7-17 18-5 2-18 17 6z"/>',
};
const INK = ['tomato', 'mustard', 'moss', 'lilac', 'teal'];
const PINWHEEL = `<svg class="tk-wheel" viewBox="0 0 100 100" aria-hidden="true">${INK.map((c, k) => `<path d="M50 50Q42 14 66 8 84 22 50 50z" fill="var(--${c})" transform="rotate(${k * 72} 50 50)"/>`).join('')}<circle cx="50" cy="50" r="8"/></svg>`;

const usable = (g) => Array.isArray(g.cells) && g.cells.length === SIZE && Array.isArray(g.under);
const fresh = (level) => ({ ...newBoard(level, Math.floor(Math.random() * 2 ** 31)), used: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 });

const face = (k, s = 0) => `<i>${s ? `<svg class="tk-ring" viewBox="0 0 100 100">${RING[s]}</svg>` : ''}${animalSVG(k, 'tk-face')}</i>`;
const INTRO = [
  { art: `<div class="tk-mini">${face('fox')}${face('fox')}${face('fox')}</div>`, text: 'Swipe an animal to swap it with its neighbour. Line up three to send them off.' },
  { art: `<div class="tk-mini is-leafy"><i>${LEAF}</i><i>${LEAF}</i><i>${LEAF}</i></div>`, text: 'They clear the leaves they stand on. Clear them all before your swaps run out.' },
  { art: `<div class="tk-mini">${face('owl', ROW)}${face('frog', BURST)}<i>${PINWHEEL}</i></div>`, text: 'Lines of four or five leave a special animal that clears a lot at once.' },
];

export function mount(root, { exit }) {
  let G = loadGame('thicket', usable, fresh);
  let busy = false, picked = -1, drag = null, run = 0;
  const els = new Map(); // animal id -> element

  const ground = Array.from({ length: SIZE }, () => h('div', { class: 'tk-sq' }));
  const soil = h('div', { class: 'tk-ground' }, ground);
  const layer = h('div', { class: 'tk-animals' });
  const fx = h('div', { class: 'tk-fx' });
  const board = h('div', { class: 'tk-board', tabindex: 0, 'aria-label': 'Board. Swipe an animal, or tap two neighbours, to swap them. Arrow keys move, Enter picks one up.' }, soil, layer, fx);
  const count = h('div', { class: 'tk-count' }, h('b', {}), h('span', { class: 'mono' }, 'swaps left'));
  const meter = h('div', { class: 'tk-meter' }, h('div', { class: 'tk-bar' }, h('i')), h('span', { class: 'mono' }));
  const field = h('div', { class: 'tk-field' }, h('div', { class: 'tk-top' }, count, meter), h('div', { class: 'tk-frame' }, board));
  const combo = comboBanner(field.lastChild);

  const sh = gameShell(root, {
    id: 'thicket', title: 'Thicket', noun: 'board', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, undos: UNDOS, intro: INTRO, busy: () => busy,
    snap: () => ({ cells: G.cells, under: G.under, r: G.r, id: G.id, swaps: G.swaps, used: G.used }),
    restore: (s) => { Object.assign(G, s); pick(-1); sync(G.cells); paintGround(); },
    stats: () => [['time', fmtTime(G.time)], ['leaves', G.under.reduce((a, b) => a + b, 0)]],
    onHint: () => { const m = bestSwap(G); if (!m) return false; pick(-1); m.forEach(i => replay(els.get(G.cells[i].id), 'is-hint')); },
    onNew: () => { busy = false; run = 0; pick(-1); combo.hide(); fx.replaceChildren(); board.classList.remove('is-lost'); sync(G.cells); paintGround(); entrance(); },
    onPaint: () => {
      count.firstChild.textContent = G.swaps; count.classList.toggle('is-low', G.swaps <= 5 && sh?.live());
    },
  });

  // ---------- drawing ----------
  function animal(c) {
    const el = h('div', { class: `tk-animal${c.s ? ' is-special is-s' + c.s : ''}`, html:
      (RING[c.s] ? `<svg class="tk-ring" viewBox="0 0 100 100" aria-hidden="true">${RING[c.s]}</svg>` : '') + (c.k < 0 ? PINWHEEL : animalSVG(KINDS[c.k], 'tk-face')) });
    el.dataset.s = c.s; el.dataset.k = c.k;
    return el;
  }
  const put = (el, i) => { el.style.setProperty('--x', i % W); el.style.setProperty('--y', Math.floor(i / W)); };
  // make the animals on screen match a board; `from` gives the row new ones start in
  function sync(cells, from = null) {
    const keep = new Set();
    cells.forEach((c, i) => {
      if (!c) return;
      keep.add(c.id);
      let el = els.get(c.id);
      if (el && (+el.dataset.s !== c.s || +el.dataset.k !== c.k)) { el.remove(); el = null; }
      if (!el) {
        el = animal(c); els.set(c.id, el);
        if (from && from[c.id] != null) { el.style.setProperty('--x', i % W); el.style.setProperty('--y', from[c.id]); layer.append(el); void el.offsetWidth; }
        else { layer.append(el); if (from) el.classList.add('is-born'); }
      }
      put(el, i);
    });
    els.forEach((el, id) => { if (!keep.has(id)) { el.remove(); els.delete(id); } });
  }
  function paintGround(under = G.under) {
    ground.forEach((el, i) => {
      const u = under[i], was = +(el.dataset.u ?? -1);
      if (u === was) return;
      el.dataset.u = u;
      el.innerHTML = u ? LEAF : '';
      if (was > u) replay(el, 'is-rustle');
    });
    const L = LEVELS[G.level], all = G.under0 ??= under.reduce((a, b) => a + b, 0), left = under.reduce((a, b) => a + b, 0);
    meter.querySelector('i').style.width = 100 * (1 - left / all) + '%';
    meter.lastChild.textContent = left ? `${left} leaves to clear` : `${L.label} thicket cleared`;
  }
  function entrance() {
    if (calm.matches) return;
    G.cells.forEach((c, i) => { els.get(c.id).animate([{ translate: `0 ${-100 * (Math.floor(i / W) + 2)}%`, opacity: 0 }, { opacity: 1, offset: .4 }, { translate: '0 6%', offset: .8 }, { translate: '0 0' }],
      { duration: 420, delay: (H - 1 - Math.floor(i / W)) * 45 + (i % W) * 14, easing: 'ease-out', fill: 'backwards' }); });
  }
  function fit() {
    const w = field.clientWidth - 36, hh = field.clientHeight - field.firstChild.offsetHeight - 58;
    board.style.setProperty('--s', Math.floor(Math.min(w / W, hh / H, 68)) + 'px');
  }

  // on Easy, a good swap stirs now and then while you think it over
  let still = 0;
  const nudger = setInterval(() => {
    if (G.level !== 'easy' || !sh.live() || busy || picked >= 0 || drag || document.hidden || document.querySelector('.modal-wrap')) { still = 0; return; }
    if (++still % 12) return;
    bestSwap(G)?.forEach(i => replay(els.get(G.cells[i].id), 'is-nudge'));
  }, 1000);

  // ---------- a swap ----------
  const wait = (ms) => new Promise(r => setTimeout(r, calm.matches ? 60 : ms));
  async function trySwap(a, b) {
    if (!sh.live() || busy || !beside(a, b)) return;
    pick(-1);
    const ea = els.get(G.cells[a].id), eb = els.get(G.cells[b].id);
    if (!works(G.cells, a, b)) {
      busy = true; ea.style.zIndex = 3;
      put(ea, b); put(eb, a); sfx.pick(); await wait(SWAP);
      put(ea, a); put(eb, b); sfx.nope(); await wait(SWAP);
      ea.style.zIndex = ''; busy = false; return;
    }
    busy = true;
    sh.mark(); G.used++;
    const mine = G, r = swap(G, a, b);
    const time = SWAP + r.steps.length * (CLEAR + FALL);
    if (r.steps.length) noteFeat('thicket.chain', r.steps.length);
    if (r.won) sh.win({ title: 'Clear at last.', stamp: 'Thicket cleared', fewest: G.used, countName: 'swaps', delay: time + 500, line: G.swaps ? `${G.swaps} swap${G.swaps === 1 ? '' : 's'} to spare.` : 'With the very last swap.' });
    else if (r.lost) {
      const n = G.under.reduce((x, y) => x + y, 0);
      sh.lose({ title: 'Out of swaps.', body: `${n} ${n === 1 ? 'leaf' : 'leaves'} left in the thicket. Lines of four and five leave special animals that clear a lot at once.`, delay: time + 300 });
    } else { sh.paint(); sh.save(); }

    ea.style.zIndex = 3; put(ea, b); put(eb, a); sfx.clack();
    await wait(SWAP); ea.style.zIndex = '';
    const ok = () => !sh.closed() && mine === G;
    for (let k = 0; k < r.steps.length; k++) {
      if (!ok()) return;
      show(r.steps[k], k);
      await wait(CLEAR); if (!ok()) return;
      sync(r.steps[k].mid, {});
      await wait(30); if (!ok()) return;
      sync(r.steps[k].end, r.steps[k].from);
      await wait(FALL);
    }
    if (!ok()) return;
    if (r.steps.length >= 3) toast(`${r.steps.length} in a chain`);
    if (r.stirred) { toast('No swaps left, so the animals moved about'); sfx.shuffle(); sync(G.cells); entrance(); await wait(500); if (!ok()) return; }
    if (r.lost) board.classList.add('is-lost');
    busy = false; run = 0; sh.paint();
  }
  // one step of a chain: the animals go, their specials fire, leaves rustle
  function show(step, k) {
    run = k + 1;
    const s = board.clientWidth / W, mid = (i) => [(i % W + .5) * s, (Math.floor(i / W) + .5) * s];
    const here = new Map(); els.forEach((el) => here.set(+el.style.getPropertyValue('--y') * W + +el.style.getPropertyValue('--x'), el));
    step.cleared.forEach(i => here.get(i)?.classList.add('is-going'));
    for (const f of step.fired) {
      const [x, y] = mid(f.i);
      if (f.s === ROW || f.s === COL) {
        const beam = h('div', { class: 'tk-beam' + (f.s === COL ? ' is-col' : '') });
        beam.style.cssText = f.s === ROW ? `top:${y}px;left:0;right:0` : `left:${x}px;top:0;bottom:0`;
        beam.addEventListener('animationend', () => beam.remove()); fx.append(beam);
      } else shatter(fx, x, y, f.s === WHEEL ? 20 : 9, s);
    }
    paintGround(step.under);
    const n = step.cleared.length;
    if (k) combo.hit(k + 1, { sound: sfx.run, buzz: false }); else sfx.run(0);
    if (step.fired.length) { sfx.peak(); haptic(step.fired.length > 1 ? [24, 40, 30] : 26); }
    else if (k || n > 3) haptic(16);
  }

  // ---------- picking and swiping ----------
  function pick(i) {
    if (picked >= 0) board.querySelectorAll('.is-picked').forEach(el => el.classList.remove('is-picked'));
    picked = i;
    if (i >= 0) els.get(G.cells[i].id)?.classList.add('is-picked');
  }
  const cellAt = (e) => {
    const b = board.getBoundingClientRect(), s = b.width / W;
    const x = Math.floor((e.clientX - b.left) / s), y = Math.floor((e.clientY - b.top) / s);
    return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
  };
  board.addEventListener('pointerdown', (e) => {
    still = 0;
    if (!sh.live() || busy) return;
    const i = cellAt(e); if (i < 0) return;
    drag = { id: e.pointerId, i, x: e.clientX, y: e.clientY };
    try { board.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  });
  board.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < Math.max(14, board.clientWidth / W * .35)) return;
    const a = drag.i; drag = null;
    const x = a % W, y = Math.floor(a / W), side = Math.abs(dx) > Math.abs(dy);
    const p = x + (side ? Math.sign(dx) : 0), q = y + (side ? 0 : Math.sign(dy));
    if (p >= 0 && q >= 0 && p < W && q < H) trySwap(a, q * W + p);
  });
  board.addEventListener('pointerup', (e) => { if (drag?.id === e.pointerId) { const i = drag.i; drag = null; choose(i); } });
  board.addEventListener('pointercancel', () => { drag = null; });
  function choose(i) {
    if (!sh.live() || busy) return;
    if (picked >= 0 && beside(picked, i)) return trySwap(picked, i);
    if (picked === i) { pick(-1); sfx.undo(); return; }
    pick(i); sfx.pick();
  }
  let cursor = -1;
  board.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (busy) return;
    if (cursor < 0) cursor = 3 * W + 3;
    else if (step) {
      const x = cursor % W + step[0], y = Math.floor(cursor / W) + step[1];
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const to = y * W + x, from = cursor; cursor = to;
      if (picked === from) trySwap(from, to);
    } else choose(cursor);
    ground.forEach((el, i) => el.classList.toggle('is-cursor', i === cursor));
  });
  board.addEventListener('blur', () => { cursor = -1; ground.forEach(el => el.classList.remove('is-cursor')); });

  const ro = new ResizeObserver(fit); ro.observe(field);
  fit(); sync(G.cells); paintGround(); sh.paint();
  if (G.state === 'ready') entrance();
  return () => { clearInterval(nudger); ro.disconnect(); combo.hide(); sh.dispose(); };
}
