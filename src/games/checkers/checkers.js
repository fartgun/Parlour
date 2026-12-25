// Checkers: jump the animal's pieces, and get yours to the far side for a
// crown. Rules and the animals' play live in rules.js, turns in core/versus.js.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { replay } from '../../core/shell.js';
import { versus, slide } from '../../core/versus.js';
import { noteFeat } from '../../core/achievements.js';
import * as rules from './rules.js';

const piece = (v) => `<svg class="ck-man ck-man--${v > 0 ? 0 : 1}" viewBox="0 0 100 100" aria-hidden="true"><ellipse class="ck-side" cx="50" cy="60" rx="41" ry="33"/><ellipse cx="50" cy="46" rx="41" ry="33"/><ellipse class="ck-ring" cx="50" cy="46" rx="28" ry="21"/>
  ${Math.abs(v) === 2 ? '<path class="ck-crown" d="M27 56 23 28l15 11L50 20l12 19 15-11-4 28z"/>' : ''}</svg>`;
const mini = (list) => `<div class="ck-mini">${list.map((v, i) => `<i class="${(i + (i >> 2)) % 2 ? 'is-dark' : ''}">${v ? piece(v) : ''}</i>`).join('')}</div>`;
const INTRO = [
  { art: mini([0, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0]), text: 'Pieces go forward, corner to corner. Jump over an animal’s piece to take it.' },
  { art: mini([0, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0]), text: 'If you can jump, you must, and one piece can jump several in a turn.' },
  { art: mini([0, 2, 0, 0, 0, 0, 0, 0]), text: 'Reach the far side for a crown. Kings go backwards too.' },
];

export function mount(root, { exit, vs }) {
  const squares = Array.from({ length: 64 }, (_, i) => ((i >> 3) + i) % 2
    ? h('button', { class: 'vs-sq ck-sq is-dark', 'data-i': i, onclick: () => tap(i) }) : h('span', { class: 'ck-sq' }));
  const board = h('div', { class: 'vs-frame ck-frame' }, h('div', { class: 'ck-grid' }, squares));
  let picked = -1, chain = 0;

  const T = versus(root, { vs,
    id: 'checkers', title: 'Checkers', noun: 'game', exit, rules, board, intro: INTRO,
    names: ['Red', 'Cream'], undo: true, slow: true,
    hints: { easy: null, medium: 5, hard: 3 }, undos: { easy: null, medium: 5, hard: 2 },
    chip: (s) => piece(s ? -1 : 1), score: (S) => [rules.left(S, 0), rules.left(S, 1)],
    note: (S) => S.over || !T.mine() ? null : S.chain >= 0 ? 'Jump again!' : rules.moves(S)[0]?.over != null ? (T.pair() ? `${T.nameOf(S.turn)} must jump` : 'You must jump') : null,
    fit(w, ht) { board.style.setProperty('--s', Math.floor(Math.min(w - 18, ht - 18, 560) / 8) + 'px'); },
    draw(entrance) { picked = -1; chain = 0; T.S.b.forEach((v, i) => put(i, v)); if (entrance) replay(board, 'is-new'); },
    show(S, m, was) {
      picked = -1;
      const v = was.b[m.from], crowned = S.b[m.to] !== v;
      put(m.from, 0); put(m.to, v);
      slide(squares[m.to].firstChild, squares[m.from], { ms: m.over != null ? 260 : 190, lift: m.over != null ? 26 : 0 });
      if (m.over == null) { chain = 0; sfx.place(); }
      else {
        const taken = squares[m.over].firstChild;
        setTimeout(() => { taken?.classList.add('is-gone'); sfx.match(chain++); if (was.turn === T.me) haptic(18); setTimeout(() => { if (T.S === S) put(m.over, 0); }, 200); }, 180);
        T.cheer(was.turn, true);
      }
      if (crowned) setTimeout(() => { if (T.S !== S) return; put(m.to, S.b[m.to]); replay(squares[m.to], 'is-crowned'); sfx.combo(2); haptic(30); if (was.turn === T.me && !T.pair()) toast('Crowned! It can go backwards now'); }, 230);
      return (m.over != null ? 420 : 230) + (crowned ? 200 : 0);
    },
    ready() {
      const S = T.S, can = T.mine() ? rules.moves(S) : [];
      if (S.chain >= 0 && T.mine()) picked = S.chain;
      const starts = new Set(can.map(m => m.from)), must = can[0]?.over != null;
      if (picked >= 0 && !starts.has(picked)) picked = -1;
      if (picked < 0 && starts.size === 1 && must) picked = can[0].from;
      const to = new Set(can.filter(m => m.from === picked).map(m => m.to));
      squares.forEach((el, i) => {
        if (!el.matches('button')) return;
        el.classList.toggle('is-must', must && starts.has(i) && i !== picked);
        el.classList.toggle('is-can', starts.has(i));
        el.classList.toggle('is-picked', i === picked);
        el.classList.toggle('is-to', to.has(i));
        el.classList.toggle('is-last', S.last?.from === i || S.last?.to === i);
        const v = S.b[i];
        el.setAttribute('aria-label', `${'abcdefgh'[i & 7]}${8 - (i >> 3)}, ${v ? `${T.names[v > 0 ? 0 : 1]} ${Math.abs(v) === 2 ? 'king' : 'piece'}` : 'empty'}${to.has(i) ? ', can move here' : ''}`);
      });
    },
    hint(m) { picked = m.from; T.refresh(); replay(squares[m.to], 'is-hint'); },
    onEnd(S, pair) { if (!pair && S.over.win === 0) noteFeat('checkers.left', rules.left(S, 0)); },
    ending: (S, foe) => S.over.win < 0 ? { line: 'Forty moves each without a jump, so nobody wins. Your streak is safe.' }
      : { title: S.over.win ? `${foe} wins.` : 'Board cleared.', line: S.over.win ? `${rules.left(S, 0) ? 'You had nowhere left to go' : 'That was your last piece'}. Keeping your back row at home stops them getting kings.` : `You beat ${foe} with ${rules.left(S, 0)} left.` },
  });
  function put(i, v) { squares[i].innerHTML = v ? piece(v) : ''; }
  function tap(i) {
    if (!T.mine()) return;
    const can = rules.moves(T.S), m = can.find(x => x.from === picked && x.to === i);
    if (m) return T.act(m);
    if (can.some(x => x.from === i)) { picked = picked === i && T.S.chain < 0 ? -1 : i; if (picked >= 0) sfx.pick(); return refresh(); }
    if (T.S.b[i] && (T.S.b[i] > 0) === (T.S.turn === 0)) {
      sfx.nope(); replay(squares[i], 'is-no');
      if (can[0]?.over != null) { toast('A jump has to be taken'); squares.forEach((el, k) => { if (can.some(x => x.from === k)) replay(el, 'is-hint'); }); }
    } else if (picked >= 0 && T.S.chain < 0) { picked = -1; refresh(); }
  }
  const refresh = () => T.refresh();
  return () => T.dispose();
}
