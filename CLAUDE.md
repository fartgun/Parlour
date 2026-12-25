# Parlour: notes for Claude

A personal, ad-free games collection built as an installable web app (PWA). It's plain ES modules, with no build step and no dependencies.

## Layout
- `index.html` loads every stylesheet; `src/app.js` holds the game registry (`GAMES`), hash routing and the hub screen.
- `src/core/`: shared code. `ui.js` has `h()`, `topBar`, `modal`, `toast` and `confetti`. `audio.js` has `sfx.*`, synthesised with Web Audio (no audio files), plus `haptic()`. `store.js` handles localStorage saves and stats. `icons.js` holds the inline SVG icons.
- `src/games/<id>/`: each game exports `mount(root, { exit })` and returns a cleanup function. It saves in-progress state to `store` under `save.<id>` so games resume.
- `src/core/shell.js`: `gameShell()` gives a new game its top bar, level switch, thumb bar, clock, saves, undo history and win/loss cards. Start new games from it (see `games/ember`).
- Games: spider, solitaire (Klondike), mahjong, sudoku, minesweeper and more (the full list is `GAMES` in `src/app.js`). Cards are shared from `games/solitaire/cards.js`.

## Rules
- Follow STYLE.md (Inkpress) for everything visual. It's the owner's personal art style, reused across projects, so avoid generic AI-looking UI: no gradients, blurred shadows, glassmorphism or emoji.
- Every game needs difficulty settings, undo where it makes sense, best times and satisfying sound plus haptics on actions.
- In-play controls (hint, undo, redo, shuffle, mode switches) go in the bottom thumb bar from `playBar()` in `ui.js`; the top bar keeps only back, new game, options and sound. Hints are limited per difficulty (`HINTS` in each game, `hintsUsed` in the save, `paintHint()` shows the count). Redo history is saved as `save.<id>.redo` beside `.undo` and is cleared by any new move.
- Options for a single game (rule switches) go in that game's options sheet: `src/core/game-options.js`, opened by the sliders button `topBar({ game })` adds. The Settings screen keeps only app-wide things (sound, theme, vibration).
- Design for a phone held upright first. Every screen must fit from 320x568 up to 430x932 with nothing spilling sideways; scrollbars are hidden app-wide. Check with `node audit.mjs all` from the QA folder.
- Cloud sync (`src/core/sync.js`, Firebase) uploads every `pp.*` key except the device-only ones in `LOCAL_ONLY` and `isSynced()` in `src/core/sync-merge.js`, so new keys sync with no extra code. Give a key a merge rule in `mergeKey()` there if adding up or keeping the best beats "newest wins". Write through `store`/`setSetting` so sync hears about it. Rules for the cloud copy are in `firestore.rules`.
- Spider: `hint.js` may only use what the player can see; `solver.js` knows every card and is for Rescue (`rescue.js`, a worker) and for picking deals (`tools/spider-deals.mjs`). Dailies and races must keep dealing exactly as they do, so nothing may draw from `Math.random` before their deal.
- The forest (`#/forest`, `src/core/forest.js`) is worked out from the win records, so games need no code for it. A game's `kind` in `GAMES` decides which plant its wins grow (`PLANTS`; an unknown kind grows flowers). Nothing in it may ever shrink, so never raise a number in `ANIMALS` or lower a plot count.
- `src/core/a11y.js` gives every game keyboard and screen reader basics from the outside: arrows move between `.card[data-id]` and the selectors in `PIECES`, Enter plays one, `.modal-wrap` cards hold the focus, toasts are read out. Give a new board's buttons an `aria-label` that says what's on them, and add its selector to `PIECES` if the game has no arrow keys of its own. Games told apart by colour alone should honour the `inkMarks` setting (`core/marks.js`).
- When adding or renaming files, update the list in `sw.js` and bump `VERSION`. Installed apps only ever read their saved copy, so a change without a new `VERSION` reaches nobody. An update takes over at the next change of screen, never mid-game.
- Screens other than games are listed in `SCREENS` in `src/app.js`. Anything that listens for as long as a screen is up (`onSetting`, `onFriends`, `document` listeners) must be let go in its cleanup, or every visit is kept in memory.
- Test with Playwright against `python3 -m http.server` (Pixel 7 emulation, service workers blocked).
- `tests/` runs on every pull request (`.github/workflows/checks.yml`): the offline file list and `VERSION`, sync merging, saves and backup, and every game opening on a small phone. Run it with `cd tests && npm install && npm test`. New games are picked up by themselves; add a test there when you fix a bug in shared code.
- Ink Jars and Ink Belt levels a player had already reached, and every daily, are dealt by the original code (`newGame` with no `from`); newer levels start at `<id>.from.<level>` (`src/core/newer-levels.js`). `tests/newer-levels.test.mjs` holds fingerprints of the originals, so don't touch `sceneFor`, `PICTURES`, `SCENES` or the original dealing. New pictures go in `inkbelt/animals.js`, but adding one there reshuffles the newer levels' order.
- Two devices can hold different copies of everything. Never write a synced key straight to `localStorage`, and never assume a save on screen is still the newest: `parlour:synced` reopens the game on screen when the other device has played on.
