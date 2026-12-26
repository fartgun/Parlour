// Tic Tac Toe, first to three rounds. Past Easy each side's fourth mark rubs
// out its first. Rules in rules.js, turns in core/versus.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { setting } from '../../core/settings.js';
import { replay } from '../../core/shell.js';
import { versus } from '../../core/versus.js';
import * as rules from './rules.js';

const { NEED, fading } = rules;
// drawn as brush strokes, printed twice like everything else
const STROKE = ['<path d="M24 22 76 78"/><path d="M77 23 23 77"/>', '<path d="M52 20a30 30 0 1 0 8 2"/>'];
const mark = (s, cls = '') => `<svg class="tt-mark tt-mark--${s} ${cls}" viewBox="0 0 100 100" aria-hidden="true"><g class="tt-ghost">${STROKE[s]}</g><g>${STROKE[s]}</g></svg>`;
const mini = (list) => `<div class="tt-mini">${list.map(v => `<i>${v ? mark(v % 10 - 1, v > 10 ? 'is-fading' : '') : ''}</i>`).join('')}</div>`;
const INTRO = [
  { art: mini([1, 2, 0, 2, 1, 0, 0, 0, 1]), text: 'Three in a line wins the round. First to three rounds wins.' },
  { art: mini([11, 0, 2, 0, 1, 2, 1, 0, 0]), text: 'On Medium and Hard you only get three marks. The faint one goes when you play your next.' },
];

export function mount(root, { exit, vs }) {
  const cells = Array.from({ length: 9 }, (_, i) => h('button', { class: 'vs-sq tt-cell', 'data-i': i, onclick: () => tap(i) }));
  const strike = h('div', { class: 'tt-strike', hidden: true });
  const grid = h('div', { class: 'tt-grid' }, cells, strike);
  const pips = h('div', { class: 'tt-pips' });
  const board = h('div', { class: 'tt-board' }, grid, pips);
  let s = 90, showing = null; // the finished round, while it's still on the board

  const T = versus(root, { vs,
    id: 'tictactoe', title: 'Tic Tac Toe', noun: 'match', exit, rules, board, intro: INTRO,
    names: ['Cross', 'Nought'], undo: true, options: () => ({ classic: setting('tictactoeClassic') }),
    hints: { easy: null, medium: 5, hard: 3 }, undos: { easy: null, medium: 5, hard: 2 },
    chip: (k) => mark(k), score: (S) => S.wins,
    note: (S) => showing ? (showing.win < 0 ? 'Nobody’s round' : showing.win === T.me && !T.pair() ? 'Your round!' : `${T.nameOf(showing.win)} takes the round`) : null,
    fit(w, ht) { s = Math.floor(Math.min((w - 26) / 3, (ht - 60) / 3, 130)); board.style.setProperty('--s', s + 'px'); },
    draw(entrance) { showing = null; paint(T.S.at); if (entrance) replay(grid, 'is-new'); },
    show(S, i, was) {
      const at = S.done ? S.done.at : S.at, who = was.turn, gone = fading(was, who);
      paint(at);
      const el = cells[i].querySelector('.tt-mark'); el?.classList.add('is-in');
      if (gone >= 0) { cells[gone].innerHTML = mark(who, 'is-out'); }
      sfx.pencil(); setTimeout(() => sfx.ink(), 110);
      if (!S.done) return 280;
      showing = S.done; cells.forEach(c => c.classList.remove('is-open'));
      if (S.done.line) {
        setTimeout(() => {
          draw3(S.done.line, S.done.win);
          sfx.match(S.wins[S.done.win] * 2); haptic(24); T.cheer(1 - S.done.win, false); T.cheer(S.done.win, true);
        }, 300);
      }
      if (S.over) return 900;
      setTimeout(() => { if (showing === S.done) { sfx.flip(); showing = null; paint(S.at); replay(grid, 'is-new'); } }, 1500);
      return 1750;
    },
    ready() {
      const S = T.S;
      if (S.over) { showing = null; paint(S.at); if (S.done?.line) draw3(S.done.line, S.done.win); return; }
      paint(S.at);
    },
    hint: (i) => replay(cells[i], 'is-hint'),
    ending: (S, foe) => ({ title: `${Math.max(...S.wins)} to ${Math.min(...S.wins)}.`, line: S.over.win ? `${foe} took ${S.wins[1]} rounds. ${S.fade ? 'Watch the faint mark: what it was blocking is about to open up.' : 'The middle square is in the most lines.'}` : `You beat ${foe} in ${S.round} rounds.`, delay: 400 }),
  });
  function paint(at) {
    const S = T.S, live = T.mine() && !showing;
    strike.hidden = true;
    cells.forEach((el, i) => {
      const who = at[0].includes(i) ? 0 : at[1].includes(i) ? 1 : -1, faint = who >= 0 && !showing && !S.over && fading(S, who) === i;
      el.innerHTML = who >= 0 ? mark(who, faint ? 'is-fading' : '') : '';
      el.classList.toggle('is-open', live && who < 0);
      el.setAttribute('aria-label', `Row ${Math.floor(i / 3) + 1}, column ${i % 3 + 1}, ${who < 0 ? 'empty' : T.names[who] + (faint ? ', about to go' : '')}`);
    });
    const dots = (who) => Array.from({ length: NEED }, (_, k) => `<i class="tt-pip tt-pip--${who}${k < S.wins[who] ? ' is-on' : ''}"></i>`).join('');
    pips.innerHTML = dots(1) + '<span class="mono">' + `Round ${showing && !S.over ? S.round - 1 : S.round}` + '</span>' + dots(0);
  }
  function draw3(line, who) {
    const a = line[0], b = line[2], c = (i) => [(i % 3 + .5) * s, (Math.floor(i / 3) + .5) * s], [ax, ay] = c(a), [bx, by] = c(b);
    const len = Math.hypot(bx - ax, by - ay) + s * .7, ang = Math.atan2(by - ay, bx - ax);
    strike.className = `tt-strike tt-strike--${who}`;
    strike.style.cssText = `width:${len}px;left:${(ax + bx) / 2 - len / 2}px;top:${(ay + by) / 2 - 5}px;rotate:${ang}rad`;
    strike.hidden = false; replay(strike, 'is-in');
  }
  function tap(i) {
    if (!T.mine()) return;
    if (cells[i].firstChild) { sfx.nope(); replay(cells[i], 'is-no'); return; }
    T.act(i);
  }
  return () => T.dispose();
}
