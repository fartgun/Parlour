// Daily challenge: one game and difficulty a day, the same deal for that
// date on any device, with its own streak. Every date since 1 Jan 2026 has
// a challenge, so missed days can be played from the calendar (they count
// as done, but only a day done on the day keeps the streak going).
//
// A daily runs the ordinary game module. While it's open:
// - the game's save, level and records are redirected to `daily.<date>.*`
//   (store scope), so it never touches the player's own game or streaks;
// - Math.random is seeded from the date, so the deal is the same every time;
// - numbered games (Ink Jars, Inkgram, Ink Belt, FreeCell, both Crosswords) get a deal number
//   made from the date;
// - the new-game button restarts the same deal.
import { h, topBar, modal, toast, confetti, setRedealOverride } from './core/ui.js';
import { sfx, haptic } from './core/audio.js';
import { store, setStoreScope, fmtTime } from './core/store.js';
import { getRecord, onRecordChange } from './core/stats.js';
import { friendsOn, friendList, onFriends, refresh as refreshFriends, raceOn, watchFriends, finished } from './core/friends.js';
import { syncState } from './core/sync.js';
import { stickerButton } from './core/stickers.js';
import { borrowTheme } from './core/settings.js';
import { noteFeat } from './core/achievements.js';

const EPOCH = Date.UTC(2026, 0, 1);
const DAY = 864e5;
const LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
// Monday and Tuesday are easy, midweek medium, weekends hard
const WEEK = ['hard', 'easy', 'easy', 'medium', 'medium', 'medium', 'hard'];

