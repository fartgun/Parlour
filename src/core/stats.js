// Per-game, per-difficulty records: played, won, streaks, best time and
// fewest moves. Saved on this device only, under `pp.record.<game>`.
import { h } from './ui.js';
import { store, fmtTime } from './store.js';

// Display info for the stats screen, so it can draw every game without
// loading the game modules. `fewest` names the count where lower is better.
export const GAME_META = {
  spider:      { name: 'Spider',    fewest: 'moves',    levels: [['1', 'Easy'], ['2', 'Medium'], ['3', 'Tricky'], ['4', 'Hard']] },
  solitaire:   { name: 'Solitaire', fewest: 'moves',    levels: [['1', 'Easy'], ['3', 'Medium'], ['hard', 'Hard']] },
  freecell:    { name: 'FreeCell',  fewest: 'moves',    levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  mahjong:     { name: 'Mahjong',   fewest: 'shuffles', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  smash:       { name: 'Tile Smash', fewest: 'undos',  levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  peaks:       { name: 'Peaks',     fewest: 'draws',    levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  pyramid:     { name: 'Pyramid',   fewest: 'draws',    levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  inkbelt:     { name: 'Ink Belt',  fewest: 'parked',   levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  blocks:      { name: 'Blockprint', fewest: null,     levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  jars:        { name: 'Ink Jars', fewest: 'moves',   levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  inkgram:     { name: 'Inkgram',   fewest: 'mistakes', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  pipes:       { name: 'Ink Pipes', fewest: 'taps',     levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  words:       { name: 'Wordsearch', fewest: null,     levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  typetray:    { name: 'Type Tray', fewest: 'hints',   levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  merge:       { name: 'Doubles',   fewest: 'moves',    levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  kakuro:      { name: 'Kakuro',    fewest: 'mistakes', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  ember:       { name: 'Ember', fewest: 'shots', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  hearts:      { name: 'Hearts', fewest: 'points', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  flipside:    { name: 'Flipside', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  dens:        { name: 'Dens', fewest: 'hints', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  thicket:     { name: 'Thicket', fewest: 'swaps', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  logjam:      { name: 'Logjam', fewest: 'slides', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  clutch:      { name: 'Clutch', fewest: 'eggs', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  larder:      { name: 'Larder', fewest: 'acorns lost', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  rummy:       { name: 'Rummy', fewest: 'hands', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  rattle:      { name: 'Rattle', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  cribbage:    { name: 'Cribbage', fewest: 'hands', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  crossword:   { name: 'Crossword', fewest: 'helps', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  littlecross: { name: 'Little Crossword', fewest: 'hints', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  checkers:    { name: 'Checkers', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  mancala:     { name: 'Mancala', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  whales:      { name: 'Whale Watch', fewest: 'looks', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  fourrow:     { name: 'Four in a Row', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  tictactoe:   { name: 'Tic Tac Toe', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  dots:        { name: 'Dots and Boxes', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  plots:       { name: 'Plots', fewest: 'hints', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  trails:      { name: 'Trails', fewest: 'hints', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  longwalk:    { name: 'Long Walk', fewest: 'hints', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  keepers:     { name: 'Keepers', fewest: 'hints', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  chess:       { name: 'Chess', fewest: 'moves', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  chesspuzzles: { name: 'Chess Puzzles', fewest: 'wrong tries', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  backgammon:  { name: 'Backgammon', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  ludo:        { name: 'Ludo', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  dominoes:    { name: 'Dominoes', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  tens:        { name: 'Strike Ten', fewest: 'extras', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  pileup:      { name: 'Pileup', fewest: 'drops', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  daisy:       { name: 'Daisy Chain', fewest: 'chains', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  spades:      { name: 'Spades', fewest: 'hands', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  hue:         { name: 'Hue and Cry', fewest: 'rounds', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  caps:        { name: 'Caps', fewest: 'moves', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  wriggle:     { name: 'Wriggle', fewest: 'bumps', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  roly:        { name: 'Roly Poly', fewest: 'rolls', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  jumble:      { name: 'Jumble', fewest: 'moves', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  peekaboo:    { name: 'Peekaboo', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  chorus:      { name: 'Dawn Chorus', fewest: 'slips', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  snake:       { name: 'Snake', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  treehouse:   { name: 'Treehouse', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  flutter:     { name: 'Flutter', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  woodpile:    { name: 'Woodpile', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  sandfall:    { name: 'Sandfall', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  hollow:      { name: 'Hollow', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  rollaway:    { name: 'Rollaway', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  totter:      { name: 'Totter', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  tangle:      { name: 'Tangle', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  fidget:      { name: 'Fidget', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  pool:        { name: 'Pool', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  kickabout:   { name: 'Kickabout', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  pingpong:    { name: 'Table Tennis', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  darts:       { name: 'Darts', fewest: 'darts', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  archery:     { name: 'Archery', fewest: null, levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  proof:       { name: 'First Proof', fewest: 'tries', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  balloons:    { name: 'Balloons', fewest: 'pops', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  spiderette:  { name: 'Spiderette', fewest: 'moves', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  masquerade:  { name: 'Masquerade', fewest: 'turns', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
  sudoku:      { name: 'Sudoku',    fewest: 'mistakes', levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']] },
  minesweeper: { name: 'Mines',     fewest: null,       levels: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] },
};
// best times saved before this module existed: old key -> level
const OLD_BEST = {
  spider: { s1: '1', s2: '2', s4: '4' },
  solitaire: { draw1: '1', draw3: '3' },
};

const blank = () => ({ played: 0, won: 0, streak: 0, bestStreak: 0, bestTime: null, fewest: null });

export function allRecords(game) {
  let all = store.get('record.' + game);
  if (!all) {
    // carry over best times from the old flat stats
    all = {};
    const old = store.get('stats.' + game, {});
    for (const [k, v] of Object.entries(old)) {
      if (!k.startsWith('best_') || typeof v !== 'number') continue;
      const key = k.slice(5);
      const level = OLD_BEST[game]?.[key] ?? key;
      all[level] = { ...blank(), bestTime: v };
    }
    store.set('record.' + game, all);
  }
  return all;
}
export const getRecord = (game, level) => ({ ...blank(), ...allRecords(game)[String(level)] });

function put(game, level, rec) {
  const all = allRecords(game);
  all[String(level)] = rec;
  store.set('record.' + game, all);
  listeners.forEach(fn => fn(game, String(level)));
}

// `state` is the game's saved state. Marking it stops one game counting
// twice (for example a win, undo, then win again).
export function recordWin(game, level, state, { time, fewest = null }) {
  const rec = getRecord(game, level);
  if (state.rec) return { rec, isBestTime: false, isFewest: false, newBestStreak: false };
  state.rec = 'won';
  rec.played++; rec.won++; rec.streak++;
  const newBestStreak = rec.streak > rec.bestStreak && rec.streak > 1;
  rec.bestStreak = Math.max(rec.bestStreak, rec.streak);
  const isBestTime = rec.bestTime == null || time < rec.bestTime;
  if (isBestTime) rec.bestTime = time;
  const isFewest = fewest != null && (rec.fewest == null || fewest < rec.fewest);
  if (isFewest) rec.fewest = fewest;
  put(game, level, rec);
  winHooks.forEach(fn => fn({ game, level: String(level), time, fewest }));
  return { rec, isBestTime, isFewest, newBestStreak };
}

// A loss, or a started game thrown away. Either ends the streak.
export function recordLoss(game, level, state) {
  if (state.rec) return;
  state.rec = 'lost';
  const rec = getRecord(game, level);
  rec.played++; rec.streak = 0;
  put(game, level, rec);
}

// Wins that are cleared still count towards the forest (core/forest.js).
export function clearRecords(game) {
  const won = Object.values(allRecords(game)).reduce((n, r) => n + (r.won || 0), 0);
  if (won) { const kept = store.get('forest.kept', {}); store.set('forest.kept', { ...kept, [game]: (kept[game] || 0) + won }); }
  store.set('record.' + game, {}); listeners.forEach(fn => fn(game));
}

// Extra line for "throw this game away?" prompts.
export function streakWarning(game, level) {
  const { streak } = getRecord(game, level);
  return streak > 0 ? ` It counts as a loss and ends your streak of ${streak}.` : ' It counts as a loss.';
}

export const winPct = (r) => r.played ? Math.round(100 * r.won / r.played) + '%' : '–';

// Short line for the win card: "Streak 4 · best 6".
export function streakLine(rec) {
  return `Streak ${rec.streak} · best ${rec.bestStreak} · won ${rec.won} of ${rec.played}`;
}

const listeners = new Set();
// Hear about every record change: fn(game, level). Returns a stop function.
export function onRecordChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
// Called after each counted win, once the record is saved (achievements).
const winHooks = new Set();
export const onWin = (fn) => winHooks.add(fn);

// The counters strip shown under each game's top bar. Tapping it opens the
// stats screen at that game.
export function streakStrip(game) {
  const el = h('button', { class: 'streak-strip mono', 'aria-label': 'Open stats', onclick: () => { location.hash = '#/stats/' + game; } });
  let level = null, last = null;
  function paint(lv = level) {
    level = String(lv);
    const r = getRecord(game, level);
    el.innerHTML =
      `<span class="ss-cell${r.streak ? ' is-hot' : ''}"><b>streak</b><em>${r.streak}</em></span>` +
      `<span class="ss-cell"><b>best streak</b><em>${r.bestStreak}</em></span>` +
      `<span class="ss-cell"><b>won</b><em>${r.won}<small>/${r.played}</small></em></span>` +
      `<span class="ss-cell"><b>best time</b><em>${r.bestTime == null ? '–' : fmtTime(r.bestTime)}</em></span>`;
    el.setAttribute('aria-label', `Open stats. Streak ${r.streak}, best streak ${r.bestStreak}, won ${r.won} of ${r.played}` + (r.bestTime == null ? '' : `, best time ${fmtTime(r.bestTime)}`));
    // a little pop when the streak goes up
    if (last != null && last.level === level && r.streak > last.streak) {
      const c = el.querySelector('.ss-cell'); c.classList.add('pop');
    }
    last = { level, streak: r.streak };
  }
  const onChange = (g, lv) => { if (g === game && (lv == null || lv === level)) paint(); };
  listeners.add(onChange);
  return { el, paint, dispose: () => listeners.delete(onChange) };
}
