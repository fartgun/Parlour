// Round things sliding on a flat table and knocking into each other, for Pool
// and Kickabout. A disc is { x, y, vx, vy, r, m }; one with `out` set isn't
// on the table. Everything is plain numbers in a fixed step, so the same shot
// always ends the same way: the animals plan by playing shots out in advance.
export const SUB = 1 / 240;

// Moves everything by one SUB. `t` is the table: { drag, roll, bounce, wall }.
// `wall(d)` keeps a disc on the table: it may change its place and speed, or
// set `d.out`, and returns how hard it hit. `on(kind, a, b, hard)` hears of
// every 'knock' (two discs) and 'wall'. Returns whether anything still moves.
export function slide(discs, t, on) {
  let moving = false;
  for (const d of discs) {
    if (d.out || (!d.vx && !d.vy)) continue;
    const v = Math.hypot(d.vx, d.vy), to = Math.max(0, v - (t.drag + v * t.roll) * SUB), k = to / v;
    if (to < .6) { d.vx = d.vy = 0; continue; }
    d.vx *= k; d.vy *= k; d.x += d.vx * SUB; d.y += d.vy * SUB; moving = true;
    const hard = t.wall(d); if (hard) on?.('wall', d, null, hard);
  }
  if (!moving) return false;
  for (let i = 0; i < discs.length; i++) {
    const a = discs[i]; if (a.out) continue;
    for (let j = i + 1; j < discs.length; j++) {
      const b = discs[j]; if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r, q = dx * dx + dy * dy; if (q >= R * R) continue;
      const l = Math.sqrt(q) || 1e-6, nx = dx / l, ny = dy / l, over = R - l, M = a.m + b.m;
      a.x -= nx * over * b.m / M; a.y -= ny * over * b.m / M; b.x += nx * over * a.m / M; b.y += ny * over * a.m / M;
      const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (v <= 0) continue;
      const p = (1 + t.bounce) * v / M;
      a.vx -= p * b.m * nx; a.vy -= p * b.m * ny; b.vx += p * a.m * nx; b.vy += p * a.m * ny;
      on?.('knock', a, b, v);
    }
  }
  return true;
}
export const copy = (discs) => discs.map(d => ({ ...d }));

// How far a disc of radius r goes from (x, y) in direction a before it meets
// one of `discs`: [distance, disc], or null.
export function meets(x, y, a, r, discs) {
  const cx = Math.cos(a), cy = Math.sin(a); let best = null;
  for (const d of discs) {
    if (d.out) continue;
    const dx = d.x - x, dy = d.y - y, along = dx * cx + dy * cy, R = r + d.r, off = dx * dx + dy * dy - along * along;
    if (along <= 0 || off >= R * R) continue;
    const l = along - Math.sqrt(R * R - off); if (l > -.01 && (!best || l < best[0])) best = [Math.max(0, l), d];
  }
  return best;
}
