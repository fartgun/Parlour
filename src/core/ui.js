import { icon } from './icons.js';
import { sfx, soundOn, setSound } from './audio.js';
import { onSetting } from './settings.js';
import { openGameOptions } from './game-options.js';
import { critter } from './critters.js';
import { fireworks, fireworksOn } from './fireworks.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v != null && v !== false) el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid);
  return el;
}

// Shared top bar used by every game: back, title, stats slot, actions.
// Pass `game` (the game's id) to add the sliders button that opens that
// game's own options sheet (see core/game-options.js).
export function topBar({ title, onBack, actions = [], sound = true, game = null }) {
  // a game's counters come a moment later: keep their line, or the board
  // below is laid out too high and then jumps down
  const stats = h('div', { class: 'bar-stats mono' }, game ? '\u00a0' : null);
  const soundBtn = sound ? h('button', { class: 'btn btn--icon', 'aria-label': 'Toggle sound', 'data-sound': '' }) : null;
  if (soundBtn) {
    paintSound(soundBtn);
    soundBtn.addEventListener('click', () => { setSound(!soundOn()); sfx.tap(); });
  }
  const bar = h('header', { class: 'bar' },
    h('button', { class: 'btn btn--icon', 'aria-label': 'Back to games', onclick: () => { sfx.tap(); onBack(); }, html: icon.back }),
    h('h1', { class: 'bar-title ink-title' }, title),
    stats,
    h('div', { class: 'bar-actions' }, ...actions,
      game ? h('button', { class: 'btn btn--icon', 'aria-label': 'Options', title: 'Options', 'data-options': '', html: icon.sliders,
        onclick: () => { sfx.tap(); openGameOptions(game, title); } }) : null,
      soundBtn),
  );
  return { bar, stats };
}
function paintSound(btn) { btn.innerHTML = soundOn() ? icon.sound : icon.mute; }
// every speaker button on screen follows the sound setting, wherever it changed
onSetting((key) => { if (key === 'sound') document.querySelectorAll('[data-sound]').forEach(paintSound); });

// While a daily challenge is open, the new-game button restarts the day's
// deal instead of dealing a different one. `again` does the same without
// asking, for buttons on a win, loss or stuck card that would deal another
// game (marked `deal: true`): everyone plays the same daily.
let redealOverride = null, dealAgain = null;
export function setRedealOverride(fn, again = null) { redealOverride = fn; dealAgain = again; }
export function actionBtn(name, label, onClick, extra = '') {
  if (name === 'redeal' && redealOverride) { const fn = redealOverride; label = 'Restart this deal'; onClick = () => fn(); }
  return h('button', { class: `btn btn--icon ${extra}`, 'aria-label': label, title: label, html: icon[name], onclick: onClick });
}

// Thumb bar at the bottom of a game screen for the controls you use while
// playing (hint, undo, redo...): big printed buttons with an icon and a word.
// items: [{ id, icon, label, onClick }]. Returns the bar and its buttons by id.
export function playBar(items) {
  const btns = {};
  const el = h('nav', { class: 'play-bar', 'aria-label': 'Game controls' }, ...items.map(it => {
    const b = h('button', { class: 'btn play-btn', 'data-id': it.id, 'aria-label': it.label, onclick: it.onClick },
      h('span', { class: 'play-ico', html: icon[it.icon] }), h('span', { class: 'play-label' }, it.label));
    btns[it.id] = b;
    return b;
  }));
  return { el, btns };
}
// Keyboard shortcuts on a computer, the same in every game: Ctrl+Z undoes,
// Ctrl+Y (or Ctrl+Shift+Z) redoes and H asks for a hint, by pressing the
// button on the bar. A game that uses the key itself has already called
// preventDefault by the time this runs. Escape closes a card you can dismiss.
window.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.altKey || e.target.closest?.('input, textarea')) return;
  const cards = document.querySelectorAll('.modal-wrap:not(.out)');
  if (cards.length) { if (e.key === 'Escape') cards[cards.length - 1].dismiss?.(); return; }
  const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
  const id = cmd ? (k === 'y' || (k === 'z' && e.shiftKey) ? 'redo' : k === 'z' ? 'undo' : null) : k === 'h' && !e.repeat ? 'hint' : null;
  const btn = id && [...document.querySelectorAll(`.play-btn[data-id="${id}"]`)].find(b => b.offsetParent);
  if (btn) { e.preventDefault(); btn.click(); }
});
export function setPlayBtn(btn, { icon: name, label }) {
  if (name) btn.querySelector('.play-ico').innerHTML = icon[name];
  if (label) { btn.querySelector('.play-label').textContent = label; btn.setAttribute('aria-label', label); }
}

// Hints are limited by difficulty. A game keeps `hintsUsed` in its save and
// passes the limit for its level (null = unlimited). The count left shows as a
// little stamp on the Hint button; at zero the button greys and says so.
export function hintsLeft(limit, used = 0) { return limit == null ? Infinity : Math.max(0, limit - used); }
export function paintHint(btn, left) {
  let badge = btn.querySelector('.play-badge');
  if (!badge) { badge = h('span', { class: 'play-badge mono' }); btn.append(badge); }
  badge.hidden = left === Infinity;
  badge.textContent = left;
  btn.classList.toggle('is-out', left === 0);
  btn.title = left === Infinity ? 'Hint' : `Hint: ${left} left`;
}
export function noHintsLeft(levelLabel) { sfx.nope(); toast(`No hints left on ${levelLabel}`); }

