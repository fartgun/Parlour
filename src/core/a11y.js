// Playing without a pointer or without seeing the screen. It works from the
// outside, on what's already on the page, so a game needs no code for it:
//  - cards and sheets (.modal-wrap) become proper dialogs that hold the focus
//  - toasts are read out by screen readers
//  - arrow keys move between the pieces of a board, Enter or Space plays one
import { SUITS } from '../games/solitaire/cards.js';

const visible = (el) => el.getClientRects().length > 0;
const topDialog = () => [...document.querySelectorAll('.modal-wrap:not(.out)')].pop();

// ---- Read out ------------------------------------------------------------
// The region stays on the page: one that arrives with its text is often missed.
const spoken = Object.assign(document.createElement('div'), { className: 'sr-only' });
spoken.setAttribute('role', 'status');
document.body.append(spoken);
export function say(text) {
  spoken.textContent = '';
  setTimeout(() => { spoken.textContent = text; }, 60);
}

// ---- Dialogs -------------------------------------------------------------
const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), textarea, [tabindex="0"]';
function openDialog(wrap) {
  const card = wrap.firstElementChild;
  if (!card) return;
  wrap.cameFrom = document.activeElement;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  const title = card.querySelector('h2');
  if (!card.hasAttribute('aria-label') && title) card.setAttribute('aria-label', title.textContent);
  // the card itself, not a button, so a stray Enter can't press anything
  card.tabIndex = -1;
  if (!wrap.contains(document.activeElement)) card.focus({ preventScroll: true });
}
function closeDialog(wrap) {
  const back = wrap.cameFrom;
  wrap.cameFrom = null;
  const at = document.activeElement;
  if (back?.isConnected && back !== document.body && (!at || at === document.body || wrap.contains(at))) back.focus({ preventScroll: true });
}
new MutationObserver((list) => {
  for (const m of list) {
    for (const el of m.addedNodes) {
      if (el.classList?.contains('modal-wrap')) openDialog(el);
      else if (el.classList?.contains('toast')) say(el.textContent);
    }
    for (const el of m.removedNodes) if (el.cameFrom) closeDialog(el);
  }
}).observe(document.body, { childList: true });

function holdTab(e, wrap) {
  const all = [...wrap.querySelectorAll(FOCUSABLE)].filter(visible);
  if (!all.length) return e.preventDefault();
  const at = all.indexOf(document.activeElement), last = all.length - 1;
  if (at < 0 || at === (e.shiftKey ? 0 : last)) { e.preventDefault(); all[at < 0 && !e.shiftKey ? 0 : e.shiftKey ? last : 0].focus(); }
}

// ---- Boards --------------------------------------------------------------
const STOCK = '.sol-slot--stock, .pk-stock-slot';
const PIECES = '.mj-board .mj-tile:not(.gone), .ms-cell, .pp-cell, .kk-cell, .sd-cell, .jr-jar, .ib-pot.front, .cw-cell, .vs-sq, .pz-cell, .mq-guest, .card.is-stock';
const RANKS = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' };

// Where a piece can be seen and pressed: the first of a few spots on it that
// nothing else covers, or null when it's buried.
function spot(el) {
  const r = el.getBoundingClientRect();
  if (!r.width) return null;
  const pts = el.matches('.card')
    ? [[.5, .06], [.12, .06], [.5, .5], [.1, .92], [.9, .92]] : [[.5, .5], [.2, .2], [.8, .8]];
  for (const [fx, fy] of pts) {
    const x = r.left + r.width * fx, y = r.top + r.height * fy;
    if (el.contains(document.elementFromPoint(x, y))) return { el, x, y };
  }
  return null;
}
function pieces() {
  const stage = document.querySelector('.stage');
  if (!stage) return [];
  const stock = [...stage.querySelectorAll(STOCK)].filter(visible).map(el => {
    const r = el.getBoundingClientRect();
    return { el, x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  return [...stock, ...[...stage.querySelectorAll('.card.up[data-id], ' + PIECES)].map(spot).filter(Boolean)];
}
function nameCard(el) {
  if (!el.matches('.card.up')) return 'Stock';
  const rank = el.querySelector('.rk')?.textContent, suit = SUITS.find(s => el.querySelector('.front.s-' + s));
  return `${RANKS[rank] || rank} of ${suit}s`;
}
function focusPiece(p) {
  if (!p.el.matches('button')) { // cards and the stock are plain boxes
    p.el.tabIndex = -1;
    p.el.setAttribute('role', 'button');
    p.el.setAttribute('aria-label', nameCard(p.el));
  }
  p.el.focus({ preventScroll: true });
}
// Press a piece the way a finger would. The made-up pointer can't be captured,
// so the piece's own setPointerCapture sits this one out.
function press(el, at = spot(el)) {
  if (!at) { const r = el.getBoundingClientRect(); at = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  const o = { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, pointerId: 4242, isPrimary: true, button: 0 };
  el.setPointerCapture = () => {};
  try { for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(type, o)); }
  finally { delete el.setPointerCapture; }
}

const STEP = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
let last = null; // where the focus was, for when its piece has left the board
window.addEventListener('keydown', (e) => {
  const wrap = topDialog();
  if (wrap) { if (e.key === 'Tab') holdTab(e, wrap); return; }
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  const at = document.activeElement;
  if (at?.matches('input, textarea')) return;
  if ((e.key === 'Enter' || e.key === ' ') && at?.matches(`.card[data-id], ${STOCK}`)) {
    e.preventDefault();
    if (e.repeat) return;
    press(at);
    // a card drawn from the stock has turned over: say which it is
    if (at.matches('.card')) at.setAttribute('aria-label', nameCard(at));
    return;
  }
  const dir = STEP[e.key];
  if (!dir) return;
  const all = pieces();
  if (!all.length) return;
  e.preventDefault();
  const here = all.find(p => p.el === at) || (at === document.body || !at?.closest('button') ? last : null);
  // the nearest piece that way, preferring one straight ahead
  let best = null, least = Infinity;
  for (const p of here ? all : []) {
    const dx = p.x - here.x, dy = p.y - here.y;
    const ahead = dx * dir[0] + dy * dir[1], aside = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
    if (p.el === here.el || ahead < 4) continue;
    if (ahead + aside * 3 < least) { least = ahead + aside * 3; best = p; }
  }
  if (!here) best = all.reduce((a, b) => (b.y - a.y || b.x - a.x) < 0 ? b : a);
  if (!best) return;
  last = best;
  focusPiece(best);
});
// These pieces answer to a finger going down, so a click made by a keyboard
// or a screen reader (it has no detail) is passed on as one.
document.addEventListener('click', (e) => {
  if (e.detail || !e.isTrusted) return;
  const el = e.target.closest?.(PIECES);
  if (el && !el.matches('.jr-jar')) press(el);
});
export const hasBoardKeys = () => pieces().length > 0;

// A new screen: start reading (and tabbing) from its title.
export function focusScreen(root) {
  last = null;
  const title = root.querySelector('h1');
  if (!title || root.contains(document.activeElement)) return;
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}
