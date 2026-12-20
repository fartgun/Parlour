// Type Tray rules, kept free of the DOM.
//
// A tray holds the letters of one everyday word, shuffled. The puzzle is
// every everyday word that can be spelled from those letters (each letter
// used once per word). Rarer real words count as bonus words.
import { EVERYDAY, BONUS, SEEDS } from './words.js';

export const LEVELS = {
  easy: { label: 'Easy', sub: '5 letters', len: 5, min: 3, cap: 10 },
  medium: { label: 'Medium', sub: '6 letters', len: 6, min: 3, cap: 14 },
  hard: { label: 'Hard', sub: '7 letters', len: 7, min: 4, cap: 15 },
};

let lists = null;
function load() {
  if (!lists) {
    const every = EVERYDAY.split(' ');
    lists = { every, everySet: new Set(every), bonusSet: new Set(BONUS.split(' ')), seeds: SEEDS.split(' ') };
  }
  return lists;
}

const counts = (w) => { const c = new Array(26).fill(0); for (let i = 0; i < w.length; i++) c[w.charCodeAt(i) - 97]++; return c; };
export const spellable = (word, letters) => { const a = counts(word), b = counts(letters); return a.every((v, i) => v <= b[i]); };

// A new tray: { letters, words } where words are the ones to find, longest
// first. A tray with too many words keeps the seed word, the longest ones
// and a random handful of the rest, so it always fits on a phone.
export function newTray(level, rnd = Math.random) {
  const lv = LEVELS[level], L = load();
  const seeds = L.seeds.filter(w => w.length === lv.len);
  for (let tries = 0; tries < 50; tries++) {
    const seed = seeds[Math.floor(rnd() * seeds.length)];
    let words = L.every.filter(w => w.length >= lv.min && spellable(w, seed));
    if (words.length < 6) continue;
    if (words.length > lv.cap) {
      const keep = new Set([seed]);
      const byLen = words.filter(w => w !== seed).sort((a, b) => b.length - a.length || (rnd() - .5));
      // half the room goes to the longest words, the rest picked at random
      byLen.slice(0, Math.floor(lv.cap / 2)).forEach(w => keep.add(w));
      const rest = byLen.slice(Math.floor(lv.cap / 2)).sort(() => rnd() - .5);
      for (const w of rest) { if (keep.size >= lv.cap) break; keep.add(w); }
      words = [...keep];
    }
    words.sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
    const letters = shuffle(seed.split(''), rnd);
    if (letters.join('') === seed) letters.reverse();
    return { seed, letters, words };
  }
  return null;
}

export function shuffle(a, rnd = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// 'target', 'bonus' or null
export function judgeWord(word, tray) {
  const L = load();
  if (word.length < 3 || !spellable(word, tray.letters.join(''))) return null;
  if (tray.words.includes(word)) return 'target';
  if (L.everySet.has(word) || L.bonusSet.has(word)) return 'bonus';
  return null;
}
