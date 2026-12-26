// The forest's rules: how much has grown, worked out from the records every
// game already keeps, so wins from before it existed count and two synced
// devices always agree. Nothing here shrinks: time away changes nothing, a
// loss changes nothing, and wins cleared from the Stats screen stay counted
// (stats.js moves them into `forest.kept`). Drawing is in forest-art.js.
import { store } from './store.js';
import { GAME_META, allRecords } from './stats.js';
import { dailySummary } from '../daily.js';

// Each kind of game (its hub chip) grows its own sort of plant. A kind that
// isn't listed grows flowers. `plots` is how many the scene has room for.
export const PLANTS = [
  { id: 'tree', kinds: ['Cards'], one: 'tree', many: 'trees', from: 'Card games', plots: 34 },
  { id: 'flower', kinds: ['Puzzles'], one: 'flower', many: 'flowers', from: 'Puzzles', plots: 34 },
  { id: 'mushroom', kinds: ['Tiles'], one: 'mushroom', many: 'mushrooms', from: 'Tile games', plots: 16 },
  { id: 'fern', kinds: ['Words'], one: 'fern', many: 'ferns', from: 'Word games', plots: 14 },
  { id: 'bush', kinds: ['Arcade'], one: 'berry bush', many: 'berry bushes', from: 'Arcade games', plots: 12 },
  { id: 'reed', kinds: ['Versus', 'Sports'], one: 'clump of reeds', many: 'clumps of reeds', from: 'Versus games', plots: 9 },
  { id: 'bee', kinds: [], one: 'bee', many: 'bees', from: 'Dailies', plots: 30 },
];
const plantFor = (kind) => (PLANTS.find(p => p.kinds.includes(kind)) || PLANTS[1]).id;

// Who moves in, and after how many wins in all. Never raise a number once it
// has shipped: an animal that has moved in must not move out again.
export const ANIMALS = [
  { id: 'bunny', name: 'Bunny', at: 2 },
  { id: 'robin', name: 'Robin', at: 5 },
  { id: 'hedgehog', name: 'Hedgehog', at: 10 },
  { id: 'squirrel', name: 'Squirrel', at: 16 },
  { id: 'frog', name: 'Frog', at: 24 },
  { id: 'fox', name: 'Fox', at: 34 },
  { id: 'owl', name: 'Owl', at: 46 },
  { id: 'deer', name: 'Deer', at: 60 },
  { id: 'cat', name: 'Cat', at: 76 },
  { id: 'dragon', name: 'Dragon egg', at: 90, stage: 1 },
  { id: 'raccoon', name: 'Raccoon', at: 105 },
  { id: 'dragon', name: 'Baby dragon', at: 125, stage: 2 },
  { id: 'bear', name: 'Bear', at: 150 },
  { id: 'redpanda', name: 'Red panda', at: 180 },
  { id: 'dragon', name: 'Young dragon', at: 220, stage: 3 },
  { id: 'unicorn', name: 'Unicorn', at: 280 },
  { id: 'dragon', name: 'Grown dragon', at: 350, stage: 4 },
];

// The win that plants the k-th plant (from 0) of a kind. The first few come a
// win or two apart, the last at about 120 wins.
export function needed(k, plots) {
  return 1 + k + Math.round((k / Math.max(1, plots - 1)) ** 2 * (120 - plots));
}
// 0 not planted, 1 sprout, 2 half grown, 3 full size
export function stageOf(k, plots, wins) {
  const age = wins - needed(k, plots);
  return age < 0 ? 0 : age < 1 ? 1 : age < 3 ? 2 : 3;
}
export function planted(plots, wins) {
  let n = 0;
  while (n < plots && needed(n, plots) <= wins) n++;
  return n;
}

const winsOf = (id) => {
  const kept = store.get('forest.kept', {})[id] || 0;
  return Object.values(allRecords(id)).reduce((n, r) => n + (r.won || 0), kept);
};
// `race.log` holds finishes from the weekly Spider race, since removed. They
// still count, because nothing in the forest may shrink.
const specials = () => dailySummary().done + Object.keys(store.get('race.log', {})).length;
export const totalWins = () => Object.keys(GAME_META).reduce((n, id) => n + winsOf(id), specials());

// { total, wins: { tree: 12, ... } } for the games on the hub.
export function growth(games) {
  const wins = Object.fromEntries(PLANTS.map(p => [p.id, 0]));
  for (const g of games) if (GAME_META[g.id]) wins[plantFor(g.kind)] += winsOf(g.id);
  wins.bee = specials();
  return { total: Object.values(wins).reduce((a, b) => a + b, 0), wins };
}

export const arrived = (total) => ANIMALS.filter(a => a.at <= total);
export const nextArrival = (total) => ANIMALS.find(a => a.at > total) || null;

// What the player last saw: { total, tree, flower, ... }, or null before the
// first visit. The highest numbers win when two devices sync.
export const seen = () => store.get('forest.seen');
export function markSeen(g) {
  const s = seen() || {}, next = { ...s };
  for (const [k, v] of Object.entries({ total: g.total, ...g.wins })) next[k] = Math.max(s[k] || 0, v);
  if (JSON.stringify(next) !== JSON.stringify(s)) store.set('forest.seen', next);
}
// Has an animal moved in since the last visit? The hub button shows a dot.
export function newcomers() {
  const was = seen()?.total || 0, now = totalWins();
  return ANIMALS.some(a => a.at > was && a.at <= now);
}
