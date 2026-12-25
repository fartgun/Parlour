// Clutch: a dragon drops her eggs into a nest. Two matching eggs that touch
// become one bigger egg, and the biggest of all hatches. The nest's physics
// lives in rules.js; this file draws it and lets you aim.
import { h, toast, hintsLeft } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { noteFeat } from '../../core/achievements.js';
import { comboBanner, shatter } from '../mahjong/fx.js';
import { WIDE, FLOOR, RIM, HOLD, LEVELS, radius, eggAt, newNest, clampX, dropEgg, step, shake, bestDrop, landing, pack, unpack } from './rules.js';

const HINTS = { easy: null, medium: 6, hard: 4 };
const UNDOS = { easy: null, medium: 5, hard: 2 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const PAUSE = 26;     // steps before the dragon lets the next egg go
const CHAIN = 75;     // steps within which one egg's joins count as a chain

// every egg has its own ink and its own print, so size isn't the only clue
const INKS = ['sky', 'mustard', 'tomato', 'moss', 'lilac', 'teal', 'rose', 'brown', 'mustard', 'teal'];
const PRINTS = [
  '<circle cx="34" cy="30" r="6"/><circle cx="62" cy="22" r="5"/><circle cx="72" cy="50" r="6"/><circle cx="28" cy="62" r="5"/><circle cx="54" cy="78" r="6"/>',
  '<path class="is-line" d="M9 38Q30 50 50 38T91 38M6 64Q28 76 50 64T94 64"/>',
  '<path class="is-line" d="M14 32l12 11 12-11 12 11 12-11 12 11 12-11"/><circle cx="30" cy="84" r="4"/><circle cx="50" cy="89" r="4"/><circle cx="70" cy="84" r="4"/>',
  '<circle cx="28" cy="30" r="10"/><circle cx="70" cy="24" r="7"/><circle cx="82" cy="66" r="8"/><circle cx="20" cy="70" r="6"/><circle cx="52" cy="87" r="7"/>',
  '<path d="M50 8l4 9 10 1-8 6 3 10-9-5-9 5 3-10-8-6 10-1zM20 60l3 7 7 1-5 4 2 8-7-4-6 4 2-8-6-4 7-1zM80 60l3 7 7 1-6 4 2 8-6-4-7 4 2-8-5-4 7-1z"/>',
  '<path class="is-line" d="M18 28a11 11 0 0 0 21 0 11 11 0 0 0 22 0 11 11 0 0 0 21 0M10 76a11 11 0 0 0 20 4 11 11 0 0 0 20 6 11 11 0 0 0 20-6 11 11 0 0 0 20-4"/>',
  '<path d="M50 32C36 23 32 17 35 11c3-5 11-5 15 2 4-7 12-7 15-2 3 6-1 12-15 21zM22 84c-9-6-12-10-10-14 2-3 7-3 10 1 3-4 8-4 10-1 2 4-1 8-10 14zM78 84c-9-6-12-10-10-14 2-3 7-3 10 1 3-4 8-4 10-1 2 4-1 8-10 14z"/>',
  '<path class="is-line" d="M31 22c8-9 23-4 21 6-2 7-13 6-12-1M72 16c9 2 11 14 3 17M14 68c2 11 15 14 19 5 2-7-8-9-10-3M88 66c-1 12-14 16-19 8-2-7 7-10 10-4"/>',
  '<path d="M58 7a17 17 0 1 0 10 25A15 15 0 0 1 58 7zM18 66l3 6 6 1-4 4 1 7-6-4-5 4 1-7-5-4 7-1zM80 70l3 6 6 1-4 4 1 7-6-4-5 4 1-7-5-4 7-1z"/>',
];
const SHELL = 'M50 2C75 2 98 27 98 54 98 82 77 98.5 50 98.5S2 82 2 54C2 27 25 2 50 2z';
// asleep until it's nearly grown; the last two peep out through the cracks
function face(k, goal) {
  if (k >= goal - 1) return '<path class="cl-crack" d="M8 47l12 9 10-11 12 10 9-10 11 10 10-10 9 11 11-10M50 45l-6-14 9-8M30 45l-9-11"/><g class="cl-eyes"><circle cx="36" cy="64" r="8"/><circle cx="64" cy="64" r="8"/></g><g class="cl-glint"><circle cx="39" cy="61" r="2.8"/><circle cx="67" cy="61" r="2.8"/></g><path class="cl-smile" d="M44 76q6 6 12 0"/>';
  if (k >= goal - 2) return '<path class="cl-crack" d="M62 8l-7 12 9 8-6 10M55 20l-9 4"/><path class="cl-smile" d="M28 58q7 8 14 0M58 58q7 8 14 0M45 69q5 4 10 0"/>';
  if (k >= 2) return '<path class="cl-smile" d="M28 57q7 7 14 0M58 57q7 7 14 0M45 67q5 4 10 0"/>';
  return '';
}
const eggSVG = (k, goal) => k >= goal
  ? `<svg viewBox="0 0 100 100" aria-hidden="true"><path class="cl-cup" d="M3 52l12 10 11-11 12 11 12-11 12 11 12-11 11 11 12-10C99 82 77 98 50 98S1 82 3 52z"/></svg><div class="cl-hatch">${animalSVG('dragon')}</div>`
  : `<svg viewBox="0 0 100 100" aria-hidden="true"><path class="cl-shell" d="${SHELL}"/><g class="cl-print">${PRINTS[k]}</g>${face(k, goal)}<path class="cl-shine" d="M15 43c3-11 9-19 17-25"/></svg>`;

const mini = (...ks) => `<div class="cl-minis">${ks.map(([k, d]) => `<div class="cl-egg cl-k${k}${k > 8 ? ' is-hatched' : ''}" style="--c:var(--${INKS[k]});--d:${d}"><div class="cl-in">${eggSVG(k, 9)}</div></div>`).join('')}</div>`;
const INTRO = [
  { art: mini([3, 32]), text: 'Drag to aim, then let go to drop an egg.' },
  { art: mini([2, 23], [2, 23], [3, 29]), text: 'Two matching eggs that touch become one bigger egg.' },
  { art: mini([9, 50]), text: 'Keep growing them until the last one hatches. Don’t leave an egg over the rim.' },
];

// the nest writes itself into the save as a short string
const nestOf = (S) => Object.defineProperty(S, 'toJSON', { value: () => pack(S), enumerable: false });
const usable = (g) => typeof g.nest === 'string' && g.n != null;
const fresh = (level) => ({ level, seed: Math.floor(Math.random() * 2 ** 31), nest: nestOf(newNest()), n: 0, shakes: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 });

export function mount(root, { exit }) {
  let G = loadGame('clutch', usable, fresh);
  if (typeof G.nest === 'string') G.nest = nestOf(unpack(G.nest));
  let u = 3, x = 50, pause = 0, chain = 0, since = 999, held = false, raf = 0, before = 0, owed = 0, knocked = 0;
  const els = new Map(); // egg id -> element
  const goal = () => LEVELS[G.level].goal, now = () => eggAt(G.level, G.seed, G.n), next = () => eggAt(G.level, G.seed, G.n + 1);

  const ladder = h('div', { class: 'cl-ladder', 'aria-hidden': 'true' });
  const nextBox = h('div', { class: 'cl-next' }, h('span', { class: 'mono' }, 'next'), h('div', { class: 'cl-pic' }));
  const line = h('div', { class: 'cl-line' }), guide = h('div', { class: 'cl-guide' }), mark = h('div', { class: 'cl-mark', hidden: true });
  const mother = h('div', { class: 'cl-mother', html: animalSVG('dragon') }), cur = h('div', { class: 'cl-egg cl-cur' });
  const eggs = h('div', { class: 'cl-eggs' }), fx = h('div', { class: 'cl-fx' });
  const twigs = h('div', { class: 'cl-twigs', 'aria-hidden': 'true' });
  const board = h('div', { class: 'cl-board', 'aria-label': 'Nest. Drag to aim and let go to drop an egg. Arrow keys aim, space drops.' }, line, mark, guide, eggs, twigs, mother, cur, fx);
  const field = h('div', { class: 'cl-field' }, h('div', { class: 'cl-top' }, ladder, nextBox), board);
  const combo = comboBanner(board);

  const sh = gameShell(root, {
    id: 'clutch', title: 'Clutch', noun: 'nest', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, undos: UNDOS, intro: INTRO,
    onHint: () => { const at = bestDrop(G.nest, now(), goal()); x = at; mark.hidden = false; mark.style.transform = `translateX(${at * u}px)`; aim(); },
    extra: [{ id: 'shake', icon: 'shuffle', label: 'Shake', onClick: rattle }],
    snap: () => ({ nest: pack(G.nest), n: G.n, shakes: G.shakes }),
    restore: (s) => { Object.assign(G, s, { nest: nestOf(unpack(s.nest)) }); pause = 0; mark.hidden = true; combo.hide(); draw(); wake(); },
    stats: () => [['time', fmtTime(G.time)], ['eggs', G.n]],
    onNew: () => { x = 50; pause = 0; chain = 0; since = 999; mark.hidden = true; combo.hide(); fx.replaceChildren(); board.classList.remove('is-lost', 'is-won'); draw(); },
    onPaint: () => {
      if (!sh?.play) return;
      const b = sh.play.btns.shake, left = hintsLeft(LEVELS[G.level].shakes, G.shakes);
      let badge = b.querySelector('.play-badge'); if (!badge) { badge = h('span', { class: 'play-badge mono' }); b.append(badge); }
      badge.textContent = left; b.classList.toggle('is-out', !left); b.disabled = !sh.live() || !G.nest.eggs.length;
    },
  });

  // ---------- drawing ----------
  const egg = (k) => { const el = h('div', { class: `cl-egg cl-k${k}${k >= goal() ? ' is-hatched' : ''}`, style: `--c:var(--${INKS[k]});--d:${2 * radius(k)}` }, h('div', { class: 'cl-in', html: eggSVG(k, goal()) })); return el; };
  function placeEgg(el, e) { const r = radius(e.k); el.style.transform = `translate(${(e.x - r) * u}px, ${(e.y - r) * u}px) rotate(${e.k >= goal() ? 0 : e.a}rad)`; }
  function drawEggs() {
    const seen = new Set();
    for (const e of G.nest.eggs) {
      seen.add(e.id);
      let el = els.get(e.id);
      if (!el) { el = egg(e.k); els.set(e.id, el); eggs.append(el); if (e.age < 10) el.classList.add('is-born'); }
      placeEgg(el, e);
      el.classList.toggle('is-high', e.up > 18);
    }
    els.forEach((el, id) => { if (!seen.has(id)) { el.remove(); els.delete(id); } });
  }
  function draw() {
    els.forEach(el => el.remove()); els.clear();
    ladder.replaceChildren(...Array.from({ length: goal() + 1 }, (_, k) => h('div', { class: `cl-pic cl-k${k}${k >= goal() ? ' is-hatched' : ''}`, style: `--c:var(--${INKS[k]});--z:${.55 + .45 * k / goal()}`, html: eggSVG(k, goal()) })));
    drawEggs(); load();
  }
  // the egg in the dragon's claws, and the one after it
  function load() {
    const k = now(), n = next();
    cur.style.cssText = `--c:var(--${INKS[k]});--d:${2 * radius(k)}`; cur.className = `cl-egg cl-cur cl-k${k}`;
    cur.innerHTML = `<div class="cl-in">${eggSVG(k, goal())}</div>`;
    nextBox.lastChild.style.setProperty('--c', `var(--${INKS[n]})`); nextBox.lastChild.innerHTML = eggSVG(n, goal());
    nextBox.setAttribute('aria-label', `Next egg: size ${n + 1}`);
    aim();
  }
  function aim() {
    const k = now(), at = clampX(k, x), r = radius(k);
    cur.style.transform = `translate(${(at - r) * u}px, ${(HOLD - r) * u}px)`;
    mother.style.transform = `translate(${(at - 9) * u}px, 0)`;
    const y = landing(G.nest, k, at);
    guide.style.transform = `translate(${at * u - 1}px, ${(HOLD + r) * u}px)`;
    guide.style.height = Math.max(0, (y - HOLD - r) * u) + 'px';
    board.classList.toggle('is-waiting', pause > 0 || !sh?.live());
  }
  function fit() {
    const w = field.clientWidth - 20, hh = field.clientHeight - field.firstChild.offsetHeight - (innerHeight > 700 ? 34 : 16);
    u = Math.min(w / (WIDE + 6), hh / (FLOOR + 5), 5.6);
    board.style.setProperty('--u', u + 'px');
    twigs.innerHTML = nestSVG();
    drawEggs(); aim();
  }
  // walls and floor of woven twigs, a little different each stick
  function nestSVG() {
    let s = '';
    const stick = (x1, y1, x2, y2, c) => { s += `<path d="M${x1} ${y1}L${x2} ${y2}" class="cl-t0"/><path d="M${x1} ${y1}L${x2} ${y2}" class="cl-t${c}"/>`; };
    for (let i = 0; i < 9; i++) { const y = RIM + 2 + i * 11; stick(-1.6, y, -1.9 + (i % 3) * .3, y + 12, 1 + i % 2); stick(101.6, y + 3, 101.9 - (i % 3) * .3, y + 14, 1 + (i + 1) % 2); }
    for (let i = 0; i < 9; i++) stick(-2 + i * 11.6, FLOOR + 1.7 + (i % 2) * .5, 9 + i * 11.8, FLOOR + 2 - (i % 3) * .4, 1 + i % 2);
    return `<svg viewBox="-4 0 108 ${FLOOR + 5}">${s}</svg>`;
  }

  // ---------- the clockwork ----------
  function wake() { if (!raf && !sh.closed()) { before = 0; raf = requestAnimationFrame(tick); } }
  function tick(t) {
    raf = 0;
    if (sh.closed()) return;
    if (before) owed = Math.min(owed + (t - before) * .06, 5);
    before = t;
    while (owed >= 1) { owed--; if (!turn()) { owed = 0; break; } }
    drawEggs(); aim();
    const over = G.state === 'won' || G.state === 'lost';
    if (G.state === 'lost' || (G.nest.still > 12 && !pause && since > CHAIN)) { if (!over) sh.save(); return; }
    raf = requestAnimationFrame(tick);
  }
  // one sixtieth of a second; false stops the clock
  function turn() {
    if (pause) pause--;
    since++; knocked = Math.max(0, knocked - 1);
    const o = step(G.nest, goal());
    if (o.knock > 75 && !knocked) { knocked = 9; if (o.knock > 120) sfx.clack(); else sfx.stamp(1); }
    if (o.merged.length) for (const m of o.merged) join(m);
    if (!sh.live()) return G.state === 'won';
    if (o.hatched) { won(); return true; }
    if (o.spilled) { lost(); return false; }
    return true;
  }
  function join({ egg: e }) {
    chain = chain && since < CHAIN ? chain + 1 : 1; since = 0;
    if (!sh.live()) return;
    noteFeat('clutch.chain', chain);
    if (chain >= 2) combo.hit(chain, { sound: (r) => sfx.run(r + e.k), buzz: false });
    else { sfx.burst(e.k); sfx.score(e.k); }
    haptic(e.k >= 6 ? [18, 30, 26] : 10 + e.k * 2);
    if (e.k >= 4 && !calm.matches) shatter(fx, e.x * u, e.y * u, Math.min(9, e.k), radius(e.k) * 2 * u);
  }

  // ---------- your go ----------
  function drop() {
    if (!sh.live() || pause) return;
    sh.mark(); mark.hidden = true;
    dropEgg(G.nest, now(), x);
    G.n++; pause = PAUSE; chain = 0;
    sfx.puff(); replay(mother, 'is-drop'); replay(cur, 'is-load');
    load(); sh.paint(); sh.save(); wake();
  }
  function rattle() {
    if (!sh.live() || !G.nest.eggs.length) return;
    if (!hintsLeft(LEVELS[G.level].shakes, G.shakes)) { sfx.nope(); toast(`No shakes left on ${LEVELS[G.level].label}`); return; }
    sh.mark(); G.shakes++;
    shake(G.nest, G.seed + G.shakes * 17);
    sfx.tiles(); haptic([20, 30, 20, 30, 20]); replay(board, 'is-shaken');
    sh.paint(); sh.save(); wake();
  }
  function won() {
    sh.win({ title: 'It’s a dragon!', stamp: 'Hatched', fewest: G.n, countName: 'eggs', delay: 1500 });
    board.classList.add('is-won'); sfx.peak(); sfx.freed(3);
  }
  function lost() {
    const top = G.nest.eggs.reduce((m, e) => Math.max(m, e.k), 0), more = goal() - top;
    board.classList.add('is-lost'); sfx.park();
    sh.lose({ title: 'The nest is full.', body: `An egg was left sitting over the rim. Your biggest was ${more === 1 ? 'one step' : more + ' steps'} from hatching.`, delay: 800 });
  }

  const toX = (e) => (e.clientX - eggs.getBoundingClientRect().left) / u;
  board.addEventListener('pointerdown', (e) => {
    if (!sh.live()) return;
    e.preventDefault(); held = true; x = toX(e); aim();
    try { board.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  });
  board.addEventListener('pointermove', (e) => { if (held || e.pointerType === 'mouse') { x = toX(e); if (sh.live()) aim(); } });
  board.addEventListener('pointerup', (e) => { if (!held) return; held = false; x = toX(e); drop(); });
  board.addEventListener('pointercancel', () => { held = false; });
  function onKey(e) {
    if (!sh.live() || document.querySelector('.modal-wrap') || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); x = clampX(now(), x + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? .7 : 3)); aim(); }
    else if (e.key === ' ' || e.key === 'ArrowDown') { if (e.key === ' ' && e.target.closest?.('button')) return; e.preventDefault(); drop(); }
  }
  document.addEventListener('keydown', onKey);

  const ro = new ResizeObserver(fit); ro.observe(field);
  draw(); fit(); sh.paint(); wake();
  return () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); ro.disconnect(); sh.dispose(); };
}
