// Logjam: logs have blocked the river, and an animal on a raft wants to get
// down it. Slide the logs out of the way. Rules and rivers live in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { noteFeat } from '../../core/achievements.js';
import { N, OUT, LEVELS, newRiver, reach, bestSlide } from './rules.js';

const HINTS = { easy: null, medium: 6, hard: 4 };
const RIDERS = ['frog', 'bunny', 'fox', 'bear', 'hedgehog', 'squirrel', 'cat', 'deer', 'redpanda', 'owl'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// drawn lying across, 100 units to a square; a log that lies up and down is turned
function logSVG(len, i) {
  const w = len * 100, dy = (i * 37) % 18;
  return `<svg viewBox="0 0 ${w} 100" preserveAspectRatio="none" aria-hidden="true">
    <rect class="lj-bark" x="7" y="12" width="${w - 14}" height="76" rx="34"/>
    <path class="lj-grain" d="M44 ${32 + dy / 3}H${w * .52}M${w * .62} ${30 + dy / 3}H${w - 58}M40 ${70 - dy / 3}H${w * .34}M${w * .45} ${72 - dy / 3}H${w - 62}"/>
    ${i % 3 === 1 ? `<path class="lj-moss" d="M${w * .3} 13q8 24 26 14 10 18 28 2 14 12 24-16z"/>` : ''}
    ${i % 3 === 2 ? `<circle class="lj-knot" cx="${w * .42}" cy="51" r="9"/>` : ''}
    <ellipse class="lj-cut" cx="${w - 29}" cy="50" rx="22" ry="38"/><ellipse class="lj-ring" cx="${w - 29}" cy="50" rx="10" ry="19"/></svg>`;
}
const RAFT = `<svg viewBox="0 0 200 100" aria-hidden="true"><g class="lj-plank"><rect x="6" y="9" width="188" height="28" rx="12"/><rect x="6" y="36" width="188" height="28" rx="12"/><rect x="6" y="63" width="188" height="28" rx="12"/></g>
  <path class="lj-rope" d="M38 7v86M162 7v86"/></svg>`;
const ROCK = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M14 72q-4-24 16-34 6-18 27-15 19 0 24 19 13 12 6 30-4 13-37 13T14 72z"/><path class="lj-moss" d="M31 37q5-15 25-13 14 0 20 9-8 7-16 2-6 8-14 2-6 6-15 0z"/></svg>';

const INTRO = [
  { art: `<div class="lj-mini">${logSVG(2, 2)}</div>`, text: 'Drag a log to slide it. Logs only move along their own length.' },
  { art: `<div class="lj-mini">${RAFT}${animalSVG('frog', 'lj-rider')}</div>`, text: 'Clear a way for the raft and slide it out on the right.' },
  { art: '<div class="lj-mini"><b class="mono">best 7</b></div>', text: 'Any distance counts as one slide. “Best” is the fewest it can take.' },
];

const usable = (g) => Array.isArray(g.logs) && Array.isArray(g.pos) && g.pos.length === g.logs.length;
function fresh(level) {
  const seed = Math.floor(Math.random() * 2 ** 31), r = newRiver(level, seed);
  return { level, seed, ...r, start: r.pos.slice(), slides: 0, last: -1, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 };
}

export function mount(root, { exit }) {
  let G = loadGame('logjam', usable, fresh);
  let S = 50, els = [], drag = null, hintT = null;

  const water = h('div', { class: 'lj-water', html: Array.from({ length: 9 }, (_, i) => `<i style="left:${(i * 37) % 88}%;top:${6 + i * 10.4}%;animation-delay:${-i * .7}s"></i>`).join('') });
  const ghost = h('div', { class: 'lj-ghost', hidden: true });
  const pieces = h('div', { class: 'lj-pieces' });
  const mouth = h('div', { class: 'lj-mouth', 'aria-hidden': 'true', html: '<svg viewBox="0 0 40 100"><path d="M10 34l14 16-14 16"/></svg>' });
  const frame = h('div', { class: 'lj-frame' }, water, mouth, ghost, pieces);
  const field = h('div', { class: 'lj-field' }, frame);

  const sh = gameShell(root, {
    id: 'logjam', title: 'Logjam', noun: 'river', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    extra: [{ id: 'reset', icon: 'redeal', label: 'Reset', onClick: reset }],
    snap: () => ({ pos: G.pos.slice(), slides: G.slides, last: G.last }),
    restore: (s) => { letGo(); Object.assign(G, s); clearHint(); place(); },
    stats: () => [['time', fmtTime(G.time)], ['slides', G.slides], ['best', G.par]],
    onNew: () => { build(); entrance(); },
    onPaint: () => { sh?.play && (sh.play.btns.reset.disabled = !sh.live() || !G.slides); },
  });

  // ---------- drawing ----------
  const name = (i) => i ? `Log ${i}, lying ${G.logs[i].v ? 'up and down' : 'across'}` : 'The raft';
  function build() {
    clearHint(); drag = null;
    els = G.logs.map((l, i) => {
      const el = h('button', { class: `lj-log${l.v ? ' is-v' : ''}${i ? '' : ' is-raft'} lj-l${l.len}`, 'data-i': i, 'aria-label': name(i) + '. Arrow keys slide it.' },
        h('div', { class: 'lj-in', html: i ? logSVG(l.len, i) : RAFT + animalSVG(RIDERS[G.seed % RIDERS.length], 'lj-rider') }));
      el.style.setProperty('--len', l.len);
      el.addEventListener('pointerdown', (e) => grab(e, i));
      el.addEventListener('pointermove', pull);
      el.addEventListener('pointerup', drop);
      el.addEventListener('pointercancel', () => { letGo(); place(); });
      return el;
    });
    pieces.replaceChildren(...G.rocks.map(c => { const el = h('div', { class: 'lj-rock', html: ROCK }); el.style.transform = at(c % N, Math.floor(c / N)); return el; }), ...els);
    place();
  }
  const at = (x, y) => `translate(calc(var(--s) * ${x}), calc(var(--s) * ${y}))`;
  const spot = (i, p) => { const l = G.logs[i]; return l.v ? at(l.x, p) : at(p, l.y); };
  function place() { els.forEach((el, i) => { el.style.transform = spot(i, G.pos[i]); }); }
  function fit() {
    S = Math.max(30, Math.floor(Math.min((field.clientWidth - 64) / N, (field.clientHeight - 56) / N, 92)));
    frame.style.setProperty('--s', S + 'px');
  }
  // the logs come floating down one after another
  function entrance() {
    if (calm.matches) return;
    els.forEach((el, i) => el.firstChild.animate([{ translate: `${-(N + 1) * S}px 0`, opacity: 0 }, { opacity: 1, offset: .3 }, { translate: '5px 0', offset: .8 }, { translate: '0 0' }].map(k => G.logs[i].v && k.translate ? { ...k, translate: `0 ${k.translate.split(' ')[0]}` } : k),
      { duration: 460, delay: i * 26, easing: 'ease-out', fill: 'backwards' }));
  }

  // ---------- sliding ----------
  function grab(e, i) {
    if (!sh.live() || drag) return;
    e.preventDefault(); clearHint();
    try { els[i].setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    const [lo, hi] = reach(G.logs, G.rocks, G.pos, i);
    drag = { id: e.pointerId, i, from: G.logs[i].v ? e.clientY : e.clientX, lo, hi, p: G.pos[i], hit: false };
    els[i].classList.add('is-held');
    sfx.pick();
  }
  function pull(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { i, lo, hi } = drag, l = G.logs[i];
    const want = G.pos[i] + ((l.v ? e.clientY : e.clientX) - drag.from) / S;
    // the raft may be pulled on out through the mouth of the river
    const top = !i && hi === OUT ? OUT + 1.2 : hi;
    drag.p = Math.max(lo, Math.min(top, want));
    els[i].style.transform = spot(i, drag.p);
    const hit = want < lo - .12 || want > top + .12;
    if (hit && !drag.hit && lo !== hi) sfx.park();
    drag.hit = hit;
  }
  function letGo() { if (drag) els[drag.i].classList.remove('is-held'); drag = null; }
  function drop(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { i, p } = drag;
    drag = null; els[i].classList.remove('is-held');
    const to = Math.min(Math.round(p), !i ? OUT : N);
    if (to === G.pos[i]) { place(); if (Math.abs(p - to) < .02) stuck(i); return; }
    slide(i, to);
  }
  // a tap on a log that can't move at all gives a wriggle
  function stuck(i) { const [lo, hi] = reach(G.logs, G.rocks, G.pos, i); if (lo === hi) { sfx.nope(); replay(els[i], 'is-stuck'); } }
  function slide(i, to) {
    sh.mark();
    G.pos = G.pos.map((p, k) => k === i ? to : p);
    // nudging the same log again is still one slide
    if (G.last !== i) { G.slides++; G.last = i; }
    const won = !i && to === OUT;
    if (won) finish(); else { sh.paint(); sh.save(); }
    place(); sfx.clack();
  }
  function finish() {
    const clean = G.slides <= G.par;
    if (clean && !G.hintsUsed) noteFeat('logjam.par', 1, 'add');
    sh.win({ title: 'Away downriver.', stamp: clean ? 'Shortest way' : 'Unjammed', fewest: G.slides, countName: 'slides', delay: 900,
      line: clean ? 'Nobody could do it in fewer slides.' : `It can be done in ${G.par} slides.` });
    haptic([20, 40, 30]);
    setTimeout(() => { if (!sh.closed()) sail(); }, calm.matches ? 0 : 160);
  }
  function sail() {
    sfx.pour(3, 1);
    els[0].classList.add('is-away');
    els[0].style.transform = spot(0, N + 3);
  }
  function reset() {
    if (!sh.live() || !G.slides) return;
    sh.mark(); clearHint();
    Object.assign(G, { pos: G.start.slice(), slides: 0, last: -1 });
    sfx.shuffle(); place(); sh.paint(); sh.save();
  }

  function clearHint() { clearTimeout(hintT); ghost.hidden = true; els.forEach(el => el.classList.remove('is-hint')); }
  function hint() {
    const b = bestSlide(G.logs, G.rocks, G.pos);
    if (!b) return false;
    clearHint();
    const l = G.logs[b.i];
    ghost.style.width = `calc(var(--s) * ${l.v ? 1 : l.len})`; ghost.style.height = `calc(var(--s) * ${l.v ? l.len : 1})`;
    ghost.style.transform = spot(b.i, b.to); ghost.hidden = false;
    els[b.i].classList.add('is-hint');
    hintT = setTimeout(clearHint, 4000);
  }

  // arrow keys slide the log that has the focus (Tab moves between logs)
  function onKey(e) {
    const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, -1], ArrowDown: [1, 1] }[e.key];
    if (!step || !sh.live() || document.querySelector('.modal-wrap')) return;
    e.preventDefault();
    const i = els.indexOf(document.activeElement);
    if (i < 0) { els[0].focus(); return; }
    if (!!G.logs[i].v !== !!step[0]) return;
    const [lo, hi] = reach(G.logs, G.rocks, G.pos, i), to = G.pos[i] + step[1];
    if (to < lo || to > hi) { sfx.nope(); replay(els[i], 'is-stuck'); return; }
    clearHint(); slide(i, to);
  }
  document.addEventListener('keydown', onKey);

  const ro = new ResizeObserver(fit); ro.observe(field);
  fit(); build(); sh.paint();
  if (G.state === 'ready') entrance();
  return () => { clearTimeout(hintT); document.removeEventListener('keydown', onKey); ro.disconnect(); sh.dispose(); };
}
