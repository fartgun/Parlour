// Wriggle: send a lawn full of worms on their way. Rules are in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { fitBoard, noteLine } from '../../core/puzzle.js';
import { rowOf, colOf, spot } from '../../core/squares.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, newLawn, wayOut, inTheWay, free } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 4 };
const INKS = ['tomato', 'mustard', 'lilac', 'rose'];
const FACING = ['up', 'right', 'down', 'left'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C3 14 2 9 4 6q4-4 8 1 4-5 8-1 2 3-8 15z"/></svg>';

const mini = (paths) => `<svg class="wg-mini" viewBox="0 0 84 60">${paths.map(([d, c, x, y, r]) => `<path class="o" d="${d}"/><path d="${d}" style="stroke:var(--${c})"/><g transform="translate(${x} ${y}) rotate(${r})"><circle cx="-3.500" cy="-2" r="2.200"/><circle cx="3.500" cy="-2" r="2.200"/></g>`).join('')}</svg>`.replace(/\.(\d)00/g, '.$1');
const INTRO = [
  { art: mini([['M12 46V30H30V14H48', 'tomato', 48, 14, 90]]) + '', text: 'Tap a worm to send it off. It leaves head first, in a straight line.' },
  { art: mini([['M12 30H36', 'mustard', 36, 30, 90], ['M60 48V14', 'lilac', 60, 14, 0]]), text: 'If another worm is in the way, it bumps its nose. Three bumps and the lawn is lost.' },
];

const usable = (g) => Array.isArray(g.worms) && Array.isArray(g.gone) && g.gone.length === g.worms.length;
const fresh = (level) => ({ level, ...newLawn(level), bumps: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 });

export function mount(root, { exit }) {
  let G = loadGame('wriggle', usable, fresh);
  let worms = [], heads = [], own = [], run = 0, last = 0;

  const lawn = h('div', { class: 'wg-lawn' });
  const top = h('div', { class: 'wg-heads' });
  const frame = h('div', { class: 'pz-frame wg-frame' }, lawn, top);
  const note = noteLine();
  const lives = h('div', { class: 'wg-lives', role: 'img' });
  const field = h('div', { class: 'pz-field' }, h('div', { class: 'wg-top' }, note.el, lives), frame);

  const sh = gameShell(root, {
    id: 'wriggle', title: 'Wriggle', noun: 'lawn', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    stats: () => [['time', fmtTime(G.time)], ['worms', left()], ['bumps', `${G.bumps}/${LEVELS[G.level].slips}`]],
    onNew: () => { run = 0; build(true); },
  });
  const left = () => G.gone.filter(x => !x).length;
  const xy = (i) => [colOf(i, G.cols) + .5, rowOf(i, G.cols) + .5];

  function build(entrance = false) {
    const { cols, rows } = G;
    frame.style.setProperty('--cols', cols); frame.style.setProperty('--rows', rows);
    own = Array(cols * rows).fill(-1);
    G.worms.forEach((w, k) => { if (!G.gone[k]) w.at.forEach(i => { own[i] = k; }); });
    lawn.innerHTML = `<svg viewBox="0 0 ${cols} ${rows}" aria-hidden="true">${G.worms.map((w, k) => {
      if (G.gone[k]) return '';
      // drawn tail to head, then on out past the edge, with only the worm inked
      const way = wayOut(w.at[0], w.dir, cols, rows).length, len = w.at.length - 1, [hx, hy] = xy(w.at[0]);
      const far = way + len + 2, dx = [0, 1, 0, -1][w.dir] * far, dy = [-1, 0, 1, 0][w.dir] * far;
      const d = `M${w.at.slice().reverse().map(i => xy(i).join(' ')).join('L')}L${hx + dx} ${hy + dy}`;
      return `<g class="wg-worm" data-k="${k}" style="--c:var(--${INKS[k % INKS.length]});--len:${len};--gap:${far + 3}"><path class="o" d="${d}"/><path class="b" d="${d}"/></g>`;
    }).join('')}</svg>`;
    worms = []; lawn.querySelectorAll('.wg-worm').forEach(g => { worms[+g.dataset.k] = g; });
    heads = G.worms.map((w, k) => {
      if (G.gone[k]) return null;
      const el = h('button', { class: 'pz-cell wg-head', 'data-i': k, 'aria-label': `Worm, ${spot(w.at[0], cols).toLowerCase()}, facing ${FACING[w.dir]}` , html: `<svg viewBox="0 0 24 24" style="rotate:${w.dir * 90}deg"><circle class="w" cx="7.500" cy="9" r="4"/><circle class="w" cx="16.500" cy="9" r="4"/><circle cx="7.500" cy="7.600" r="1.900"/><circle cx="16.500" cy="7.600" r="1.900"/></svg>`.replace(/\.(\d)00/g, '.$1') });
      el.style.left = `calc(var(--s) * ${colOf(w.at[0], cols)})`; el.style.top = `calc(var(--s) * ${rowOf(w.at[0], cols)})`;
      return el;
    });
    top.replaceChildren(...heads.filter(Boolean));
    if (entrance && !calm.matches) {
      worms.forEach((g, k) => g.animate([{ opacity: 0, transform: `translate(0, .4px)` }, { opacity: 1, transform: 'none' }], { duration: 220, delay: k * 14, fill: 'backwards' }));
      heads.forEach((el, k) => el?.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 220, delay: 120 + k * 14, easing: 'ease-out', fill: 'backwards' }));
    }
    board.fit(); say(); sh?.paint();
  }
  function say(text) {
    const n = LEVELS[G.level].slips - G.bumps;
    lives.innerHTML = Array.from({ length: LEVELS[G.level].slips }, (_, k) => `<span class="${k < n ? 'is-on' : ''}">${HEART}</span>`).join('');
    lives.setAttribute('aria-label', `${n} ${n === 1 ? 'bump' : 'bumps'} left`);
    note.say(text || (!left() ? 'All gone' : 'Whose way out is clear?'));
  }

  function tap(k) {
    if (!sh.live() || k < 0 || G.gone[k]) return;
    sh.start();
    const block = inTheWay(G, k);
    if (block < 0) leave(k); else bump(k, block);
  }
  function leave(k) {
    const w = G.worms[k], way = wayOut(w.at[0], w.dir, G.cols, G.rows).length, len = w.at.length - 1, far = way + len + 1.6;
    G.gone[k] = 1; w.at.forEach(i => { own[i] = -1; });
    // quick work keeps the tune climbing
    const now = performance.now(); run = now - last < 2600 ? run + 1 : 0; last = now;
    const g = worms[k], el = heads[k], ms = calm.matches ? 1 : 170 + far * 26, [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][w.dir];
    el.disabled = true; g.classList.add('is-off');
    const ease = 'cubic-bezier(.45, 0, .8, .7)';
    g.querySelectorAll('path').forEach(p => p.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -far }], { duration: ms, easing: ease, fill: 'forwards' }));
    const s = el.offsetWidth;
    el.animate([{ transform: 'none' }, { transform: `translate(${dx * far * s}px, ${dy * far * s}px)` }], { duration: ms, easing: ease, fill: 'forwards' }).onfinish = () => { g.remove(); el.remove(); };
    sfx.run(Math.min(run, 16)); haptic(12);
    if (!left()) return win();
    say(); sh.paint(); sh.save();
  }
  function bump(k, block) {
    const w = G.worms[k], way = wayOut(w.at[0], w.dir, G.cols, G.rows), gap = way.findIndex(i => own[i] === block);
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][w.dir], go = gap + .32, s = heads[k].offsetWidth;
    G.bumps++; run = 0;
    if (!calm.matches) {
      const at = { duration: 260 + gap * 26, easing: 'ease-in-out' };
      worms[k].querySelectorAll('path').forEach(p => p.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -go, offset: .45 }, { strokeDashoffset: 0 }], at));
      heads[k].animate([{ transform: 'none' }, { transform: `translate(${dx * go * s}px, ${dy * go * s}px)`, offset: .45 }, { transform: 'none' }], at);
    }
    setTimeout(() => { if (sh.closed()) return; sfx.nope(); haptic(35); if (worms[block]?.isConnected) { replay(worms[block], 'is-bumped'); } }, calm.matches ? 0 : 110 + gap * 12);
    if (G.bumps >= LEVELS[G.level].slips) {
      say('Ouch');
      return sh.lose({ title: 'One bump too many.', stamp: 'Ouch', body: `${left()} ${left() === 1 ? 'worm was' : 'worms were'} still on the lawn.`, delay: 700 });
    }
    say('Somebody’s in the way'); sh.paint(); sh.save();
  }
  function hint() {
    // one that opens the way for the most others
    const f = free(G);
    const k = f.map(x => [G.worms.filter((_, y) => !G.gone[y] && y !== x && inTheWay(G, y) === x).length, x]).sort((a, b) => b[0] - a[0])[0]?.[1];
    if (k == null) return false;
    replay(worms[k], 'is-hint'); replay(heads[k], 'is-hint');
    note.say('This one can go');
  }
  function win() {
    if (G.level === 'hard' && !G.bumps) noteFeat('wriggle.clean', 1);
    say();
    sh.win({ title: 'Lawn’s clear.', stamp: 'All away', fewest: G.bumps, countName: G.bumps === 1 ? 'bump' : 'bumps', delay: 900 });
    haptic([14, 60, 30]);
  }
  // a finger is wider than a worm, so a tap finds the nearest one
  frame.addEventListener('click', (e) => {
    const head = e.target.closest('.wg-head');
    if (e.detail === 0 && head) return tap(+head.dataset.i);
    const r = lawn.getBoundingClientRect(), s = r.width / G.cols, x = (e.clientX - r.left) / s, y = (e.clientY - r.top) / s;
    let best = -1, near = 1.3;
    own.forEach((k, i) => { if (k < 0) return; const [cx, cy] = xy(i), d = Math.max(Math.abs(cx - x), Math.abs(cy - y)); if (d < near) { near = d; best = k; } });
    tap(best);
  });

  const board = fitBoard(field, frame, () => [G.cols, G.rows], { max: 52, w: 24, ht: 22 });
  build(G.state === 'ready');
  return () => { board.stop(); sh.dispose(); };
}
