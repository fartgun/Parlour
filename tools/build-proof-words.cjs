// Builds src/games/proof/words.js. The answers and the line about each one come
// from the crossword's clue banks; the words you may guess come from SCOWL.
// Usage: npm pack wordlist-english, unpack it to /tmp/wl, then
//   node tools/build-proof-words.cjs
// Answers are dealt by number, so new ones must go on the end of a bank.
const fs = require('fs'), path = require('path');
const here = (f) => path.join(__dirname, f);
const src = fs.readFileSync(here('build-typetray-words.cjs'), 'utf8');
const BLOCK = new Set(src.match(/const BLOCK=new Set\(`([^`]+)`/)[1].split(/\s+/));
const blocked = (w) => [w, w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/(ed|ing|er|ers|y)$/, '')].some(x => BLOCK.has(x));
const NOT = new Set(['sunday', 'saturn', 'lights', 'grapes', 'ashes', 'murder', 'death', 'reader', 'ruined', 'worker']);
const SAY = { cross: 'Grumpy, or the shape of an X' }; // where the crossword's clue is too short alone
const banks = ['bank-5.txt', 'bank-6-7.txt'].flatMap(f => fs.readFileSync(here('crossword/' + f), 'utf8').split('\n')).filter(l => /^[a-z]+\|/.test(l)).map(l => l.split('|'));
let out = `// Made by tools/build-proof-words.cjs: change that, not this. Guesses are built
// from SCOWL (see ../typetray/LICENSE-wordlist.txt), with rude words taken out.
// ANSWERS: the words to find, each with a line shown once it's found.
// GUESSES: every other word you may try, run together, sorted.
`;
const answers = {}, guesses = {};
for (const n of [5, 6]) {
  const seen = new Set();
  answers[n] = banks.filter(([w]) => w.length === n && !NOT.has(w) && !seen.has(w) && seen.add(w)).map(([w, clue]) => w + '|' + (SAY[w] || clue));
  const own = new Set(answers[n].map(a => a.split('|')[0])), all = new Set(NOT);
  for (const size of [10, 20, 35, 40, 50, 55, 60, 70]) for (const v of ['english', 'british', 'american']) require(`/tmp/wl/package/${v}-words-${size}.json`).forEach(w => all.add(w));
  guesses[n] = [...all].filter(w => w.length === n && /^[a-z]+$/.test(w) && !own.has(w) && !blocked(w)).sort().join('');
  console.log(n, answers[n].length, guesses[n].length / n);
}
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`');
out += `export const ANSWERS = {\n${[5, 6].map(n => `  ${n}: \`${esc(answers[n].join('\n'))}\`.split('\\n'),`).join('\n')}\n};\nexport const GUESSES = {\n${[5, 6].map(n => `  ${n}: '${guesses[n]}',`).join('\n')}\n};\n`;
fs.writeFileSync(here('../src/games/proof/words.js'), out);
