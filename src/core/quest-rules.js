// Weekly quests and the seasons they count towards. Pure rules: no page, no
// storage, so tests can run them as they are. Keeping track is quests.js.
//
// Every week, Monday to Sunday, has the same three quests on every device,
// worked out from its date. Each one finished leaves a pawprint in that
// week's season, and enough prints bring one of the season's animals. Prints
// are never lost: a season comes round again next year and picks up where it
// left off.

const DAY = 864e5, WEEK = 7 * DAY;
const START = Date.UTC(2026, 11, 21); // the first week with quests
const pad = (n) => String(n).padStart(2, '0');
const utc = (key) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const keyAt = (ms) => { const d = new Date(ms); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };

// A day by the player's own clock, and the Monday that starts its week.
export const dayOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function weekOf(d) {
  const ms = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return keyAt(ms - (new Date(ms).getUTCDay() + 6) % 7 * DAY);
}
export const daysOf = (week) => Array.from({ length: 7 }, (_, i) => keyAt(utc(week) + i * DAY));
export const daysLeft = (week, today) => Math.round((utc(week) + 6 * DAY - utc(today)) / DAY);
const weekNumber = (week) => Math.max(0, Math.round((utc(week) - START) / WEEK));

// ---- seasons -------------------------------------------------------------------
// `at` is how many of the season's prints bring that animal. A season has
// about 39 quests, so there's room to miss plenty. Never raise a number once
// it has shipped: nobody who has moved in may move out.
const AT = [3, 8, 14, 21];
const folk = (...list) => list.map(([id, name], i) => ({ id, name, at: AT[i] }));
export const SEASONS = [
  { id: 'winter', name: 'Winter', from: 'December', months: [11, 0, 1], animals: folk(['penguin', 'Penguin'], ['seal', 'Seal pup'], ['polarbear', 'Polar bear'], ['frostdragon', 'Frost dragon']) },
  { id: 'spring', name: 'Spring', from: 'March', months: [2, 3, 4], animals: folk(['duckling', 'Duckling'], ['lamb', 'Lamb'], ['lovebirds', 'Lovebirds'], ['blossomdragon', 'Blossom dragon']) },
  { id: 'summer', name: 'Summer', from: 'June', months: [5, 6, 7], animals: folk(['tortoise', 'Tortoise'], ['otter', 'Otter'], ['octopus', 'Octopus'], ['sundragon', 'Sun dragon']) },
  { id: 'autumn', name: 'Autumn', from: 'September', months: [8, 9, 10], animals: folk(['mouse', 'Mouse'], ['bat', 'Bat'], ['badger', 'Badger'], ['leafdragon', 'Leaf dragon']) },
];
// A week that straddles two seasons belongs to the one with most of its days.
export const seasonOf = (week) => { const m = new Date(utc(week) + 3 * DAY).getUTCMonth(); return SEASONS.find(s => s.months.includes(m)); };

