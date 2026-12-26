// Chance that lives in a game's own save: `S.r` is the whole state, so the
// same game always unfolds the same way, on any device and after a reload.
// Games drawn from it must never use Math.random for anything that matters.
export function rnd(S) {
  S.r = (S.r + 0x6D2B79F5) | 0;
  let t = S.r;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = (S, list) => list[Math.floor(rnd(S) * list.length)];
// spread evenly round 0, about 1 wide on average (a bell curve)
export const wobble = (S) => Math.sqrt(-2 * Math.log(1 - rnd(S))) * Math.cos(2 * Math.PI * rnd(S));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