// Undo/redo button state, shared so every game paints them the same way.
export function paintUndoRedo(btns, canUndo, canRedo) {
  if (btns.undo) btns.undo.disabled = !canUndo;
  if (btns.redo) btns.redo.disabled = !canRedo;
}

// Modal "print card" that slaps onto the screen.
export function modal({ stamp, title, body, buttons, owner }) {
  if (dealAgain) buttons = buttons.map(b => b.deal ? { ...b, label: 'Same deal again', onClick: dealAgain } : b);
  // a game's delayed card (win, stuck) must not pop up after leaving the game
  if (owner && !owner.isConnected) return () => {};
  const wrap = h('div', { class: 'modal-wrap' });
  const close = () => { wrap.classList.add('out'); setTimeout(() => { wrap.remove(); tuckConfetti(); }, 180); };
  const card = h('div', { class: 'modal panel' + (stamp ? ' has-critter' : '') },
    stamp ? h('span', { class: 'modal-critter', html: critter() }) : null,
    stamp ? h('span', { class: 'stamp', style: 'color: var(--tomato)' }, stamp) : null,
    h('h2', { class: 'ink-title' }, title),
    body ? h('div', { class: 'modal-body' }, body) : null,
    h('div', { class: 'modal-btns' }, ...buttons.map(b =>
      h('button', { class: `btn ${b.kind || ''}`, onclick: () => { sfx.tap(); close(); b.onClick?.(); } }, b.label))),
  );
  wrap.append(card);
  // tapping outside or pressing Escape is the same as the button that dismisses
  const quiet = buttons.find(b => b.dismiss);
  if (quiet) wrap.dismiss = () => { close(); quiet.onClick?.(); };
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.dismiss?.(); });
  document.body.append(wrap);
  tuckConfetti();
  sfx.open();
  return close;
}

// Paper confetti: flat ink shapes that flutter down. Pure DOM, no canvas.
// At New Year a win (the full 70) sets off fireworks as well.
export function confetti(n = 70) {
  if (n >= 70 && fireworksOn()) { fireworks(); n = 30; }
  const colors = ['var(--tomato)', 'var(--teal)', 'var(--mustard)', 'var(--lilac)', 'var(--ink)'];
  const layer = h('div', { class: 'confetti' });
  for (let i = 0; i < n; i++) {
    const p = h('i');
    const size = 6 + Math.random() * 10;
    p.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size * (Math.random() < .5 ? 1 : .45)}px;background:${colors[i % colors.length]};` +
      `animation-delay:${Math.random() * .6}s;animation-duration:${1.8 + Math.random() * 1.6}s;--drift:${(Math.random() * 2 - 1) * 120}px;--spin:${(Math.random() * 2 - 1) * 900}deg;` +
      (Math.random() < .3 ? 'border-radius:50%;' : '');
    layer.append(p);
  }
  document.body.append(layer);
  tuckConfetti();
  setTimeout(() => layer.remove(), 4200);
}

// Confetti falls behind a card, not over the time and the buttons on it, so
// the card's shape is cut out of the layer. (Under the card's backdrop it
// would lose its colour.)
function tuckConfetti() {
  const layers = document.querySelectorAll('.confetti');
  if (!layers.length) return;
  const card = [...document.querySelectorAll('.modal-wrap:not(.out) > *')].pop();
  let cut = '';
  if (card) {
    const x = card.offsetLeft, y = card.offsetTop, r = x + card.offsetWidth, b = y + card.offsetHeight, W = innerWidth, H = innerHeight, c = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0;
    cut = `path(evenodd, "M0 0H${W}V${H}H0zM${x + c} ${y}H${r - c}Q${r} ${y} ${r} ${y + c}V${b - c}Q${r} ${b} ${r - c} ${b}H${x + c}Q${x} ${b} ${x} ${b - c}V${y + c}Q${x} ${y} ${x + c} ${y}z")`;
  }
  layers.forEach(l => { l.style.clipPath = cut; });
}

// Little printed slip that pops up for a moment. In a game it sits on the top
// bar, over the counters, because anywhere lower it would cover something
// you're playing with. On other screens it comes up from the bottom.
let toastEl = null, toastTimer = null;
export function toast(text, ms = Math.max(1800, 700 + text.length * 50)) {
  toastEl?.remove(); clearTimeout(toastTimer);
  toastEl = h('div', { class: 'toast mono' }, text);
  const bar = document.querySelector('.stage > .bar'), foot = bar && !document.querySelector('.modal-wrap:not(.out)') ? bar.getBoundingClientRect().bottom : 0;
  if (foot > 0) { toastEl.classList.add('toast--bar'); toastEl.style.top = foot - 4 + 'px'; toastEl.style.bottom = 'auto'; }
  document.body.append(toastEl);
  toastTimer = setTimeout(() => { toastEl?.classList.add('out'); setTimeout(() => toastEl?.remove(), 200); }, ms);
}
