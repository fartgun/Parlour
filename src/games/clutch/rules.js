// Clutch: dragon eggs dropped into a nest. Two of the same egg that touch
// become one bigger egg, up to the one that hatches. This file is the nest's
// physics and the rules, with no DOM, and it always runs in fixed steps, so
// the same drops give the same nest on every device.
//
// The nest is 100 wide. y runs down: the rim is at RIM and the floor at FLOOR.
export const WIDE = 100, FLOOR = 122, RIM = 27, HOLD = 15;

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '7 steps', goal: 7, drops: [5, 4, 2],    shakes: 3 },
  medium: { label: 'Medium', sub: '8 steps', goal: 8, drops: [5, 4, 3, 1], shakes: 2 },
  hard:   { label: 'Hard',   sub: '9 steps', goal: 9, drops: [5, 4, 4, 2], shakes: 1 },
};
export const radius = (k) => 4.75 * 1.215 ** k;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// the nth egg the dragon brings, from the nest's seed
export function eggAt(level, seed, n) {
  const w = LEVELS[level].drops, r = rng(seed + n * 7919);
  r();
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let k = 0; k < w.length; k++) if ((x -= w[k]) < 0) return k;
  return 0;
}

// An egg: { id, k, x, y, vx, vy, a (turn), w (spin), age, up (steps spent over the rim) }
export const newNest = () => ({ eggs: [], id: 0, still: 0 });
export const copyNest = (S) => ({ ...S, eggs: S.eggs.map(e => ({ ...e })) });
export const clampX = (k, x) => Math.max(radius(k) + .1, Math.min(WIDE - radius(k) - .1, x));
export function dropEgg(S, k, x) {
  // a hair off centre, so an egg never balances on another's tip
  const e = { id: S.id++, k, x: clampX(k, x + (S.id % 2 ? .04 : -.04)), y: HOLD, vx: 0, vy: 30, a: 0, w: 0, age: 99, up: 0 };
  S.eggs.push(e); S.still = 0;
  return e;
}

const HZ = 60, SUB = 5, DT = 1 / HZ / SUB, G = 260, MU = .35;
const GROW = 10;       // steps a merged egg takes to swell to its full size
export const SPILL = 90; // steps an egg can sit over the rim before the nest is lost
const size = (e) => radius(e.k) * (e.age < GROW ? .62 + .38 * e.age / GROW : 1);

// One sixtieth of a second. Returns { merged: [{ a, b, egg }], hatched, spilled, knock }.
export function step(S, goal) {
  const E = S.eggs, out = { merged: [], hatched: false, spilled: false, knock: 0 };
  for (let s = 0; s < SUB; s++) {
    for (const e of E) { e.vy += G * DT; e.x += e.vx * DT; e.y += e.vy * DT; e.a += e.w * DT; }
    for (let i = 0; i < E.length; i++) {
      const e = E[i], r = size(e);
      if (e.x < r) wall(e, r, 1, 0, r - e.x);
      if (e.x > WIDE - r) wall(e, r, -1, 0, e.x - WIDE + r);
      if (e.y > FLOOR - r) { if (e.vy > 40) out.knock = Math.max(out.knock, e.vy); wall(e, r, 0, -1, e.y - FLOOR + r); }
      for (let j = i + 1; j < E.length; j++) {
        const f = E[j], rr = r + size(f), dx = f.x - e.x, dy = f.y - e.y;
        if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        if (e.k === f.k && !e.gone && !f.gone && e.k < goal && e.age >= GROW && f.age >= GROW) { e.gone = f.gone = true; out.merged.push({ a: e, b: f }); continue; }
        if (e.gone || f.gone) continue;
        touch(e, f, r, dx, dy, Math.sqrt(d2) || .001, rr, out);
      }
    }
  }
  for (const m of out.merged) {
    const { a, b } = m, k = a.k + 1;
    m.egg = { id: S.id++, k, x: clampX(k, (a.x + b.x) / 2), y: (a.y + b.y) / 2, vx: (a.vx + b.vx) / 3, vy: (a.vy + b.vy) / 3 - 14, a: 0, w: (a.w + b.w) / 2, age: 0, up: 0 };
    E.push(m.egg);
    if (k === goal) out.hatched = true;
  }
  if (out.merged.length) S.eggs = E.filter(e => !e.gone);
  let quiet = true;
  for (const e of S.eggs) {
    e.age++;
    e.up = e.y - size(e) < RIM && Math.abs(e.vy) < 30 && e.age > 130 ? e.up + 1 : 0;
    if (e.up > SPILL) out.spilled = true;
    if (e.age < 130 || e.up || Math.abs(e.vx) + Math.abs(e.vy) > 2.2 || Math.abs(e.w) > .25) quiet = false;
  }
  S.still = quiet ? S.still + 1 : 0;
  return out;
}
// push an egg off a wall or the floor. (nx, ny) points back into the nest.
function wall(e, r, nx, ny, deep) {
  e.x += nx * deep; e.y += ny * deep;
  const vn = e.vx * nx + e.vy * ny;
  if (vn >= 0) return;
  const jn = -vn * 1.12, tx = -ny, ty = nx;
  const slip = e.vx * tx + e.vy * ty - e.w * r;
  const jt = Math.max(-MU * jn, Math.min(MU * jn, -slip / 3));
  e.vx += nx * jn + tx * jt; e.vy += ny * jn + ty * jt; e.w -= 2 * jt / r;
  e.w *= .995;
}
function touch(e, f, r, dx, dy, d, rr, out) {
  const nx = dx / d, ny = dy / d, me = r * r, mf = (rr - r) ** 2, m = me + mf, ie = mf / m, jf = me / m;
  const deep = (rr - d) * .5;
  e.x -= nx * deep * ie; e.y -= ny * deep * ie; f.x += nx * deep * jf; f.y += ny * deep * jf;
  const vn = (f.vx - e.vx) * nx + (f.vy - e.vy) * ny;
  if (vn >= 0) return;
  if (vn < -45) out.knock = Math.max(out.knock, -vn);
  const jn = -vn * 1.08, tx = -ny, ty = nx, rf = rr - r;
  const slip = (f.vx - e.vx) * tx + (f.vy - e.vy) * ty - e.w * r - f.w * rf;
  const jt = Math.max(-MU * jn, Math.min(MU * jn, -slip / 3));
  e.vx -= (nx * jn + tx * jt) * ie; e.vy -= (ny * jn + ty * jt) * ie;
  f.vx += (nx * jn + tx * jt) * jf; f.vy += (ny * jn + ty * jt) * jf;
  e.w -= 2 * jt * ie / r; f.w -= 2 * jt * jf / rf;
}