// ---- quests --------------------------------------------------------------------
// `count(c)` is how far along the week is, from
// c = { wins: [{ game, kind, rank, day }], dailies }, where rank is 0 for a
// game's easiest level. `parts(c)`, if there is one, lists what's needed.
const different = (list) => new Set(list).size;
const some = (test) => (c) => c.wins.filter(test).length;
const kinds = (...list) => ({
  goal: list.length,
  parts: (c) => list.map(([kind, label]) => ({ label, done: c.wins.some(w => w.kind === kind) })),
  count: (c) => list.filter(([kind]) => c.wins.some(w => w.kind === kind)).length,
});
// Something new every week: one of each list, plus three games to try.
const VARIETY = [
  { id: 'mix-quiet', text: 'Win a card game, a puzzle and a word game', ...kinds(['Cards', 'Cards'], ['Puzzles', 'Puzzle'], ['Words', 'Words']) },
  { id: 'four', text: 'Win four different games', goal: 4, count: c => different(c.wins.map(w => w.game)) },
  { id: 'puzzles', text: 'Win three different puzzles', goal: 3, count: c => different(c.wins.filter(w => w.kind === 'Puzzles').map(w => w.game)) },
  { id: 'mix-lively', text: 'Win a tile game, an arcade game and a versus game', ...kinds(['Tiles', 'Tiles'], ['Arcade', 'Arcade'], ['Versus', 'Versus']) },
  { id: 'cards', text: 'Win three different card games', goal: 3, count: c => different(c.wins.filter(w => w.kind === 'Cards').map(w => w.game)) },
  { id: 'five', text: 'Win five different games', goal: 5, count: c => different(c.wins.map(w => w.game)) },
  { id: 'mix-outdoors', text: 'Win a sports game, a word game and a card game', ...kinds(['Sports', 'Sports'], ['Words', 'Words'], ['Cards', 'Cards']) },
];
const HABIT = [
  { id: 'dailies', text: 'Finish three of this week’s dailies', goal: 3, count: c => c.dailies, go: 'daily' },
  { id: 'ten', text: 'Win ten games', goal: 10, count: c => c.wins.length },
  { id: 'days', text: 'Win on three different days', goal: 3, count: c => different(c.wins.map(w => w.day)) },
  { id: 'versus', text: 'Win three versus games against the animals', goal: 3, count: some(w => w.kind === 'Versus') },
  { id: 'harder', text: 'Win three games on Medium or harder', goal: 3, count: some(w => w.rank > 0) },
  { id: 'dailies-four', text: 'Finish four of this week’s dailies', goal: 4, count: c => c.dailies, go: 'daily' },
  { id: 'arcade', text: 'Win three arcade games', goal: 3, count: some(w => w.kind === 'Arcade') },
  { id: 'words', text: 'Win two word games', goal: 2, count: some(w => w.kind === 'Words') },
];
// Three games to try each week, so every game gets its turn. Add new games in
// a row at the end (fill it up with old ones): moving a row changes the
// quest of a week somebody may be in the middle of.
export const SPOTLIGHT = [
  ['caps', 'peekaboo', 'snake'],
  ['inkbelt', 'flipside', 'hollow'],
  ['wriggle', 'hue', 'backgammon'],
  ['chesspuzzles', 'treehouse', 'mancala'],
  ['roly', 'clutch', 'spiderette'],
  ['daisy', 'fourrow', 'flutter'],
  ['plots', 'spades', 'woodpile'],
  ['dens', 'rummy', 'tictactoe'],
  ['kakuro', 'ember', 'masquerade'],
  ['logjam', 'peaks', 'totter'],
  ['inkgram', 'freecell', 'ludo'],
  ['jumble', 'pingpong', 'words'],
  ['merge', 'rattle', 'tangle'],
  ['minesweeper', 'chess', 'sandfall'],
  ['keepers', 'archery', 'dots'],
  ['longwalk', 'cribbage', 'littlecross'],
  ['blocks', 'pyramid', 'typetray'],
  ['jars', 'spider', 'thicket'],
  ['chorus', 'crossword', 'larder'],
  ['pileup', 'darts', 'proof'],
  ['tens', 'pool', 'whales'],
  ['solitaire', 'pipes', 'smash'],
  ['checkers', 'hearts', 'trails'],
  ['sudoku', 'rollaway', 'mahjong'],
  ['dominoes', 'balloons', 'fidget'],
  ['kickabout', 'spider', 'mahjong'],
];
export function questsFor(week) {
  const n = weekNumber(week), at = (list) => list[n % list.length];
  const games = at(SPOTLIGHT);
  return [
    { id: 'spotlight', text: 'Win two of these three', games, goal: 2, count: c => games.filter(g => c.wins.some(w => w.game === g)).length },
    at(VARIETY),
    at(HABIT),
  ];
}

// ---- pawprints -----------------------------------------------------------------
// `done` is { '<week>/<0 to 2>': when it was finished }.
export const printsIn = (season, done) => Object.keys(done).filter(k => seasonOf(k.split('/')[0]).id === season.id).length;
export const movedIn = (season, prints) => season.animals.filter(a => a.at <= prints);
export const nextIn = (season, prints) => season.animals.find(a => a.at > prints) || null;
