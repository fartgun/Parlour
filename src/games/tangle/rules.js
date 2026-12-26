// Tangle: snakes in long grass. Everyone eats seeds and grows; run your nose
// into somebody else and you scatter into seeds yourself. A snake is a list
// of points, newest first, STEP apart: [x, y, x, y, ...].
import { rnd, clamp } from '../../core/chance.js';

export const WIDE = 100, TALL = 130, FIELD = 135, STEP = 1.7;
export const LEVELS = {
  easy: { label: 'Easy', sub: 'reach 80', goal: 80, foes: 6, pace: 21, foePace: 15.5, wits: .35, most: 45, lives: 3 },
  medium: { label: 'Medium', sub: 'reach 130', goal: 130, foes: 8, pace: 23, foePace: 19.5, wits: .7, most: 80, lives: 2 },
  hard: { label: 'Hard', sub: 'reach 180', goal: 180, foes: 10, pace: 25, foePace: 22.5, wits: 1, most: 130, lives: 2 },
};
const SEEDS = 85, TURN = 4.4, DASH = 1.7, START = 12;
export const WHO = ['frog', 'fox', 'owl', 'hedgehog', 'bear', 'cat', 'bunny', 'raccoon', 'redpanda', 'deer'];
export const fat = (s) => 2.1 + Math.min(1.6, s.long * .013);

const r1 = (v) => Math.round(v * 10) / 10;
export function newGame(level, seed) {
  const L = LEVELS[level], S = { r: seed, level, me: null, foes: [], seeds: [], lives: L.lives, out: 0, age: 0, over: 0, most: START };
  S.me = snake(0, 0, -Math.PI / 2, START);
  for (let i = 0; i < L.foes; i++) S.foes.push(arrive(S, i));
  while (S.seeds.length < SEEDS) sow(S);
  return S;
}
function snake(x, y, a, long) { const pts = []; for (let i = 0; i < long; i++) pts.push(r1(x - Math.cos(a) * i * STEP), r1(y - Math.sin(a) * i * STEP)); return { x, y, a, to: a, long, eaten: 0, pts, part: 0, dash: false, gone: 0 }; }
function arrive(S, i) {
  let x = 0, y = 0;
  for (let n = 0; n < 30; n++) { const a = rnd(S) * 6.283, d = Math.sqrt(rnd(S)) * (FIELD - 22); x = Math.cos(a) * d; y = Math.sin(a) * d; if (Math.hypot(x - S.me.x, y - S.me.y) > 75) break; }
  const s = snake(x, y, rnd(S) * 6.283, 8 + Math.floor(rnd(S) * LEVELS[S.level].most * .4)); s.i = i; s.think = rnd(S); return s;
}
function sow(S) { const a = rnd(S) * 6.283, d = Math.sqrt(rnd(S)) * (FIELD - 5); S.seeds.push([r1(Math.cos(a) * d), r1(Math.sin(a) * d), 1]); }
const gap = (a, b) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return d; };

function crawl(S, s, pace, dt) {
  const quick = s.dash && s.long > START;
  s.a += clamp(gap(s.a, s.to), -TURN * dt, TURN * dt);
  const go = pace * (quick ? DASH : 1) * dt; s.x += Math.cos(s.a) * go; s.y += Math.sin(s.a) * go; s.part += go;
  while (s.part >= STEP) { s.part -= STEP; s.pts.unshift(r1(s.x), r1(s.y)); if (s.pts.length > s.long * 2) s.pts.length = s.long * 2; }
  // dashing burns a seed now and then, and drops it behind
  if (quick) { s.burn = (s.burn || 0) + dt; if (s.burn > .34) { s.burn = 0; s.long--; const n = s.pts.length; S.seeds.push([s.pts[n - 2], s.pts[n - 1], 1]); } }
  const reach = fat(s) + 2.6; let ate = 0;
  for (let i = S.seeds.length - 1; i >= 0; i--) { const q = S.seeds[i]; if (Math.abs(q[0] - s.x) < reach && Math.hypot(q[0] - s.x, q[1] - s.y) < reach) { ate += q[2]; S.seeds[i] = S.seeds[S.seeds.length - 1]; S.seeds.pop(); } }
  s.long += ate; return ate;
}
// does a point touch this body? (from the k-th point on)
function hits(s, x, y, r) { const R = (r + fat(s)) * .82; if (s.gone) return false; for (let i = 0; i < s.pts.length; i += 2) if (Math.abs(s.pts[i] - x) < R && (s.pts[i] - x) ** 2 + (s.pts[i + 1] - y) ** 2 < R * R) return true; return false; }
function think(S, s, all) {
  const L = LEVELS[S.level];
  // look along a few headings and take the clearest that leads somewhere good
  let want = s.to, best = -Infinity, food = null, near = 60;
  for (const q of S.seeds) { const d = Math.hypot(q[0] - s.x, q[1] - s.y) / q[2] ** .5; if (d < near && Math.abs(gap(s.a, Math.atan2(q[1] - s.y, q[0] - s.x))) < 1.9) { near = d; food = q; } }
  let goal = food ? Math.atan2(food[1] - s.y, food[0] - s.x) : s.a + (rnd(S) - .5);
  // the sharper ones cut across your nose when you're close
  const dm = Math.hypot(S.me.x - s.x, S.me.y - s.y);
  if (!S.out && L.wits > .6 && s.i % 3 === 0 && dm < 45) { const ahead = 10 + dm * .5; goal = Math.atan2(S.me.y + Math.sin(S.me.a) * ahead - s.y, S.me.x + Math.cos(S.me.a) * ahead - s.x); s.dash = L.wits === 1 && s.long > 30 && dm < 28; } else s.dash = false;
  const far = 9 + 12 * L.wits;
  for (const turn of [0, .35, -.35, .8, -.8, 1.4, -1.4, 2.2, -2.2]) {
    const a = goal + turn; let score = -Math.abs(turn) * 1.5 - Math.abs(gap(s.a, a)) * .3;
    for (const d of [4.5, far * .55, far]) { const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d; if (Math.hypot(x, y) > FIELD - 5) score -= 30 / d; for (const o of all) if (o !== s && hits(o, x, y, fat(s) + 1)) { score -= 90 / d; break; } }
    if (score > best) { best = score; want = a; }
  }
  s.to = want;
}
function scatter(S, s) { for (let i = 0; i < s.pts.length; i += 6) if (S.seeds.length < 420) S.seeds.push([r1(s.pts[i] + (rnd(S) - .5) * 3), r1(s.pts[i + 1] + (rnd(S) - .5) * 3), 2]); }

