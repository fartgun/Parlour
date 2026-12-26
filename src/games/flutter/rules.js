// Flutter: a robin that only flies when you tap. Hoops come along at
// different heights; go through each one. The hoops are laid out from the
// seed, so a daily has the same flight for everyone.
import { rnd, clamp } from '../../core/chance.js';

export const WIDE = 100, TALL = 140, FLOOR = 128, BIRD = 26, SIZE = 5.4; // where the bird flies, and how big it is
export const LEVELS = {
  easy: { label: 'Easy', sub: '15 hoops', goal: 15, gap: 21, apart: 66, speed: 34, lives: 3, sway: 0 },
  medium: { label: 'Medium', sub: '25 hoops', goal: 25, gap: 17.5, apart: 60, speed: 39, lives: 3, sway: 0 },
  hard: { label: 'Hard', sub: '35 hoops', goal: 35, gap: 16.5, apart: 60, speed: 43, lives: 2, sway: 6 },
};
const FALL = 150, FLAP = -56, FASTEST = 95;

export function newGame(level, seed) {
  const S = { r: seed, level, y: 62, vy: 0, x: 0, hoops: [], n: 0, through: 0, clean: 0, lives: LEVELS[level].lives, safe: 0, over: 0, age: 0 };
  while (S.hoops.length < 4) hang(S);
  return S;
}
function hang(S) {
  const L = LEVELS[S.level], last = S.hoops[S.hoops.length - 1], from = last ? last.y : 62;
  // never further up or down than the bird can manage in the time
  const y = clamp(from + (rnd(S) * 2 - 1) * 42, 28, FLOOR - 24);
  S.hoops.push({ x: last ? last.x + L.apart : BIRD + 78, y: Math.round(y * 10) / 10, i: S.n++, done: 0, off: rnd(S) < .5 ? 1 : -1 });
}
export const hoopY = (S, h) => { const L = LEVELS[S.level]; return h.i < 6 ? h.y : h.y + L.sway * h.off * Math.sin(S.age * 1.5 + h.i); };
export function flap(S) { if (!S.over) S.vy = FLAP; }
// Returns 'clean' | 'through' | 'miss' | 'floor' | 'won' | 'lost' | null
export function step(S, dt) {
  if (S.over) { S.vy = Math.min(FASTEST, S.vy + FALL * dt); S.y = Math.min(FLOOR - SIZE, S.y + S.vy * dt); return null; }
  const L = LEVELS[S.level];
  S.age += dt; S.safe = Math.max(0, S.safe - dt);
  S.vy = Math.min(FASTEST, S.vy + FALL * dt); S.y += S.vy * dt;
  if (S.y < SIZE) { S.y = SIZE; S.vy = Math.max(0, S.vy); }
  const dx = L.speed * (1 + .15 * S.through / L.goal) * dt;
  let what = null;
  if (S.y > FLOOR - SIZE) { S.y = FLOOR - SIZE; S.vy = FLAP * 1.15; if (!S.safe) what = hurt(S, 'floor'); }
  for (const h of S.hoops) {
    const was = h.x; h.x -= dx;
    if (h.done || was < BIRD || h.x >= BIRD) continue;
    const off = Math.abs(S.y - hoopY(S, h)), room = L.gap / 2;
    if (off <= room + 1) {
      h.done = 1; S.through++;
      const clean = off < room * .45; S.clean = clean ? S.clean + 1 : 0;
      if (off > room - SIZE * .6) S.vy = S.y < hoopY(S, h) ? 22 : -30; // brushed the rim
      what = S.through >= L.goal ? 'won' : clean ? 'clean' : 'through';
      if (what === 'won') S.over = 1;
    } else { h.done = -1; what = S.safe ? what : hurt(S, 'miss'); }
  }
  while (S.hoops[0].x < -20) { S.hoops.shift(); hang(S); }
  return what;
}
function hurt(S, how) { S.lives--; S.clean = 0; S.safe = 1.6; if (S.lives <= 0) { S.over = -1; return 'lost'; } return how; }
