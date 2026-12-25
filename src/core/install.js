// "Put Parlour on your home screen": a small card at the top of the hub.
// Chrome, Edge and Samsung Internet (Android and desktop) fire
// `beforeinstallprompt`, which we hold on to so one tap on Install opens the
// browser's own install dialog. iPhones and iPads can't be asked from a web
// page, so there the card explains Share > Add to Home Screen instead.
// Nothing shows once Parlour is running as an installed app, and closing the
// card hides it for good (Settings keeps an Install row as the way back).
import { h } from './ui.js';
import { sfx, haptic } from './audio.js';
import { store } from './store.js';
import { icon } from './icons.js';

let deferred = null;            // the held beforeinstallprompt event
const watchers = new Set();
const notify = () => watchers.forEach(fn => fn());

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();           // we show our own card instead of Chrome's bar
  deferred = e;
  notify();
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  store.set('install.done', true);
  notify();
});

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  matchMedia('(display-mode: fullscreen)').matches ||
  navigator.standalone === true;

// iPadOS reports itself as a Mac, so a touch screen gives it away
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// 'prompt' (one-tap install), 'ios' (show the steps) or null (nothing to offer)
export function installMode() {
  if (isStandalone()) return null;
  if (deferred) return 'prompt';
  if (isIOS()) return 'ios';
  return null;
}

// calls fn whenever the install state changes; returns an unsubscribe
export function onInstallChange(fn) { watchers.add(fn); return () => watchers.delete(fn); }

export async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;              // each event can only prompt once
  e.prompt();
  const { outcome } = await e.userChoice.catch(() => ({ outcome: 'dismissed' }));
  if (outcome === 'accepted') { store.set('install.done', true); sfx.score(5); haptic(18); }
  notify();
  return outcome === 'accepted';
}

const iosSteps = () => h('span', { class: 'install-steps' },
  'Tap ', h('span', { class: 'install-share', html: icon.share, 'aria-label': 'Share' }),
  ' Share (in Safari it’s under ', h('b', {}, '•••'), '), then ', h('b', {}, 'Add to Home Screen'), '.');

// The steps or button for Settings, which shows them even after the card is closed.
export function installControl() {
  const mode = installMode();
  if (mode === 'prompt') return h('button', { class: 'btn btn--tomato', onclick: () => { sfx.tap(); promptInstall(); } }, 'Install');
  if (mode === 'ios') return iosSteps();
  return null;
}

// The hub card. Always returns an element (empty when there's nothing to
// offer) so it can fill in later if beforeinstallprompt fires after paint.
let offCard = () => {};
export function installCard() {
  const slot = h('div', { class: 'install-slot' });
  const paint = () => {
    const mode = store.get('install.hidden') || store.get('install.done') ? null : installMode();
    if (!mode) { slot.replaceChildren(); return; }
    const close = h('button', {
      class: 'install-close', 'aria-label': 'Hide this tip', title: 'Hide', html: icon.close,
      onclick: () => { sfx.undo(); store.set('install.hidden', true); slot.firstChild?.classList.add('out'); setTimeout(paint, 180); },
    });
    const phone = matchMedia('(pointer: coarse)').matches;
    slot.replaceChildren(h('aside', { class: 'install panel', 'aria-label': 'Install Parlour' },
      h('img', { class: 'install-icon', src: 'assets/icon-192.png', alt: '', width: 44, height: 44 }),
      h('div', { class: 'install-text' },
        h('strong', {}, phone ? 'Add Parlour to your home screen' : 'Install Parlour'),
        mode === 'ios' ? iosSteps() : h('span', {}, 'Opens full screen like a real app, and works offline.')),
      mode === 'prompt'
        ? h('button', { class: 'btn btn--tomato install-go', onclick: async () => { sfx.tap(); if (!await promptInstall()) store.set('install.hidden', true); paint(); } }, 'Install')
        : null,
      close));
  };
  paint();
  // the hub is rebuilt on every visit, and an old card that kept listening
  // would hold its whole hub in memory
  offCard();
  offCard = onInstallChange(paint);
  return slot;
}
