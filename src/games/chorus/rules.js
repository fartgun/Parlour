// Dawn Chorus rules, kept free of the DOM.
//
// Birds sing a song, one note longer each time. Sing it back. The whole song
// is decided at the start; `n` is how much of it is being sung now, and `at`
// how much of that you've sung back.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '4 birds', birds: 4, long: 8,  lives: 3, beat: 560 },
  medium: { label: 'Medium', sub: '5 birds', birds: 5, long: 10, lives: 3, beat: 470 },
  hard:   { label: 'Hard',   sub: '6 birds', birds: 6, long: 12, lives: 3, beat: 380 },
};
export function newSong(level) {
  const { birds, long } = LEVELS[level], song = [];
  while (song.length < long) {
    const b = Math.floor(Math.random() * birds), n = song.length;
    // never the same bird three times running
    if (n > 1 && song[n - 1] === b && song[n - 2] === b) continue;
    song.push(b);
  }
  return { song, n: 1, at: 0, slips: 0 };
}
// Sing one note back. Returns what it was: 'note', 'verse' (all of this turn's
// song), 'song' (the lot), 'slip' (wrong, sing it again) or 'lost'.
export function sing(G, bird) {
  if (G.song[G.at] !== bird) { G.at = 0; G.slips++; return G.slips >= LEVELS[G.level].lives ? 'lost' : 'slip'; }
  if (++G.at < G.n) return 'note';
  G.at = 0;
  if (G.n === G.song.length) return 'song';
  G.n++;
  return 'verse';
}
