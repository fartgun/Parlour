// The picture guide a game can show the first time it's opened: a few small
// drawings, one line each. It's shown once, never to someone who already has
// a record in the game, and can be opened again from the options sheet.
import { h, modal } from './ui.js';
import { store } from './store.js';
import { GUIDE } from './game-options.js';

// steps: [{ art: html, text }]
export function showIntro(owner, title, steps) {
  modal({ owner, title,
    body: h('ol', { class: 'intro' }, steps.map(s => h('li', {}, h('span', { class: 'intro-art', 'aria-hidden': 'true', html: s.art }), h('span', {}, s.text)))),
    buttons: [{ label: 'Let’s play', kind: 'btn--teal', dismiss: true }] });
}

// Call when a game opens. Returns a function to call when it closes.
export function introFor(owner, id, title, steps) {
  const KEY = 'seen.' + id;
  GUIDE[id] = () => showIntro(owner, title, steps);
  let timer = null;
  const played = Object.values(store.get('record.' + id) || {}).some(r => r.played);
  if (!store.get(KEY)) {
    if (!played) timer = setTimeout(() => { if (owner.isConnected) { store.set(KEY, 1); showIntro(owner, title, steps); } }, 650);
    else store.set(KEY, 1);
  }
  return () => { clearTimeout(timer); delete GUIDE[id]; };
}
