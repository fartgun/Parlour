// Jumble: a sliding picture. Rules and the way home are in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { setting, onSetting } from '../../core/settings.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { fitBoard, noteLine } from '../../core/puzzle.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, newPicture, solved, home, push, slide, advice } from './rules.js';
import { PICTURES, picture } from './pictures.js';

const HINTS = { easy: null, medium: 5, hard: 6 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const mini = (list) => `<div class="jb-mini">${list.map(t => `<i class="${t === 8 ? 'g' : ''}">${t === 8 ? '' : `<span style="left:${-(t % 3) * 100}%;top:${-Math.floor(t / 3) * 100}%">${picture(0)}</span>`}</i>`).join('')}</div>`;
const INTRO = [
  { art: mini([0, 1, 2, 3, 4, 5, 6, 8, 7]), text: 'Tap a square beside the gap to slide it in. Tap one further along to push the whole line.' },
  { art: mini([0, 1, 2, 3, 4, 5, 6, 7, 8]), text: 'Put the picture back together, with the gap in the bottom right corner.' },
];

const usable = (g) => Array.isArray(g.at) && g.at.length === g.n * g.n && !!PICTURES[g.pic];
const fresh = (level) => ({ level, ...newPicture(level), pic: Math.floor(Math.random() * PICTURES.length), moves: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 });

export function mount(root, { exit }) {
  let G = loadGame('jumble', usable, fresh);
  let tiles = [], busy = false, helping = 0; // helping goes up whenever a hint in flight should stop

  const board = h('div', { class: 'jb-board' });
  const frame = h('div', { class: 'pz-frame jb-frame' }, board);
  const note = noteLine(), small = h('div', { class: 'jb-small', role: 'img' });
  const field = h('div', { class: 'pz-field' }, h('div', { class: 'jb-top' }, small, note.el), frame);

  const sh = gameShell(root, {
    id: 'jumble', title: 'Jumble', noun: 'picture', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO, busy: () => busy,
    snap: () => ({ at: G.at, moves: G.moves }),
    restore: (s) => { stop(); Object.assign(G, s); place(); },
    stats: () => [['time', fmtTime(G.time)], ['moves', G.moves], ['home', `${home(G.at)}/${G.n * G.n - 1}`]],
    onNew: () => { stop(); build(true); },
  });
  function stop() { helping++; busy = false; }

  function build(entrance = false) {
    const { n } = G, art = picture(G.pic);
    frame.style.setProperty('--n', n); frame.classList.remove('is-whole');
    small.innerHTML = art; small.setAttribute('aria-label', `The finished picture: ${PICTURES[G.pic][0]}`);
    tiles = Array.from({ length: n * n }, (_, t) => {
      const el = h(t === n * n - 1 ? 'div' : 'button', { class: t === n * n - 1 ? 'jb-tile jb-last' : 'pz-cell jb-tile', 'data-t': t, html: `<span class="jb-cut"><span style="left:${-(t % n) * 100}%;top:${-Math.floor(t / n) * 100}%">${art}</span></span>${t === n * n - 1 ? '' : `<b>${t + 1}</b>`}` });
      return el;
    });
    // laid out in order of place, so the arrow keys and screen readers follow the board
    place(); fitted.fit(); sh?.paint();
    if (entrance && !calm.matches) tiles.forEach((el, t) => el.animate([{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1 }], { duration: 240, delay: G.at.indexOf(t) * 16, easing: 'ease-out', fill: 'backwards' }));
  }
  function place() {
    const { n, at } = G;
    at.forEach((t, p) => {
      const el = tiles[t]; el.style.setProperty('--x', p % n); el.style.setProperty('--y', Math.floor(p / n));
      if (t !== n * n - 1) { el.dataset.i = p; el.setAttribute('aria-label', `Piece ${t + 1}, row ${Math.floor(p / n) + 1}, column ${p % n + 1}${t === p ? ', home' : ''}`); }
      el.classList.toggle('is-home', t === p);
    });
    if (!board.contains(document.activeElement)) board.replaceChildren(...at.map(t => tiles[t])); else tiles.forEach(el => { if (!el.isConnected) board.append(el); });
    note.say(G.state === 'won' ? PICTURES[G.pic][0] : 'Slide the picture together');
  }
  function tap(p) {
    if (!sh.live() || busy) return;
    const way = push(G.at, p, G.n);
    if (!way.length) { sfx.nope(); replay(tiles[G.at[p]], 'is-shake'); return; }
    sh.mark(); go(p);
  }
  function go(p) {
    const was = home(G.at);
    G.at = slide(G.at, p, G.n); G.moves++;
    place(); sfx.place();
    if (home(G.at) > was) sfx.score(home(G.at) % 9);
    if (solved(G.at)) return win();
    sh.paint(); sh.save();
  }
  // A hint slides the next piece or two home, a push at a time.
  function hint() {
    if (busy) return false;
    const way = advice(G.at, G.n).slice(0, G.n === 3 ? 5 : 40), my = ++helping;
    if (!way.length) return false;
    sh.mark(); busy = true; note.say('Like this');
    const step = () => {
      if (my !== helping || sh.closed()) return;
      if (!way.length) { busy = false; place(); sh.paint(); return; }
      go(way.shift());
      if (sh.live()) setTimeout(step, way.length > 14 ? 90 : 170); else busy = false;
    };
    step();
  }
  function win() {
    stop();
    if (G.level === 'hard' && !G.hintsUsed) noteFeat('jumble.unaided', 1);
    sh.win({ title: `${PICTURES[G.pic][0]}.`, stamp: 'Good as new', fewest: G.moves, countName: 'moves', delay: 1500 });
    place();
    setTimeout(() => { if (sh.closed()) return; frame.classList.add('is-whole'); sfx.cleared(3); haptic([14, 60, 30]); }, 220);
  }
  let from = null;
  board.addEventListener('pointerdown', (e) => { const el = e.target.closest('.pz-cell'); if (el && e.button <= 0) { from = { x: e.clientX, y: e.clientY }; } });
  board.addEventListener('click', (e) => {
    const el = e.target.closest('.pz-cell');
    if (el) tap(+el.dataset.i);
  });
  // a flick moves the piece on that side of the gap
  board.addEventListener('pointerup', (e) => {
    if (!from) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y, el = document.elementFromPoint(from.x, from.y)?.closest('.pz-cell'); from = null;
    if (!el || Math.max(Math.abs(dx), Math.abs(dy)) < 24 || document.elementFromPoint(e.clientX, e.clientY)?.closest('.pz-cell') === el) return;
    tap(+el.dataset.i);
  });
  const nums = () => board.classList.toggle('has-nums', setting('jumbleNumbers'));
  const unhear = onSetting((k) => { if (k === 'jumbleNumbers') nums(); });

  const fitted = fitBoard(field, frame, () => [G.n, G.n], { max: 130, w: 24, ht: 22 });
  nums(); build(G.state === 'ready');
  return () => { stop(); fitted.stop(); unhear(); sh.dispose(); };
}
