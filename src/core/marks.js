// A shape for each ink, for telling colours apart without seeing them well.
// Turned on by the "Shapes on colours" switch in Ink Jars and Ink Belt.
// Points are percentages of a square.
export const MARKS = [
  [[50, 5], [95, 95], [5, 95]],                                             // triangle
  [[10, 10], [90, 10], [90, 90], [10, 90]],                                 // square
  [[50, 0], [100, 50], [50, 100], [0, 50]],                                 // diamond
  [[35, 0], [65, 0], [65, 35], [100, 35], [100, 65], [65, 65], [65, 100], [35, 100], [35, 65], [0, 65], [0, 35], [35, 35]], // plus
  [[0, 32], [100, 32], [100, 68], [0, 68]],                                 // bar
  [[5, 5], [95, 5], [50, 95]],                                              // triangle pointing down
  [[30, 0], [70, 0], [70, 100], [30, 100]],                                 // post
  [[50, 0], [62, 38], [100, 38], [69, 60], [81, 100], [50, 75], [19, 100], [31, 60], [0, 38], [38, 38]], // star
  [[5, 5], [95, 5], [60, 50], [95, 95], [5, 95], [40, 50]],                 // hourglass
  [[5, 0], [55, 0], [100, 50], [55, 100], [5, 100], [50, 50]],              // arrow
];
export const markClip = (i) => `polygon(${MARKS[i].map(([x, y]) => `${x}% ${y}%`).join(', ')})`;
export function markPath(ctx, i, x, y, size) {
  ctx.beginPath();
  for (const [px, py] of MARKS[i]) ctx.lineTo(x + px * size / 100, y + py * size / 100);
  ctx.closePath();
}
