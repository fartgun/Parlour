# Parlour

My own games collection: no ads, no accounts, works offline. Drawn in my **Inkpress** house style (see [STYLE.md](STYLE.md)).

## Games

- **Spider:** Easy (1 suit), Medium (2 suits), Hard (4 suits). Drag runs or tap to auto-move. Hints, undo, and completed runs fly home.
- **Solitaire:** Klondike, draw 1 or 3. Drag cards, or tap one to send it to the best spot. Undo, auto-finish, best times.
- **Mahjong:** three layouts (Easy Pagoda, Medium Twin Towers, Hard Fortress). Every deal is solvable. Hints, shuffle, undo and combo chimes. Easy and Medium shade blocked tiles.
- **Sudoku:** Easy, Medium, Hard and Expert, freshly generated, each with exactly one solution. Notes, auto-tidied pencil marks, hints, mistake count, keyboard support.
- **Mines:** Easy, Medium and Hard. Your first dig is always safe. Long-press (or switch to flag mode) to flag, and tap a number to clear around it.

## Run it

It's plain HTML/JS with no build step. Serve the folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Put it on your phone

Host the folder anywhere that serves static files over HTTPS (GitHub Pages, Netlify, Cloudflare Pages). Open it in Chrome on Android and choose **Add to Home screen** / **Install app**. It then runs full-screen, offline, with its own icon.

## Adding a game

1. Create `src/games/<id>/<id>.js` exporting `mount(root, { exit })`. It should return a cleanup function.
2. Add it to `GAMES` in `src/app.js`, and add its CSS to `index.html`.
3. Add its files to the list in `sw.js` and bump `VERSION`.

Shared pieces: `core/ui.js` (top bar, modal, confetti), `core/audio.js` (`sfx.*`, `haptic`), `core/store.js` (saves and stats).
