// Snake: eat berries, grow, don't run into yourself. Squares are numbered
// y * WIDE + x, and the body is a list of them, head first.
import { rnd } from '../../core/chance.js';

export const WIDE = 13, TALL = 16, CELLS = WIDE * TALL;
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
// `pace` is squares a second at the start and at the goal
export const LEVELS = {
  easy: { label: 'Easy', sub: 'open edges', goal: 20, pace: [4.6, 6.4], wrap: true, logs: 0 },
  medium: { label: 'Medium', sub: 'fenced in', goal: 28, pace: [5.4, 8], wrap: false, logs: 0 },
  hard: { label: 'Hard', sub: 'fence and logs', goal: 36, pace: [6, 9.2], wrap: false, logs: 7 },
};
const GOLD_EVERY = 6, GOLD_STAYS = 34; // berries between acorns, and the squares one waits for
const at = (x, y) => y * WIDE + x;

export function newGame(level, seed) {
  const S = { r: seed, level, body: [], dir: 1, turns: [], t: 0, food: -1, acorn: -1, wait: 0, eaten: 0, grow: 0, logs: [], over: 0 };
  for (let i = 0; i < 4; i++) S.body.push(at(5 - i, 8));
  // logs lie flat, two or three squares long, clear of the start and each other
  for (let n = 0, tries = 0; n < LEVELS[level].logs && tries < 400; tries++) {
    const long = 2 + Math.floor(rnd(S) * 2), flat = rnd(S) < .5;
    const x = 1 + Math.floor(rnd(S) * (WIDE - 2 - (flat ? long - 1 : 0))), y = 1 + Math.floor(rnd(S) * (TALL - 2 - (flat ? 0 : long - 1)));
    const log = Array.from({ length: long }, (_, i) => at(x + (flat ? i : 0), y + (flat ? 0 : i)));
    const near = (c) => { const cx = c % WIDE, cy = Math.floor(c / WIDE); return Math.abs(cy - 8) < 2 || S.logs.flat().some(o => Math.max(Math.abs(o % WIDE - cx), Math.abs(Math.floor(o / WIDE) - cy)) < 2); };
    if (log.some(near)) continue;
    S.logs.push(log); n++;
  }
  S.food = place(S);
  return S;
}
export const pace = (S) => { const L = LEVELS[S.level]; return L.pace[0] + (L.pace[1] - L.pace[0]) * Math.min(1, S.eaten / L.goal); };
export function next(S, from, dir) {
  const [dx, dy] = DIRS[dir]; let x = from % WIDE + dx, y = Math.floor(from / WIDE) + dy;
  if (LEVELS[S.level].wrap) { x = (x + WIDE) % WIDE; y = (y + TALL) % TALL; } else if (x < 0 || y < 0 || x >= WIDE || y >= TALL) return -1;
  return at(x, y);
}
function place(S) {
  const full = new Set([...S.body, ...S.logs.flat(), S.food, S.acorn]), free = [];
  for (let c = 0; c < CELLS; c++) if (!full.has(c)) free.push(c);
  return free.length ? free[Math.floor(rnd(S) * free.length)] : -1;
}
// Ask for a turn. Two can wait, so a quick corner isn't lost.
export function turn(S, dir) {
  const last = S.turns.length ? S.turns[S.turns.length - 1] : S.dir;
  if (dir === last || (dir + 2) % 4 === last || S.turns.length > 1) return false;
  S.turns.push(dir); return true;
}
// Move on by `dt` seconds. Returns what happened: 'eat', 'acorn', 'gone', 'won', 'lost'.
export function step(S, dt) {
  if (S.over) return null;
  S.t += dt * pace(S);
  if (S.t < 1) return null;
  S.t -= 1;
  if (S.turns.length) S.dir = S.turns.shift();
  const to = next(S, S.body[0], S.dir);
  const tail = S.grow > 0 ? S.body : S.body.slice(0, -1);
  if (to < 0 || tail.includes(to) || S.logs.some(l => l.includes(to))) { S.over = -1; S.t = 0; return 'lost'; }
  S.body.unshift(to);
  if (S.grow > 0) S.grow--; else S.body.pop();
  let what = null;
  if (to === S.food) {
    S.eaten++; S.grow++; S.food = -1; S.food = place(S); what = 'eat';
    if (S.eaten % GOLD_EVERY === 0 && S.acorn < 0) { S.acorn = place(S); S.wait = GOLD_STAYS; }
  } else if (to === S.acorn) { S.eaten += 3; S.acorn = -1; what = 'acorn'; }
  else if (S.acorn >= 0 && --S.wait <= 0) { S.acorn = -1; what = 'gone'; }
  if (S.eaten >= LEVELS[S.level].goal) { S.over = 1; return 'won'; }
  return what;
}
