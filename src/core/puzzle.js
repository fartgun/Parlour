// Small shared parts for puzzles played on a grid of squares. A board is a
// `.pz-field` holding a `.pz-frame` (it gets --s, the size of a square), and
// each square is a `button.pz-cell[data-i]`, which core/a11y.js can walk with
// the arrow keys. Looks are in style/puzzle.css.
import { h } from './ui.js';

// Square size that fits the field, with `w` and `ht` pixels kept clear.
// Returns the function that stops watching.
export function fitBoard(field, frame, size, { w = 30, ht = 30, max = 74, after } = {}) {
  const fit = () => {
    const [cols, rows] = size();
    // whatever else shares the field (a line of text, a row of counters)
    const rest = [...field.children].reduce((n, el) => n + (el === frame || getComputedStyle(el).position === 'absolute' ? 0 : el.offsetHeight + 12), 0);
    const s = Math.max(14, Math.floor(Math.min((field.clientWidth - w) / cols, (field.clientHeight - ht - rest) / rows, max)));
    frame.style.setProperty('--s', s + 'px');
    after?.(s);
  };
  const ro = new ResizeObserver(fit);
  ro.observe(field); fit();
  return { fit, stop: () => ro.disconnect() };
}

// One finger on a grid. `down(i)` when it lands on a square (return false to
// ignore it), `over(i)` for each new square it's dragged onto, `up(moved, i)`
// when it lifts, or `cancel()`. A fast drag reports the squares it skipped.
// With `round` a drag has to come near the middle of a square to count, so it
// can pass between two on the diagonal.
export function strokes(grid, { down, over, up, cancel, round = false }) {
  let s = null;
  const at = (x, y, near = false) => {
    const el = document.elementFromPoint(x, y)?.closest?.('.pz-cell');
    if (!el || !grid.contains(el)) return -1;
    if (near) { const r = el.getBoundingClientRect(); if (Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) > r.width * .42) return -1; }
    return +el.dataset.i;
  };
  grid.addEventListener('pointerdown', (e) => {
    if (s || e.button > 0) return;
    const i = at(e.clientX, e.clientY);
    if (i < 0) return;
    e.preventDefault();
    if (down(i, e) === false) return;
    s = { id: e.pointerId, i, x: e.clientX, y: e.clientY, moved: false };
    try { grid.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  });
  grid.addEventListener('pointermove', (e) => {
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 10));
    for (let k = 1; k <= n && s; k++) {
      const i = at(s.x + dx * k / n, s.y + dy * k / n, round);
      if (i >= 0 && i !== s.i) { s.i = i; s.moved = true; over?.(i, e); }
    }
    if (s) { s.x = e.clientX; s.y = e.clientY; }
  });
  grid.addEventListener('pointerup', (e) => { if (s?.id !== e.pointerId) return; const { moved, i } = s; s = null; up?.(moved, i, e); });
  grid.addEventListener('pointercancel', (e) => { if (s?.id !== e.pointerId) return; s = null; (cancel || up)?.(true, -1, e); });
  return { stop: () => { s = null; }, held: () => !!s };
}

// A line of words above or below a board that changes as you play.
export function noteLine(text = '') {
  const el = h('p', { class: 'pz-note mono', role: 'status' }, text);
  return { el, say: (t) => { if (el.textContent !== t) el.textContent = t; } };
}
