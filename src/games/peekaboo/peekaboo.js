// Peekaboo: find the pairs before the other animal does. Rules in rules.js,
// turns in core/versus.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { versus } from '../../core/versus.js';
import { noteFeat } from '../../core/achievements.js';
import * as rules from './rules.js';

const WHO = ['bunny', 'fox', 'cat', 'owl', 'hedgehog', 'frog', 'bear', 'dragon', 'octopus', 'unicorn', 'spacecat', 'penguin', 'robin', 'redpanda', 'squirrel', 'bat', 'lovebirds', 'deer'];
const NAMES = ['bunny', 'fox', 'cat', 'owl', 'hedgehog', 'frog', 'bear', 'dragon', 'octopus', 'unicorn', 'space cat', 'penguin', 'robin', 'red panda', 'squirrel', 'bat', 'lovebirds', 'deer'];
const INKS = ['mustard', 'teal', 'rose', 'sky', 'lilac', 'moss'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// a bush with somebody in it
const BUSH = `<svg viewBox="0 0 60 60" aria-hidden="true"><path class="b" d="M30 8Q37 1 43 9 53 8 52 18 61 24 54 32 58 43 47 45 43 56 33 51 25 58 19 50 7 50 9 39 0 33 7 25 4 13 15 13 21 2 30 8z"/><path class="l" d="M14 24q4-5 8-1M37 16q5-1 7 4M16 42q3 4 8 2M40 41q5 0 6-5"/><ellipse class="h" cx="30" cy="31" rx="15" ry="10"/><circle class="e" cx="24" cy="31" r="5"/><circle class="e" cx="36" cy="31" r="5"/><circle class="p" cx="25" cy="31.500" r="2.200"/><circle class="p" cx="37" cy="31.500" r="2.200"/><g class="r"><circle cx="46" cy="15" r="3.200"/><circle cx="13" cy="19" r="2.800"/><circle cx="42" cy="49" r="2.800"/></g></svg>`.replace(/\.(\d)00/g, '.$1');
const front = (w) => `<span class="pk-front" style="--f:var(--${INKS[w % INKS.length]})">${animalSVG(WHO[w])}</span>`, back = `<span class="pk-back">${BUSH}</span>`;
const mini = (list) => `<div class="pk-mini">${list.map(w => `<i>${w < 0 ? back : front(w)}</i>`).join('')}</div>`;
const INTRO = [
  { art: mini([-1, 1, -1, -1, -1, 0]), text: 'Take turns to look behind two bushes. If they don’t match, they’re covered up again.' },
  { art: mini([-1, 1, -1, 1, -1, -1]), text: 'Find a pair to keep it and go again. Most pairs wins, so watch what the other animal turns over.' },
];

export function mount(root, { exit, vs }) {
  const board = h('div', { class: 'pk-bushes' });
  let cells = [], wait = [], row = 0, cols = 1;
  const later = (fn, ms) => wait.push(setTimeout(fn, ms));
  const quiet = () => { wait.forEach(clearTimeout); wait = []; };

  const T = versus(root, { vs,
    id: 'peekaboo', title: 'Peekaboo', noun: 'wood', exit, rules, board, intro: INTRO,
    names: ['Red', 'Blue'], hints: { easy: null, medium: 4, hard: 3 }, pace: 750,
    chip: (k) => `<i class="pk-dot pk-dot--${k}"></i>`, score: (S) => S.pairs,
    note: (S) => S.over ? null : S.turn !== T?.me && !T?.pair() ? null : S.up >= 0 ? 'And its twin?' : S.done?.hit ? 'A pair! Go again' : null,
    fit(w, ht) {
      // lying down or standing up, whichever leaves the bushes bigger
      const S = T.S, size = (c, r) => Math.floor(Math.min((w - 12 - (c - 1) * 7) / c, (ht - 14 - (r - 1) * 7) / r, 96));
      const s = size(S.cols, S.rows), over = size(S.rows, S.cols), was = cols;
      cols = over > s ? S.rows : S.cols;
      board.style.setProperty('--s', Math.max(s, over) + 'px'); board.style.setProperty('--cols', cols);
      if (cols !== was) cells.forEach((_, i) => label(i));
    },
    draw(entrance) {
      quiet(); row = 0;
      const S = T.S;
      cells = S.who.map((_, i) => h('button', { class: 'vs-sq pk-cell', 'data-i': i, onclick: () => tap(i) }));
      board.replaceChildren(...cells);
      const r = board.parentElement; if (r) this.fit(r.clientWidth, r.clientHeight);
      cells.forEach((_, i) => face(i, S.won[i] >= 0 || S.up === i));
      if (entrance && !calm.matches) cells.forEach((el, i) => el.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.06)', offset: .7 }, { transform: 'none' }], { duration: 260, delay: i * 18, easing: 'ease-out', fill: 'backwards' }));
    },
    show(S, i, was) {
      turn(i, true); sfx.flip();
      if (was.up < 0) return 330;
      const { at, hit, by } = S.done;
      if (hit) {
        row++;
        if (by === T.me && !T.pair() && !vs) noteFeat('peekaboo.row', row);
        later(() => { at.forEach(j => { own(j); replay(cells[j], 'is-pair'); }); sfx.match(row * 2); if (by === T.me || T.pair()) haptic(20); T.cheer(by, true); }, 300);
        return 850;
      }
      row = 0;
      later(() => { at.forEach(j => turn(j, false)); sfx.flip(); }, 1050);
      return 1350;
    },
    ready() { const S = T.S; cells.forEach((_, i) => { face(i, S.won[i] >= 0 || S.up === i); own(i); }); },
    hint: (i) => replay(cells[i], 'is-hint'),
    ending: (S, foe) => ({ title: `${Math.max(...S.pairs)} pairs to ${Math.min(...S.pairs)}.`, delay: 900,
      line: S.over.win ? `${foe} has a good memory. Watch what it turns over: those are free looks for you.` : `You remembered more than ${foe} did.` }),
  });
  function face(i, up) {
    const el = cells[i];
    el.innerHTML = up ? front(T.S.who[i]) : back;
    el.classList.toggle('is-up', up); label(i);
  }
  function label(i) { cells[i].setAttribute('aria-label', `Row ${Math.floor(i / cols) + 1}, column ${i % cols + 1}, ${cells[i].classList.contains('is-up') ? NAMES[T.S.who[i]] : 'a bush'}`); }
  function own(i) { const w = T.S.won[i]; cells[i].classList.toggle('is-mine', w === 0); cells[i].classList.toggle('is-theirs', w === 1); }
  // edge on, change the picture, and round again
  function turn(i, up) {
    const el = cells[i];
    if (calm.matches) return face(i, up);
    el.firstChild?.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: 110, easing: 'ease-in', fill: 'forwards' });
    later(() => { face(i, up); el.firstChild.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1.08)', offset: .7 }, { transform: 'none' }], { duration: 170, easing: 'ease-out' }); }, 110);
  }
  function tap(i) {
    if (!T.mine()) return;
    if (T.S.won[i] >= 0 || T.S.up === i) { sfx.nope(); replay(cells[i], 'is-no'); return; }
    T.act(i);
  }
  return () => { quiet(); T.dispose(); };
}
