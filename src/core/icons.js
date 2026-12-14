// Hand-drawn-feel line icons in the Inkpress style (thick round strokes).
const s = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const icon = {
  back: s('<path d="M15 5l-7 7 7 7"/>'),
  undo: s('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  redeal: s('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>'),
  sound: s('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9c1.3 1.6 1.3 4.4 0 6"/><path d="M19.5 6.5c2.7 3 2.7 8 0 11"/>'),
  mute: s('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  flag: s('<path d="M6 21V4"/><path d="M6 4h11l-3 4 3 4H6"/>'),
  shovel: s('<path d="M12 3v11"/><path d="M8 14h8l-1 5a3 3 0 0 1-6 0z"/>'),
  wand: s('<path d="M5 19L17 7"/><path d="M15 3v3M19 7h3M18 3l-1.5 1.5"/>'),
  gear: s('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>'),
};