// How each game is told its level: the key it keeps the level under, the
// value to put there, and the level its records file a win under.
const SPECIAL = {
  spider: { key: 'spider.suits', set: { easy: 1, medium: 2, hard: 4 }, rec: { easy: '1', medium: '2', hard: '4' } },
  solitaire: { key: 'solitaire.mode', also: ['solitaire.draw'], rec: { easy: '1', medium: '3', hard: 'hard' } },
  minesweeper: { key: 'mines.level' },
};
const NUMBERED = new Set(['jars', 'inkgram', 'inkbelt', 'freecell', 'crossword', 'littlecross', 'chesspuzzles']);
// The rotation grows in eras so adding games never changes a date that has
// already been played: each era starts on a fresh day with its own list.
// To add games, append an era starting a day or two after the change ships.
const ERAS = [
  { from: '2026-01-01', games: ['spider', 'solitaire', 'peaks', 'pyramid', 'freecell', 'mahjong', 'smash', 'inkbelt', 'blocks', 'jars', 'inkgram', 'pipes', 'words', 'sudoku', 'minesweeper'] },
  { from: '2026-12-22', games: ['spider', 'solitaire', 'peaks', 'pyramid', 'freecell', 'mahjong', 'smash', 'inkbelt', 'blocks', 'jars', 'inkgram', 'pipes', 'words', 'sudoku', 'minesweeper', 'typetray', 'merge', 'kakuro'] },
  { from: '2026-12-27', games: ['spider', 'solitaire', 'peaks', 'pyramid', 'freecell', 'mahjong', 'smash', 'inkbelt', 'blocks', 'jars', 'inkgram', 'pipes', 'words', 'sudoku', 'minesweeper', 'typetray', 'merge', 'kakuro', 'ember', 'hearts', 'flipside', 'dens', 'thicket'] },
  { from: '2027-01-02', games: ['spider', 'solitaire', 'peaks', 'pyramid', 'freecell', 'mahjong', 'smash', 'inkbelt', 'blocks', 'jars', 'inkgram', 'pipes', 'words', 'sudoku', 'minesweeper', 'typetray', 'merge', 'kakuro', 'ember', 'hearts', 'flipside', 'dens', 'thicket', 'logjam', 'clutch', 'rummy', 'rattle'] },
  { from: '2027-01-06', games: ['spider', 'solitaire', 'peaks', 'pyramid', 'freecell', 'mahjong', 'smash', 'inkbelt', 'blocks', 'jars', 'inkgram', 'pipes', 'words', 'sudoku', 'minesweeper', 'typetray', 'merge', 'kakuro', 'ember', 'hearts', 'flipside', 'dens', 'thicket', 'logjam', 'clutch', 'rummy', 'rattle', 'larder', 'cribbage', 'crossword', 'littlecross'] },
  { from: '2027-01-10', games: ['spider', 'solitaire', 'peaks', 'pyramid', 'freecell', 'mahjong', 'smash', 'inkbelt', 'blocks', 'jars', 'inkgram', 'pipes', 'words', 'sudoku', 'minesweeper', 'typetray', 'merge', 'kakuro', 'ember', 'hearts', 'flipside', 'dens', 'thicket', 'logjam', 'clutch', 'rummy', 'rattle', 'larder', 'cribbage', 'crossword', 'littlecross', 'chess', 'chesspuzzles', 'checkers', 'backgammon', 'ludo', 'mancala', 'dominoes', 'whales', 'fourrow', 'tictactoe', 'dots'] },
  { from: '2027-01-13', games: ['spider', 'solitaire', 'peaks', 'pyramid', 'freecell', 'mahjong', 'smash', 'inkbelt', 'blocks', 'jars', 'inkgram', 'pipes', 'words', 'sudoku', 'minesweeper', 'typetray', 'merge', 'kakuro', 'ember', 'hearts', 'flipside', 'dens', 'thicket', 'logjam', 'clutch', 'rummy', 'rattle', 'larder', 'cribbage', 'crossword', 'littlecross', 'chess', 'chesspuzzles', 'checkers', 'backgammon', 'ludo', 'mancala', 'dominoes', 'whales', 'fourrow', 'tictactoe', 'dots', 'plots', 'trails', 'longwalk', 'keepers', 'tens', 'pileup', 'daisy', 'caps', 'wriggle', 'roly', 'jumble', 'peekaboo', 'chorus'] },
  { from: '2027-01-16', games: ['spider', 'solitaire', 'peaks', 'pyramid', 'freecell', 'mahjong', 'smash', 'inkbelt', 'blocks', 'jars', 'inkgram', 'pipes', 'words', 'sudoku', 'minesweeper', 'typetray', 'merge', 'kakuro', 'ember', 'hearts', 'flipside', 'dens', 'thicket', 'logjam', 'clutch', 'rummy', 'rattle', 'larder', 'cribbage', 'crossword', 'littlecross', 'chess', 'chesspuzzles', 'checkers', 'backgammon', 'ludo', 'mancala', 'dominoes', 'whales', 'fourrow', 'tictactoe', 'dots', 'plots', 'trails', 'longwalk', 'keepers', 'tens', 'pileup', 'daisy', 'caps', 'wriggle', 'roly', 'jumble', 'peekaboo', 'chorus', 'snake', 'treehouse', 'flutter', 'woodpile', 'sandfall', 'hollow', 'rollaway', 'totter', 'tangle', 'pool', 'kickabout', 'pingpong', 'darts', 'archery'] },
  { from: '2027-01-19', games: ['spider', 'solitaire', 'peaks', 'pyramid', 'freecell', 'mahjong', 'smash', 'inkbelt', 'blocks', 'jars', 'inkgram', 'pipes', 'words', 'sudoku', 'minesweeper', 'typetray', 'merge', 'kakuro', 'ember', 'hearts', 'flipside', 'dens', 'thicket', 'logjam', 'clutch', 'rummy', 'rattle', 'larder', 'cribbage', 'crossword', 'littlecross', 'chess', 'chesspuzzles', 'checkers', 'backgammon', 'ludo', 'mancala', 'dominoes', 'whales', 'fourrow', 'tictactoe', 'dots', 'plots', 'trails', 'longwalk', 'keepers', 'tens', 'pileup', 'daisy', 'caps', 'wriggle', 'roly', 'jumble', 'peekaboo', 'chorus', 'snake', 'treehouse', 'flutter', 'woodpile', 'sandfall', 'hollow', 'rollaway', 'totter', 'tangle', 'pool', 'kickabout', 'pingpong', 'darts', 'archery', 'spades', 'hue', 'spiderette', 'proof', 'balloons', 'masquerade'] },
];
// Dates that step out of the rotation every year. Christmas Day is always a
// two-suit Spider (evergreen and berry), wrapped up until it's opened, played
// in the Christmas theme, with a badge for finishing it on the day. New
// Year's Eve goes out with a bang (Tile Smash) and New Year's Day starts on
// a fresh deck (an Easy Solitaire, which can always be won).
// `special` is the feat noted for the badge, `cheer` leads the done toast,
// `mark` is drawn on the calendar, and `since` keeps the first year's dates
// as they were before the day became special.
const SPECIAL_DAYS = {
  '12-25': { special: 'christmas', name: 'Christmas Day', game: 'spider', level: 'medium', theme: 'christmas', cheer: 'Merry Christmas', mark: presentArt },
  '12-31': { special: 'newyearseve', name: 'New Year’s Eve', game: 'smash', level: 'medium', theme: 'newyear', cheer: 'Out with a bang', mark: rocketArt },
  '01-01': { special: 'newyearsday', name: 'New Year’s Day', game: 'solitaire', level: 'easy', theme: 'newyear', cheer: 'Happy New Year', mark: rocketArt, since: 2027 },
};
const specialDay = (key) => { const s = SPECIAL_DAYS[key.slice(5)]; return s && +key.slice(0, 4) >= (s.since || 0) ? s : null; };
export const DAILY_GAMES = ERAS[ERAS.length - 1].games;

