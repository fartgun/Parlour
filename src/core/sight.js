// An unsteady hand, for the throwing and shooting games: where the sight has
// drifted to after `t` seconds of holding, `size` units wide.
export const sway = (t, size, turn = 0) => [
  size * (Math.sin(t * 2.1 + turn) * .68 + Math.sin(t * 3.7 + turn * 2 + 1) * .32),
  size * (Math.cos(t * 1.7 + turn * 3) * .62 + Math.sin(t * 4.3 + turn) * .38),
];
// A finger hides what it points at, so the sight floats this far above it.
export const LIFT = 15;
