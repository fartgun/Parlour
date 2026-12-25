// Hollow: an acorn bounces down the inside of a hollow tree. The shelves turn
// under it; the acorn itself only ever goes up and down. Each shelf is twelve
// slices: '#' to bounce on, '.' a gap, 'x' brambles.
import { rnd } from '../../core/chance.js';

export const SLICES = 12, SLICE = Math.PI * 2 / SLICES, APART = 36, FRONT = Math.PI / 2;
export const LEVELS = {
  easy: { label: 'Easy', sub: '20 shelves', goal: 20, gap: [3, 3], thorns: [0, 2], lives: 3, turning: 0 },
  medium: { label: 'Medium', sub: '35 shelves', goal: 35, gap: [2, 3], thorns: [1, 4], lives: 3, turning: 0 },
  hard: { label: 'Hard', sub: '50 shelves', goal: 50, gap: [2, 2], thorns: [1, 4], lives: 3, turning: .35 },
};
const FALL = 210, HOP = -88, FASTEST = 118;
export const SMASH = 3; // shelves fallen past in one go before the acorn breaks one

export function newGame(level, seed) {
  const S = { r: seed, level, shelves: [], turn: 0, y: -14, vy: 0, at: 0, run: 0, lives: LEVELS[level].lives, safe: 0, age: 0, over: 0 };
  const L = LEVELS[level];
  let gapAt = 0;
  for (let i = 0; i < L.goal; i++) {
    const hard = i / L.goal, wide = L.gap[0] + Math.floor(rnd(S) * (L.gap[1] - L.gap[0] + 1)), was = gapAt;
    // not straight under the last gap, or the acorn would fall for ever
    gapAt = i ? (was + 3 + Math.floor(rnd(S) * (SLICES - 5))) % SLICES : 5;
    const s = Array(SLICES).fill('#');
    let n = i < 2 ? 0 : Math.round(L.thorns[0] + (L.thorns[1] - L.thorns[0]) * hard * (.6 + rnd(S) * .4));
    for (let tries = 0; n > 0 && tries < 40; tries++) { const k = Math.floor(rnd(S) * SLICES), under = (k - was + SLICES) % SLICES; if (s[k] === '#' && under > 3 && under < SLICES - 1) { s[k] = 'x'; n--; } }
    for (let k = 0; k < wide; k++) s[(gapAt + k) % SLICES] = '.';
    // now and then a second way through
    if (rnd(S) < .3) s[(gapAt + 6) % SLICES] = '.';
    S.shelves.push(s.join(''));
  }
  S.turn = FRONT - (2 * SLICE + SLICE / 2);
  return S;
}
// shelves near the bottom on Hard turn by themselves
export const turnOf = (S, i) => S.turn + (i > 8 && i % 4 === 3 ? LEVELS[S.level].turning * S.age * (i % 8 === 3 ? 1 : -1) : 0);
export function sliceAt(S, i) { const a = FRONT - turnOf(S, i), t = Math.PI * 2; return Math.floor((((a % t) + t) % t) / SLICE); }
// Returns null, 'hop', 'through', 'smash', 'hurt', 'lost' or 'won'.
export function step(S, dt) {
  if (S.over) return null;
  S.age += dt; S.safe = Math.max(0, S.safe - dt);
  const was = S.y; S.vy = Math.min(FASTEST, S.vy + FALL * dt); S.y += S.vy * dt;
  const line = S.at * APART;
  if (S.vy <= 0 || was > line || S.y < line) return null;
  if (S.at >= S.shelves.length) { S.over = 1; S.y = line; return 'won'; }
  const k = sliceAt(S, S.at), kind = S.shelves[S.at][k];
  if (kind === '.') { S.at++; S.run++; return 'through'; }
  if (S.run >= SMASH) { S.shelves[S.at] = '.'.repeat(SLICES); S.at++; S.run = 0; S.y = line; S.vy = HOP * .55; return 'smash'; }
  S.y = line; S.vy = HOP; S.run = 0;
  if (kind !== 'x' || S.safe) return 'hop';
  S.lives--; S.safe = 1;
  S.shelves[S.at] = S.shelves[S.at].slice(0, k) + '#' + S.shelves[S.at].slice(k + 1);
  if (!S.lives) { S.over = -1; return 'lost'; }
  return 'hurt';
}
