// Every crossword can be read, solved and trusted: whole grids, a clue for
// each answer, and no clue that gives its answer away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, COUNT, puzzle } from '../src/games/crossword/rules.js';
import { DAILY, CLUES } from '../src/games/crossword/puzzles.js';

const SIZE = { easy: 7, medium: 9, hard: 11 };
const every = (fn) => {
  for (const level of Object.keys(LEVELS)) {
    for (let n = 1; n <= COUNT; n++) fn(level, puzzle(level, n), `${level} ${n}`);
    for (let n = 0; n < DAILY[level].length; n++) fn(level, puzzle(level, 1000 + n), `${level} daily ${n}`);
  }
};

test('every puzzle has a full grid with a clue for each answer', () => every((level, P, name) => {
  assert.equal(P.n, SIZE[level], name);
  assert.match(P.answer, new RegExp(`^[A-Z#]{${P.n * P.n}}$`), name);
  const answers = P.words.map(w => w.cells.map(i => P.answer[i]).join(''));
  assert.equal(new Set(answers).size, answers.length, name + ' has an answer twice');
  assert.equal(new Set(P.words.map(w => w.clue)).size, answers.length, name + ' has a clue twice');
  for (const w of P.words) { assert.ok(w.clue, name); assert.ok(w.cells.length > 2, name); }
  const inWord = new Set(P.words.flatMap(w => w.cells));
  [...P.answer].forEach((a, i) => assert.ok(a === '#' || inWord.has(i), name + ' has a square with no clue'));
  // all in one piece, so every word leads to the others
  const seen = new Set([P.words[0].cells[0]]), todo = [...seen];
  while (todo.length) { const i = todo.pop(); for (const w of P.words) if (w.cells.includes(i)) for (const c of w.cells) if (!seen.has(c)) { seen.add(c); todo.push(c); } }
  assert.equal(seen.size, inWord.size, name + ' is in pieces');
}));

test('no clue contains its answer', () => {
  for (const line of CLUES.split('\n')) {
    const [word, ...clues] = line.split('|');
    assert.equal(clues.length, 2, word);
    for (const c of clues) assert.ok(!c.toLowerCase().split(/[^a-z]+/).includes(word), `${word}: ${c}`);
  }
});

test('numbers past the last puzzle go round', () => {
  assert.equal(puzzle('easy', COUNT + 1).answer, puzzle('easy', 1).answer);
  assert.ok(puzzle('hard', 1000 + 5000).words.length);
});
