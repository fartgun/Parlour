// Player settings, kept on this device: sound, volume, music, theme and
// vibration. Anything that cares subscribes with onSetting() and is told
// when a value changes, so the settings screen, the in-game mute button and
// the audio engine always agree.
import { noteWrite } from './store.js';

const NS = 'pp.';
const DEFAULTS = {
  sound: true,       // master switch for effects, music and spoken combos
  volume: 0.8,       // 0..1, applies to everything
  music: false,      // gentle ambient loop, off until the player turns it on
  theme: 'paper',    // a THEMES id, or 'auto' (Paper by day, Night when the device is dark)
  vibration: true,
  cardBack: 'theme', // a BACKS id from core/cardbacks.js, or 'theme' for the theme's own   // buzz on satisfying moments, never on every tap
  spiderStrictDeal: false, // Spider: the classic rule that every column must be filled before dealing
};

function read(key) {
  try { const v = localStorage.getItem(NS + key); return v == null ? DEFAULTS[key] : JSON.parse(v); }
  catch { return DEFAULTS[key]; }
}

const subs = new Set();
export function setting(key) { return read(key); }
export function setSetting(key, value) {
  try { localStorage.setItem(NS + key, JSON.stringify(value)); } catch { /* storage full */ }
  noteWrite(key);
  if (key === 'theme') applyTheme();
  subs.forEach(fn => fn(key, value));
}
export function onSetting(fn) { subs.add(fn); return () => subs.delete(fn); }

// ---- Themes --------------------------------------------------------------
// A theme is a set of Inkpress colour tokens in inkpress.css under
// :root[data-theme="<id>"]. To add one: add its tokens there, list it here
// (the swatch is what the picker card shows), and if it's dark add its id to
// the DARK list in index.html's first-paint script too.
export const THEMES = [
  { id: 'paper', name: 'Paper', note: 'The original print', dark: false, bg: '#f3ebdd', back: 'classic', swatch: ['#f3ebdd', '#1d1b2e', '#e8462b', '#0e7c7b', '#f2b134'] },
  { id: 'night', name: 'Night', note: 'Same inks, dark paper', dark: true, bg: '#1c1a27', back: 'classic', swatch: ['#1c1a27', '#efe5d2', '#f0583c', '#16918f', '#f4bb45'] },
  { id: 'sweetpea', name: 'Sweetpea', note: 'Pink paper, soft inks, bunnies', dark: false, bg: '#fbeef0', back: 'bunny', swatch: ['#fbeef0', '#4a2b4c', '#de4f80', '#b39ce6', '#f6c25b'] },
  { id: 'forest', name: 'Forest', note: 'Pine dark, fern and foxes', dark: true, bg: '#1d2820', back: 'fox', swatch: ['#1d2820', '#efe5c9', '#e4683f', '#6aa15a', '#e9b64a'] },
  { id: 'dragon', name: 'Dragon', note: 'Jewel dark, ember, gold and dragons', dark: true, bg: '#2a1621', back: 'dragon', swatch: ['#2a1621', '#f5e4c3', '#f2663a', '#2fa58a', '#f2c14e'] },
];
const LEGACY = { light: 'paper', dark: 'night' };
const darkQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
export function themeChoice() {
  const t = read('theme');
  return LEGACY[t] || (t === 'auto' || THEMES.some(x => x.id === t) ? t : 'paper');
}
export function currentTheme() {
  const t = themeChoice();
  const id = t === 'auto' ? (darkQuery?.matches ? 'night' : 'paper') : t;
  return THEMES.find(x => x.id === id) || THEMES[0];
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
