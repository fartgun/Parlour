// Dots and Boxes: plant hedges between the dots, and close a box to keep it.
// Rules and the animals' play live in rules.js, the turns in core/versus.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { replay } from '../../core/shell.js';
import { versus } from '../../core/versus.js';
import { animalSVG } from '../../core/cardbacks.js';
import { critterAgainst } from '../../core/critters.js';
import { noteFeat } from '../../core/achievements.js';
import * as rules from './rules.js';

const { shape, count, closes } = rules;
const mini = (lines, fill) => `<svg class="db-mini" viewBox="0 0 70 50">${fill ? '<path d="M15 5h40v40H15z" fill="var(--mustard)"/>' : ''}
  <path d="${lines}" stroke="var(--tomato)" stroke-width="6" stroke-linecap="round" fill="none"/>${[[15, 5], [55, 5], [15, 45], [55, 45]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="var(--ink)"/>`).join('')}</svg>`;
const INTRO = [
  { art: mini('M15 5h40M15 5v40'), text: 'Tap between two dots to plant a hedge.' },
  { art: mini('M15 5h40v40h-40z', true), text: 'Plant the fourth side of a box to keep it, and go again.' },
  { art: mini('M15 5h40M15 5v40h40'), text: 'So never plant the third side, if you can help it. Most boxes wins.' },
];

export function mount(root, { exit }) {
  const yard = h('div', { class: 'db-yard' }), board = h('div', { class: 'db-board' }, yard);
  let edges = [], boxes = [], built = 0, s = 50, space = [300, 300], streak = 0;
  const where = (e) => { const { n } = T.S, { across } = shape(n); return e < across ? { x: e % n, y: Math.floor(e / n) } : { down: true, x: (e - across) % (n + 1), y: Math.floor((e - across) / (n + 1)) }; };

  const T = versus(root, {
    id: 'dots', title: 'Dots and Boxes', noun: 'yard', exit, rules, board, intro: INTRO,
    names: ['Red', 'Blue'], undo: true,
    hints: { easy: null, medium: 5, hard: 3 }, undos: { easy: null, medium: 5, hard: 2 },
    chip: (k) => `<span class="db-chip db-chip--${k}"></span>`,
    score: (S) => [count(S, 0), count(S, 1)],
    fit(w, ht) { space = [w, ht]; size(); },
    draw(entrance) {
      build(); streak = 0;
      T.S.lines.forEach((v, e) => { edges[e].className = 'vs-sq db-edge' + (where(e).down ? ' is-down' : '') + (v ? ' is-on by-' + v : ''); });
      T.S.own.forEach((v, b) => own(b, v));
      if (entrance) replay(yard, 'is-new');
    },
    show(S, e, was) {
      const who = was.turn, got = closes(was, e);
      edges[e].classList.add('is-on', 'by-' + (who + 1), 'is-in');
      sfx.place();
      streak = got.length ? streak + got.length : 0;
      got.forEach((b, k) => setTimeout(() => { own(b, who + 1, true); sfx.match(streak + k); if (who === T.me) haptic(16); }, 130 + k * 110));
      if (streak >= 4 && got.length) T.cheer(who, true);
      return got.length ? 330 + got.length * 80 : 230;
    },
    ready() {
      const on = T.mine();
      yard.classList.toggle('is-mine', on);
      edges.forEach((el, e) => { const w = where(e), v = T.S.lines[e]; el.classList.toggle('is-last', e === T.S.last); el.setAttribute('aria-label', `${w.down ? 'Down' : 'Across'}, row ${w.y + 1}, column ${w.x + 1}${v ? ', planted' : ''}`); });
    },
    hint: (e) => replay(edges[e], 'is-hint'),
    onEnd(S, pair) { if (!pair && S.over.win === 0) noteFeat('dots.margin', count(S, 0) - count(S, 1)); },
    ending: (S, foe) => { const a = count(S, 0), b = count(S, 1); return { title: `${Math.max(a, b)} to ${Math.min(a, b)}.`, line: S.over.win ? `${foe} finished ${b - a} ahead. When only long runs are left, whoever has to open one gives it all away.` : `You beat ${foe} by ${a - b}.`, pairLine: `${Math.abs(a - b)} boxes in it. Go again?` }; },
  });
  function build() {
    const { n } = T.S, X = shape(n);
    if (built === n) return;
    built = n;
    edges = Array.from({ length: X.lines }, (_, e) => {
      const w = where(e), el = h('button', { class: 'vs-sq db-edge', 'data-e': e }, h('i'));
      el.style.cssText = `--x:${w.x};--y:${w.y}`;
      return el;
    });
    boxes = Array.from({ length: n * n }, (_, b) => { const el = h('span', { class: 'db-box' }); el.style.cssText = `--x:${b % n};--y:${Math.floor(b / n)}`; return el; });
    const dots = Array.from({ length: (n + 1) ** 2 }, (_, d) => { const el = h('span', { class: 'db-dot' }); el.style.cssText = `--x:${d % (n + 1)};--y:${Math.floor(d / (n + 1))}`; return el; });
    yard.replaceChildren(...boxes, ...edges, ...dots);
    yard.style.setProperty('--n', n);
    size();
  }
  function size() { s = Math.floor(Math.min((space[0] - 34) / (built || 5), (space[1] - 34) / (built || 5), 96)); yard.style.setProperty('--s', s + 'px'); }
  function own(b, v, fresh) {
    const foeArt = T.pair() ? 'robin' : rules.LEVELS[T.level].art;
    boxes[b].className = 'db-box' + (v ? ` is-own by-${v}` + (fresh ? ' is-in' : '') : '');
    boxes[b].innerHTML = v ? (v === 1 ? critterAgainst(foeArt) : animalSVG(foeArt)) : '';
  }
  // lines are thin, so a tap anywhere plants the gap nearest to it
  yard.addEventListener('click', (e) => {
    let at = e.target.closest('.db-edge');
    if (e.detail) {
      const r = yard.getBoundingClientRect(), pad = (r.width - s * built) / 2, x = (e.clientX - r.left - pad) / s, y = (e.clientY - r.top - pad) / s;
      let near = Infinity; at = null;
      edges.forEach((el, i) => { const w = where(i), d = Math.hypot(x - w.x - (w.down ? 0 : .5), y - w.y - (w.down ? .5 : 0)); if (d < near) { near = d; at = el; } });
      if (near > .5) return;
    }
    if (!at || !T.mine()) return;
    const i = +at.dataset.e;
    if (T.S.lines[i]) return;
    T.act(i);
  });
  return () => T.dispose();
}
