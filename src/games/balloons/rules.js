// Balloons: guess the hidden words a letter at a time. Every letter that isn't
// there pops a balloon. Rules kept free of the DOM.
//
// A flight is three legs: two words and a saying. Nothing here cares who set
// them, so a flight could just as well be words a friend has chosen.
import { rng } from '../hearts/rules.js';
import { THEMES } from '../words/lists.js';
import { SAYINGS } from './lists.js';

// balloons at the start and how many a finished word earns back; long: the
// fewest different letters a word may have (words with few are the hard ones)
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '9 up', balloons: 9, back: 2, max: 9, letters: [6, 10], clue: true },
  medium: { label: 'Medium', sub: '7 up', balloons: 7, back: 2, max: 8, letters: [5, 7], clue: true },
  hard:   { label: 'Hard',   sub: '6 up', balloons: 6, back: 1, max: 6, letters: [4, 6], clue: true },
};
export const LEGS = 3;
export const lettersIn = (t) => [...new Set(t.replace(/ /g, ''))];

export function newFlight(seed, level) {
  const rnd = rng(seed), L = LEVELS[level], pick = (a) => a[Math.floor(rnd() * a.length)];
  const legs = [], used = new Set();
  while (legs.length < LEGS - 1) {
    const about = pick(Object.keys(THEMES)), word = pick(THEMES[about].split(' ')), n = lettersIn(word).length;
    if (used.has(about) || n < L.letters[0] || n > L.letters[1]) continue;
    used.add(about); legs.push({ about, text: word });
  }
  const about = pick(Object.keys(SAYINGS));
  legs.push({ about, text: pick(SAYINGS[about].split('|')) });
  return { legs, at: 0, tried: '', up: L.balloons, popped: 0 };
}
export const leg = (F) => F.legs[F.at];
export const found = (F) => lettersIn(leg(F).text).every(l => F.tried.includes(l));
// Try a letter. Returns how many times it's there: 0 pops a balloon.
export function tryLetter(F, l) {
  if (F.tried.includes(l) || F.up < 1 || found(F)) return -1;
  F.tried += l;
  const n = leg(F).text.split(l).length - 1;
  if (!n) { F.up--; F.popped++; }
  return n;
}
// On to the next words, with a few balloons back. False after the last leg.
export function onward(F, level) {
  if (F.at >= LEGS - 1) return false;
  F.at++; F.tried = ''; F.up = Math.min(LEVELS[level].max, F.up + LEVELS[level].back);
  return true;
}
// A letter that's there but not found: one that shows up least, so a hint
// helps without finishing the word.
export function hintLetter(F) {
  const t = leg(F).text, left = lettersIn(t).filter(l => !F.tried.includes(l)), n = (l) => t.split(l).length;
  return left.sort((a, b) => n(a) - n(b) || 'ETAOINSHRDLUCMFWYPVBGKJQXZ'.indexOf(b) - 'ETAOINSHRDLUCMFWYPVBGKJQXZ'.indexOf(a))[0] || null;
}
