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
  vibration: true,   // buzz on satisfying moments, never on every tap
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
  { id: 'paper', name: 'Paper', note: 'The original print, with a cat', dark: false, bg: '#f3ebdd', swatch: ['#f3ebdd', '#1d1b2e', '#e8462b', '#0e7c7b', '#f2b134'] },
  { id: 'night', name: 'Night', note: 'Dark paper, with an owl', dark: true, bg: '#1c1a27', swatch: ['#1c1a27', '#efe5d2', '#f0583c', '#16918f', '#f4bb45'] },
  { id: 'sweet', name: 'Sweet', note: 'Pastel pinks, with a bunny', dark: false, bg: '#fdf0f2', swatch: ['#fdf0f2', '#4b2a44', '#ec6a92', '#4fae9f', '#ffc75f'] },
  { id: 'forest', name: 'Forest', note: 'Pine, fern and a fox', dark: false, bg: '#eef0de', swatch: ['#eef0de', '#1f2e22', '#d8642c', '#3b7a4b', '#e3a83a'] },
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
