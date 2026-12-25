// Little Crossword: the gentle one. Everyday words, plain clues, and a
// second clue for any word that won't come. The screen is Crossword's.
import { mount as crossword, sq } from '../crossword/crossword.js';
import { LEVELS, COUNT, puzzle, starts } from './rules.js';

const INTRO = [
  { art: `<div class="cw-intro">${sq('C')}${sq('A')}${sq('', 'is-on')}</div>`, text: 'Tap a square to see its clue. Easy and Medium start with some letters filled in.' },
  { art: '<div class="cw-intro cw-intro--clue">It purrs (3)</div>', text: 'Stuck? Tap Clue 2 for another one. It’s free, and every word has one.' },
  { art: `<div class="cw-intro">${sq('C')}${sq('O', 'is-wrong')}${sq('T')}</div>`, text: 'Wrong letters are crossed out as you type, and right answers lock in.' },
];
const LITTLE = {
  id: 'littlecross', title: 'Little Crossword', LEVELS, COUNT, puzzle, starts, intro: INTRO, marks: 'littlecrossMarks',
  hints: { easy: null, medium: 12, hard: 8 }, settles: () => true, gentle: true,
};
export const mount = (root, opts) => crossword(root, opts, LITTLE);
