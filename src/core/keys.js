// A keyboard on the screen for the word games, which a real keyboard works
// too. The keys can be coloured in: `paint` takes { a letter: a class name }.
import { h } from './ui.js';
import { icon } from './icons.js';
import { replay } from './shell.js';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

// o: { press(letter), enter(), back() }: leave out enter and back for a game
//    where each letter counts at once.
export function letterPad(o) {
  const key = (l) => h('button', { class: 'kb-key', 'data-key': l, 'aria-label': l }, l);
  const enter = o.enter && h('button', { class: 'kb-key kb-key--wide kb-key--enter', 'data-key': 'enter', 'aria-label': 'Enter the word', html: icon.check });
  const back = o.back && h('button', { class: 'kb-key kb-key--wide', 'data-key': 'back', 'aria-label': 'Delete letter', html: icon.rubout });
  const el = h('div', { class: 'kb', role: 'group', 'aria-label': 'Keyboard' },
    ...ROWS.map((r, i) => h('div', { class: 'kb-row' }, i === 2 ? back : null, ...[...r].map(key), i === 2 ? enter : null)));
  const keys = Object.fromEntries([...el.querySelectorAll('.kb-key')].map(k => [k.dataset.key, k]));
  const hit = (k) => {
    if (keys[k].disabled) return;
    replay(keys[k], 'is-down');
    if (k === 'enter') o.enter(); else if (k === 'back') o.back(); else o.press(k);
  };
  // keys answer to the finger going down, so quick typing never drops a letter
  el.addEventListener('pointerdown', (e) => { const k = e.target.closest('.kb-key'); if (k) { e.preventDefault(); hit(k.dataset.key); } });
  el.addEventListener('click', (e) => { const k = e.target.closest('.kb-key'); if (k && !e.detail) hit(k.dataset.key); });
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-wrap:not(.out)')) return;
    const k = e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'back' : e.key.length === 1 ? e.key.toUpperCase() : '';
    // Enter on a button that has the focus presses that button
    if (!keys[k] || (k === 'enter' && e.target.closest?.('button, a'))) return;
    e.preventDefault(); hit(k);
  };
  document.addEventListener('keydown', onKey);
  return {
    el,
    paint(map, names = {}) {
      for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
        keys[l].dataset.mark = map[l] || '';
        keys[l].setAttribute('aria-label', map[l] ? `${l}, ${names[map[l]] || map[l]}` : l);
      }
    },
    dispose() { document.removeEventListener('keydown', onKey); },
  };
}