// A good shake: every egg hops, the small ones furthest.
export function shake(S, seed) {
  const r = rng(seed + S.id * 31);
  for (const e of S.eggs) { const p = 1.25 - e.k * .07; e.vx += (r() - .5) * 130 * p; e.vy -= (45 + r() * 75) * p; e.w += (r() - .5) * 6; e.age = Math.max(GROW, Math.min(e.age, 60)); e.up = 0; }
  S.still = 0;
}

// how promising a nest looks: few eggs, low down, big ones to the sides, and
// like eggs near each other
export function worth(S, goal) {
  let v = 0, top = FLOOR;
  for (const e of S.eggs) {
    v += 2.1 ** e.k * (e.k >= 4 ? 1.12 : 1) * .5 - 6 - (e.y < 70 ? (70 - e.y) * .12 : 0);
    v += Math.abs(e.x - 50) * e.k * .012;
    top = Math.min(top, e.y - radius(e.k));
    for (const f of S.eggs) {
      if (f.id <= e.id) continue;
      const gap = Math.hypot(e.x - f.x, e.y - f.y) - radius(e.k) - radius(f.k);
      if (f.k === e.k) v -= Math.min(gap, 40) * .05 * (1 + e.k * .5);
      else if (Math.abs(f.k - e.k) === 1 && gap < 3) v += .8;
      // a small egg pinned under a big one is lost for a while
      if (gap < 2) { const [s, b] = e.k < f.k ? [e, f] : [f, e]; if (b.k - s.k > 1 && s.y > b.y + radius(b.k) * .5) v -= b.k - s.k; }
    }
  }
  if (top < RIM + 8) v -= (RIM + 8 - top) * 4;
  return v;
}
// Try the egg in a spread of places and see which leaves the nest best.
export function bestDrop(S, k, goal, tries = 18) {
  let best = { v: -Infinity, x: 50 };
  for (let i = 0; i < tries; i++) {
    const x = clampX(k, WIDE * (i + .5) / tries), T = copyNest(S);
    dropEgg(T, k, x);
    let v = 0;
    for (let n = 0; n < 150; n++) { const o = step(T, goal); if (o.hatched) { v = 1e6; break; } if (o.spilled) { v = -1e6; break; } if (n > 60 && T.still > 3) break; }
    v += worth(T, goal);
    if (v > best.v) best = { v, x };
  }
  return best.x;
}

// where an egg let go at x would first come to rest against something
export function landing(S, k, x) {
  const r = radius(k); let y = FLOOR - r;
  for (const e of S.eggs) { const rr = r + radius(e.k), dx = Math.abs(e.x - x); if (dx < rr && e.y > HOLD) y = Math.min(y, e.y - Math.sqrt(rr * rr - dx * dx)); }
  return Math.max(HOLD, y);
}

// A nest as a short string, for saves and undo history.
const F = ['id', 'k', 'x', 'y', 'vx', 'vy', 'a', 'w', 'age', 'up'];
export const pack = (S) => S.id + '|' + S.eggs.map(e => F.map(f => +(f === 'age' ? Math.min(e.age, 200) : e[f]).toFixed(2)).join(',')).join(';');
export function unpack(str) {
  const [id, rest] = str.split('|');
  return { id: +id, still: 0, eggs: rest ? rest.split(';').map(t => { const v = t.split(','); return Object.fromEntries(F.map((f, i) => [f, +v[i]])); }) : [] };
}
