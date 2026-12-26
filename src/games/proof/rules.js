// First Proof: find the hidden word. Rules kept free of the DOM.
import { ANSWERS, GUESSES } from './words.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '8 tries', size: 5, tries: 8 },
  medium: { label: 'Medium', sub: '6 tries', size: 5, tries: 6 },
  hard:   { label: 'Hard',   sub: '6 letters', size: 6, tries: 6, strict: true },
};
export const NONE = 0, NEAR = 1, HERE = 2;
export const COUNT = { 5: ANSWERS[5].length, 6: ANSWERS[6].length };
export const answer = (size, n) => ANSWERS[size][n].split('|')[0];
export const about = (size, n) => ANSWERS[size][n].split('|')[1];

const books = {};
const book = (size) => books[size] ||= new Set([...GUESSES[size].match(new RegExp(`.{${size}}`, 'g')), ...ANSWERS[size].map(a => a.split('|')[0])]);
export const isWord = (w) => !!book(w.length)?.has(w);

// How each letter of a guess did. A letter is only marked as often as the
// answer has it, with the ones in the right place counted first.
export function mark(guess, word) {
  const out = Array(word.length).fill(NONE), left = {};
  for (let i = 0; i < word.length; i++) if (guess[i] === word[i]) out[i] = HERE; else left[word[i]] = (left[word[i]] || 0) + 1;
  for (let i = 0; i < word.length; i++) if (out[i] !== HERE && left[guess[i]]) { out[i] = NEAR; left[guess[i]]--; }
  return out;
}
// The best that's known of each letter: { a: HERE, b: NONE, ... }
export function known(guesses, word) {
  const k = {};
  for (const g of guesses) mark(g, word).forEach((m, i) => { k[g[i]] = Math.max(k[g[i]] ?? NONE, m); });
  return k;
}
// On Hard a guess must use what the earlier ones found. Returns what's wrong
// with it, or null.
export function breaks(guess, guesses, word) {
  for (const g of guesses) {
    const m = mark(g, word), need = {};
    for (let i = 0; i < word.length; i++) if (m[i] === HERE && guess[i] !== g[i]) return { place: i, letter: g[i] };
    for (let i = 0; i < word.length; i++) if (m[i] !== NONE) need[g[i]] = (need[g[i]] || 0) + 1;
    for (const l in need) if (guess.split(l).length - 1 < need[l]) return { letter: l };
  }
  return null;
}
// A place whose letter hasn't been found yet, for a hint, or -1.
export function hintPlace(guesses, given, word, pick) {
  const open = [...word].map((_, i) => i).filter(i => !given.includes(i) && !guesses.some(g => g[i] === word[i]));
  return open.length ? open[Math.floor(pick * open.length)] : -1;
}
