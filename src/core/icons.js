// Hand-drawn-feel line icons in the Inkpress style (thick round strokes).
const s = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const icon = {
  back: s('<path d="M15 5l-7 7 7 7"/>'),
  levels: s('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
  // a jar with ink in the bottom: Ink Jars' extra jar
  jar: s('<path d="M7 4h10"/><path d="M8 4v14a4 4 0 0 0 8 0V4"/><path d="M8 13h8"/>'),
  // a filled square: Inkgram's fill mode
  square: s('<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>'),
  // a die showing three: roll
  dice: s('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 8.5h.01M12 12h.01M15.5 15.5h.01" stroke-width="3.2"/>'),
  // a tick: set a word
  check: s('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  // lines of writing: a crossword's list of clues
  list: s('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3.4"/>'),
  // a speech bubble: another way of putting it
  more: s('<path d="M4 5h16v11h-8l-4 4v-4H4z"/><path d="M8 9h8M8 12.5h5"/>'),
  // a keyboard's delete key
  rubout: s('<path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l4.5 5M17 9.5l-4.5 5"/>'),
  undo: s('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  redo: s('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
  redeal: s('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>'),
  sound: s('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9c1.3 1.6 1.3 4.4 0 6"/><path d="M19.5 6.5c2.7 3 2.7 8 0 11"/>'),
  mute: s('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  flag: s('<path d="M6 21V4"/><path d="M6 4h11l-3 4 3 4H6"/>'),
  shovel: s('<path d="M12 3v11"/><path d="M8 14h8l-1 5a3 3 0 0 1-6 0z"/>'),
  wand: s('<path d="M5 19L17 7"/><path d="M15 3v3M19 7h3M18 3l-1.5 1.5"/>'),
  bulb: s('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
  pencil: s('<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>'),
  // a keypad with one key picked: Sudoku's number-first mode
  keypad: s('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5" fill="currentColor"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
  eraser: s('<path d="M8 20h12"/><path d="M4 15l9-9 6 6-7 7H8z"/><path d="M9 10l6 6"/>'),
  shuffle: s('<path d="M3 7h4l10 10h4"/><path d="M3 17h4l3-3M14 10l3-3h4"/><path d="M18 4l3 3-3 3M18 14l3 3-3 3"/>'),
  chart: s('<path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/>'),
  gear: s('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>'),
  // three sliders: a game's own options
  sliders: s('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'),
  // a rosette with two ribbon tails: achievements
  friends: s('<circle cx="9" cy="8.5" r="3.3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="16.8" cy="9.5" r="2.6"/><path d="M16 14.6a5 5 0 0 1 5.5 5.4"/>'),
  // a round tree: the forest
  tree: s('<path d="M12 21v-8"/><path d="M12 16.5l3-2.5"/><path d="M8 16a4.5 4.5 0 0 1-2.5-8 6.5 6.5 0 0 1 13 0 4.5 4.5 0 0 1-2.5 8"/>'),
  award: s('<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 21l5-2.5 5 2.5-1.5-7"/>'),
  search: s('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>'),
  // a box with an arrow out of it: the iPhone Share button
  share: s('<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M8 10H6v10h12V10h-2"/>'),
  // an arrow down into a tray: save a backup / an arrow up out of it: load one
  download: s('<path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>'),
  upload: s('<path d="M12 15V4"/><path d="M7.5 8.5 12 4l4.5 4.5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>'),
  // a plus: more of the same (Strike Ten)
  plus: s('<path d="M12 5v14M5 12h14"/>'),
  // two overlapping sheets: copy a code
  copy: s('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
  // a lifebuoy: Spider's rescue
  buoy: s('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.6"/><path d="M5.8 5.8l3.6 3.6M14.6 14.6l3.6 3.6M18.2 5.8l-3.6 3.6M9.4 14.6l-3.6 3.6"/>'),
  // replay controls: play, pause, step back/forward, speed
  // a sticker with its corner peeling: send one to a friend
  sticker: s('<path d="M20 13V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h6z"/><path d="M13 20v-4a3 3 0 0 1 3-3h4"/><path d="M9 9.5h.01M15 9.5h.01" stroke-width="3.2"/>'),
  play: s('<path d="M8 5v14l11-7z" fill="currentColor"/>'),
  pause: s('<path d="M8 5v14M16 5v14"/>'),
  stepBack: s('<path d="M6 5v14"/><path d="M18 5v14l-9-7z" fill="currentColor"/>'),
  stepFwd: s('<path d="M18 5v14"/><path d="M6 5v14l9-7z" fill="currentColor"/>'),
  gauge: s('<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>'),
  lock: s('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  close: s('<path d="M6 6l12 12M18 6 6 18"/>'),
  star: s('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z" stroke-linejoin="round"/>'),
  starFull: s('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z" fill="currentColor" stroke-linejoin="round"/>'),
};
