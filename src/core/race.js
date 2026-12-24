// The weekly Spider race: one Spider deal a week, Monday to Sunday, the same
// for everybody. Friends see who finished fastest, and how many sets anyone
// still playing has cleared.
//
// This file is the race itself: which deal belongs to which week, and how far
// you've got. The screen and the game around it are in src/race-screen.js;
// what friends see travels in the profile (core/friends.js).
//
// On this device (a week is named by its Monday, 'YYYY-MM-DD'):
// - `race.log`                 { week: { time, moves } } every race finished.
//                              The first finish counts; later runs don't.
// - `race.<week>.save.spider`  the race's own game, apart from your usual one
//                              (also `.record.spider` and `.spider.suits`)
// - `race.h2h`                 { uid: { week: 'w'|'l'|'t' } } kept by friends.js
import { store } from './store.js';
import { openingPiles, seeded } from '../games/spider/replay.js';
import { DEALS } from '../games/spider/race-deals.js';

const FIRST = Date.UTC(2026, 11, 21); // the Monday of the first race
const WEEK = 7 * 864e5;
const SETS = 8;
const PLAYING = 2; // same marks as a daily: 0 finished, 2 still playing
const SHOWN = 3; // weeks a profile carries: this one and the two before

const LEVELS = [
  { suits: 1, label: 'Easy', level: 'easy' },
  { suits: 2, label: 'Medium', level: 'medium' },
  { suits: 3, label: 'Tricky', level: 'hard' },
];

// ---- weeks -----------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = (week, days = 0) => { const [y, m, d] = week.split('-').map(Number); return new Date(y, m - 1, d + days); };
export const thisWeek = (now = new Date()) => keyOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7));
export const weekBefore = (week, n = 1) => keyOf(dateOf(week, -7 * n));
const indexOf = (week) => { const [y, m, d] = week.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - FIRST) / WEEK); };
export const isRaceWeek = (week) => indexOf(week) >= 0;
export function daysLeft(week, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((dateOf(week, 7) - today) / 864e5));
}
export function endsIn(week) {
  const n = daysLeft(week);
  return n > 1 ? `${n} days left` : n === 1 ? 'last day' : 'finished';
}
export function weekDates(week) {
  const f = (d) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return `${f(dateOf(week))} to ${f(dateOf(week, 6))}`;
}

// ---- the deal ----------------------------------------------------------------
// Easy, Medium and Tricky take turns. The seeds are all deals a solver has
// won (tools/spider-deals.mjs); after the last one the list starts again.
export function raceFor(week) {
  const i = Math.max(0, indexOf(week)), lv = LEVELS[i % LEVELS.length];
  const seeds = DEALS[lv.suits];
  return { week, ...lv, seed: seeds[Math.floor(i / LEVELS.length) % seeds.length] };
}
export const raceOpening = (race) => openingPiles(seeded(race.seed));

// ---- your progress -------------------------------------------------------------
export const setsDone = (game) => Math.floor((game?.piles?.done?.length || 0) / 13);
export const raceLog = () => store.get('race.log', {});
export const saveKey = (week) => `race.${week}.save.spider`;

// How you stand in one week's race: { state: 'done'|'playing'|'waiting', ... }
export function myRace(week) {
  const done = raceLog()[week];
  if (done) return { state: 'done', time: done.time, moves: done.moves, sets: SETS };
  const game = store.get(saveKey(week));
  // a restarted deal has no moves yet, but its clock says it's under way
  if (game && (game.moves || game.time)) return { state: 'playing', time: null, moves: game.moves, sets: setsDone(game) };
  return { state: 'waiting', time: null, moves: null, sets: 0 };
}
// Records a finish. False if this week's race was already done.
export function finishRace(week, { time, moves }) {
  const log = raceLog();
  if (log[week]) return false;
  store.set('race.log', { ...log, [week]: { time, moves } });
  return true;
}

// ---- what friends see ------------------------------------------------------------
// { week: [seconds, state, moves, sets] }. Someone still playing shows only
// their sets, so the profile isn't sent again for every move.
export function raceProfile() {
  const out = {};
  for (let n = 0, week = thisWeek(); n < SHOWN && isRaceWeek(week); n++, week = weekBefore(week)) {
    const r = myRace(week);
    if (r.state === 'done') out[week] = [Math.round(r.time), 0, r.moves, SETS];
    else if (r.state === 'playing') out[week] = [0, PLAYING, 0, r.sets];
  }
  return out;
}
export function readEntry(e) {
  if (!Array.isArray(e)) return { state: 'waiting', time: null, moves: null, sets: 0 };
  return e[1] === PLAYING ? { state: 'playing', time: null, moves: null, sets: e[3] || 0 }
    : { state: 'done', time: e[0], moves: e[2], sets: SETS };
}
// does writing this key change what friends see?
export const isRaceKey = (key) => key === 'race.log' || /^race\.[\d-]+\.save\.spider$/.test(key);

// Older races' games are dropped once no board shows them.
export function tidyRaces() {
  const oldest = weekBefore(thisWeek(), SHOWN - 1);
  const old = [];
  for (let i = 0; i < localStorage.length; i++) {
    const m = /^pp\.(race\.(\d{4}-\d\d-\d\d)\..+)$/.exec(localStorage.key(i) || '');
    if (m && m[2] < oldest) old.push(m[1]);
  }
  old.forEach(k => store.del(k));
}
