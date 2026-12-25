// A small framed print of a picture, for cards and level lists. `rows` prints
// only the top part; `fresh` slides that many of the last rows in.
import { h } from '../../core/ui.js';
import { INK_VARS } from './pictures.js';

// Dark themes swap ink and paper over, which would turn the animals into
// negatives, so their pictures (`day`) keep dark ink and cream paper.
export const DAY = { 4: '#1d1b2e', 5: '#dccdb2' };
export function inkColours(day = true) {
  const css = getComputedStyle(document.body);
  return INK_VARS.map((v, i) => (day && DAY[i]) || css.getPropertyValue(v.slice(4, -1)).trim());
}
export function printCanvas(grid, n, { rows = n, colours = inkColours() } = {}) {
  const c = h('canvas', { width: n, height: n, 'aria-hidden': 'true' }), x = c.getContext('2d');
  grid.forEach((v, k) => {
    const y = Math.floor(k / n);
    if (v < 0 || y >= rows || !colours[v]) return;
    x.fillStyle = colours[v]; x.fillRect(k % n, y, 1, 1);
  });
  return c;
}
export function framed(grid, n, { rows = n, fresh = 0, label = '', colours = inkColours() } = {}) {
  const box = h('div', { class: 'print-frame', role: 'img', 'aria-label': label }, printCanvas(grid, n, { rows: rows - fresh, colours }));
  if (fresh) {
    const strip = printCanvas(grid.map((v, k) => (Math.floor(k / n) >= rows - fresh ? v : -1)), n, { rows, colours });
    strip.className = 'print-fresh';
    strip.style.setProperty('--top', `${(rows - fresh) / n * 100}%`);
    strip.style.setProperty('--bottom', `${100 - rows / n * 100}%`);
    box.append(strip);
  }
  return box;
}
