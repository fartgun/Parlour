// Kickabout: football with discs. You and an animal take turns to flick one
// of four players at the ball. First to three goals. The animal plays flicks
// out in advance on a copy of the pitch and picks one that ends well.
import { rnd, wobble, clamp } from '../../core/chance.js';
import { slide, copy } from '../../core/discs.js';

export const W = 70, H = 100, GOAL = 13, PR = 5, BR = 3.1, FAST = 210, TO = 3, CUT = 9; // GOAL: half its width; CUT: how much the corners are cut off
// shake: the animal's aim (radians); push: its strength; wits: how many
// flicks it thinks through; top: how many of the best it picks from
export const LEVELS = {
  easy: { label: 'Easy', sub: 'the bunny', shake: .17, push: .25, wits: 14, top: 7 },
  medium: { label: 'Medium', sub: 'the bear', shake: .1, push: .16, wits: 36, top: 4 },
  hard: { label: 'Hard', sub: 'the raccoon', shake: .035, push: .07, wits: 90, top: 2 },
  pair: { label: '2 players', sub: 'One phone', casual: true },
};
export const FOES = { easy: ['bunny', 'Bunny'], medium: ['bear', 'Bear'], hard: ['raccoon', 'Raccoon'] };
const POSTS = [W / 2 - GOAL, W / 2 + GOAL];
const PITCH = {
  drag: 34, roll: .55, bounce: .86,
  wall(d) {
    let hard = 0; const r = d.r;
    if (d.x < r) { hard = -d.vx; d.x = r; d.vx = Math.abs(d.vx) * .75; } else if (d.x > W - r) { hard = d.vx; d.x = W - r; d.vx = -Math.abs(d.vx) * .75; }
    for (const top of [true, false]) {
      const deep = top ? r - d.y : d.y - (H - r); if (deep <= 0) continue;
      if (d.ball && Math.abs(d.x - W / 2) < GOAL) {
        // between the posts: in once it's right over the line
        if (deep > r * 2) { d.out = true; d.goal = top ? 0 : 1; d.vx = d.vy = 0; return 0; }
        for (const p of POSTS) {
          const dx = d.x - p, dy = d.y - (top ? 0 : H), l = Math.hypot(dx, dy); if (l >= r || !l) continue;
          const nx = dx / l, ny = dy / l, v = d.vx * nx + d.vy * ny; d.x = p + nx * r; d.y = (top ? 0 : H) + ny * r;
          if (v < 0) { d.vx -= 1.7 * v * nx; d.vy -= 1.7 * v * ny; hard = Math.max(hard, -v); }
        }
        continue;
      }
      hard = Math.max(hard, Math.abs(d.vy)); d.y = top ? r : H - r; d.vy = (top ? 1 : -1) * Math.abs(d.vy) * .75;
    }
    // the corners are cut off, so nothing gets stuck in one
    const nx = d.x < W / 2 ? 1 : -1, ny = d.y < H / 2 ? 1 : -1, in2 = ((nx > 0 ? d.x : W - d.x) + (ny > 0 ? d.y : H - d.y) - CUT) * Math.SQRT1_2;
    if (in2 < r) { const q = Math.SQRT1_2, v = (d.vx * nx + d.vy * ny) * q; d.x += nx * q * (r - in2); d.y += ny * q * (r - in2); if (v < 0) { d.vx -= 1.75 * v * nx * q; d.vy -= 1.75 * v * ny * q; hard = Math.max(hard, -v); } }
    return hard;
  },
};
// your four, from the bottom of the pitch; the animal's are the same mirrored
const LINE = [[35, 90], [17, 74], [53, 74], [35, 63]];
export function newGame(level, seed) {
  const S = { r: seed, level, score: [0, 0], turn: 0, phase: 'aim', discs: [], over: 0, wait: 0, flicks: 0 };
  lineUp(S, 0); return S;
}
const onAuto = (S) => S.turn === 1 && !LEVELS[S.level].casual;
function lineUp(S, first) {
  S.discs = [{ ball: 1, x: W / 2, y: H / 2, vx: 0, vy: 0, r: BR, m: .42 }];
  for (const side of [0, 1]) for (const [x, y] of LINE) S.discs.push({ side, x: side ? W - x : x, y: side ? H - y : y, vx: 0, vy: 0, r: PR, m: 1 });
  S.turn = first; S.phase = onAuto(S) ? 'think' : 'aim'; S.wait = 0; S.from = S.flicks;
}
export const ball = (S) => S.discs[0];
export function flick(S, i, a, power) {
  const d = S.discs[i]; if (!d || d.side !== S.turn || S.over || (S.phase !== 'aim' && S.phase !== 'think')) return false;
  const v = FAST * clamp(power, .05, 1); d.vx = Math.cos(a) * v; d.vy = Math.sin(a) * v; S.phase = 'roll'; S.flicks++; S.last = i; return true;
}

