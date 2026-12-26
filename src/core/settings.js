// Player settings, kept on this device: sound, volume, music, theme and
// vibration. Anything that cares subscribes with onSetting() and is told
// when a value changes, so the settings screen, the in-game mute button and
// the audio engine always agree.
import { noteWrite, putRaw } from './store.js';

const NS = 'pp.';
const DEFAULTS = {
  sound: true,       // master switch for effects, music and spoken combos
  volume: 0.8,       // 0..1, applies to everything
  music: false,      // gentle ambient loop, off until the player turns it on
  theme: 'paper',    // a THEMES id, or 'auto' (Paper by day, Night when the device is dark)
  vibration: true,
  themeSounds: true,
  nature: false,     // soft rain, water, waves, wind, fire or crickets (core/audio.js)
  natureKind: 'theme', // a NATURE id, or 'theme' for the one that suits the theme
  ambient: true,     // moving touches behind the hub (core/ambient.js) // each theme's own touch on matches and wins (core/audio.js)
  cardBack: 'theme', // a BACKS id from core/cardbacks.js, or 'theme' for the theme's own   // buzz on satisfying moments, never on every tap
  densMarks: true, // Dens: faint crosses where a found fox rules squares out
  flipsidePlain: false, // Flipside: boards without the stones
  flipsideSharp: false, // Flipside: the Owl on Hard looks further ahead
  inkMarks: false,   // Ink Jars and Ink Belt: a shape on each colour (core/marks.js)
  cribbageQuick: false, // Cribbage: hands are counted all at once
  crosswordMarks: false, // Crossword: wrong letters are crossed out as they're typed
  littlecrossMarks: true, // Little Crossword: the same, and free there
  crosswordSkip: true, // both Crosswords: typing jumps over squares that are already filled
  tictactoeClassic: false, // Tic Tac Toe: no marks are rubbed out, on any level
  keepersCount: true, // Keepers: how much each line still has to lose, under its total
  chessBlack: false, // Chess: you play the dark pieces
  jumbleNumbers: true, // Jumble: a small number on every piece
  larderAuto: false, // Larder: the next wave starts by itself
  spadesQuick: false, // Spades: the animals play their cards faster
  hueAuto: false, // Hue and Cry: cries out by itself
  hueQuick: false, // Hue and Cry: the animals play faster
  masqueradeByHand: false, // Masquerade: you turn the guests over
  heartsQuick: false, // Hearts: the animals play their cards faster
  spiderWinnable: true, // Spider: only deal games a solver has won
  spiderStrictDeal: false, // Spider: the classic rule that every column must be filled before dealing
};

function read(key) {
  try { const v = localStorage.getItem(NS + key); return v == null ? DEFAULTS[key] : JSON.parse(v); }
  catch { return DEFAULTS[key]; }
}

const subs = new Set();
export function setting(key) { return read(key); }
export function setSetting(key, value) {
  if (putRaw(NS + key, JSON.stringify(value))) noteWrite(key);
  if (key === 'theme') applyTheme();
  subs.forEach(fn => fn(key, value));
}
export function onSetting(fn) { subs.add(fn); return () => subs.delete(fn); }

