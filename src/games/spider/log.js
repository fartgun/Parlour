// The last MAX ordinary Spider games, won or lost, for the stats screen:
// `spider.log`, newest first. Dailies and races have their own records and
// aren't in here. Cloud sync merges two devices' lists (core/sync-merge.js).
import { store } from '../../core/store.js';

const KEY = 'spider.log', MAX = 200;

export const listGames = () => { const v = store.get(KEY); return Array.isArray(v) ? v : []; };
export const clearGames = () => store.set(KEY, []);

export function logGame(S, won) {
  const now = new Date();
  store.set(KEY, [{
    id: now.getTime().toString(36) + Math.random().toString(36).slice(2, 5), at: now.toISOString(),
    suits: S.suits, won, time: S.time, moves: S.moves, sets: S.piles.done.length / 13, hints: S.hintsUsed || 0,
  }, ...listGames()].slice(0, MAX));
}

// One level's games in a few numbers, or null when there are none.
export function summary(suits, games = listGames()) {
  const all = games.filter(g => g.suits === suits);
  if (!all.length) return null;
  const won = all.filter(g => g.won), lost = all.filter(g => !g.won);
  const mean = (list, f) => (list.length ? list.reduce((n, g) => n + f(g), 0) / list.length : null);
  return { played: all.length, won: won.length, avgTime: mean(won, g => g.time), avgMoves: mean(won, g => g.moves), lostSets: mean(lost, g => g.sets), noHints: won.filter(g => !g.hints).length };
}