// ---------- the animal ----------
function ideas(S) {
  const b = ball(S), side = S.turn, to = side ? H : 0, list = [];
  S.discs.forEach((d, i) => {
    if (d.side !== side) return;
    // send the ball at the goal, at a corner of it, or off a side wall
    for (const [x, y] of [[W / 2, to], [W / 2 - 8, to], [W / 2 + 8, to], [-W / 2, to], [W * 1.5, to]]) {
      const l = Math.hypot(x - b.x, y - b.y), gx = b.x - (x - b.x) / l * (PR + BR) * .97, gy = b.y - (y - b.y) / l * (PR + BR) * .97, a = Math.atan2(gy - d.y, gx - d.x);
      if (Math.cos(a - Math.atan2(y - b.y, x - b.x)) < .15) continue;
      list.push({ i, a, p: 1 }, { i, a, p: .62 });
    }
    const a = Math.atan2(b.y - d.y, b.x - d.x); for (const da of [0, .12, -.12]) list.push({ i, a: a + da, p: .8 }, { i, a: a + da, p: .4 });
    // or just get back between the ball and its own goal
    const hx = W / 2 + (b.x - W / 2) * .4, hy = (H - to) + (b.y - (H - to)) * .35;
    list.push({ i, a: Math.atan2(hy - d.y, hx - d.x), p: Math.min(1, Math.sqrt(Math.hypot(hx - d.x, hy - d.y)) / 13) });
  });
  return list;
}
// How a flick would end for the side whose turn it is; higher is better.
export function tryOut(S, o) {
  const ds = copy(S.discs), d = ds[o.i], side = S.turn, v = FAST * o.p; d.vx = Math.cos(o.a) * v; d.vy = Math.sin(o.a) * v;
  for (let n = 0; n < 1500 && !ds[0].out && slide(ds, PITCH); n++);
  const b = ds[0]; if (b.out) return b.goal === side ? 100 : -120;
  const to = side ? H : 0, home = H - to;
  // how open the way to a goal is, past one side's players
  const open = (gy, who) => ds.reduce((n, q) => {
    if (q.side !== who) return n;
    const dx = W / 2 - b.x, dy = gy - b.y, l = Math.hypot(dx, dy), t = ((q.x - b.x) * dx + (q.y - b.y) * dy) / l;
    return t > 0 && t < l && Math.abs((q.x - b.x) * dy - (q.y - b.y) * dx) / l < PR + BR ? n * .35 : n;
  }, 1);
  const behind = (who, gy) => ds.some(q => q.side === who && Math.abs(q.y - gy) > Math.abs(b.y - gy) + 3 && Math.hypot(q.x - b.x, q.y - b.y) < 55);
  let s = (H - Math.abs(b.y - to)) * .25 - Math.abs(b.x - W / 2) * .08;
  if (behind(1 - side, home)) s -= open(home, side) * (30 - Math.abs(b.y - home) * .2);
  if (behind(side, to)) s += open(to, 1 - side) * 8;
  return s;
}
export function advise(S) { let top = null; for (const o of ideas(S)) { o.v = tryOut(S, o); if (!top || o.v > top.v) top = o; } return top; }
const minds = new WeakMap();
// a flick tried out each tick; true once the chosen one is played
function think(S) {
  const L = LEVELS[S.level]; let m = minds.get(S);
  if (!m) { const all = ideas(S), n = Math.min(L.wits, all.length); minds.set(S, m = { list: Array.from({ length: n }, (_, i) => all[Math.floor(i * all.length / n)]), i: 0 }); }
  S.wait++;
  if (m.i < m.list.length) {
    const o = m.list[m.i++]; o.v = tryOut(S, o);
    if (m.i === m.list.length) { m.list.sort((a, b) => b.v - a.v); S.plan = m.list[0]; }
    return false;
  }
  if (S.wait < 120) return false;
  minds.delete(S); S.plan = null;
  const near = m.list.slice(0, L.top).filter(q => q.v > m.list[0].v - 25), o = near[Math.floor(rnd(S) * near.length)];
  return flick(S, o.i, o.a + wobble(S) * L.shake, o.p * (1 + wobble(S) * L.push));
}

// One tick (a 120th of a second): null, or what happened.
export function step(S) {
  if (S.over) return null;
  if (S.phase === 'think') return think(S) ? { e: 'flick', i: S.last } : null;
  if (S.phase === 'cheer') { if (++S.wait > 170) { lineUp(S, 1 - S.turn); return { e: 'ready' }; } return null; }
  if (S.phase !== 'roll') return null;
  const ev = { e: 'roll', kick: 0, bump: 0, wall: 0 };
  const on = (k, a, b, hard) => { const w = k === 'wall' ? 'wall' : a.ball || b.ball ? 'kick' : 'bump'; ev[w] = Math.max(ev[w], hard); };
  let moving = true;
  for (let i = 0; i < 2 && moving; i++) moving = slide(S.discs, PITCH, on);
  const b = ball(S);
  if (b.out) {
    const g = b.goal; S.score[g]++; S.turn = g; S.wait = 0; for (const d of S.discs) d.vx = d.vy = 0;
    if (S.score[g] >= TO) { S.over = g ? -1 : 1; S.phase = 'over'; } else S.phase = 'cheer';
    return { ...ev, e: 'goal', who: g, by: S.discs[S.last].side };
  }
  // nobody has scored for ages: the ball goes back to the middle
  if (!moving && S.flicks - S.from >= 30) { lineUp(S, 1 - S.turn); return { ...ev, e: 'drop' }; }
  if (!moving) { S.turn = 1 - S.turn; S.phase = onAuto(S) ? 'think' : 'aim'; S.wait = 0; return { ...ev, e: 'done' }; }
  return ev;
}
