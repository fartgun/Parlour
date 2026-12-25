// Four in a Row rules and the animals' play, kept free of the page (the shape
// every versus game shares is described in core/versus.js).
import { checked, pick } from '../../core/dice.js';
export const COLS = 7, ROWS = 6;

// ahead: moves the animal looks ahead. slip: how often it plays without looking.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Bunny', foe: 'Bunny', art: 'bunny', ahead: 1, slip: .3 },
  medium: { label: 'Medium', sub: 'Raccoon', foe: 'Raccoon', art: 'raccoon', ahead: 3, slip: .14 },
  hard:   { label: 'Hard',   sub: 'Bear',  foe: 'Bear',  art: 'bear', ahead: 6, slip: .03 },
  pair:   { label: '2P', sub: 'One phone', casual: true },
};

// every line of four, and the lines through each square
const LINES = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
  const er = r + dr * 3, ec = c + dc * 3;
  if (er < ROWS && ec >= 0 && ec < COLS) LINES.push([0, 1, 2, 3].map(k => (r + dr * k) * COLS + c + dc * k));
}
const THROUGH = Array.from({ length: ROWS * COLS }, (_, i) => LINES.filter(l => l.includes(i)));

// b holds 0 for empty, 1 for you and 2 for the other side; row 0 is the top
export const newGame = () => ({ b: Array(ROWS * COLS).fill(0), turn: 0, last: -1, over: null });
const landing = (b, c) => { for (let r = ROWS - 1; r >= 0; r--) if (!b[r * COLS + c]) return r * COLS + c; return -1; };
export const moves = (S) => S.over ? [] : [...Array(COLS).keys()].filter(c => !S.b[c]);
const wins = (b, i) => THROUGH[i].find(l => l.every(j => b[j] === b[i]));

function apply(S, c) {
  const b = S.b.slice(), i = landing(b, c);
  b[i] = S.turn + 1;
  const line = wins(b, i);
  return { b, last: i, turn: 1 - S.turn, over: line ? { win: S.turn, line } : b.every(Boolean) ? { win: -1 } : null };
}
export const play = checked(moves, apply);

// ---- choosing a move ---------------------------------------------------------
const MIDDLE = [3, 2, 4, 1, 5, 0, 6];
function judge(b, me) {
  let s = 0;
  for (const l of LINES) {
    let a = 0, f = 0;
    for (const j of l) if (b[j] === me) a++; else if (b[j]) f++;
    if (a && f) continue;
    s += [0, 1, 6, 28][a] - [0, 1, 6, 28][f];
  }
  return s;
}
function search(b, me, depth, lo, hi) {
  if (!depth) return judge(b, me);
  let any = false;
  for (const c of MIDDLE) {
    if (b[c]) continue;
    any = true;
    const i = landing(b, c);
    b[i] = me;
    const v = wins(b, i) ? 10000 + depth : -search(b, 3 - me, depth - 1, -hi, -lo);
    b[i] = 0;
    if (v > lo) { lo = v; if (lo >= hi) return lo; }
  }
  return any ? lo : 0;
}
export function bot(S, level, rnd) {
  const { ahead, slip } = level === 'best' ? { ahead: 8, slip: 0 } : LEVELS[level], can = moves(S);
  // it never misses a four of its own, which would look silly
  const now = can.find(c => apply(S, c).over?.line);
  if (now != null) return now;
  if (rnd() < slip) return pick(can, rnd);
  const b = S.b.slice(), me = S.turn + 1;
  let best = -Infinity, top = [];
  for (const c of MIDDLE) {
    if (b[c]) continue;
    const i = landing(b, c);
    b[i] = me;
    // every move is weighed in full, so equal ones can be told apart
    const v = -search(b, 3 - me, ahead, -1e9, -best + 1);
    b[i] = 0;
    if (v > best) { best = v; top = [c]; } else if (v === best) top.push(c);
  }
  return level === 'best' ? top[0] : pick(top, rnd);
}
