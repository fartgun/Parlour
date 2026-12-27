// The home screen's shelves, and which games were played lately.
import { store } from './store.js';
import { canVersus } from './match.js';

// A new game lands on the shelf that has its `kind`. Puzzles are too many for
// one shelf, so they're sorted by name here; one that isn't named goes with
// Logic. `kind` itself also decides what a game grows in the forest, so it
// isn't the place to sort them.
const PUZZLES = {
  numbers: ['sudoku', 'kakuro', 'keepers', 'tens', 'merge', 'pileup', 'daisy'],
  paths: ['pipes', 'trails', 'longwalk', 'logjam', 'wriggle', 'roly'],
  match: ['jars', 'caps', 'inkbelt', 'blocks', 'jumble', 'chorus'],
};
const KINDS = { Cards: 'cards', Tiles: 'match', Versus: 'board', Words: 'words', Arcade: 'arcade', Sports: 'sports' };
export const shelfOf = (g) => KINDS[g.kind] || Object.keys(PUZZLES).find(k => PUZZLES[k].includes(g.id)) || 'logic';

// two people can play it: on one phone, and most from two
const forTwo = (g) => canVersus(g.id) || g.kind === 'Sports';

// `face` is the game whose picture is on the front
const on = (id, name, face) => ({ id, name, face, has: (g) => shelfOf(g) === id });
export const SHELVES = [
  on('cards', 'Cards', 'solitaire'), on('board', 'Board games', 'chess'),
  on('match', 'Match and sort', 'mahjong'), on('numbers', 'Numbers', 'sudoku'),
  on('logic', 'Logic', 'dens'), on('paths', 'Paths', 'trails'),
  on('words', 'Words', 'crossword'), on('arcade', 'Arcade', 'ember'),
  on('sports', 'Sports', 'pool'), { id: 'two', name: 'Two players', face: 'fourrow', has: forTwo },
  { id: 'all', name: 'All games', face: null, has: () => true },
];
// '#/shelf/cards' is the cards shelf
export const shelfAt = (address) => address.startsWith('shelf/') ? SHELVES.find(s => s.id === address.slice(6)) : undefined;

// ---- Played lately: { game: when it was last opened } ----------------------
export function notePlayed(id) { store.set('recent', { ...store.get('recent', {}), [id]: Date.now() }); }
// Newest first. Games in progress from before this was kept come last.
export function lately(games) {
  const at = store.get('recent', {});
  return games.filter(g => at[g.id] || store.get('save.' + g.id)).sort((a, b) => (at[b.id] || 0) - (at[a.id] || 0));
}
