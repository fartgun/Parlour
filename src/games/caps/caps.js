// Caps: sort mushroom caps onto stalks by colour. Rules are in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { setting, onSetting } from '../../core/settings.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { noteLine } from '../../core/puzzle.js';
import { markClip } from '../../core/marks.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, newPatch, canMove, move, whole, solved, stuck, advice, followed, lift } from './rules.js';

const HINTS = { easy: null, medium: 6, hard: 5 };
const INKS = ['tomato', 'mustard', 'teal', 'lilac', 'moss', 'rose', 'sky', 'brown'];
const NAMES = ['red', 'yellow', 'teal', 'lilac', 'green', 'pink', 'blue', 'brown'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const CAP = '<svg viewBox="0 0 100 56" aria-hidden="true"><path class="c" d="M4 44Q4 5 50 4 96 5 96 44 96 52 86 52H14Q4 52 4 44z"/><g class="s"><ellipse cx="27" cy="27" rx="8" ry="6.500"/><ellipse cx="55" cy="16" rx="9.500" ry="6"/><ellipse cx="77" cy="32" rx="7" ry="6"/></g><path class="r" d="M7 43h86"/></svg>'.replace(/\.500/g, '.5');
const FACE = '<svg class="cp-face" viewBox="0 0 40 24" aria-hidden="true"><circle cx="11" cy="9" r="2.6"/><circle cx="29" cy="9" r="2.6"/><path d="M14 15q6 6 12 0"/></svg>';
const capHTML = (ink, hidden = false) => `<div class="cp-cap${hidden ? ' is-hid' : ''}" style="--c:var(--${INKS[ink]})">${CAP}${hidden ? '<b>?</b>' : `<i style="clip-path:${markClip(ink)}"></i>`}</div>`;
const mini = (caps, x = '') => `<div class="cp-mini ${x}"><u></u>${caps.map((c, k) => `<div class="cp-slot" style="--k:${k}">${capHTML(Math.max(0, c), c < 0)}</div>`).join('')}</div>`;
const INTRO = [
  { art: `<div class="intro-row">${mini([0, 1])}<b>→</b>${mini([1])}</div>`, text: 'Tap a stalk to lift its top cap, then tap where it should go: an empty stalk, or a cap of the same colour.' },
  { art: `<div class="intro-row">${mini([1, 1, 1])}${mini([-1, -1, 0])}</div>`, text: 'Fill each stalk with one colour. A hidden cap shows its colour once it’s on top.' },
];

const usable = (g) => Array.isArray(g.stalks) && Array.isArray(g.hid) && Array.isArray(g.room) && Array.isArray(g.ink);
const fresh = (level) => ({ level, ...newPatch(level), moves: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 });

export function mount(root, { exit }) {
  let G = loadGame('caps', usable, fresh);
  let els = [], sel = -1, plan = null;

  const bed = h('div', { class: 'cp-bed' });
  const note = noteLine();
  const field = h('div', { class: 'pz-field cp-field' }, note.el, bed);

  const sh = gameShell(root, {
    id: 'caps', title: 'Caps', noun: 'patch', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    snap: () => ({ stalks: G.stalks, hid: G.hid, moves: G.moves }),
    restore: (s) => { Object.assign(G, s); sel = -1; paint(); },
    stats: () => [['time', fmtTime(G.time)], ['moves', G.moves], ['done', `${finished()}/${G.ink.length}`]],
    onNew: () => { sel = -1; build(true); },
  });
  const finished = () => G.stalks.filter((_, i) => whole(G, i)).length;

  function build(entrance = false) {
    const cols = Math.ceil(G.stalks.length / 2);
    bed.style.setProperty('--cols', cols); bed.style.setProperty('--high', G.high);
    els = G.stalks.map((_, i) => h('button', { class: 'pz-cell cp-stalk', 'data-i': i, style: `--room:${G.room[i]}` }));
    bed.replaceChildren(...els);
    paint(); fit(); sh?.paint();
    if (entrance && !calm.matches) els.forEach((el, i) => el.querySelectorAll('.cp-slot').forEach((c, k) => c.animate([{ transform: 'translateY(-260%)', opacity: 0 }, { opacity: 1, offset: .5 }, { transform: 'translateY(6%)', offset: .85 }, { transform: 'none' }], { duration: 300, delay: i * 24 + k * 45, easing: 'ease-in', fill: 'backwards' })));
  }
  function paint() {
    els.forEach((el, i) => {
      const s = G.stalks[i], full = whole(G, i), up = sel === i ? lift(G, i) : 0;
      el.innerHTML = `<u></u>${s.map((c, k) => `<div class="cp-slot${k >= s.length - up ? ' is-up' : ''}" style="--k:${k}">${capHTML(G.ink[c], !!G.hid[i][k])}</div>`).join('')}${full ? FACE : ''}`;
      el.classList.toggle('is-whole', full);
      const say = s.map((c, k) => G.hid[i][k] ? 'hidden' : NAMES[G.ink[c]]).reverse();
      el.setAttribute('aria-label', `Stalk ${i + 1}${G.room[i] < G.high ? `, short, room for ${G.room[i]}` : ''}: ${s.length ? say.join(', ') + ' from the top' : 'empty'}${full ? ', done' : ''}`);
      el.setAttribute('aria-pressed', String(sel === i));
    });
    note.say(G.state === 'won' ? 'All sorted' : stuck(G) ? 'No moves left. Take a few back' : sel >= 0 ? 'Now tap where it should go' : 'One colour to a stalk');
  }
  // caps are as wide as the columns allow and as tall as two rows allow
  function fit() {
    const cols = Math.ceil(G.stalks.length / 2), W = field.clientWidth - 20, H = field.clientHeight - note.el.offsetHeight - 34;
    const w = Math.min((W - (cols - 1) * 8) / cols, H / 2 / (G.high * .4 + .82), 92);
    bed.style.setProperty('--w', Math.floor(w) + 'px');
  }
  function tap(i) {
    if (!sh.live()) return;
    if (sel < 0) {
      if (!G.stalks[i].length || whole(G, i)) { sfx.nope(); replay(els[i], 'is-shake'); return; }
      sel = i; sfx.pick(); paint(); return;
    }
    const from = sel;
    if (from === i) { sel = -1; sfx.undo(); paint(); return; }
    if (!canMove(G, from, i)) { sel = -1; paint(); sfx.nope(); replay(els[i], 'is-shake'); return; }
    go(from, i);
  }
  function go(a, b) {
    sh.mark();
    const before = [...els[a].querySelectorAll('.cp-slot')].map(e => e.getBoundingClientRect());
    const r = move(G, a, b);
    Object.assign(G, { stalks: r.stalks, hid: r.hid }); G.moves++; sel = -1; plan = followed(plan, a, b, r.n, G);
    paint();
    const landed = [...els[b].querySelectorAll('.cp-slot')].slice(-r.n), left = before.slice(-r.n).reverse();
    if (!calm.matches) landed.forEach((e, k) => {
      const to = e.getBoundingClientRect(), dx = left[k].left - to.left, dy = left[k].top - to.top, lift = Math.min(0, dy) - to.height * .9;
      els[b].style.zIndex = 5;
      e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: `translate(${dx * .5}px, ${lift}px) rotate(${dx < 0 ? 8 : -8}deg)`, offset: .45 }, { transform: 'translateY(7%) scaleY(.88)', offset: .85 }, { transform: 'none' }], { duration: 270, delay: k * 55, easing: 'ease-in-out', fill: 'backwards' }).onfinish = () => { els[b].style.zIndex = ''; };
    });
    for (let k = 0; k < r.n; k++) setTimeout(() => { if (!sh.closed()) sfx.clack(); }, 200 + k * 55);
    if (r.found >= 0) { replay(els[a].querySelectorAll('.cp-slot')[r.found], 'is-found'); setTimeout(() => { if (!sh.closed()) sfx.flip(); }, 90); }
    if (whole(G, b)) {
      const n = finished();
      setTimeout(() => { if (sh.closed()) return; sfx.score(n - 1); sfx.cork(); haptic(18); replay(els[b], 'is-hop'); }, 260 + r.n * 55);
    }
    if (solved(G)) return win();
    sh.paint(); sh.save();
  }
  function win() {
    if (G.level === 'hard' && !G.hintsUsed) noteFeat('caps.unaided', 1);
    sh.win({ title: 'A fine crop.', stamp: 'All sorted', fewest: G.moves, countName: 'moves', delay: 1000 });
    paint();
    els.forEach((el, i) => { if (G.stalks[i].length) setTimeout(() => { if (!sh.closed()) replay(el, 'is-hop'); }, 420 + i * 60); });
  }
  function hint() {
    plan = advice(G, plan);
    if (!plan) { note.say('There’s no way on from here. Take a few back'); return false; }
    const [a, b] = plan.way[0];
    sel = a; paint();
    replay(els[b], 'is-hint'); note.say('Try that one here');
  }
  bed.addEventListener('click', (e) => { const s = e.target.closest('.cp-stalk'); if (s) tap(+s.dataset.i); });
  const marks = () => bed.classList.toggle('has-marks', setting('inkMarks'));
  const unhear = onSetting((k) => { if (k === 'inkMarks') marks(); });
  const ro = new ResizeObserver(fit); ro.observe(field);
  marks(); build(G.state === 'ready');
  return () => { ro.disconnect(); unhear(); sh.dispose(); };
}
