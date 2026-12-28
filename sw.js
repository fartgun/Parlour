// Offline support: the whole app is saved on the first visit, and every file
// comes from that saved copy afterwards. Bump VERSION when shipping changes:
// it's the only thing that brings new files to a device (tests/ checks it).
// Installing a new version asks the server about every file, so it never
// stores an old one under the new name, but only downloads what changed.
const VERSION = 'parlour-v88';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'privacy.html', 'delete-account.html', 'assets/page.css', 'src/delete-page.js', 'src/core/account.js',
  'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png', 'assets/apple-touch-icon.png',
  'assets/fonts/bricolage.woff2', 'assets/fonts/dmmono.woff2',
  'src/app.js', 'src/daily.js', 'src/style/inkpress.css', 'src/style/app.css', 'src/style/daily.css', 'src/style/friends.css', 'src/style/stickers.css',
  'src/core/audio.js', 'src/core/store.js', 'src/core/newer-levels.js', 'src/core/ui.js', 'src/core/icons.js', 'src/core/stats.js', 'src/core/settings.js', 'src/core/game-options.js', 'src/core/install.js', 'src/core/achievements.js', 'src/core/backup.js',
  'src/core/shelves.js', 'src/core/sync.js', 'src/core/sync-merge.js', 'src/core/sync-config.js', 'src/core/cardbacks.js', 'src/core/ambient.js', 'src/core/critters.js', 'src/core/friends.js', 'src/core/stickers.js', 'src/friends-screen.js',
  'src/stats-screen.js', 'src/achievements-screen.js', 'src/settings-screen.js',
  'src/games/solitaire/solitaire.js', 'src/games/solitaire/cards.js', 'src/games/solitaire/hint.js', 'src/games/solitaire/solitaire.css',
  'src/games/minesweeper/minesweeper.js', 'src/games/minesweeper/minesweeper.css',
  'src/games/spider/spider.js', 'src/games/spider/replay.js', 'src/games/spider/hint.js',
  'src/games/spider/log.js', 'src/games/spider/rescue.js', 'src/games/spider/solver.js', 'src/games/spider/won-deals.js',
  'src/games/sudoku/sudoku.js', 'src/games/sudoku/generator.js', 'src/games/sudoku/sudoku.css',
  'src/games/mahjong/mahjong.js', 'src/games/mahjong/tiles.js', 'src/games/mahjong/mahjong.css',
  'src/games/mahjong/board.js', 'src/games/mahjong/fx.js', 'src/games/smash/smash.js', 'src/games/smash/hint.js', 'src/games/smash/smash.css',
  'src/games/peaks/peaks.js', 'src/games/peaks/rules.js', 'src/games/peaks/peaks.css',
  'src/games/inkbelt/inkbelt.js', 'src/games/inkbelt/belt.js', 'src/games/inkbelt/pictures.js', 'src/games/inkbelt/scenes.js', 'src/games/inkbelt/animals.js', 'src/games/inkbelt/print.js', 'src/games/inkbelt/inkbelt.css',
  'src/games/blocks/blocks.js', 'src/games/blocks/rules.js', 'src/games/blocks/blocks.css',
  'src/games/jars/jars.js', 'src/games/jars/rules.js', 'src/games/jars/jars.css',
  'src/games/pyramid/pyramid.js', 'src/games/pyramid/rules.js', 'src/games/pyramid/pyramid.css',
  'src/games/freecell/freecell.js', 'src/games/freecell/rules.js', 'src/games/freecell/deals.js', 'src/games/freecell/freecell.css',
  'src/games/pipes/pipes.js', 'src/games/pipes/rules.js', 'src/games/pipes/pipes.css',
  'src/games/words/words.js', 'src/games/words/rules.js', 'src/games/words/lists.js', 'src/games/words/words.css',
  'src/games/typetray/typetray.js', 'src/games/typetray/rules.js', 'src/games/typetray/words.js', 'src/games/typetray/typetray.css',
  'src/games/merge/merge.js', 'src/games/merge/rules.js', 'src/games/merge/merge.css',
  'src/games/kakuro/kakuro.js', 'src/games/kakuro/rules.js', 'src/games/kakuro/kakuro.css',
  'src/games/inkgram/inkgram.js', 'src/games/inkgram/rules.js', 'src/games/inkgram/inkgram.css',
  'src/core/shell.js',
  'src/games/ember/ember.css', 'src/games/ember/ember.js', 'src/games/ember/rules.js',
  'src/games/hearts/hearts.css', 'src/games/hearts/hearts.js', 'src/games/hearts/rules.js',
  'src/games/flipside/flipside.css', 'src/games/flipside/flipside.js', 'src/games/flipside/rules.js',
  'src/games/dens/dens.css', 'src/games/dens/dens.js', 'src/games/dens/rules.js',
  'src/games/thicket/rules.js', 'src/games/thicket/thicket.css', 'src/games/thicket/thicket.js',
  'src/core/fireworks.js',
  'src/recap-screen.js',
  'src/core/forest.js', 'src/core/forest-art.js', 'src/forest-screen.js', 'src/style/forest.css',
  'src/core/quest-rules.js', 'src/core/quests.js', 'src/core/season-art.js', 'src/quests-screen.js', 'src/style/quests.css',
  'src/style/recap.css',
  'src/games/logjam/logjam.css', 'src/games/logjam/logjam.js', 'src/games/logjam/rivers.js', 'src/games/logjam/rules.js',
  'src/games/clutch/clutch.css', 'src/games/clutch/clutch.js', 'src/games/clutch/rules.js',
  'src/core/intro.js',
  'src/style/intro.css',
  'src/games/larder/art.js', 'src/games/larder/board.js', 'src/games/larder/larder.css', 'src/games/larder/larder.js', 'src/games/larder/maps.js', 'src/games/larder/rules.js',
  'src/games/rummy/rules.js', 'src/games/rummy/rummy.css', 'src/games/rummy/rummy.js',
  'src/games/rattle/rattle.css', 'src/games/rattle/rattle.js', 'src/games/rattle/rules.js',
  'src/core/a11y.js', 'src/core/marks.js', 'src/core/keys.js', 'src/style/keys.css',
  'src/games/cribbage/board.js', 'src/games/cribbage/cribbage.css', 'src/games/cribbage/cribbage.js', 'src/games/cribbage/rules.js', 'src/games/cribbage/versus.js',
  'src/core/match.js', 'src/core/match-sheet.js', 'src/versus-screen.js', 'src/duo-screen.js', 'src/style/match.css',
  'src/games/flipside/versus.js', 'src/games/rummy/versus.js', 'src/games/rattle/versus.js',
  'src/games/crossword/crossword.css', 'src/games/crossword/crossword.js', 'src/games/crossword/puzzles.js', 'src/games/crossword/rules.js',
  'src/games/littlecross/littlecross.js', 'src/games/littlecross/puzzles.js', 'src/games/littlecross/rules.js',
  'src/core/board-art.js', 'src/core/dice.js', 'src/core/versus-worker.js', 'src/core/versus.js',
  'src/games/checkers/checkers.css', 'src/games/checkers/checkers.js', 'src/games/checkers/rules.js',
  'src/games/dots/dots.css', 'src/games/dots/dots.js', 'src/games/dots/rules.js',
  'src/games/fourrow/fourrow.css', 'src/games/fourrow/fourrow.js', 'src/games/fourrow/rules.js',
  'src/games/mancala/mancala.css', 'src/games/mancala/mancala.js', 'src/games/mancala/rules.js',
  'src/games/tictactoe/rules.js', 'src/games/tictactoe/tictactoe.css', 'src/games/tictactoe/tictactoe.js',
  'src/games/whales/rules.js', 'src/games/whales/whales.css', 'src/games/whales/whales.js',
  'src/style/versus.css',
  'src/games/plots/plots.css', 'src/games/plots/plots.js', 'src/games/plots/rules.js',
  'src/games/trails/boards.js', 'src/games/trails/rules.js', 'src/games/trails/trails.css', 'src/games/trails/trails.js',
  'src/games/longwalk/longwalk.css', 'src/games/longwalk/longwalk.js', 'src/games/longwalk/rules.js',
  'src/games/keepers/keepers.css', 'src/games/keepers/keepers.js', 'src/games/keepers/rules.js',
  'src/core/puzzle.js',
  'src/core/squares.js',
  'src/style/puzzle.css',
  'src/games/backgammon/backgammon.css', 'src/games/backgammon/backgammon.js', 'src/games/backgammon/rules.js',
  'src/games/chess/board.js', 'src/games/chess/chess.css', 'src/games/chess/chess.js', 'src/games/chess/rules.js',
  'src/games/chesspuzzles/chesspuzzles.css', 'src/games/chesspuzzles/chesspuzzles.js', 'src/games/chesspuzzles/puzzles.js', 'src/games/chesspuzzles/rules.js',
  'src/games/dominoes/dominoes.css', 'src/games/dominoes/dominoes.js', 'src/games/dominoes/rules.js',
  'src/games/ludo/ludo.css', 'src/games/ludo/ludo.js', 'src/games/ludo/rules.js',
  'src/games/tens/rules.js', 'src/games/tens/tens.css', 'src/games/tens/tens.js',
  'src/games/pileup/pileup.css', 'src/games/pileup/pileup.js', 'src/games/pileup/rules.js',
  'src/games/daisy/daisy.css', 'src/games/daisy/daisy.js', 'src/games/daisy/rules.js',
  'src/games/spades/rules.js', 'src/games/spades/spades.css', 'src/games/spades/spades.js',
  'src/games/hue/hue.css', 'src/games/hue/hue.js', 'src/games/hue/rules.js',
  'src/games/caps/caps.css', 'src/games/caps/caps.js', 'src/games/caps/rules.js',
  'src/games/wriggle/rules.js', 'src/games/wriggle/wriggle.css', 'src/games/wriggle/wriggle.js',
  'src/games/roly/roly.css', 'src/games/roly/roly.js', 'src/games/roly/rules.js',
  'src/games/jumble/jumble.css', 'src/games/jumble/jumble.js', 'src/games/jumble/pictures.js', 'src/games/jumble/rules.js',
  'src/games/peekaboo/peekaboo.css', 'src/games/peekaboo/peekaboo.js', 'src/games/peekaboo/rules.js',
  'src/games/chorus/chorus.css', 'src/games/chorus/chorus.js', 'src/games/chorus/rules.js',
  'src/core/arcade-tiles.js', 'src/core/arcade.js', 'src/core/chance.js', 'src/core/discs.js', 'src/core/dropper.js', 'src/core/inks.js', 'src/core/sight.js',
  'src/games/archery/archery.js', 'src/games/archery/rules.js',
  'src/games/darts/darts.js', 'src/games/darts/rules.js',
  'src/games/fidget/fidget.js', 'src/games/fidget/rules.js',
  'src/games/flutter/flutter.js', 'src/games/flutter/rules.js',
  'src/games/hollow/hollow.js', 'src/games/hollow/rules.js',
  'src/games/kickabout/kickabout.js', 'src/games/kickabout/rules.js',
  'src/games/pingpong/pingpong.js', 'src/games/pingpong/rules.js',
  'src/games/pool/pool.js', 'src/games/pool/rules.js',
  'src/games/rollaway/rollaway.js', 'src/games/rollaway/rules.js',
  'src/games/sandfall/rules.js', 'src/games/sandfall/sandfall.js',
  'src/games/snake/rules.js', 'src/games/snake/snake.js',
  'src/games/tangle/rules.js', 'src/games/tangle/tangle.js',
  'src/games/totter/rules.js', 'src/games/totter/totter.js',
  'src/games/treehouse/rules.js', 'src/games/treehouse/treehouse.js',
  'src/games/woodpile/rules.js', 'src/games/woodpile/woodpile.js',
  'src/style/arcade.css',
  'src/games/proof/proof.css', 'src/games/proof/proof.js', 'src/games/proof/rules.js', 'src/games/proof/words.js',
  'src/games/balloons/balloons.css', 'src/games/balloons/balloons.js', 'src/games/balloons/lists.js', 'src/games/balloons/rules.js',
  'src/games/spiderette/deals.js', 'src/games/spiderette/rules.js', 'src/games/spiderette/spiderette.css', 'src/games/spiderette/spiderette.js',
  'src/games/masquerade/guests.js', 'src/games/masquerade/masquerade.css', 'src/games/masquerade/masquerade.js', 'src/games/masquerade/rules.js', 'src/games/masquerade/versus.js',
];
// Firebase, for players who sign in. Its address holds its version, so a saved
// copy never goes out of date and stays when Parlour itself is updated.
const SDK = 'https://www.gstatic.com/firebasejs/', SDK_CACHE = 'parlour-firebase';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== SDK_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const { request } = e, ours = request.url.startsWith(self.registration.scope);
  // Everything else (sign-in, sync, friends) is live data: leave it alone.
  if (request.method !== 'GET' || !(ours || request.url.startsWith(SDK))) return;
  e.respondWith((async () => {
    const cache = await caches.open(ours ? VERSION : SDK_CACHE);
    const hit = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
    if (hit) return hit;
    const res = await fetch(request);
    if (res.ok && !ours) e.waitUntil(cache.put(request, res.clone()));
    return res;
  })());
});
