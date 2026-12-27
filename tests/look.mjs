// Looks at a screen the way a player does and lists words that can't be read:
//   cut      a box with hidden overflow, or the edge of the screen, slices them
//            (or slices a whole card or switch)
//   spills   they run out of the button, card or label they're printed on
//   covered  something solid is on top of them
//   overlaps they're printed across other words
// Runs inside the page, so it must stand on its own: page.evaluate(look).
export function look() {
  const wide = document.documentElement.clientWidth, tall = innerHeight; // innerWidth grows when a phone zooms out to fit
  const EDGE = 1.5, found = new Map();
  // On purpose: cards fan over each other's faces, and a dragged or flying
  // piece passes over things for a moment.
  const skip = '.sr-only, .confetti, .toast, .ach-slip, [aria-hidden="true"], .modal-wrap.out, canvas, script, style';
  const cards = document.querySelectorAll('.modal-wrap:not(.out), .cb-panel:not([hidden])'), root = cards[cards.length - 1] || document.body;
  const name = (el) => el.nodeName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '');
  const clear = (c) => c === 'transparent' || /^rgba\(.*,\s*0(?:\.0+)?\)$|\/\s*0(?:\.0+)?\)$/.test(c);
  const solid = (cs) => { const m = cs.backgroundColor.match(/^rgba?\(([^)]+)\)$/), a = m && m[1].split(',')[3]; return !clear(cs.backgroundColor) && (a == null || +a > .5); };
  const boxed = (cs) => solid(cs) || (parseFloat(cs.borderTopWidth) > 0 && !clear(cs.borderTopColor) && parseFloat(cs.borderLeftWidth) > 0);
  const add = (kind, el, text, more = '') => { const key = `${kind}: "${text.slice(0, 40)}" in ${name(el)}${more}`; found.set(key, (found.get(key) || 0) + 1); };

  // cards, panels and the switches at the foot have to fit between the sides
  for (const el of root.querySelectorAll('.modal, .seg, .play-bar')) {
    const r = el.getBoundingClientRect();
    if (r.width && !el.closest('.modal-wrap.out') && (r.left < -EDGE || r.right > wide + EDGE)) add('cut', el, '', ' by the side of the screen');
  }

  // every run of words on screen, with the box each line of it fills
  const words = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const text = n.data.trim(), el = n.parentElement;
    if (!text || el.closest(skip) || el.closest('.card:not(.up) .front')) continue;
    let seen = true;
    for (let e = el; e && seen; e = e.parentElement) { const cs = getComputedStyle(e); if (+cs.opacity < .1 || cs.visibility === 'hidden' || cs.display === 'none') seen = false; }
    if (!seen) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    // a line box is taller than its ink; look at the middle of it
    const lines = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1).map(r => { const cut = Math.min(r.height * .14, r.height / 2 - 1); return { left: r.left, right: r.right, top: r.top + cut, bottom: r.bottom - cut }; });
    if (lines.length) words.push({ el, text, lines });
  }

  const still = document.createElement('style');
  still.textContent = '* { pointer-events: auto !important; }';
  document.head.append(still);
  for (const w of words) {
    const { el, text } = w;
    const x0 = Math.min(...w.lines.map(l => l.left)), x1 = Math.max(...w.lines.map(l => l.right)), y0 = Math.min(...w.lines.map(l => l.top)), y1 = Math.max(...w.lines.map(l => l.bottom));
    let inBox = false, scrolls = false, away = false;
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e), r = e.getBoundingClientRect(), inline = cs.display === 'inline';
      const sx = /auto|scroll/.test(cs.overflowX), sy = /auto|scroll/.test(cs.overflowY);
      if ((sx && e.scrollWidth > e.clientWidth + 1) || (sy && e.scrollHeight > e.clientHeight + 1)) { scrolls = true; if (x1 < r.left || x0 > r.right || y1 < r.top || y0 > r.bottom || y0 < r.top || y1 > r.bottom || x0 < r.left || x1 > r.right) away = true; }
      if (scrolls) break;
      const out = x0 < r.left - EDGE || x1 > r.right + EDGE || y0 < r.top - EDGE || y1 > r.bottom + EDGE;
      if (!inline && out && (/hidden|clip/.test(cs.overflowX + cs.overflowY))) { add('cut', el, text, ' by ' + name(e)); away = true; break; }
      if (!inBox && boxed(cs)) { inBox = true; if (x0 < r.left - .5 || x1 > r.right + .5 || y0 < r.top - .5 || y1 > r.bottom + .5) add('spills', el, text, ' out of ' + name(e)); }
    }
    w.away = away;
    if (away) continue;
    // a page that scrolls has more below the fold, but never to the side
    const page = document.scrollingElement, long = page.scrollHeight > tall + 1 && !el.closest('.modal-wrap');
    if (long && (y0 < 0 || y1 > tall)) { w.away = true; continue; }
    if (!scrolls && (x0 < -EDGE || x1 > wide + EDGE || y0 < -EDGE || y1 > tall + EDGE)) { add('cut', el, text, ' by the screen'); w.away = true; continue; }
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === 'ellipsis' && getComputedStyle(el).overflowX === 'hidden') add('cut', el, text, ' to an ellipsis');
    // is anything on top of it? try points along each line
    const card = el.closest('.card .face');
    let hits = 0, all = 0, by = null;
    for (const l of w.lines) for (const fx of [.08, .3, .5, .7, .92]) for (const fy of [.1, .5, .9]) {
      const x = l.left + (l.right - l.left) * fx, y = l.top + (l.bottom - l.top) * fy;
      all++;
      for (const top of document.elementsFromPoint(x, y)) {
        if (top === el || top.contains(el) || el.contains(top)) break;
        if (top.closest(skip) || (card && top.closest('.card'))) continue;
        const cs = getComputedStyle(top);
        if (solid(cs) && +cs.opacity > .5) { hits++; by = top; break; }
      }
    }
    if (hits / all > .1) { add('covered', el, text, ' by ' + name(by)); w.away = true; }
  }
  still.remove();
  // words printed across other words
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) {
    const a = words[i], b = words[j];
    if (a.away || b.away || a.el === b.el || (a.el.closest('.card') && b.el.closest('.card'))) continue;
    if (a.lines.some(p => b.lines.some(q => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2))) add('overlaps', a.el, a.text, ` and "${b.text.slice(0, 30)}"`);
  }
  return [...found.keys()];
}