// ---- dates ---------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
export const todayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parts = (key) => key.split('-').map(Number);
const indexOf = (key) => { const [y, m, d] = parts(key); return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / DAY); };
const keyOf = (i) => { const d = new Date(EPOCH + i * DAY); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
const dateOf = (key) => { const [y, m, d] = parts(key); return new Date(y, m - 1, d); };
export const isDayKey = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && indexOf(s) >= 0 && keyOf(indexOf(s)) === s;
const longDate = (key) => dateOf(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = (key) => dateOf(key).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

// mulberry32: small, fast, seedable
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Games go round in shuffled blocks (one of each), so each comes up once a
// block and never twice in a row.
const eraStart = (e) => indexOf(ERAS[e].from);
const eraOf = (i) => { let e = 0; while (e + 1 < ERAS.length && i >= eraStart(e + 1)) e++; return e; };
const blockCache = new Map();
function orderFor(e, block) {
  const key = e + ':' + block;
  if (blockCache.has(key)) return blockCache.get(key);
  // the first era keeps its original seeds, so old dates never change
  const r = rng(block * 7919 + 17 + e * 104729), a = ERAS[e].games.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  const before = block > 0 ? orderFor(e, block - 1).at(-1) : e > 0 ? gameOn(eraStart(e) - 1) : null;
  if (before && a[0] === before) [a[0], a[1]] = [a[1], a[0]];
  blockCache.set(key, a);
  return a;
}
function gameOn(i) {
  const e = eraOf(i), n = ERAS[e].games.length, k = i - eraStart(e);
  return orderFor(e, Math.floor(k / n))[k % n];
}

export function challengeFor(key) {
  const i = indexOf(key);
  const day = specialDay(key);
  const game = day?.game || gameOn(i);
  const level = day?.level || WEEK[dateOf(key).getDay()];
  const sp = SPECIAL[game] || {};
  return {
    key, game, level, label: LEVEL_NAMES[level],
    special: day?.special || null, dayName: day?.name || null, theme: day?.theme || null, cheer: day?.cheer || null,
    seed: (i + 1) * 2654435761 >>> 0,
    // deal numbers well past anything played normally, one per date
    number: 1000 + i,
    levelKey: sp.key || game + '.level',
    levelValue: sp.set ? sp.set[level] : level,
    recLevel: sp.rec ? sp.rec[level] : level,
  };
}

// ---- progress --------------------------------------------------------------
// daily.log: { 'YYYY-MM-DD': { time, late } } for every finished day
const log = () => store.get('daily.log', {});
export const dailyLog = log;
export function dailyStreak() {
  const L = log();
  let i = indexOf(todayKey());
  if (!L[keyOf(i)]) i--; // today not done yet: the streak still stands from yesterday
  let n = 0;
  while (i >= 0 && L[keyOf(i)] && !L[keyOf(i)].late) { n++; i--; }
  return n;
}
export function dailySummary() {
  const L = log();
  return { done: Object.keys(L).length, streak: dailyStreak(), best: store.get('daily.best', 0), today: L[todayKey()] || null };
}
export const inProgress = (c) => !!JSON.parse(localStorage.getItem(`pp.daily.${c.key}.save.${c.game}`) || 'null');

// The Christmas daily starts as a present: `daily.gift` holds the date of the
// last one opened. Starting or finishing the day counts as opening it.
const isWrapped = (c) => c.special === 'christmas' && !log()[c.key] && !inProgress(c) && (store.get('daily.gift') || '') < c.key;
function presentArt() { return `<svg class="present" viewBox="0 0 120 90" aria-hidden="true"><g stroke="var(--ink)" stroke-width="3" stroke-linejoin="round">
  <path d="M33 42h54v38H33z" fill="var(--paper)"/><path d="M54 42h12v38H54z" fill="var(--tomato)"/>
  <g class="present-lid"><path d="M28 29h64v14H28z" fill="var(--paper)"/><path d="M54 29h12v14H54z" fill="var(--tomato)"/>
  <path d="M60 28Q40 28 40 17q1-9 10-6 8 4 10 17zM60 28Q80 28 80 17q-1-9-10-6-8 4-10 17z" fill="var(--tomato)"/><path d="M60 28q-7-2-10-8M60 28q7-2 10-8" fill="none" stroke-width="2"/><circle cx="60" cy="27" r="4.5" fill="var(--mustard)"/></g></g></svg>`; }
function rocketArt() { return `<svg viewBox="0 0 120 90" aria-hidden="true"><path d="M60 22v-14M60 68v14M37 45h-14M83 45h14M43.7 28.7l-10-10M76.3 61.3l10 10M43.7 61.3l-10 10M76.3 28.7l10-10" stroke="var(--tomato)" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="60" cy="45" r="13" fill="var(--mustard)" stroke="var(--ink)" stroke-width="5"/></svg>`; }

function complete(c, time) {
  const L = log();
  if (L[c.key]) return false;
  L[c.key] = { time, late: c.key !== todayKey() };
  store.set('daily.log', L);
  store.set('daily.best', Math.max(store.get('daily.best', 0), dailyStreak()));
  return true;
}

// Old days' saves are dropped once the day is done, to keep storage small.
function tidy() {
  const L = log();
  for (let k = localStorage.length - 1; k >= 0; k--) {
    const m = /^pp\.daily\.(\d{4}-\d\d-\d\d)\./.exec(localStorage.key(k) || '');
    if (m && L[m[1]]) localStorage.removeItem(localStorage.key(k));
  }
}
function wipeSave(c) {
  for (let k = localStorage.length - 1; k >= 0; k--) {
    const name = localStorage.key(k) || '';
    if (name === `pp.daily.${c.key}.save.${c.game}` || name.startsWith(`pp.daily.${c.key}.save.${c.game}.`)) localStorage.removeItem(name);
  }
}

// ---- playing a daily -------------------------------------------------------
export async function mountDailyGame(root, key, { games, rerun }) {
  const c = challengeFor(key);
  const g = games.find(x => x.id === c.game);
  const sp = SPECIAL[c.game] || {};
  const prefix = `daily.${c.key}.`;
  const own = new Set([c.levelKey, ...(sp.also || [])]);
  const map = (k) => (k === 'save.' + c.game || k.startsWith('save.' + c.game + '.') || k === 'record.' + c.game || own.has(k)
    || (NUMBERED.has(c.game) && k.startsWith(c.game + '.next.'))) ? prefix + k : null;
  const preset = { [c.levelKey]: c.levelValue };
  if (NUMBERED.has(c.game)) for (const lv of Object.keys(LEVEL_NAMES)) preset[`${c.game}.next.${lv}`] = c.number;

  const mod = await g.load();
  let restart = false; // the game saves itself as it closes, so wipe after that
  borrowTheme(c.theme); // before the seeded deal, so nothing else draws from it
  const random = Math.random;
  Math.random = rng(c.seed);
  setStoreScope({ map, preset });
  // winning a numbered game moves its number on; a daily always deals its own
  if (NUMBERED.has(c.game)) for (const lv of Object.keys(LEVEL_NAMES)) {
    const k = `${c.game}.next.${lv}`;
    if (store.get(k) !== c.number) store.del(k);
  }
  const again = () => { restart = true; rerun(); };
  setRedealOverride(() => {
    sfx.tap();
    modal({ owner: stage, title: 'Restart this deal?', body: 'Same deal, back to the start. The daily only counts on ' + c.label + '.', buttons: [
      { label: 'Restart', kind: 'btn--tomato', onClick: again },
      { label: 'Keep going', dismiss: true }] });
  }, again);

  const stage = h('div', { class: 'stage is-daily' });
  root.replaceChildren(stage);
  // back to the player's own saves and real chance, however this ends
  const restore = () => { setStoreScope(null); setRedealOverride(null); Math.random = random; borrowTheme(null); };
  let cleanup;
  try { cleanup = mod.mount(stage, { exit: () => { location.hash = '#/daily'; } }); }
  catch (e) { restore(); throw e; }

  // the day's strip in place of the game's own streak strip
  const strip = h('button', { class: 'streak-strip daily-strip mono', 'aria-label': 'Open daily challenges', onclick: () => { sfx.tap(); location.hash = '#/daily'; } });
  function paintStrip(pop = false) {
    const done = log()[c.key];
    const race = raceCell(done);
    strip.innerHTML =
      `<span class="ss-cell"><b>daily</b><em>${shortDate(c.key)}</em></span>` +
      (race || `<span class="ss-cell"><b>level</b><em>${c.label}</em></span>`) +
      `<span class="ss-cell${done ? ' is-hot' : ''}${pop ? ' pop' : ''}"><b>${done ? 'done' : 'streak'}</b><em>${done ? fmtTime(done.time) : dailyStreak()}</em></span>`;
  }
  // ---- head to head: friends race the same deal ----
  // The level cell becomes "vs <friend>": the fastest friend who finished
  // (the time to beat), otherwise whoever's playing it now.
  const racing = () => syncState().user && friendList().length;
  const esc = (s) => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  // the game's own clock, from its top bar
  function clock() {
    for (const s of stage.querySelectorAll('.bar-stats span')) {
      if (s.querySelector('b')?.textContent.trim() !== 'time') continue;
      const m = /(\d+):(\d\d)/.exec(s.textContent);
      if (m) return +m[1] * 60 + +m[2];
    }
    return null;
  }
  function rival() {
    const rows = raceOn(c.key);
    const fin = rows.filter(r => r.time != null).sort((a, b) => a.time - b.time);
    return fin[0] || rows.find(r => r.state === 'playing') || null;
  }
  function raceCell(done) {
    if (!racing()) return '';
    const r = rival();
    if (!r) return '';
    const name = esc(r.name.split(' ')[0].slice(0, 9).toLowerCase());
    if (r.time == null) return `<span class="ss-cell race-cell is-live"><b>vs ${name}</b><em>racing</em></span>`;
    if (done) {
      const d = done.time - r.time;
      return `<span class="ss-cell race-cell ${d < 0 ? 'is-ahead' : d > 0 ? 'is-behind' : ''}"><b>vs ${name}</b><em>${d < 0 ? 'won' : d > 0 ? 'lost' : 'tie'}</em></span>`;
    }
    const now = clock();
    const ahead = now == null || now < r.time;
    return `<span class="ss-cell race-cell ${ahead ? 'is-ahead' : 'is-behind'}"><b>vs ${name}</b><em>${fmtTime(r.time)}</em></span>`;
  }
  // tick, so the cell turns once you pass their time
  let lastAhead = null;
  const tick = setInterval(() => {
    if (!strip.isConnected || !racing() || log()[c.key]) return;
    const r = rival(), now = clock();
    if (!r || r.time == null || now == null) return;
    const ahead = now < r.time;
    if (ahead !== lastAhead) { if (lastAhead === true) { sfx.nope(); haptic(25); toast(`Past ${r.name}’s ${fmtTime(r.time)}`); } lastAhead = ahead; paintStrip(); }
  }, 1000);
  // a friend finishing while you play
  const unwatch = racing() ? watchFriends((f, before, after) => {
    const was = before?.days?.[c.key], is = after?.days?.[c.key];
    if (finished(is) && !finished(was) && strip.isConnected) {
      sfx.flip(); haptic(15);
      if (!log()[c.key]) toast(`${after.name} finished in ${fmtTime(is[0])}`);
    }
    if (strip.isConnected) paintStrip();
  }) : () => {};
  if (racing()) refreshFriends().then(() => strip.isConnected && paintStrip()).catch(() => {});

  // how you did against friends, for the done toast
  function verdict(mine) {
    const fin = raceOn(c.key).filter(r => r.time != null);
    if (!fin.length) return racing() ? 'first to finish' : '';
    const beat = fin.filter(r => mine < r.time), lost = fin.filter(r => mine > r.time).sort((a, b) => a.time - b.time);
    if (!lost.length) { const near = beat.sort((a, b) => a.time - b.time)[0]; return near ? `beat ${near.name} by ${fmtTime(near.time - mine)}` : `tied with ${fin[0].name}`; }
    return `${lost[0].name} won by ${fmtTime(mine - lost[0].time)}`;
  }

  paintStrip();
  const theirs = stage.querySelector('.streak-strip');
  if (theirs) theirs.after(strip); else stage.querySelector('.bar')?.append(strip);

  const stop = onRecordChange((game, lv) => {
    if (game !== c.game || (lv != null && lv !== c.recLevel)) return;
    const r = getRecord(c.game, c.recLevel);
    if (!r.won) return;
    if (complete(c, r.bestTime ?? 0)) {
      paintStrip(true);
      const late = log()[c.key].late;
      if (c.special && !late) noteFeat(c.special, 1);
      const vs = verdict(log()[c.key].time);
      setTimeout(() => {
        if (!strip.isConnected) return;
        haptic([20, 40, 30]);
        if (/^beat|first/.test(vs)) sfx.score(6);
        toast((late ? `${shortDate(c.key)} done` : `${c.cheer ? c.cheer + ' · daily' : 'Daily'} done · streak ${dailyStreak()}`) + (vs ? ' · ' + vs : ''));
      }, 900);
    }
  });

  return () => {
    stop(); clearInterval(tick); unwatch();
    try { cleanup?.(); } finally {
      restore();
      if (restart) wipeSave(c);
    }
  };
}

// ---- the hub's banner ------------------------------------------------------
export function dailyBanner(games) {
  const c = challengeFor(todayKey());
  const g = games.find(x => x.id === c.game);
  const done = log()[c.key];
  const streak = dailyStreak();
  const gift = isWrapped(c);
  return h('button', { class: 'daily-banner panel' + (done ? ' is-done' : '') + (gift ? ' is-gift' : ''), style: `--tile-ink:${gift ? 'var(--teal)' : g.ink}`, 'aria-label': gift ? 'Christmas Day daily: a present to open' : `Daily challenge: ${g.name}, ${c.label}`,
    onclick: () => { sfx.tap(); location.hash = '#/daily'; } },
    h('span', { class: 'db-art', html: gift ? presentArt() : g.art() }),
    h('span', { class: 'db-text' },
      h('span', { class: 'db-label mono' }, c.dayName || 'Daily · ' + shortDate(c.key)),
      h('strong', { class: 'db-name' }, gift ? 'For you' : g.name),
      h('span', { class: 'db-sub mono' }, (gift ? 'A present' : c.label) + (streak ? ` · streak ${streak}` : ''))),
    done ? h('span', { class: 'stamp db-stamp' }, 'Done')
      : h('span', { class: 'stamp db-stamp db-stamp--go' }, gift ? 'Open' : inProgress(c) ? 'Resume' : 'Play'));
}

// ---- the daily screen ------------------------------------------------------
export function mount(root, { exit, games, focus }) {
  tidy();
  const today = todayKey();
  let picked = focus && isDayKey(focus) && indexOf(focus) <= indexOf(today) ? focus : today;
  let month = dateOf(picked); month.setDate(1);

  const { bar } = topBar({ title: 'Daily', onBack: exit });
  const main = h('main', { class: 'dl' });
  root.append(bar, main);

  function counters() {
    const s = dailySummary();
    const counter = (label, value, cls = '') => h('div', { class: 'st-count ' + cls }, h('b', { class: 'mono' }, label), h('strong', {}, String(value)));
    return h('section', { class: 'st-top dl-top' },
      counter('streak', s.streak, s.streak ? 'is-hot' : ''),
      counter('best streak', Math.max(s.best, s.streak)),
      counter('days done', s.done));
  }

  function card() {
    const c = challengeFor(picked);
    const g = games.find(x => x.id === c.game);
    const done = log()[c.key];
    const going = !done && inProgress(c);
    const play = () => { sfx.tap(); location.hash = '#/daily/' + c.key; };
    const again = () => { sfx.tap(); wipeSave(c); location.hash = '#/daily/' + c.key; };
    if (isWrapped(c)) {
      const open = (e) => {
        const el = e.currentTarget.closest('.dl-card');
        if (el.classList.contains('is-opening')) return;
        el.classList.add('is-opening');
        store.set('daily.gift', c.key);
        sfx.unwrap(); haptic([20, 60, 40]); confetti(60);
        setTimeout(() => el.isConnected && paint(), 750);
      };
      return h('section', { class: 'dl-card panel is-gift', style: '--tile-ink:var(--teal)' },
        h('div', { class: 'dl-art', html: presentArt() }),
        h('div', { class: 'dl-info' },
          h('span', { class: 'dl-date mono' }, (c.key === today ? 'Today · ' : '') + longDate(c.key)),
          h('h2', { class: 'dl-name ink-title' }, 'For you'),
          h('span', { class: 'dl-state mono' }, 'A Christmas daily. What’s inside?'),
          h('button', { class: 'btn btn--tomato dl-play', onclick: open }, 'Open it')));
    }
    return h('section', { class: 'dl-card panel', style: `--tile-ink:${g.ink}` },
      h('div', { class: 'dl-art', html: g.art() }),
      h('div', { class: 'dl-info' },
        h('span', { class: 'dl-date mono' }, (c.key === today ? 'Today · ' : '') + (c.dayName || longDate(c.key))),
        h('h2', { class: 'dl-name ink-title' }, g.name),
        h('div', { class: 'dl-meta' },
          h('span', { class: 'stamp dl-level dl-level--' + c.level }, c.label),
          h('span', { class: 'dl-state mono' }, done ? `done in ${fmtTime(done.time)}${done.late ? ' · late' : ''}` : going ? 'in progress' : 'not started')),
        h('button', { class: 'btn ' + (done ? '' : 'btn--tomato ') + 'dl-play', onclick: done ? again : play }, done ? 'Play again' : going ? 'Resume' : 'Play')));
  }

  // how friends did on the picked date (only once you've added some)
  function friendsCard() {
    if (!syncState().user || !friendList().length) return null;
    const rows = friendsOn(picked);
    const mine = log()[picked];
    return h('section', { class: 'dl-friends panel' },
      h('header', { class: 'dl-friends-head' },
        h('h3', { class: 'set-head mono' }, 'Friends on this day'),
        h('button', { class: 'st-clear', onclick: () => { sfx.tap(); location.hash = '#/friends'; } }, 'Leaderboards')),
      h('ul', { class: 'dl-friends-list' }, ...rows.map(r => {
        const beat = mine && !r.none && !mine.late && !r.late ? (mine.time < r.main ? 'you won' : mine.time > r.main ? 'they won' : 'tie') : '';
        return h('li', { class: r.none ? 'is-none' : '' },
          h('span', { class: 'dl-fname' }, r.name),
          beat ? h('span', { class: 'dl-fbeat mono' + (beat === 'you won' ? ' is-win' : '') }, beat) : null,
          h('strong', { class: 'mono' }, r.none ? (r.playing ? 'racing now' : 'not yet') : fmtTime(r.main) + (r.late ? ' late' : '')),
          stickerButton(r, { 'you won': 'won', 'they won': 'lost' }[beat]));
      })));
  }

  function calendar() {
    const y = month.getFullYear(), m = month.getMonth();
    const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // weeks start on Monday
    const L = log();
    const canBack = indexOf(todayKey(first)) > 0;
    const canNext = new Date(y, m + 1, 1) <= dateOf(today);
    const nav = (dir) => { sfx.tap(); month = new Date(y, m + dir, 1); paint(); };
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(h('span', { class: 'dl-day is-blank' }));
    for (let d = 1; d <= days; d++) {
      const key = todayKey(new Date(y, m, d));
      const future = indexOf(key) > indexOf(today), before = indexOf(key) < 0, special = before ? null : specialDay(key);
      const rec = L[key];
      const cls = ['dl-day', rec ? (rec.late ? 'is-late' : 'is-done') : '', key === today ? 'is-today' : '', key === picked ? 'is-picked' : '', future || before ? 'is-off' : '', special ? 'is-special' : ''].filter(Boolean).join(' ');
      cells.push(h('button', { class: cls, disabled: future || before, 'aria-label': longDate(key) + (rec ? ', done' : ''), 'aria-pressed': String(key === picked),
        onclick: () => { sfx.tap(); picked = key; paint(); } }, h('span', {}, String(d)), special ? h('i', { class: 'dl-gift', html: special.mark() }) : null));
    }
    return h('section', { class: 'dl-cal panel' },
      h('header', { class: 'dl-cal-head' },
        h('button', { class: 'btn btn--icon', 'aria-label': 'Previous month', disabled: !canBack, onclick: () => nav(-1), html: chevron(-1) }),
        h('h3', { class: 'dl-month' }, first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })),
        h('button', { class: 'btn btn--icon', 'aria-label': 'Next month', disabled: !canNext, onclick: () => nav(1), html: chevron(1) })),
      h('div', { class: 'dl-week mono', 'aria-hidden': 'true' }, ...['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => h('span', {}, d))),
      h('div', { class: 'dl-grid' }, ...cells),
      h('p', { class: 'dl-key mono' },
        h('span', { class: 'dl-dot is-done' }), 'on the day ',
        h('span', { class: 'dl-dot is-late' }), 'caught up later'));
  }

  function paint() {
    main.replaceChildren(...[counters(), card(), friendsCard(), calendar()].filter(Boolean),
      h('p', { class: 'st-foot mono' }, 'A new challenge every day: easy early in the week, hard at the weekend. Only days done on the day count towards the streak.'));
  }
  paint();
  const offFriends = onFriends(() => paint());
  if (syncState().user && friendList().length) refreshFriends().catch(() => {});
  return () => { offFriends(); };
}

const chevron = (dir) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;

// a line for the stats screen
export function dailyStatsCard() {
  const s = dailySummary();
  return h('button', { class: 'st-daily panel', onclick: () => { sfx.tap(); location.hash = '#/daily'; } },
    h('strong', { class: 'st-name' }, 'Daily'),
    h('span', { class: 'mono' }, `streak ${s.streak} · best ${Math.max(s.best, s.streak)} · ${s.done} done`));
}