// ---- Themes --------------------------------------------------------------
// A theme is a set of Inkpress colour tokens in inkpress.css under
// :root[data-theme="<id>"]. To add one: add its tokens there, list it here
// (the swatch is what the picker card shows), and if it's dark add its id to
// the DARK list in index.html's first-paint script too. `back` is its card
// back and companion animal (core/cardbacks.js), `sound` its sound pack
// (core/audio.js). A `season` theme can only be used in its season, and a
// `badge` theme once that badge is earned; index.html's first-paint script
// repeats both rules, so keep them in step.
export const THEMES = [
  { id: 'paper', name: 'Paper', note: 'The original print', dark: false, bg: '#f3ebdd', back: 'classic', swatch: ['#f3ebdd', '#1d1b2e', '#e8462b', '#0e7c7b', '#f2b134'] },
  { id: 'night', name: 'Night', note: 'Same inks, dark paper', dark: true, bg: '#1c1a27', back: 'classic', swatch: ['#1c1a27', '#efe5d2', '#f0583c', '#16918f', '#f4bb45'] },
  { id: 'sweetpea', name: 'Sweetpea', note: 'Pink paper, soft inks, bunnies', dark: false, bg: '#fbeef0', back: 'bunny', swatch: ['#fbeef0', '#4a2b4c', '#de4f80', '#b39ce6', '#f6c25b'] },
  { id: 'forest', name: 'Forest', note: 'Pine dark, fern and foxes', dark: true, bg: '#1d2820', back: 'fox', swatch: ['#1d2820', '#efe5c9', '#e4683f', '#6aa15a', '#e9b64a'] },
  { id: 'dragon', name: 'Dragon', note: 'Jewel dark, ember, gold and dragons', dark: true, bg: '#2a1621', back: 'dragon', swatch: ['#2a1621', '#f5e4c3', '#f2663a', '#2fa58a', '#f2c14e'] },
  { id: 'ocean', name: 'Ocean', note: 'Deep navy, coral and an octopus', dark: true, bg: '#10263a', back: 'octopus', swatch: ['#10263a', '#f4e8d2', '#ff6f59', '#3cc4b0', '#f2c46d'] },
  { id: 'candy', name: 'Candy', note: 'Mint, bubblegum, lemon, a unicorn', dark: false, bg: '#eefaf4', back: 'unicorn', swatch: ['#eefaf4', '#3b2d5c', '#e03f86', '#b9a4ff', '#ffd84d'] },
  { id: 'space', name: 'Space', note: 'Neon on black, a cat in a helmet', dark: true, bg: '#0f0e1d', back: 'spacecat', badge: 'streak-3', swatch: ['#0f0e1d', '#eae6ff', '#ff4f9a', '#22c7d6', '#ffd447'] },
  { id: 'snow', name: 'Snow', note: 'Icy paper, berries and a penguin', dark: false, bg: '#eef4f8', back: 'penguin', season: 'winter', swatch: ['#eef4f8', '#1f2b3d', '#d23a4c', '#2f7d63', '#8fa8e0'] },
  { id: 'christmas', name: 'Christmas', note: 'Holly, berries and a robin', dark: false, bg: '#fbf4e4', back: 'robin', season: 'christmas', swatch: ['#fbf4e4', '#17352a', '#cf2a33', '#2c7a4b', '#e8b23c'] },
  { id: 'newyear', name: 'New Year', note: 'Midnight blue, gold and a raccoon', dark: true, bg: '#1b1d42', back: 'raccoon', season: 'newyear', swatch: ['#1b1d42', '#f8ecd0', '#fb4b62', '#24a99b', '#f7c948'] },
  { id: 'blossom', name: 'Cherry blossom', note: 'Blossom pink and a red panda', dark: false, bg: '#fdf7f4', back: 'redpanda', season: 'spring', swatch: ['#fdf7f4', '#2b2230', '#d6456b', '#f2a7bd', '#5f9a6e'] },
  { id: 'autumn', name: 'Autumn', note: 'Pumpkin, rust and a squirrel', dark: false, bg: '#f6ead6', back: 'squirrel', season: 'autumn', swatch: ['#f6ead6', '#3a2418', '#c8481f', '#e9a23b', '#6b7d3a'] },
  { id: 'valentine', name: 'Valentine', note: 'Hearts, roses and lovebirds', dark: false, bg: '#fdf0f1', back: 'lovebirds', season: 'valentine', swatch: ['#fdf0f1', '#4a1f2c', '#e0304e', '#f29bb4', '#f2b84b'] },
  // earned: a badge unlocks these
  { id: 'sunset', name: 'Sunset', note: 'Peach, coral and dusk purple', dark: false, bg: '#fdeadb', back: 'cat', badge: 'days-7', swatch: ['#fdeadb', '#3a1f3d', '#dc4c2a', '#7b4fa6', '#f6a93b'] },
  { id: 'gold', name: 'Gold leaf', note: 'Black and gold, for regulars', dark: true, bg: '#151311', back: 'classic', badge: 'wins-50', swatch: ['#151311', '#efd27a', '#d9553a', '#8d7f6a', '#efae2e'] },
  { id: 'halloween', name: 'Halloween', note: 'Pumpkin, slime and a bat', dark: true, bg: '#1c1426', back: 'bat', season: 'halloween', swatch: ['#1c1426', '#f3e7d3', '#f47b20', '#8bd448', '#a77bdb'] },
];

