// Chess against an animal, or two people on one phone. The rules and the
// animals' play live in rules.js, the board in board.js.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { setting } from '../../core/settings.js';
import { replay } from '../../core/shell.js';
import { versus } from '../../core/versus.js';
import { noteFeat } from '../../core/achievements.js';
import { chessBoard, askPromo, pieceSVG } from './board.js';
import * as rules from './rules.js';

const mini = (list, to = [], how = 'is-to') => `<div class="ch-mini">${list.map((c, i) => `<i class="${(i + (i >> 2)) % 2 ? 'is-dark' : ''}${to.includes(i) ? ' ' + how : ''}">${pieceSVG(c)}</i>`).join('')}</div>`;
const INTRO = [
  { art: mini(['.', '.', '.', '.', '.', '.', '.', '.', '.', 'N', '.', '.'], [0, 2, 7]), text: 'Tap a piece to see everywhere it can go, then tap where you want it.' },
  { art: mini(['r', '.', '.', '.', '.', '.', '.', '.', 'K', '.', '.', '.'], [8], 'is-red'), text: 'A red king is in check, and has to be got out of it straight away.' },
  { art: mini(['.', 'k', '.', '.', '.', 'Q', '.', '.', '.', 'K', '.', '.'], [1]), text: 'Attack their king so it can’t get away and that’s checkmate: you win.' },
];
const DRAWN = { stalemate: 'No legal move, but no check either: that’s stalemate.', fifty: 'Fifty moves each without a pawn moving or anything taken.', few: 'There aren’t enough pieces left to checkmate anyone.', repeat: 'The same position came up three times.' };

export function mount(root, { exit, vs }) {
  let picked = -1;
  const board = chessBoard(tap);
  const mover = (S) => S.turn === S.white ? 1 : -1;
  const kingAt = (S) => S.b.indexOf(mover(S) > 0 ? 'K' : 'k');

  const T = versus(root, { vs,
    id: 'chess', title: 'Chess', noun: 'game', exit, rules, board: board.el, intro: INTRO,
    names: ['White', 'Black'], undo: true, slow: true, pace: 650, options: (level) => ({ black: setting('chessBlack') && level !== 'pair' }),
    hints: { easy: null, medium: 5, hard: 3 }, undos: { easy: null, medium: 5, hard: 2 },
    chip: (s) => pieceSVG((T?.S.white ?? 0) === s ? 'P' : 'p'),
    score: (S) => { const n = rules.lead(S); return [n > 0 ? '+' + n : '', n < 0 ? '+' + -n : '']; },
    note: (S) => S.over ? null : S.check ? (T.mine() && !T.pair() ? 'Check! Save your king' : `Check! ${T.pair() ? T.nameOf(S.turn) + ' to play' : vs ? 'Waiting for ' + T.nameOf(1 - T.me) : T.nameOf(1) + ' is thinking'}`) : null,
    fit: board.fit, vsTitle: () => 'Checkmate.',
    draw(entrance) { picked = -1; board.draw(T.S.b, !T.pair() && T.S.white !== T.me, entrance); },
    show(S, m, was) {
      picked = -1;
      const took = board.move(S.b, was.b, m), mineNow = was.turn === T.me;
      board.marks({ b: S.b, last: S.last });
      setTimeout(() => {
        if (T.S !== S) return;
        if (S.check) { sfx.boom(); haptic(24); } else if (took && mineNow) haptic(14);
        if (m.promo) sfx.combo(3);
        if (took) T.cheer(was.turn, true);
      }, 190);
      return 260;
    },
    ready() {
      const S = T.S, can = T.mine() ? rules.moves(S) : [];
      if (!can.some(m => m.from === picked)) picked = -1;
      board.marks({ b: S.b, can, picked, last: S.last, check: S.check ? kingAt(S) : -1 });
    },
    hint(m) { picked = m.from; T.refresh(); replay(board.cells[m.to], 'is-hint'); },
    onEnd(S, pair) { if (!pair && S.over.win === 0) noteFeat('chess.quick', Math.max(0, 100 - Math.ceil(S.n / 2))); },
    ending: (S, foe) => S.over.win < 0 ? { line: DRAWN[S.over.why] + (T.pair() ? '' : ' Your streak is safe.') }
      : { title: 'Checkmate.', delay: 1100, fewest: Math.ceil(S.n / 2), countName: 'moves', stamp: 'Checkmate', line: S.over.win ? `${foe} got your king. Undo the last few moves in your head: where could it have run?` : `You beat ${foe} in ${Math.ceil(S.n / 2)} moves.`, pairLine: `Checkmate in ${Math.ceil(S.n / 2)} moves. Swap sides?` },
  });
  function tap(i) {
    if (!T.mine()) return;
    const S = T.S, can = rules.moves(S), go = can.filter(m => m.from === picked && m.to === i);
    if (go.length === 1) return T.act(go[0]);
    if (go.length) return askPromo(root, mover(S) > 0, (k) => T.act(go.find(m => m.promo === k)));
    if (can.some(m => m.from === i)) { picked = picked === i ? -1 : i; if (picked >= 0) sfx.pick(); return T.refresh(); }
    const p = S.b[i], own = p !== '.' && (p === p.toUpperCase()) === (mover(S) > 0);
    if (own) { sfx.nope(); replay(board.cells[i], 'is-no'); if (S.check) toast('Your king is in check: that piece can’t help'); }
    else if (picked >= 0) { picked = -1; T.refresh(); }
  }
  return () => T.dispose();
}
