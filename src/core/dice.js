// Chance that can be replayed: the same seed always gives the same numbers,
// so a saved game, a daily and a second phone all see the same dice.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Draws the next number from a game position that keeps its own `seed`.
export function draw(S) {
  const v = rng(S.seed)();
  S.seed = (S.seed + 0x6D2B79F5) >>> 0;
  return v;
}
export const die = (S) => 1 + Math.floor(draw(S) * 6);
export const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
export function shuffled(list, rnd) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Wraps a game's move so one that isn't allowed is refused, wherever it came
// from: a tap, an animal or another phone.
export const checked = (moves, apply) => (S, move) => {
  const key = JSON.stringify(move);
  if (!moves(S).some(m => JSON.stringify(m) === key)) throw new Error('Not a legal move: ' + key);
  return apply(S, move);
};