// Seasons, northern hemisphere. Halloween runs a week either side of 31 Oct,
// Christmas from the start of December to Twelfth Night, New Year from the
// 27th to the same night.
export const SEASONS = {
  winter:    { name: 'winter', when: 'December to February', open: (m) => m === 11 || m <= 1 },
  christmas: { name: 'Christmas', when: '1 December to 6 January', open: (m, d) => m === 11 || (m === 0 && d <= 6) },
  newyear:   { name: 'New Year', when: '27 December to 6 January', open: (m, d) => (m === 11 && d >= 27) || (m === 0 && d <= 6) },
  spring:    { name: 'spring', when: 'March to May', open: (m) => m >= 2 && m <= 4 },
  autumn:    { name: 'autumn', when: 'September to November', open: (m) => m >= 8 && m <= 10 },
  valentine: { name: 'Valentine’s', when: '7 to 21 February', open: (m, d) => m === 1 && d >= 7 && d <= 21 },
  halloween: { name: 'Halloween', when: '24 October to 7 November', open: (m, d) => (m === 9 && d >= 24) || (m === 10 && d <= 7) },
};
// Why a theme can't be used right now: null when it can.
export function themeLock(t, now = new Date()) {
  if (!t) return null;
  if (t.season && !SEASONS[t.season].open(now.getMonth(), now.getDate())) return { season: SEASONS[t.season] };
  if (t.badge && !(read('ach') || {})[t.badge]) return { badge: t.badge };
  return null;
}
// Christmas Eve, Christmas Day and Boxing Day: sleigh bells on every win.
export const isChristmas = (now = new Date()) => now.getMonth() === 11 && now.getDate() >= 24 && now.getDate() <= 26;
// New Year's Eve and New Year's Day: fireworks on every win.
export const isNewYear = (now = new Date()) => (now.getMonth() === 11 && now.getDate() === 31) || (now.getMonth() === 0 && now.getDate() === 1);
const LEGACY = { light: 'paper', dark: 'night' };
const darkQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
export function themeChoice() {
  const t = read('theme');
  return LEGACY[t] || (t === 'auto' || THEMES.some(x => x.id === t) ? t : 'paper');
}
// A special daily can wear its own theme while it's being played. The player's
// choice isn't touched, and a theme out of season is never borrowed.
let borrowed = null;
export function borrowTheme(id) {
  const th = THEMES.find(x => x.id === id);
  const next = th && !themeLock(th) ? th : null;
  if (next === borrowed) return;
  borrowed = next;
  applyTheme();
  subs.forEach(fn => fn('theme', themeChoice()));
}
export const borrowedTheme = () => borrowed;
export function currentTheme() {
  if (borrowed) return borrowed;
  const t = themeChoice();
  const id = t === 'auto' ? (darkQuery?.matches ? 'night' : 'paper') : t;
  const th = THEMES.find(x => x.id === id) || THEMES[0];
  // out of season or not earned yet: the plain theme of the same tone
  return themeLock(th) ? THEMES[th.dark ? 1 : 0] : th;
}
export const isDark = () => currentTheme().dark;
// index.html sets the theme before first paint (no flash); this keeps it in
// step afterwards, including when the device flips between light and dark.
export function applyTheme() {
  const th = currentTheme(), root = document.documentElement;
  root.dataset.theme = th.id;
  root.dataset.tone = th.dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', th.bg);
}
darkQuery?.addEventListener?.('change', () => { if (themeChoice() === 'auto') applyTheme(); });
applyTheme();
