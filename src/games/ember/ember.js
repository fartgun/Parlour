// Ember: a small dragon puffs coloured orbs up at a ceiling of them. Join
// three of a colour to pop them, drop whatever they were holding up, and set
// free every forest animal caught in the bubbles. Rules live in rules.js.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { comboBanner, shatter } from '../mahjong/fx.js';
import { COLS, H, LIMIT, SX, SY, LEVELS, posOf, newBoard, trace, shoot, bestShot, isCritter, critterOf, crittersLeft } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 3 };
// take-backs are limited: with them free, no shot is ever at risk
const UNDOS = { easy: null, medium: 5, hard: 2 };
const TALL = SY + 2.15; // board height in orb widths, dragon included
const MAX = 1.36;       // steepest aim either side of straight up
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// each colour has its own mark, so they can be told apart without the colour
const MARKS = [
  '<path d="M50 24c4 12 18 17 18 33a18 18 0 0 1-36 0c0-8 5-11 7-18 5 3 6 6 7 10 4-7 5-15 4-25z"/>',
  '<path d="M50 25c8 13 17 21 17 32a17 17 0 0 1-34 0c0-11 9-19 17-32z"/>',
  '<circle cx="50" cy="50" r="11"/><path d="M50 26v8M50 66v8M26 50h8M66 50h8M33 33l6 6M61 61l6 6M67 33l-6 6M39 61l-6 6" fill="none" stroke-width="6" stroke-linecap="round"/>',
  '<path d="M57 26a25 25 0 1 0 15 36A21 21 0 0 1 57 26z"/>',
  '<path d="M29 71c-3-28 12-43 43-43 1 30-14 45-37 38zM30 72l22-24" stroke-width="4"/>',
];
const orbSVG = (v) => isCritter(v)
  ? `<svg class="em-bubble" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><path d="M20 40a32 32 0 0 1 16-17"/></svg>${animalSVG(critterOf(v), 'em-animal')}`
  : `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="em-skin" cx="50" cy="50" r="46"/><g class="em-mark">${MARKS[v]}</g><path class="em-shine" d="M20 40a32 32 0 0 1 16-17"/></svg>`;

const usable = (g) => Array.isArray(g.grid) && g.cur != null;
const fresh = (level) => ({ level, ...newBoard(level), shots: 0, run: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 });

const orb = (v) => isCritter(v) ? `<div class="em-orb is-critter"><div class="em-in">${orbSVG(v)}</div></div>` : `<div class="em-orb em-c${v}"><div class="em-in">${orbSVG(v)}</div></div>`;
const INTRO = [
  { art: `<div class="em-mini">${animalSVG('dragon')}<b></b><b></b><b></b>${orb(1)}</div>`, text: 'Drag to aim, then let go. Tap the waiting orb to swap.' },
  { art: `<div class="em-mini">${orb(0)}${orb(0)}${orb(0)}</div>`, text: 'Join three of a colour and they pop. Whatever they held up falls.' },
  { art: `<div class="em-mini">${orb(10)}${orb(11)}${orb(14)}</div>`, text: 'Free every animal before the orbs reach the dashed line.' },
];