// One tick (60 a second). Returns a list of what happened.
export function step(S, dt) {
  const ev = [], L = LEVELS[S.level], me = S.me; if (S.over > 0) return ev;
  S.age += dt;
  const all = S.out ? S.foes : [me, ...S.foes];
  for (const f of S.foes) {
    if (f.gone) { f.gone -= dt; if (f.gone <= 0) S.foes[f.i] = arrive(S, f.i); continue; }
    f.think -= dt; if (f.think <= 0) { f.think = .1 + .16 * (1 - L.wits); think(S, f, all); }
    crawl(S, f, L.foePace, dt); if (f.long > L.most) f.long = L.most;
  }
  if (S.out) { S.out -= dt; if (S.out <= 0 && !S.over) { S.out = 0; back(S); ev.push({ e: 'back' }); } }
  else {
    const ate = crawl(S, me, L.pace, dt); if (ate) ev.push({ e: 'eat', n: ate });
    S.most = Math.max(S.most, me.long);
    if (me.long >= L.goal) { S.over = 1; ev.push({ e: 'won' }); return ev; }
  }
  // noses
  for (const f of S.foes) {
    if (f.gone) continue;
    const by = Math.hypot(f.x, f.y) > FIELD ? 'edge' : !S.out && !S.safe && hits(me, f.x, f.y, fat(f)) ? 'me' : S.foes.some(o => o !== f && hits(o, f.x, f.y, fat(f))) ? 'foe' : null;
    if (by) { scatter(S, f); ev.push({ e: 'burst', by, i: f.i, x: f.x, y: f.y, n: f.long }); f.gone = 3; f.pts = []; }
  }
  S.safe = Math.max(0, (S.safe || 0) - dt);
  if (!S.out && (Math.hypot(me.x, me.y) > FIELD || (!S.safe && S.foes.some(o => hits(o, me.x, me.y, fat(me)))))) {
    scatter(S, me); S.lives--; S.out = 1.3; ev.push({ e: S.lives ? 'hurt' : 'lost', x: me.x, y: me.y }); if (!S.lives) S.over = -1;
  }
  while (S.seeds.length < SEEDS) sow(S);
  return ev;
}
// You come back half as long, in the emptiest spot.
function back(S) {
  let bx = 0, by = 0, most = -1;
  for (let n = 0; n < 24; n++) { const a = rnd(S) * 6.283, d = rnd(S) * FIELD * .7, x = Math.cos(a) * d, y = Math.sin(a) * d; const room = Math.min(80, ...S.foes.filter(f => !f.gone).map(f => { let m = 1e9; for (let i = 0; i < f.pts.length; i += 6) m = Math.min(m, Math.hypot(f.pts[i] - x, f.pts[i + 1] - y)); return m; })); if (room > most) { most = room; bx = x; by = y; } }
  S.me = snake(bx, by, Math.atan2(-by, -bx), Math.max(START, Math.floor(S.me.long * .6))); S.safe = 1.6;
}
export const place = (S) => 1 + S.foes.filter(f => !f.gone && f.long > S.me.long).length;
