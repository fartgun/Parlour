// Rollaway: a hedgehog, rolled up tight, on a path through the sky. The path
// is rows of five tiles, each row a word of five letters: '#' tile, '.' gap,
// 'o' boulder, 'b' berry, '^' a springboard that throws you over missing rows.
import { rnd, clamp } from '../../core/chance.js';

export const LANES = 5, LONG = 4, TILE = 2; // a tile's length and width
export const LEVELS = {
  easy: { label: 'Easy', sub: '600 m', goal: 600, pace: [13, 18], bare: .16, rocks: .05, lives: 3 },
  medium: { label: 'Medium', sub: '1000 m', goal: 1000, pace: [15, 23], bare: .34, rocks: .08, lives: 3 },
  hard: { label: 'Hard', sub: '1500 m', goal: 1500, pace: [17, 28], bare: .5, rocks: .1, lives: 2 },
};
export const JUMP = LONG * 4; // how far a springboard carries

export function newGame(level, seed) {
  const S = { r: seed, level, z: 0, x: 0, to: 0, rows: [], first: 0, lane: 2, spring: 0, air: 0, lives: LEVELS[level].lives, safe: 0, fall: 0, berries: 0, over: 0 };
  for (let i = 0; i < 8; i++) S.rows.push('#####');
  while (S.rows.length < 40) lay(S);
  return S;
}
// Lay one more row. `lane` is a way through that always exists.
function lay(S) {
  const L = LEVELS[S.level], i = S.first + S.rows.length, far = Math.min(1, i * LONG / L.goal);
  if (S.spring > 0) { S.spring--; S.rows.push(S.spring === 0 ? '#####' : '.....'); return; }
  const was = S.lane;
  if (rnd(S) < .5) S.lane = clamp(S.lane + (rnd(S) < .5 ? -1 : 1), 0, LANES - 1);
  if (i * LONG > L.goal + 20) { S.rows.push('#####'); return; }
  if (i > 14 && i % 17 === 0) { S.rows.push('^^^^^'); S.spring = 4; return; }
  const row = [];
  for (let x = 0; x < LANES; x++) {
    const way = x === S.lane || x === was, r = rnd(S);
    row.push(way ? (x === S.lane && r < .22 ? 'b' : '#') : r < L.bare * (.6 + .8 * far) ? '.' : r > 1 - L.rocks * (.5 + far) ? 'o' : '#');
  }
  S.rows.push(row.join(''));
}
export const pace = (S) => { const L = LEVELS[S.level]; return L.pace[0] + (L.pace[1] - L.pace[0]) * Math.min(1, S.z / L.goal); };
export const rowAt = (S, z) => S.rows[Math.floor(z / LONG) - S.first] || '#####';
export const laneX = (l) => (l - (LANES - 1) / 2) * TILE;
export const height = (S) => (S.air > 0 ? Math.sin(Math.PI * (1 - S.air / JUMP)) * 3 : 0);
// Returns null, 'berry', 'spring', 'land', 'fell', 'bumped', 'lost' or 'won'.
export function step(S, dt) {
  if (S.over > 0) { S.z += pace(S) * dt * .6; return null; }
  if (S.fall > 0) { S.fall -= dt; if (S.over || S.fall > 0) return null; rise(S); return null; }
  if (S.over) return null;
  const go = pace(S) * dt; S.z += go; S.safe = Math.max(0, S.safe - dt);
  S.x += clamp(S.to - S.x, -16 * dt, 16 * dt);
  while ((S.first + 3) * LONG < S.z) { S.rows.shift(); S.first++; lay(S); }
  if (S.z >= LEVELS[S.level].goal) { S.over = 1; return 'won'; }
  if (S.air > 0) { S.air -= go; if (S.air > 0) return null; S.air = 0; return 'land'; }
  let lane = Math.round(S.x / TILE + (LANES - 1) / 2); const i = Math.floor(S.z / LONG) - S.first, row = S.rows[i];
  // it can hang a little way over an edge before it goes
  if (row[lane] === '.' || row[lane] == null) { const l = lane + (S.x > laneX(lane) ? 1 : -1); if (row[l] && row[l] !== '.' && Math.abs(S.x - laneX(l)) < TILE / 2 + .35) lane = l; }
  const k = row[lane];
  if (k === '^') { S.air = JUMP - (S.z % LONG); return 'spring'; }
  if (k === 'b') { S.rows[i] = row.slice(0, lane) + '#' + row.slice(lane + 1); S.berries++; return 'berry'; }
  if (S.safe) return null;
  if (k === '.' || k == null) return hurt(S, 'fell');
  // a boulder sits in the middle of its tile
  if (k === 'o' && Math.abs(S.x - laneX(lane)) < .85 && Math.abs(S.z % LONG - LONG / 2) < 1) { S.rows[i] = row.slice(0, lane) + '#' + row.slice(lane + 1); return hurt(S, 'bumped'); }
  return null;
}
function hurt(S, how) { S.lives--; S.fall = how === 'fell' ? .75 : .35; if (!S.lives) { S.over = -1; return 'lost'; } return how; }
// back on the path, on a tile, with a moment's grace
function rise(S) {
  S.fall = 0; S.safe = 1.8;
  const here = rowAt(S, S.z + LONG), good = [2, 1, 3, 0, 4].filter(l => here[l] !== '.' && here[l] !== 'o');
  if (good.length) S.x = S.to = laneX(good.sort((a, b) => Math.abs(laneX(a) - S.x) - Math.abs(laneX(b) - S.x))[0]);
}
