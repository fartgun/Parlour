// Little Crossword's puzzles, read into grids and clues. No DOM.
import { read } from '../crossword/rules.js';
import { PUZZLES, DAILY, CLUES } from './puzzles.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: '5 by 5' },
  medium: { label: 'Medium', sub: '7 by 7' },
  hard:   { label: 'Hard',   sub: '9 by 9' },
};
export const COUNT = PUZZLES.easy.length;
const CLUE = new Map(CLUES.split('\n').map(l => { const [w, clue, more] = l.split('|'); return [w, { clue, more }]; }));

// Puzzle number `n` on a level, from 1. Numbers past 1000 are the daily's.
export function puzzle(level, number) {
  const list = number >= 1000 ? DAILY[level] : PUZZLES[level];
  return read(list[(number >= 1000 ? number : number - 1) % list.length], (word) => CLUE.get(word));
}
// Squares filled in from the start: the first letter of every word on Easy,
// of the words across on Medium, and none on Hard.
export function starts(level, P) {
  if (level === 'hard') return [];
  return [...new Set(P.words.filter(w => level === 'easy' || w.dir === 'across').map(w => w.cells[0]))];
}