export function mount(root, { exit }) {
  let G = loadGame('ember', usable, fresh);
  let d = 32, busy = false, aim = null, keyAng = 0;
  const els = new Map(); // cell -> element

  const ceiling = h('div', { class: 'em-ceiling' });
  const line = h('div', { class: 'em-line' });
  const guide = h('div', { class: 'em-guide' });
  const orbs = h('div', { class: 'em-orbs' });
  const fx = h('div', { class: 'em-fx' });
  const dragon = h('div', { class: 'em-dragon', html: animalSVG('dragon') });
  const cur = h('div', { class: 'em-orb em-cur' });
  const next = h('button', { class: 'em-next', 'aria-label': 'Swap with the next orb' }, h('div', { class: 'em-orb' }), h('span', { class: 'mono' }, 'swap'));
  const pips = h('div', { class: 'em-pips', 'aria-label': 'Misses left before the ceiling drops' });
  const board = h('div', { class: 'em-board', 'aria-label': 'Aim and let go to puff an orb. Arrow keys aim, space puffs, S swaps.' },
    line, ceiling, guide, orbs, dragon, cur, pips, next, fx);
  const field = h('div', { class: 'em-field' }, board);
  const combo = comboBanner(field);

  const sh = gameShell(root, {
    id: 'ember', title: 'Ember', noun: 'board', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, undos: UNDOS, intro: INTRO,
    snap: () => ({ grid: G.grid, cur: G.cur, next: G.next, drop: G.drop, misses: G.misses, shots: G.shots, run: G.run }),
    restore: (s) => { Object.assign(G, s); combo.hide(); draw(); },
    busy: () => busy,
    stats: () => [['time', fmtTime(G.time)], ['shots', G.shots], ['animals', `${LEVELS[G.level].critters - crittersLeft(G.grid)}/${LEVELS[G.level].critters}`]],
    onNew: () => { busy = false; keyAng = 0; combo.hide(); fx.replaceChildren(); board.classList.remove('is-lost'); draw(); entrance(); },
    onHint: hint,
  });

  // ---------- drawing ----------
  const put = (el, x, y) => { el.style.transform = `translate(${(x - .5) * d}px, ${(y - .5) * d}px)`; };
  function orbEl(v, x, y) {
    const el = h('div', { class: 'em-orb' + (isCritter(v) ? ' is-critter' : ` em-c${v}`) }, h('div', { class: 'em-in', html: orbSVG(v) }));
    put(el, x, y);
    return el;
  }
  function fit() {
    const W = field.clientWidth - 8, HH = field.clientHeight - 6;
    d = Math.floor(Math.min(W / COLS, HH / TALL, 52));
    board.style.setProperty('--d', d + 'px');
    board.style.height = Math.ceil(TALL * d) + 'px';
    draw();
  }
  function draw() {
    orbs.replaceChildren(); els.clear();
    G.grid.forEach((v, i) => {
      if (v < 0) return;
      const el = orbEl(v, ...posOf(i, G.drop));
      els.set(i, el); orbs.append(el);
    });
    ceiling.style.height = 200 + G.drop * H * d + 'px';
    line.style.top = (LIMIT * H + .1) * d + 'px';
    dragon.style.transform = `translate(${(SX - 1) * d}px, ${(SY + .2) * d}px)`;
    paintShooter();
  }
  function paintShooter() {
    cur.className = `em-orb em-cur em-c${G.cur}`;
    cur.innerHTML = `<div class="em-in">${orbSVG(G.cur)}</div>`;
    put(cur, SX, SY);
    const n = next.firstChild;
    n.className = `em-orb em-c${G.next}`; n.innerHTML = `<div class="em-in">${orbSVG(G.next)}</div>`;
    const left = LEVELS[G.level].misses - G.misses;
    pips.replaceChildren(h('span', { class: 'mono' }, 'ceiling'), h('div', {}, Array.from({ length: LEVELS[G.level].misses }, (_, k) => h('i', { class: k < left ? 'is-on' : '' }))));
    // the last wasted puff before a drop: the orbs tremble as a warning
    pips.classList.toggle('is-low', left <= 1);
    board.classList.toggle('is-tense', left <= 1 && G.state === 'playing');
    // the board shivers when an orb is a row or so from the line
    const low = G.grid.reduce((m, v, i) => v >= 0 ? Math.max(m, Math.floor(i / COLS)) : m, 0) + G.drop;
    board.classList.toggle('is-close', low >= LIMIT - 2);
  }
  // the orbs swing in from above, row by row
  function entrance() {
    if (calm.matches) return;
    els.forEach((el, i) => el.firstChild.animate([{ transform: `translateY(${-6 * d}px)`, opacity: 0 }, { transform: 'translateY(4px)', opacity: 1, offset: .75 }, { transform: 'none' }],
      { duration: 380, delay: (8 - Math.floor(i / COLS)) * 35 + (i % COLS) * 6, easing: 'ease-out', fill: 'backwards' }));
  }

  // ---------- aiming ----------
  function angleAt(e) {
    const b = board.getBoundingClientRect();
    const x = (e.clientX - b.left) / d - SX, y = (e.clientY - b.top) / d - SY;
    if (y > -.3) return null; // at or below the dragon's mouth: no shot
    return Math.max(-MAX, Math.min(MAX, Math.atan2(x, -y)));
  }
  function showGuide(ang) {
    guide.replaceChildren();
    dragon.firstChild.style.rotate = (ang || 0) * 14 + 'deg';
    if (ang == null) return;
    const t = trace(G.grid, G.drop, ang), far = LEVELS[G.level].guide;
    // a row of dots along the path; harder levels show less of it
    let walked = 0, nextDot = .9;
    for (let k = 1; k < t.pts.length; k++) {
      const [ax, ay] = t.pts[k - 1], [bx, by] = t.pts[k], len = Math.hypot(bx - ax, by - ay);
      for (; nextDot < walked + len && nextDot < far; nextDot += .52) {
        const f = (nextDot - walked) / len, dot = h('i');
        dot.style.transform = `translate(${(ax + (bx - ax) * f) * d}px, ${(ay + (by - ay) * f) * d}px)`;
        guide.append(dot);
      }
      walked += len;
    }
    if (walked < far) { const g = h('div', { class: `em-land em-c${G.cur}` }); put(g, ...posOf(t.cell, G.drop)); guide.append(g); }
  }
  board.addEventListener('pointerdown', (e) => {
    if (!sh.live() || e.target.closest('.em-next')) return;
    e.preventDefault();
    try { board.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    aim = { id: e.pointerId, ang: angleAt(e) }; showGuide(aim.ang);
  });
  board.addEventListener('pointermove', (e) => {
    if (!sh.live() || (aim && aim.id !== e.pointerId)) return;
    if (!aim && e.pointerType !== 'mouse') return;
    const a = angleAt(e);
    if (aim) aim.ang = a;
    if (!busy) showGuide(a);
  });
  board.addEventListener('pointerleave', () => { if (!aim) showGuide(null); });
  board.addEventListener('pointercancel', () => { aim = null; showGuide(null); });
  board.addEventListener('pointerup', (e) => {
    if (!aim || aim.id !== e.pointerId) return;
    const a = angleAt(e); aim = null; showGuide(null);
    if (a != null) { keyAng = a; fire(a); }
  });
  next.addEventListener('click', swap);
  function swap() {
    if (!sh.live() || busy) return;
    [G.cur, G.next] = [G.next, G.cur];
    sfx.flip(); paintShooter(); replay(cur, 'em-swap'); replay(next, 'em-swap'); sh.save();
  }
  function onKey(e) {
    if (!sh.live() || document.querySelector('.modal-wrap') || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      keyAng = Math.max(-MAX, Math.min(MAX, keyAng + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? .01 : .035)));
      if (!busy) showGuide(keyAng);
    } else if (e.key === ' ' || e.key === 'ArrowUp') { if (e.target.closest?.('button') && e.key === ' ') return; e.preventDefault(); fire(keyAng); }
    else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') { e.preventDefault(); swap(); }
  }
  document.addEventListener('keydown', onKey);

  // ---------- a shot ----------
  async function fire(ang) {
    if (!sh.live() || busy) return;
    busy = true; showGuide(null);
    sh.mark();
    const mine = G;
    const r = shoot(G, ang);
    G.shots++;
    G.run = r.popped.length ? G.run + 1 : 0;
    // finished games are filed at once, so leaving mid-flight loses nothing
    if (r.won) finish(true, r); else if (r.lost) finish(false, r); else sh.save();
    sfx.puff();
    replay(dragon, 'em-breathe');
    const old = r.dropped ? G.drop - 1 : G.drop;

    const ball = orbEl(r.colour, SX, SY); ball.classList.add('is-flying');
    fx.append(ball);
    paintShooter(); replay(cur, 'em-load');
    if (!calm.matches) {
      const legs = r.pts.slice(1).map((p, k) => Math.hypot(p[0] - r.pts[k][0], p[1] - r.pts[k][1]));
      const len = legs.reduce((a, b) => a + b, 0);
      let at = 0;
      const frames = r.pts.map((p, k) => { if (k) at += legs[k - 1]; return { transform: `translate(${(p[0] - .5) * d}px, ${(p[1] - .5) * d}px)`, offset: Math.min(1, at / len) }; });
      try { await ball.animate(frames, { duration: Math.max(110, len * 27), fill: 'forwards' }).finished; } catch { /* left the game */ }
    }
    if (sh.closed() || mine !== G) return;
    ball.remove();
    const landed = orbEl(r.colour, ...posOf(r.cell, old));
    els.set(r.cell, landed); orbs.append(landed);
    land(r);
    if (r.dropped) setTimeout(() => { if (!sh.closed() && mine === G) press(); }, 160);
    busy = false;
    sh.paint();
  }

  function land(r) {
    if (!r.popped.length) {
      sfx.clack(); replay(els.get(r.cell), 'em-bump');
      combo.hide();
      return;
    }
    r.popped.forEach((i, k) => {
      const el = els.get(i); els.delete(i);
      if (!el) return;
      el.style.zIndex = 3;
      setTimeout(() => { sfx.burst(k); el.classList.add('em-pop'); }, k * 38);
      setTimeout(() => el.remove(), k * 38 + 260);
    });
    const [x, y] = posOf(r.cell, G.drop - (r.dropped ? 1 : 0));
    const big = r.popped.length + r.fell.length;
    haptic(big >= 10 ? [20, 40, 30] : 14);
    if (big >= 6 || r.freed.length) shatter(fx, x * d, y * d, Math.min(12, big), d);
    if (G.run >= 2) combo.hit(G.run, { sound: sfx.run, buzz: false });
    const wait = Math.min(r.popped.length, 8) * 38 + 40;
    r.freed.forEach((i, k) => setTimeout(() => free(i, k), wait + k * 110));
    r.fell.forEach((i, k) => {
      if (isCritter(r.before[i])) setTimeout(() => free(i, k), wait + 60);
      else fall(i, wait + k * 14);
    });
    if (r.fell.length >= 3) setTimeout(() => sfx.cascade(r.fell.length), wait);
    if (r.fell.length >= 8) toast(`${r.fell.length} dropped`);
  }
  function fall(i, wait) {
    const el = els.get(i); els.delete(i);
    if (!el) return;
    if (calm.matches) { el.remove(); return; }
    const y = Math.floor(i / COLS) * H, drift = (Math.random() * 2 - 1) * 2 * d;
    el.style.zIndex = 4;
    el.firstChild.animate([{ transform: 'none' }, { transform: `translate(${drift * .3}px, ${-.25 * d}px)`, offset: .18, easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { transform: `translate(${drift}px, ${(TALL - y + 1) * d}px) rotate(${drift * 3}deg)` }], { duration: 620 + Math.random() * 160, delay: wait, fill: 'forwards' })
      .finished.then(() => el.remove(), () => el.remove());
  }
  // the bubble bursts and the animal hops off the top of the board
  function free(i, k) {
    const el = els.get(i); els.delete(i);
    if (!el || sh.closed()) return;
    sfx.freed(k); haptic(24);
    el.style.zIndex = 9; el.classList.add('is-free');
    if (calm.matches) { el.remove(); return; }
    const side = i % COLS < COLS / 2 ? -1 : 1;
    el.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.7) rotate(-8deg)', offset: .25 }, { transform: 'scale(1.6) rotate(8deg)', offset: .5 },
      { transform: `translate(${side * 5 * d}px, ${-3 * d}px) scale(1.2) rotate(${side * 30}deg)`, opacity: 0 }], { duration: 950, easing: 'ease-in-out', fill: 'forwards' })
      .finished.then(() => el.remove(), () => el.remove());
  }
  // too many misses: the ceiling comes down a row
  function press() {
    sfx.park(); haptic(18);
    ceiling.style.height = 200 + G.drop * H * d + 'px';
    els.forEach((el, i) => put(el, ...posOf(i, G.drop)));
    replay(board, 'em-thump');
    paintShooter();
  }

  function finish(won, r) {
    if (won) {
      const left = G.grid.map((v, i) => v >= 0 ? i : -1).filter(i => i >= 0);
      sh.win({ title: 'Everyone’s free.', stamp: 'Rescued', fewest: G.shots, countName: 'shots', delay: 1300 });
      // whatever is left comes down in a shower
      setTimeout(() => { if (!sh.closed()) { left.forEach((i, k) => fall(i, k * 16)); if (left.length) sfx.cascade(left.length); } }, 1000);
    } else {
      const n = crittersLeft(r.grid);
      sh.lose({ title: 'Over the line.', body: `The orbs came down too far, with ${n} animal${n === 1 ? '' : 's'} still in a bubble. Every pop keeps the ceiling up.`, delay: 1000 });
      setTimeout(() => board.classList.add('is-lost'), 700);
    }
  }

  function hint() {
    // try both orbs, and say so when the waiting one is the better shot
    const a = bestShot(G.grid, G.drop, G.cur), b = bestShot(G.grid, G.drop, G.next);
    const other = b.s > a.s + 1 && b.s > 0;
    if (other) { swap(); toast('Swapped for a better shot'); }
    keyAng = other ? b.a : a.a;
    showGuide(keyAng); guide.classList.add('is-hint');
    clearTimeout(hint.t); hint.t = setTimeout(() => guide.classList.remove('is-hint'), 2500);
  }

  const ro = new ResizeObserver(fit);
  ro.observe(field);
  fit(); sh.paint();
  if (G.state === 'ready') entrance();

  return () => { document.removeEventListener('keydown', onKey); clearTimeout(hint.t); ro.disconnect(); sh.dispose(); };
}
