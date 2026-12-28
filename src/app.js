import { h, $, toast, topBar } from './core/ui.js';
import { sfx, haptic } from './core/audio.js';
import './core/settings.js';
import { store, putRaw, setStoreScope } from './core/store.js';
import { icon } from './core/icons.js';
import { getRecord } from './core/stats.js';
import { dailyBanner, challengeFor, isDayKey } from './daily.js';
import { recapBanner } from './recap-screen.js';
import { fireworks, watchMidnight } from './core/fireworks.js';
import { setGameInks, unlocked } from './core/achievements.js';
import { installCard } from './core/install.js';
import { startSync, sinceMove } from './core/sync.js';
import { animalSVG } from './core/cardbacks.js';
import { artChess, artChessPuzzles, artCheckers, artBackgammon, artLudo, artMancala, artDominoes, artWhales, artFourRow, artTicTacToe, artDots } from './core/board-art.js';
import { critter } from './core/critters.js';
import { ambient, fairyLights } from './core/ambient.js';
import { startFriends } from './core/friends.js';
import { startMatches, canVersus, engineFor, DUO } from './core/match.js';
import { matchBanner, startMatchNews } from './core/match-sheet.js';
import { startStickers } from './core/stickers.js';
import { newcomers } from './core/forest.js';
import { startQuests, newcomers as questNewcomers } from './core/quests.js';
import { questBanner } from './quests-screen.js';
import { artSnake, artTreehouse, artFlutter, artWoodpile, artSandfall, artHollow, artRollaway, artTotter, artTangle, artFidget, artPool, artKickabout, artPingpong, artDarts, artArchery } from './core/arcade-tiles.js';
import { focusScreen } from './core/a11y.js';
import { SHELVES, shelfAt, notePlayed, lately } from './core/shelves.js';

// ---- Game registry -------------------------------------------------------
// To add a game: create src/games/<id>/<id>.js exporting mount(root, ctx)
// and add an entry here. `kind` puts it on a shelf (core/shelves.js), and
// `tags` are extra words the hub search matches (other names for the game).
const GAMES = [
  { id: 'spider', name: 'Spider', blurb: 'One to four suits, with replays.', kind: 'Cards', tags: 'patience solitaire card', ink: 'var(--ink-soft)', art: artSpider, load: () => import('./games/spider/spider.js') },
  { id: 'spiderette', name: 'Spiderette', blurb: 'Spider in a smaller web. One deck, seven columns.', kind: 'Cards', tags: 'small spider mini one deck solitaire patience cards suits runs quick', ink: 'var(--teal)', art: artSpiderette, load: () => import('./games/spiderette/spiderette.js') },
  { id: 'solitaire', name: 'Solitaire', blurb: 'Klondike. Draw one, or three on harder deals.', kind: 'Cards', tags: 'klondike patience card', ink: 'var(--teal)', art: artSolitaire, load: () => import('./games/solitaire/solitaire.js') },
  { id: 'peaks', name: 'Peaks', blurb: 'Up or down one. Keep the run going.', kind: 'Cards', tags: 'tripeaks tri peaks golf patience solitaire card combo', ink: 'var(--mustard)', art: artPeaks, load: () => import('./games/peaks/peaks.js') },
  { id: 'pyramid', name: 'Pyramid', blurb: 'Pairs that make 13. Kings go alone.', kind: 'Cards', tags: 'pyramid patience solitaire card thirteen 13 pairs', ink: 'var(--lilac)', art: artPyramid, load: () => import('./games/pyramid/pyramid.js') },
  { id: 'freecell', name: 'FreeCell', blurb: 'Every card face up. Every deal winnable.', kind: 'Cards', tags: 'free cell patience solitaire card', ink: 'var(--tomato)', art: artFreecell, load: () => import('./games/freecell/freecell.js') },
  { id: 'hearts', name: 'Hearts', blurb: 'Dodge the hearts. Three animals want you to have them.', kind: 'Cards', tags: 'tricks trick taking card queen of spades opponents versus computer animals', ink: 'var(--lilac)', art: artHearts, load: () => import('./games/hearts/hearts.js') },
  { id: 'spades', name: 'Spades', blurb: 'Bid your tricks with a bear. Then go and take them.', kind: 'Cards', tags: 'tricks trick taking card bid partner partnership trumps nil bags versus computer opponent animals bear fox owl whist', ink: 'var(--sky)', art: artSpades, load: () => import('./games/spades/spades.js') },
  { id: 'mahjong', name: 'Mahjong', blurb: 'Match free tiles.', kind: 'Tiles', tags: 'mahjongg solitaire pairs match tile', ink: 'var(--mustard)', art: artMahjong, load: () => import('./games/mahjong/mahjong.js') },
  { id: 'smash', name: 'Tile Smash', blurb: 'Tray tiles. Smash pairs.', kind: 'Tiles', tags: 'mahjong tray blast match combo tile', ink: 'var(--tomato)', art: artSmash, load: () => import('./games/smash/smash.js') },
  { id: 'inkbelt', name: 'Ink Belt', blurb: 'Send ink pots round. Stamp out the picture.', kind: 'Puzzles', tags: 'pixel colour color conveyor belt shooter sort pots picture', ink: 'var(--teal)', art: artInkBelt, load: () => import('./games/inkbelt/inkbelt.js') },
  { id: 'blocks', name: 'Blockprint', blurb: 'Drop blocks. Fill a line to clear it.', kind: 'Puzzles', tags: 'block blast puzzle line clear 8x8 tetris shapes combo', ink: 'var(--teal)', art: artBlocks, load: () => import('./games/blocks/blocks.js') },
  { id: 'jars', name: 'Ink Jars', blurb: 'Pour until every jar is one colour.', kind: 'Puzzles', tags: 'water sort colour color ball sort liquid pour tubes bottles', ink: 'var(--lilac)', art: artJars, load: () => import('./games/jars/jars.js') },
  { id: 'inkgram', name: 'Inkgram', blurb: 'Number clues. Fill the grid. Find the picture.', kind: 'Puzzles', tags: 'nonogram picross griddlers paint by numbers hanjie picture logic grid puzzle', ink: 'var(--moss)', art: artInkgram, load: () => import('./games/inkgram/inkgram.js') },
  { id: 'pipes', name: 'Ink Pipes', blurb: 'Turn the pipes. Get ink to every one.', kind: 'Puzzles', tags: 'pipes plumber connect rotate net flow logic grid puzzle', ink: 'var(--teal)', art: artPipes, load: () => import('./games/pipes/pipes.js') },
  { id: 'words', name: 'Wordsearch', blurb: 'A theme, a grid, the words hidden in it.', kind: 'Words', tags: 'word search wordsearch find letters hidden themes', ink: 'var(--mustard)', art: artWords, load: () => import('./games/words/words.js') },
  { id: 'typetray', name: 'Type Tray', blurb: 'Spell words from a tray of letters.', kind: 'Words', tags: 'word anagram spell letters dictionary wheel connect scramble vocabulary', ink: 'var(--tomato)', art: artTypeTray, load: () => import('./games/typetray/typetray.js') },
  { id: 'crossword', name: 'Crossword', blurb: 'Quick clues. Small, medium and large grids.', kind: 'Words', tags: 'cross word clues puzzle quick crosswords letters grid across down vocabulary spelling', ink: 'var(--sky)', art: artCrossword, load: () => import('./games/crossword/crossword.js') },
  { id: 'proof', name: 'First Proof', blurb: 'Find the hidden word. Every guess comes back marked.', kind: 'Words', tags: 'word guess guessing hidden secret five letter six letter letters daily word tries spelling vocabulary printer', ink: 'var(--mustard)', art: artProof, load: () => import('./games/proof/proof.js') },
  { id: 'balloons', name: 'Balloons', blurb: 'Guess the letters before the hedgehog gets wet.', kind: 'Words', tags: 'hangman letters guess guessing word phrase saying spelling hedgehog balloon gentle cute', ink: 'var(--sky)', art: artBalloons, load: () => import('./games/balloons/balloons.js') },
  { id: 'littlecross', name: 'Little Crossword', blurb: 'Everyday words. Friendly clues.', kind: 'Words', tags: 'easy crossword simple gentle mini beginner cross word clues puzzle letters grid across down', ink: 'var(--lilac)', art: artLittleCross, load: () => import('./games/littlecross/littlecross.js') },
  { id: 'merge', name: 'Doubles', blurb: 'Slide the board. Equal numbers merge.', kind: 'Puzzles', tags: 'merge numbers 2048 slide swipe tiles double combine', ink: 'var(--mustard)', art: artMerge, load: () => import('./games/merge/merge.js') },
  { id: 'kakuro', name: 'Kakuro', blurb: 'Number runs that add up to their clues.', kind: 'Puzzles', tags: 'cross sums kakro numbers logic grid puzzle addition math', ink: 'var(--teal)', art: artKakuro, load: () => import('./games/kakuro/kakuro.js') },
  { id: 'ember', name: 'Ember', blurb: 'Puff, pop, and free the animals.', kind: 'Arcade', tags: 'bubble shooter dragon pop aim shoot match three colour color orbs animals rescue', ink: 'var(--teal-deep)', art: artEmber, load: () => import('./games/ember/ember.js') },
  { id: 'flipside', name: 'Flipside', blurb: 'Trap a line of discs and turn them all over.', kind: 'Versus', tags: 'reversi board game strategy discs flip versus computer opponent animals', ink: 'var(--mustard)', art: artFlipside, load: () => import('./games/flipside/flipside.js') },
  { id: 'dens', name: 'Dens', blurb: 'One fox to a row, a column and a patch.', kind: 'Puzzles', tags: 'queens star battle logic grid puzzle fox foxes forest animals regions', ink: 'var(--moss)', art: artDens, load: () => import('./games/dens/dens.js') },
  { id: 'thicket', name: 'Thicket', blurb: 'Line up animals. Clear the undergrowth.', kind: 'Arcade', tags: 'match three 3 swap animals forest leaves combo cascade cute', ink: 'var(--moss)', art: artThicket, load: () => import('./games/thicket/thicket.js') },
  { id: 'logjam', name: 'Logjam', blurb: 'Slide the logs. Let the raft through.', kind: 'Puzzles', tags: 'sliding block unblock slide logs river raft car park traffic escape animals puzzle', ink: 'var(--teal)', art: artLogjam, load: () => import('./games/logjam/logjam.js') },
  { id: 'clutch', name: 'Clutch', blurb: 'Drop eggs. Match two. Hatch a dragon.', kind: 'Arcade', tags: 'drop merge eggs dragon physics fruit combine nest cute falling', ink: 'var(--teal-deep)', art: artClutch, load: () => import('./games/clutch/clutch.js') },
  { id: 'larder', name: 'Larder', blurb: 'Animals guard the acorns. Bugs want them.', kind: 'Arcade', tags: 'tower defence defense td strategy towers waves animals bugs forest upgrade squirrel bear dragon', ink: 'var(--moss)', art: artLarder, load: () => import('./games/larder/larder.js') },
  { id: 'rummy', name: 'Rummy', blurb: 'Sets and runs. Knock before the animal does.', kind: 'Cards', tags: 'gin rummy melds sets runs card knock versus computer opponent animals frog fox owl', ink: 'var(--moss)', art: artRummy, load: () => import('./games/rummy/rummy.js') },
  { id: 'hue', name: 'Hue and Cry', blurb: 'Match the colour or the number. One card left? Shout.', kind: 'Cards', tags: 'colour cards color cards match number action skip reverse draw two wild eights shedding party versus computer opponent animals frog bunny fox cat owl raccoon', ink: 'var(--tomato)', art: artHue, load: () => import('./games/hue/hue.js') },
  { id: 'rattle', name: 'Rattle', blurb: 'Five dice, three rolls, thirteen boxes.', kind: 'Versus', tags: 'dice yacht roll score card luck full house straight versus computer opponent animals', ink: 'var(--tomato)', art: artRattle, load: () => import('./games/rattle/rattle.js') },
  { id: 'masquerade', name: 'Masquerade', blurb: 'Ask who came with whom. Unmask theirs first.', kind: 'Versus', tags: 'guess who guessing person people faces characters yes no questions deduction mask ball versus computer opponent animals cute party', ink: 'var(--lilac)', art: artMasquerade, load: () => import('./games/masquerade/masquerade.js') },
  { id: 'cribbage', name: 'Cribbage', blurb: 'Fifteens, pairs and runs. First round the board.', kind: 'Cards', tags: 'crib pegging board pegs fifteen two 15 31 card count scoring versus computer opponent animals hedgehog squirrel raccoon', ink: 'var(--teal)', art: artCribbage, load: () => import('./games/cribbage/cribbage.js') },
  { id: 'checkers', name: 'Checkers', blurb: 'Jump their pieces. Crown your own.', kind: 'Versus', tags: 'draughts board game jump king versus computer opponent animals two player', ink: 'var(--teal)', art: artCheckers, load: () => import('./games/checkers/checkers.js') },
  { id: 'mancala', name: 'Mancala', blurb: 'Sow acorns round the board. Fill your store.', kind: 'Versus', tags: 'kalah board game seeds stones acorns versus computer opponent animals two player', ink: 'var(--moss)', art: artMancala, load: () => import('./games/mancala/mancala.js') },
  { id: 'whales', name: 'Whale Watch', blurb: 'Hide your sea animals. Find theirs first.', kind: 'Versus', tags: 'sea battle ships battleships battleship hidden grid guess board game versus computer opponent animals', ink: 'var(--teal)', art: artWhales, load: () => import('./games/whales/whales.js') },
  { id: 'fourrow', name: 'Four in a Row', blurb: 'Drop discs. Line up four.', kind: 'Versus', tags: '4 in a row connect line drop discs board game versus computer opponent animals two player', ink: 'var(--lilac)', art: artFourRow, load: () => import('./games/fourrow/fourrow.js') },
  { id: 'tictactoe', name: 'Tic Tac Toe', blurb: 'Three in a line, with a twist: marks that fade.', kind: 'Versus', tags: 'noughts and crosses xo x o three in a row board game versus computer opponent animals two player', ink: 'var(--mustard)', art: artTicTacToe, load: () => import('./games/tictactoe/tictactoe.js') },
  { id: 'dots', name: 'Dots and Boxes', blurb: 'Plant hedges. Close the box to keep it.', kind: 'Versus', tags: 'squares paddocks lines pencil paper game versus computer opponent animals two player', ink: 'var(--moss)', art: artDots, load: () => import('./games/dots/dots.js') },
  { id: 'plots', name: 'Plots', blurb: 'Split the garden. One number to a bed.', kind: 'Puzzles', tags: 'shikaku rectangles divide squares area grid logic puzzle garden vegetables numbers', ink: 'var(--moss)', art: artPlots, load: () => import('./games/plots/plots.js') },
  { id: 'trails', name: 'Trails', blurb: 'Walk every animal home to its twin.', kind: 'Puzzles', tags: 'flow connect dots color colour lines pairs link numberlink path fill multi grid logic puzzle animals', ink: 'var(--lilac)', art: artTrails, load: () => import('./games/trails/trails.js') },
  { id: 'longwalk', name: 'Long Walk', blurb: 'One walk. Every square. No going back.', kind: 'Puzzles', tags: 'one line stroke block fill path draw single hamiltonian grid puzzle walk animals fill squares', ink: 'var(--mustard)', art: artLongWalk, load: () => import('./games/longwalk/longwalk.js') },
  { id: 'keepers', name: 'Keepers', blurb: 'Cross numbers out until every line adds up.', kind: 'Puzzles', tags: 'cross sums number sums math maths addition totals rows columns circle remove grid logic puzzle numbers', ink: 'var(--tomato)', art: artKeepers, load: () => import('./games/keepers/keepers.js') },
  { id: 'chess', name: 'Chess', blurb: 'The old game, against a rabbit, a fox or an owl.', kind: 'Versus', tags: 'board game strategy king queen checkmate versus computer opponent animals two player', ink: 'var(--tomato)', art: artChess, load: () => import('./games/chess/chess.js') },
  { id: 'chesspuzzles', name: 'Chess Puzzles', blurb: 'Find the checkmate. One, two or three moves away.', kind: 'Puzzles', tags: 'chess mate in one two three tactics checkmate problems logic', ink: 'var(--mustard)', art: artChessPuzzles, load: () => import('./games/chesspuzzles/chesspuzzles.js') },
  { id: 'backgammon', name: 'Backgammon', blurb: 'Race home round the board. Mind the blots.', kind: 'Versus', tags: 'board game dice race tables versus computer opponent animals two player', ink: 'var(--teal-deep)', art: artBackgammon, load: () => import('./games/backgammon/backgammon.js') },
  { id: 'ludo', name: 'Ludo', blurb: 'Roll a six, run a lap, get everyone home.', kind: 'Versus', tags: 'parcheesi pachisi board game dice race family versus computer opponent animals two player', ink: 'var(--lilac)', art: artLudo, load: () => import('./games/ludo/ludo.js') },
  { id: 'dominoes', name: 'Dominoes', blurb: 'Match the ends. Empty your hand first.', kind: 'Versus', tags: 'domino tiles bones draw double six versus computer opponent animals', ink: 'var(--mustard)', art: artDominoes, load: () => import('./games/dominoes/dominoes.js') },
  { id: 'tens', name: 'Strike Ten', blurb: 'Pairs that match, or make ten. Strike them out.', kind: 'Puzzles', tags: 'matching numbers number match take ten pairs digits sum add numbers puzzle maths', ink: 'var(--sky)', art: artTens, load: () => import('./games/tens/tens.js') },
  { id: 'pileup', name: 'Pileup', blurb: 'Drop blocks. Matching numbers join up.', kind: 'Puzzles', tags: 'number merge drop merge numbers 2048 blocks columns stack falling combine double chain', ink: 'var(--teal-deep)', art: artPileup, load: () => import('./games/pileup/pileup.js') },
  { id: 'daisy', name: 'Daisy Chain', blurb: 'Chain matching numbers. Grow a giant.', kind: 'Puzzles', tags: 'number connect link numbers merge 2048 2248 chain join swipe flowers dots combine double', ink: 'var(--rose)', art: artDaisy, load: () => import('./games/daisy/daisy.js') },
  { id: 'caps', name: 'Caps', blurb: 'Mushroom caps, all muddled. Sort them by colour.', kind: 'Puzzles', tags: 'nuts bolts sort colour color stack stacking sorting mushrooms toadstools screw', ink: 'var(--moss)', art: artCaps, load: () => import('./games/caps/caps.js') },
  { id: 'wriggle', name: 'Wriggle', blurb: 'A lawn in a tangle. Let the worms out in order.', kind: 'Puzzles', tags: 'pointers arrows arrow escape clear tangle untangle worms snakes out order board', ink: 'var(--tomato)', art: artWriggle, load: () => import('./games/wriggle/wriggle.js') },
  { id: 'roly', name: 'Roly Poly', blurb: 'Roll the hedgehog. Paint the whole maze.', kind: 'Puzzles', tags: 'maze paint painting roll ball roller splat hedgehog swipe slide labyrinth', ink: 'var(--mustard)', art: artRoly, load: () => import('./games/roly/roly.js') },
  { id: 'jumble', name: 'Jumble', blurb: 'A picture in pieces. Slide it back together.', kind: 'Puzzles', tags: 'sliding puzzle slide fifteen 15 picture tiles pieces jigsaw gap', ink: 'var(--lilac)', art: artJumble, load: () => import('./games/jumble/jumble.js') },
  { id: 'peekaboo', name: 'Peekaboo', blurb: 'Animals hide in pairs. Remember who is where.', kind: 'Versus', tags: 'memory pairs concentration matching cards snap remember animals two player 2p versus', ink: 'var(--moss)', art: artPeekaboo, load: () => import('./games/peekaboo/peekaboo.js') },
  { id: 'chorus', name: 'Dawn Chorus', blurb: 'The birds sing. Sing it back.', kind: 'Puzzles', tags: 'sound memory simon repeat pattern music notes birds song listen sequence', ink: 'var(--sky)', art: artChorus, load: () => import('./games/chorus/chorus.js') },
  { id: 'snake', name: 'Snake', blurb: 'Eat berries. Grow. Mind your tail.', kind: 'Arcade', tags: 'classic retro worm nokia grow berries swipe', ink: 'var(--moss)', art: artSnake, load: () => import('./games/snake/snake.js') },
  { id: 'treehouse', name: 'Treehouse', blurb: 'Drop rooms on the pile. Line them up.', kind: 'Arcade', tags: 'tower stack stacker blocks tap timing build balance', ink: 'var(--sky)', art: artTreehouse, load: () => import('./games/treehouse/treehouse.js') },
  { id: 'flutter', name: 'Flutter', blurb: 'Tap to flap. Thread the hoops.', kind: 'Arcade', tags: 'flappy bird jump fly tap hoops robin rings wings', ink: 'var(--lilac)', art: artFlutter, load: () => import('./games/flutter/flutter.js') },
  { id: 'woodpile', name: 'Woodpile', blurb: 'Falling logs. Fill a row to clear it.', kind: 'Arcade', tags: 'falling blocks color colour blocks lines rows stack drop classic retro logs', ink: 'var(--mustard)', art: artWoodpile, load: () => import('./games/woodpile/woodpile.js') },
  { id: 'sandfall', name: 'Sandfall', blurb: 'Blocks turn to sand. Join a colour across.', kind: 'Arcade', tags: 'sand fall falling blocks grains colour color pixels wash beach relaxing', ink: 'var(--tomato)', art: artSandfall, load: () => import('./games/sandfall/sandfall.js') },
  { id: 'hollow', name: 'Hollow', blurb: 'Turn the shelves. Let the acorn drop.', kind: 'Arcade', tags: 'bouncy ball helix tower drop fall bounce spin acorn jump', ink: 'var(--teal)', art: artHollow, load: () => import('./games/hollow/hollow.js') },
  { id: 'rollaway', name: 'Rollaway', blurb: 'Steer a hedgehog down a path in the sky.', kind: 'Arcade', tags: 'ball run roll runner endless track slope steer hedgehog', ink: 'var(--sky)', art: artRollaway, load: () => import('./games/rollaway/rollaway.js') },
  { id: 'totter', name: 'Totter', blurb: 'Pile up the animals. Nobody falls off.', kind: 'Arcade', tags: 'animal stack balance tower physics pile wooden blocks topple', ink: 'var(--mustard)', art: artTotter, load: () => import('./games/totter/totter.js') },
  { id: 'tangle', name: 'Tangle', blurb: 'Be the longest snake in the long grass.', kind: 'Arcade', tags: 'snakes io slither worm arena grow rivals versus computer animals', ink: 'var(--moss)', art: artTangle, load: () => import('./games/tangle/tangle.js') },
  { id: 'fidget', name: 'Fidget', blurb: 'Pop bubbles, flick switches, rake sand.', kind: 'Arcade', tags: 'antistress anti stress relax calm bubble wrap pop it zen garden switches satisfying toy', ink: 'var(--rose)', art: artFidget, load: () => import('./games/fidget/fidget.js') },
  { id: 'pool', name: 'Pool', blurb: 'Pot your four, then the black.', kind: 'Sports', tags: 'billiards snooker 8 ball eight cue table balls pockets versus computer opponent animals two player 2 player', ink: 'var(--moss)', art: artPool, load: () => import('./games/pool/pool.js') },
  { id: 'kickabout', name: 'Kickabout', blurb: 'Flick your players. Knock the ball in.', kind: 'Sports', tags: 'soccer pool football disc flick goal pitch versus computer opponent animals two player 2 player', ink: 'var(--moss)', art: artKickabout, load: () => import('./games/kickabout/kickabout.js') },
  { id: 'pingpong', name: 'Ping Pong', blurb: 'Slide your bat. Keep the rally going.', kind: 'Sports', tags: 'table tennis paddle bat rally versus computer opponent animals two player 2 player', ink: 'var(--teal)', art: artPingpong, load: () => import('./games/pingpong/pingpong.js') },
  { id: 'darts', name: 'Darts', blurb: 'Three darts a turn, down to nothing.', kind: 'Sports', tags: 'dartboard bullseye 301 501 throw treble double checkout versus computer opponent animals two player 2 player', ink: 'var(--mustard)', art: artDarts, load: () => import('./games/darts/darts.js') },
  { id: 'archery', name: 'Archery', blurb: 'Mind the wind. Let go.', kind: 'Sports', tags: 'bow arrow target bullseye shoot wind versus computer opponent animals two player 2 player', ink: 'var(--sky)', art: artArchery, load: () => import('./games/archery/archery.js') },
  { id: 'sudoku', name: 'Sudoku', blurb: 'Easy to expert.', kind: 'Puzzles', tags: 'numbers logic grid puzzle', ink: 'var(--lilac)', art: artSudoku, load: () => import('./games/sudoku/sudoku.js') },
  { id: 'minesweeper', name: 'Mines', blurb: 'Dig carefully.', kind: 'Puzzles', tags: 'minesweeper bombs flags logic grid puzzle', ink: 'var(--tomato)', art: artMines, load: () => import('./games/minesweeper/minesweeper.js') },
];

setGameInks(Object.fromEntries(GAMES.map(g => [g.id, g.ink])));
startQuests(GAMES);

const root = $('#app');
let unmount = null;
let newVersion = false; // a newer Parlour is installed and waits for the next screen

// Lives for the session, so coming back from a game keeps the search.
let query = '';
const favs = () => store.get('favs', []);
function toggleFav(id) {
  const f = favs();
  const on = !f.includes(id);
  store.set('favs', on ? [...f, id] : f.filter(x => x !== id));
  return on;
}
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function matches(g, q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = norm([g.name, g.blurb, g.kind, g.tags].join(' '));
  return words.every(w => hay.includes(w));
}

function open(g) {
  if (g.soon) { sfx.nope(); return; }
  sfx.tap(); location.hash = '#/' + g.id;
}
const inkOf = (g, i) => `--tile-ink:${g.ink}; animation-delay:${Math.min(i, 12) * 40}ms`;

// A game's big tile, with what it is and a star to pin it to the hub.
function bigTile(g, i) {
  const saved = !g.soon && store.get('save.' + g.id);
  // current streak on the level last played, if there is one going
  const streak = hubStreak(g.id);
  const star = h('button', { class: 'tile-fav', onclick: () => {
    const on = toggleFav(g.id);
    if (on) { sfx.score(4); haptic(12); } else sfx.undo();
    toast(on ? `${g.name} pinned to the home screen` : `${g.name} unpinned`);
    paintStar(); star.classList.add('pop');
  } });
  function paintStar() {
    const fav = favs().includes(g.id);
    star.className = 'tile-fav' + (fav ? ' is-on' : '');
    star.innerHTML = fav ? icon.starFull : icon.star;
    star.setAttribute('aria-pressed', String(fav));
    star.setAttribute('aria-label', (fav ? 'Remove ' : 'Add ') + g.name + (fav ? ' from favourites' : ' to favourites'));
  }
  paintStar();
  return h('div', { class: 'tile-wrap', style: inkOf(g, i), 'data-id': g.id },
    h('button', { class: 'tile' + (g.soon ? ' tile--soon' : ''), onclick: () => open(g) },
      h('div', { class: 'tile-art', 'aria-hidden': 'true', html: g.art() }),
      h('div', { class: 'tile-text' },
        h('strong', { class: 'tile-name' }, g.name),
        h('span', { class: 'tile-blurb' }, g.blurb),
        streak > 1 ? h('span', { class: 'tile-streak mono' }, `streak ${streak}`) : null),
      g.soon ? h('span', { class: 'stamp tile-stamp' }, 'Soon') : null,
      saved ? h('span', { class: 'stamp tile-stamp tile-stamp--go' }, 'Resume') : null),
    star);
}
// Picture and name only, three across on a phone: for games you know.
function smallTile(g, i) {
  return h('div', { class: 'tile-wrap', style: inkOf(g, i), 'data-id': g.id },
    h('button', { class: 'tile tile--small', onclick: () => open(g) },
      h('div', { class: 'tile-art', 'aria-hidden': 'true', html: g.art() }),
      h('strong', { class: 'tile-name' }, g.name),
      store.get('save.' + g.id) ? h('span', { class: 'stamp tile-stamp tile-stamp--go' }, 'Resume') : null));
}
const section = (title, ...body) => h('section', { class: 'hub-part' }, h('h2', { class: 'hub-section mono' }, title), ...body);
const smallGrid = (list, cls = '') => h('div', { class: 'hub-grid hub-grid--small ' + cls }, ...list.map(smallTile));

function hub() {
  const input = h('input', {
    class: 'hub-search-input', type: 'search', placeholder: `Search ${GAMES.length} games`,
    'aria-label': 'Search games', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go',
  });
  input.value = query;
  const look = (q) => { query = input.value = q; paint(); };
  const clear = h('button', { class: 'hub-search-clear', 'aria-label': 'Clear search', html: icon.close,
    onclick: () => { sfx.tap(); look(''); input.focus(); } });
  // a game with that name comes before ones that are only like it
  const named = (g) => norm(g.name).includes(norm(query.trim()));
  const found = () => GAMES.filter(g => matches(g, query)).sort((a, b) => named(b) - named(a));
  input.addEventListener('input', () => { query = input.value; paint(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { const only = found(); input.blur(); if (only.length === 1) open(only[0]); }
    if (e.key === 'Escape') { look(''); input.blur(); }
  });
  const search = h('label', { class: 'hub-search' }, h('span', { class: 'hub-search-icon', html: icon.search }), input, clear);

  // What's under the search box: today's news, your games and the shelves, or
  // whatever the search found.
  const news = h('div', { class: 'hub-news' }, matchBanner(), dailyBanner(GAMES), questBanner(GAMES), recapBanner(), installCard());
  const pinned = favs().map(gameById).filter(Boolean), others = lately(GAMES).filter(g => !pinned.includes(g)).slice(0, 6);
  const home = h('div', { class: 'hub-home' }, news,
    pinned.length ? section('Favourites', smallGrid(pinned)) : null,
    others.length ? section('Played lately', smallGrid(others, 'is-one-row')) : null,
    section('Every game', h('div', { class: 'hub-shelves' }, ...SHELVES.map(door)),
      pinned.length ? null : h('p', { class: 'hub-tip' }, 'Tap the star on a game to keep it at the top of this screen.')));
  const results = h('div', { class: 'hub-results' });

  function paint() {
    const looking = !!query.trim(), list = looking ? found() : [];
    search.classList.toggle('has-text', !!query);
    home.hidden = looking; results.hidden = !looking;
    results.replaceChildren(...(!looking ? [] : list.length ? [h('div', { class: 'hub-grid no-anim' }, ...list.map(bigTile))]
      : [h('div', { class: 'hub-empty panel' },
        h('strong', { class: 'ink-title' }, 'Nothing here'),
        h('p', {}, `No game matches “${query.trim()}”.`),
        h('button', { class: 'btn', onclick: () => { sfx.tap(); look(''); } }, 'Clear search'))]));
  }

  root.replaceChildren(ambient(), h('main', { class: 'hub' },
    h('header', { class: 'hub-head' },
      h('h1', { class: 'ink-title hub-title' }, 'Parlour', h('span', { class: 'hub-critter', html: critter() })),
      h('div', { class: 'hub-btns' },
        h('button', { class: 'btn hub-stats', onclick: () => { sfx.tap(); location.hash = '#/stats'; }, html: icon.chart + '<span>Stats</span>' }),
        h('button', { class: 'btn btn--icon hub-gear hub-forest', 'aria-label': 'Forest', title: 'Forest', onclick: () => { sfx.tap(); location.hash = '#/forest'; }, html: icon.tree },
          newcomers() || questNewcomers().length ? h('span', { class: 'hub-dot', role: 'img', 'aria-label': 'Someone new' }) : null),
        h('button', { class: 'btn btn--icon hub-gear hub-friends', 'aria-label': 'Friends', title: 'Friends', onclick: () => { sfx.tap(); location.hash = '#/friends'; }, html: icon.friends }),
        h('button', { class: 'btn btn--icon hub-gear hub-ach', 'aria-label': 'Achievements', title: 'Achievements', onclick: () => { sfx.tap(); location.hash = '#/achievements'; }, html: icon.award },
          Object.keys(unlocked()).length ? h('span', { class: 'play-badge mono' }, String(Object.keys(unlocked()).length)) : null),
        h('button', { class: 'btn btn--icon hub-gear', 'aria-label': 'Settings', title: 'Settings', onclick: () => { sfx.tap(); location.hash = '#/settings'; }, html: icon.gear }))),
    search, home, results,
    h('p', { class: 'hub-sub mono' }, 'no ads · no accounts · just games'),
    h('footer', { class: 'hub-foot mono' }, 'printed in inkpress'),
  ), ...[fairyLights()].filter(Boolean));
  paint();
}

// The front of a shelf on the hub.
function door(s) {
  const n = GAMES.filter(s.has).length, face = s.face && gameById(s.face);
  return h('button', { class: 'shelf-door' + (face ? '' : ' shelf-door--all'), 'data-shelf': s.id, style: face ? `--tile-ink:${face.ink}` : '',
    onclick: () => { sfx.tap(); location.hash = '#/shelf/' + s.id; } },
    face ? h('span', { class: 'shelf-art', 'aria-hidden': 'true', html: face.art() }) : null,
    h('span', { class: 'shelf-text' }, h('strong', {}, s.name), h('span', { class: 'mono' }, face ? `${n} games` : `A to Z · ${n}`)));
}
// An open shelf. All of them together go by name, small enough to skim.
function shelf(s) {
  const list = GAMES.filter(s.has), all = s.id === 'all';
  const { bar } = topBar({ title: s.name, onBack: () => { location.hash = ''; }, sound: false });
  root.replaceChildren(ambient(), h('main', { class: 'hub hub--shelf' }, bar,
    all ? smallGrid(list.sort((a, b) => a.name.localeCompare(b.name))) : h('div', { class: 'hub-grid' }, ...list.map(bigTile))));
}

// "/" jumps to the hub search on a keyboard
window.addEventListener('keydown', (e) => {
  const box = document.querySelector('.hub-search-input');
  if (e.key === '/' && box && document.activeElement !== box) { e.preventDefault(); box.focus(); }
});

// Every screen besides the hub and the games. `load` fetches it, then it's
// mounted with the part of the address after the slash as `focus`.
const SCREENS = {
  settings: { title: 'Settings', load: () => import('./settings-screen.js') },
  achievements: { title: 'Achievements', load: () => import('./achievements-screen.js') },
  friends: { title: 'Friends', load: () => import('./friends-screen.js') },
  stats: { title: 'Stats', load: () => import('./stats-screen.js') },
  forest: { title: 'Forest', load: () => import('./forest-screen.js') },
  quests: { title: 'Quests', load: () => import('./quests-screen.js') },
  recap: { title: 'So far', load: () => import('./recap-screen.js') },
  vs: { title: 'Friends', load: () => import('./versus-screen.js') },
  duo: { title: 'Two players', load: () => import('./duo-screen.js') },
  daily: { title: 'Daily', load: () => import('./daily.js') },
};
const exit = () => { location.hash = hubShown; };
const gameById = (id) => GAMES.find(g => g.id === id && !g.soon);
function mountOn(mod, opts) {
  const stage = h('div', { class: 'stage' });
  root.replaceChildren(stage);
  return mod.mount(stage, { exit, ...opts });
}

// Load what an address needs. Resolves to its title and a function that draws
// it and returns its cleanup, or null for the hub.
async function prepare(id) {
  const [name, focus] = id.split('/');
  const screen = SCREENS[name], game = gameById(id);
  if (game) { const mod = await game.load(); return { title: game.name, draw: () => mountOn(mod) }; }
  if (!screen) return null;
  if (name === 'duo') { // #/duo/<game>
    const g = gameById(focus), [mod, engine, play] = await Promise.all([screen.load(), engineFor(focus), g.load()]);
    return { title: g.name, draw: () => { const stage = h('div', { class: 'stage' }); root.replaceChildren(stage); return mod.mountDuo(stage, { mod: play, engine, game: focus, title: g.name, mode: DUO[focus], exit }); } };
  }
  if (name === 'vs') { // #/vs/<game>/<friend's uid>
    const g = gameById(focus), uid = id.split('/')[2];
    const [mod, engine, play] = await Promise.all([screen.load(), engineFor(focus), g.load()]);
    return { title: g.name, draw: () => { const stage = h('div', { class: 'stage' }); root.replaceChildren(stage); return mod.mountVersus(stage, { mod: play, engine, game: focus, title: g.name, uid, exit }); } };
  }
  const mod = await screen.load();
  if (name === 'daily' && focus && mod.isDayKey(focus) && focus <= mod.todayKey()) {
    const g = gameById(mod.challengeFor(focus).game);
    await g.load();
    return { title: 'Daily ' + g.name, draw: () => mod.mountDailyGame(root, focus, { games: GAMES, rerun: route }) };
  }
  return { title: screen.title, draw: () => mountOn(mod, { games: GAMES, focus }) };
}

const isHub = (id) => !known(id) || !!shelfAt(id); // the hub itself, or one of its shelves
let shown = null, hubShown = ''; // the screen that's up, and the hub or shelf last seen: games go back there
const scrolled = {}; // how far down each was left
function arrived(id) {
  const from = shown;
  shown = id;
  if (from === null || from === id) return; // the first screen, or the same one redrawn
  if (!isHub(id)) return focusScreen(root);
  window.scrollTo(0, id && from === '' ? 0 : scrolled[id] || 0); // a shelf just opened starts at the top
  const [name, focus] = from.split('/');
  const tile = root.querySelector(name === 'shelf' ? `[data-shelf="${CSS.escape(focus)}"]` : `[data-id="${CSS.escape(name === 'duo' || name === 'vs' ? focus : name)}"] .tile`);
  if (tile) tile.focus({ preventScroll: true }); else focusScreen(root);
}

const known = (id) => { const [name, focus, uid] = id.split('/'); return name === 'shelf' ? !!shelfAt(id) : name === 'duo' ? Object.hasOwn(DUO, focus) && !!gameById(focus) : name === 'vs' ? !!uid && canVersus(focus) && !!gameById(focus) : !!SCREENS[name] || !!gameById(id); };
let turn = 0; // goes up with every navigation, so a slow one can tell it's been overtaken
async function route() {
  const mine = ++turn, id = location.hash.replace(/^#\/?/, '');
  if (shown !== null && isHub(shown)) scrolled[shown] = window.scrollY;
  try { unmount?.(); } catch (e) { console.error(e); }
  unmount = null;
  document.querySelectorAll('.modal-wrap, .confetti').forEach(el => el.remove());
  // a new version has arrived: between screens is the moment to move to it
  if (newVersion) { location.reload(); return; }
  if (isHub(id)) {
    const s = shelfAt(id);
    hubShown = s ? id : '';
    document.title = s ? s.name + ' · Parlour' : 'Parlour';
    if (s) shelf(s); else hub();
    return arrived(hubShown);
  }
  let next;
  try { next = await prepare(id); }
  catch (e) { console.error(e); if (mine === turn) trouble(id, false); return; }
  if (mine !== turn) return;
  document.title = next.title + ' · Parlour';
  try {
    const drawn = next.draw(), stage = root.querySelector('.stage');
    // many games size their board on the next frame, so nothing shows before then
    if (stage) { stage.style.opacity = 0; requestAnimationFrame(() => { stage.style.opacity = ''; }); }
    const off = await drawn;
    if (mine !== turn) { off?.(); return; }
    unmount = off; arrived(id);
    const [name, focus] = id.split('/'), game = name === 'duo' || name === 'vs' ? focus : name;
    if (gameById(game)) notePlayed(game);
  } catch (e) { console.error(e); setStoreScope(null); if (mine === turn) trouble(id, true); }
}

// A screen that can't be shown: it didn't download, or a game can't make
// sense of its save. The save is only ever set aside, never thrown away.
function trouble(id, loaded) {
  const save = loaded && openSave(id), has = save && localStorage.getItem('pp.' + save);
  document.title = 'Parlour';
  root.replaceChildren(h('main', { class: 'hub' }, h('div', { class: 'hub-empty panel', role: 'alert' },
    h('strong', { class: 'ink-title' }, loaded ? 'That didn’t open' : 'Not downloaded yet'),
    h('p', {}, !loaded ? 'This part of Parlour hasn’t been saved on this device. Check your connection and try again.'
      : has ? 'The game you had going can’t be read. A new game sets it aside; your records and streaks stay.' : 'Something went wrong. Trying again usually fixes it.'),
    h('button', { class: 'btn btn--teal', onclick: () => { sfx.tap(); location.reload(); } }, 'Try again'),
    has ? h('button', { class: 'btn btn--tomato', onclick: () => { sfx.tap(); setAside(save); route(); } }, 'New game') : null,
    h('button', { class: 'btn', onclick: () => { sfx.tap(); exit(); } }, 'All games'))));
}
function setAside(save) {
  try { localStorage.setItem('parlour.unreadable.' + save, localStorage.getItem('pp.' + save)); } catch { /* no room for a copy */ }
  for (const k of [save, save + '.undo', save + '.redo']) store.del(k);
}

// level keys and where each game remembers the last one picked
const LAST_LEVEL = { spider: ['spider.suits', 1], solitaire: ['solitaire.mode', null], mahjong: ['mahjong.level', 'easy'], smash: ['smash.level', 'easy'], peaks: ['peaks.level', 'easy'], pyramid: ['pyramid.level', 'easy'], inkbelt: ['inkbelt.level', 'easy'], blocks: ['blocks.level', 'easy'], jars: ['jars.level', 'easy'], freecell: ['freecell.level', 'easy'], inkgram: ['inkgram.level', 'easy'], pipes: ['pipes.level', 'easy'], words: ['words.level', 'easy'], typetray: ['typetray.level', 'easy'], merge: ['merge.level', 'easy'], kakuro: ['kakuro.level', 'easy'], ember: ['ember.level', 'easy'], hearts: ['hearts.level', 'easy'], flipside: ['flipside.level', 'easy'], dens: ['dens.level', 'easy'], thicket: ['thicket.level', 'easy'], logjam: ['logjam.level', 'easy'], clutch: ['clutch.level', 'easy'], larder: ['larder.level', 'easy'], rummy: ['rummy.level', 'easy'], rattle: ['rattle.level', 'easy'], cribbage: ['cribbage.level', 'easy'], crossword: ['crossword.level', 'easy'], littlecross: ['littlecross.level', 'easy'], checkers: ['checkers.level', 'easy'], mancala: ['mancala.level', 'easy'], whales: ['whales.level', 'easy'], fourrow: ['fourrow.level', 'easy'], tictactoe: ['tictactoe.level', 'easy'], dots: ['dots.level', 'easy'], plots: ['plots.level', 'easy'], trails: ['trails.level', 'easy'], longwalk: ['longwalk.level', 'easy'], keepers: ['keepers.level', 'easy'], chess: ['chess.level', 'easy'], chesspuzzles: ['chesspuzzles.level', 'easy'], backgammon: ['backgammon.level', 'easy'], ludo: ['ludo.level', 'easy'], dominoes: ['dominoes.level', 'easy'], tens: ['tens.level', 'easy'], pileup: ['pileup.level', 'easy'], daisy: ['daisy.level', 'easy'], caps: ['caps.level', 'easy'], wriggle: ['wriggle.level', 'easy'], roly: ['roly.level', 'easy'], jumble: ['jumble.level', 'easy'], peekaboo: ['peekaboo.level', 'easy'], chorus: ['chorus.level', 'easy'], snake: ['snake.level', 'easy'], treehouse: ['treehouse.level', 'easy'], flutter: ['flutter.level', 'easy'], woodpile: ['woodpile.level', 'easy'], sandfall: ['sandfall.level', 'easy'], hollow: ['hollow.level', 'easy'], rollaway: ['rollaway.level', 'easy'], totter: ['totter.level', 'easy'], tangle: ['tangle.level', 'easy'], fidget: ['fidget.level', 'easy'], pool: ['pool.level', 'easy'], kickabout: ['kickabout.level', 'easy'], pingpong: ['pingpong.level', 'easy'], darts: ['darts.level', 'easy'], archery: ['archery.level', 'easy'], sudoku: ['sudoku.level', 'easy'], spades: ['spades.level', 'easy'], hue: ['hue.level', 'easy'], proof: ['proof.level', 'easy'], balloons: ['balloons.level', 'easy'], spiderette: ['spiderette.level', 'easy'], masquerade: ['masquerade.level', 'easy'], minesweeper: ['mines.level', 'easy'] };
function hubStreak(id) {
  const [key, def] = LAST_LEVEL[id] || [];
  if (id === 'solitaire') {
    // Solitaire's records keep their old Draw 1 / Draw 3 keys for Easy and Medium
    const mode = store.get(key) || (store.get('solitaire.draw', 1) === 3 ? 'medium' : 'easy');
    return getRecord(id, { easy: '1', medium: '3', hard: 'hard' }[mode] || '1').streak;
  }
  return key ? getRecord(id, store.get(key, def)).streak : 0;
}

window.addEventListener('hashchange', route);
route();

// The key the game on screen saves under (`null` if there isn't one).
function openSave(id) {
  if (GAMES.some(g => g.id === id)) return 'save.' + id;
  const day = id.startsWith('daily/') && id.split('/')[1];
  return day && isDayKey(day) ? `daily.${day}.save.${challengeFor(day).game}` : null;
}
// Open the same game again from its save. Closing it writes the copy it had
// in memory, so the newer one is put back in between.
function reopen(save) {
  const name = 'pp.' + save, newer = localStorage.getItem(name);
  try { unmount?.(); } finally { unmount = null; }
  localStorage.removeItem(name + '.undo'); localStorage.removeItem(name + '.redo');
  if (newer == null) localStorage.removeItem(name); else putRaw(name, newer);
  route();
  toast(newer && newer !== 'null' ? 'Picked up from your other device' : 'Finished on your other device');
}

// Nothing more can be saved: say so once, while there's still time to act.
let toldFull = false;
window.addEventListener('parlour:full', () => {
  if (toldFull) return;
  toldFull = true;
  toast('This device is out of storage, so progress may not be saved');
});
// Ask the browser not to clear saves when the device runs low on space.
// Firefox puts up a question for this, so it's left alone there.
if (!/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {});

// Cloud sync: when another device's progress arrives, redraw the screens
// that show it. The game on screen carries on from the other device's copy,
// unless someone is playing it here right now.
startSync();
startFriends();
startStickers();
startMatches();
startMatchNews();
window.addEventListener('parlour:synced', (e) => {
  const id = location.hash.replace(/^#\/?/, '');
  const save = openSave(id);
  if (save && e.detail.keys.includes(save) && sinceMove() > 15000) return reopen(save);
  if (isHub(id) || ['stats', 'achievements', 'daily', 'forest', 'quests'].includes(id) || /^(stats|achievements)\//.test(id)) {
    if (document.querySelector('.modal-wrap') || document.activeElement?.matches?.('input')) return;
    route();
  }
});

// Midnight on New Year's Eve, wherever you are in the app. The hub is redrawn
// for the new day's daily; a game in play carries on underneath.
watchMidnight(() => {
  if (isHub(location.hash.replace(/^#\/?/, '')) && !document.querySelector('.modal-wrap') && !document.activeElement?.matches?.('input')) route();
  fireworks(); sfx.midnight(); haptic([30, 60, 30, 60, 60]);
  toast(`Happy New Year · ${new Date().getFullYear()}`);
});

// Offline copy and updates (sw.js). A new version installs in the background,
// then takes over at the next change of screen, so a game is never cut short
// and one page never runs a mix of old and new files.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { newVersion = controlled; controlled = true; });
  // saving everything for offline waits until the first screen is up
  const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise(ok => window.addEventListener('load', ok, { once: true }));
  loaded.then(() => navigator.serviceWorker.register('./sw.js')).then((reg) => {
    // an installed app can stay open for days, so look again when it's reopened
    let looked = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - looked < 36e5) return;
      looked = Date.now();
      reg.update().catch(() => {});
    });
  }).catch(() => {});
}

// ---- Tile illustrations (inline SVG, drawn in the house style) -----------
function artSolitaire() {
  return `<svg viewBox="0 0 120 90">
    <g stroke="var(--ink)" stroke-width="3" stroke-linejoin="round">
      <rect x="22" y="16" width="44" height="62" rx="6" fill="var(--paper)" transform="rotate(-12 44 47)"/>
      <rect x="52" y="12" width="44" height="62" rx="6" fill="var(--paper)" transform="rotate(9 74 43)"/>
    </g>
    <path d="M74 30c-6-8-16-2-10 7l10 11 10-11c6-9-4-15-10-7z" fill="var(--tomato)" stroke="var(--ink)" stroke-width="2.5" transform="rotate(9 74 43)"/>
    <path d="M38 34l8 10-8 10-8-10z" fill="var(--ink)" transform="rotate(-12 44 47) translate(2 0)"/>
  </svg>`;
}
function artLarder() {
  // a squirrel on a stump over a bend in the trail, and an ant on its way
  const s = 'stroke="var(--cb-ink, var(--ink))" stroke-linejoin="round" stroke-linecap="round"', i = 'var(--cb-ink, var(--ink))', p = 'var(--cb-light, var(--paper))';
  return `<svg viewBox="0 0 120 90">
    <path d="M-4 66H70Q88 66 88 48V-4" fill="none" ${s} stroke-width="25"/><path d="M-4 66H70Q88 66 88 48V-4" fill="none" stroke="${p}" stroke-width="19"/>
    <g ${s} stroke-width="2.6"><path d="M22 58l-3 9M29 59v9M36 58l3 9M43 50q2-8 7-9M40 50q-1-8 3-12" fill="none"/><ellipse cx="17" cy="56" rx="10" ry="8" fill="var(--tomato)"/><ellipse cx="29" cy="57" rx="5" ry="4.6" fill="var(--tomato)"/><circle cx="41" cy="54" r="8.6" fill="var(--tomato)"/><circle cx="44" cy="52" r="2.8" fill="${p}" stroke-width="1.5"/></g><circle cx="45" cy="52" r="1.3" fill="${i}"/>
    <g ${s} stroke-width="3"><path d="M98 66q0-17 13-17t13 17q-13 6-26 0z" fill="var(--brown)" transform="translate(-24 0) translate(0 5)"/><path d="M76 72q0 13 11 17 11-4 11-17-11 4-22 0z" fill="var(--mustard)"/></g>
    <g transform="translate(27 1) scale(.74)">${animalSVG('squirrel').replace('<svg class=""', '<svg width="60" height="60"')}</g>
    <circle cx="87" cy="27" r="4.5" fill="var(--brown)" ${s} stroke-width="2.4"/><path d="M75 26h5M74 21l5 1" ${s} stroke-width="2.4"/>
  </svg>`;
}
function artPyramid() {
  // a little pyramid of cards, with a pair lifting off the bottom row
  const card = (x, y, fill) => `<rect x="${x}" y="${y}" width="18" height="25" rx="3" fill="${fill}"/>`;
  const rows = [[51, 10], [42, 22], [60, 22], [33, 34], [51, 34], [69, 34]];
  return `<svg viewBox="0 0 120 90">
    <g stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round">
      ${rows.map(([x, y], i) => card(x, y, i === 0 ? 'var(--paper)' : 'var(--lilac)')).join('')}
      ${[0, 1, 2, 3].map(i => card(24 + i * 18, 48, 'var(--paper)')).join('')}
      ${card(4, 54, 'var(--paper)')}${card(98, 54, 'var(--paper)')}
    </g>
    <text x="13" y="73" font-family="Bricolage" font-weight="800" font-size="12" text-anchor="middle" fill="var(--ink)">Q</text>
    <text x="107" y="73" font-family="Bricolage" font-weight="800" font-size="12" text-anchor="middle" fill="var(--tomato)">A</text>
    <path d="M60 15l4 5-4 5-4-5z" fill="var(--tomato)"/>
  </svg>`;
}
function artPipes() {
  // a pot feeding a bend of inked pipe, with one piece still turned away
  const o = 'stroke="var(--ink)" stroke-width="16" fill="none"', i = (c) => `stroke="${c}" stroke-width="8" fill="none"`;
  const pipe = 'M30 45H60V20M60 45H90V70M60 45V70';
  return `<svg viewBox="0 0 120 90">
    <g stroke="var(--ink)" stroke-width="2" fill="var(--paper)">
      ${[0, 1, 2].map(r => [0, 1, 2].map(c => `<rect x="${15 + c * 30}" y="${5 + r * 26}" width="30" height="26"/>`).join('')).join('')}
    </g>
    <path d="${pipe}" ${o}/><path d="${pipe}" ${i('var(--teal)')}/>
    <path d="M30 70H40" ${o}/><path d="M30 70H40" ${i('var(--paper)')}/>
    <rect x="18" y="34" width="22" height="22" rx="5" fill="var(--tomato)" stroke="var(--ink)" stroke-width="3"/>
    <circle cx="60" cy="20" r="8" fill="var(--mustard)" stroke="var(--ink)" stroke-width="3"/>
    <circle cx="90" cy="70" r="8" fill="var(--mustard)" stroke="var(--ink)" stroke-width="3"/>
    <circle cx="30" cy="70" r="8" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/>
  </svg>`;
}
function artWords() {
  // a scrap of letter grid with one word ringed
  const rows = ['PLUMQ', 'OAKEF', 'TRIAL', 'SNOWE'];
  return `<svg viewBox="0 0 120 90">
    <rect x="12" y="8" width="96" height="74" rx="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/>
    <rect x="17" y="31" width="52" height="16" rx="8" fill="var(--mustard)" stroke="var(--ink)" stroke-width="2"/>
    ${rows.map((r, y) => [...r].map((ch, x) => `<text x="${26 + x * 17}" y="${26 + y * 17}" font-family="InkMono" font-weight="700" font-size="13" text-anchor="middle" fill="var(--ink)">${ch}</text>`).join('')).join('')}
  </svg>`;
}
function artTypeTray() {
  // a ring of type blocks with a word inked across them
  const at = (k, n) => { const a = -Math.PI / 2 + k / n * Math.PI * 2; return [60 + 30 * Math.cos(a), 45 + 30 * Math.sin(a)]; };
  const letters = ['T', 'R', 'A', 'Y', 'S'];
  const pts = [0, 1, 2, 3].map(k => at(k, 5).map(v => v.toFixed(1)).join(',')).join(' ');
  return `<svg viewBox="0 0 120 90">
    <circle cx="60" cy="45" r="41" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/>
    <polyline points="${pts}" fill="none" stroke="var(--tomato)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    ${letters.map((ch, k) => { const [x, y] = at(k, 5); return `<rect x="${x - 10}" y="${y - 10}" width="20" height="20" rx="4" fill="${k < 4 ? 'var(--ink)' : 'var(--mustard)'}" stroke="var(--ink)" stroke-width="2.5"/>
      <text x="${x}" y="${y + 5}" font-family="Bricolage" font-weight="800" font-size="14" text-anchor="middle" fill="${k < 4 ? 'var(--paper)' : 'var(--ink)'}">${ch}</text>`; }).join('')}
  </svg>`;
}
function artMerge() {
  // two 4s sliding together into an 8
  const tile = (x, y, f, t, tc = 'var(--ink)') => `<rect x="${x}" y="${y}" width="28" height="28" rx="5" fill="${f}" stroke="var(--ink)" stroke-width="2.5"/>
    <text x="${x + 14}" y="${y + 20}" font-family="Bricolage" font-weight="800" font-size="16" text-anchor="middle" fill="${tc}">${t}</text>`;
  return `<svg viewBox="0 0 120 90">
    <rect x="14" y="6" width="92" height="78" rx="9" fill="var(--ink)"/>
    ${tile(20, 12, 'var(--paper)', '2')}${tile(76, 12, 'var(--mustard)', '8')}
    ${tile(20, 50, 'var(--tomato)', '4', 'var(--paper)')}${tile(48, 50, 'var(--tomato)', '4', 'var(--paper)')}
    <path d="M84 56h12M90 50l6 6-6 6" stroke="var(--paper)" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}
function artKakuro() {
  // a corner of a cross-sum grid: clue squares split corner to corner
  const C = 22, x0 = 27, y0 = 4;
  const clue = (r, c, a, d) => `<rect x="${x0 + c * C}" y="${y0 + r * C}" width="${C}" height="${C}" fill="var(--ink)"/>
    <path d="M${x0 + c * C} ${y0 + r * C}l${C} ${C}" stroke="var(--paper)" stroke-width="1" opacity=".5"/>
    ${a ? `<text x="${x0 + c * C + C - 3}" y="${y0 + r * C + 9}" font-family="InkMono" font-size="8" text-anchor="end" fill="var(--paper)">${a}</text>` : ''}
    ${d ? `<text x="${x0 + c * C + 3}" y="${y0 + r * C + C - 3}" font-family="InkMono" font-size="8" fill="var(--paper)">${d}</text>` : ''}`;
  const cell = (r, c, v, f = 'var(--paper)') => `<rect x="${x0 + c * C}" y="${y0 + r * C}" width="${C}" height="${C}" fill="${f}" stroke="var(--ink)" stroke-width="1.5"/>
    ${v ? `<text x="${x0 + c * C + C / 2}" y="${y0 + r * C + 16}" font-family="InkMono" font-weight="700" font-size="13" text-anchor="middle" fill="var(--teal)">${v}</text>` : ''}`;
  return `<svg viewBox="0 0 120 90">
    ${clue(0, 0)}${clue(0, 1, 0, 16)}${clue(0, 2, 0, 4)}${clue(1, 0, 9, 0)}${clue(2, 0, 11, 0)}${clue(3, 0, 0, 0)}${clue(0, 3, 0, 0)}
    ${cell(1, 1, 7)}${cell(1, 2, 2, 'var(--mustard)')}${cell(2, 1, 9)}${cell(2, 2, '')}${clue(1, 3, 0, 0)}${clue(3, 1)}${clue(3, 2)}${clue(2, 3)}
    <rect x="${x0}" y="${y0}" width="${4 * C}" height="${4 * C}" fill="none" stroke="var(--ink)" stroke-width="3" rx="3"/>
  </svg>`;
}
function artPeaks() {
  // three little peaks of cards, the middle one with its summit card up
  const card = (x, y, fill) => `<rect x="${x}" y="${y}" width="18" height="25" rx="3" fill="${fill}"/>`;
  const peak = (cx, cy) => card(cx - 9, cy, 'var(--tomato)') + card(cx - 18, cy + 13, 'var(--tomato)') + card(cx, cy + 13, 'var(--tomato)');
  return `<svg viewBox="0 0 120 90">
    <g stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round">
      ${peak(26, 30)}${peak(94, 30)}
      ${card(51, 18, 'var(--paper)')}${card(42, 31, 'var(--tomato)')}${card(60, 31, 'var(--tomato)')}
      ${[0, 1, 2, 3, 4, 5].map(i => card(6 + i * 18, 52, 'var(--paper)')).join('')}
    </g>
    <path d="M60 23l4 5-4 5-4-5z" fill="var(--tomato)"/>
  </svg>`;
}
function artInkBelt() {
  // a loop of belt round a little pixel heart, with a pot riding it
  const px = [[1,0],[2,0],[4,0],[5,0],[0,1],[1,1],[2,1],[3,1],[4,1],[5,1],[6,1],[1,2],[2,2],[3,2],[4,2],[5,2],[2,3],[3,3],[4,3],[3,4]];
  return `<svg viewBox="0 0 120 90">
    <rect x="22" y="8" width="76" height="74" rx="14" fill="none" stroke="var(--ink)" stroke-width="12"/>
    <rect x="22" y="8" width="76" height="74" rx="14" fill="none" stroke="var(--paper)" stroke-width="1.5" stroke-dasharray="4 5" opacity=".5"/>
    <rect x="34" y="20" width="52" height="50" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5"/>
    ${px.map(([x, y]) => `<rect x="${39 + x * 6}" y="${28 + y * 6}" width="6" height="6" fill="var(--tomato)" stroke="var(--ink)" stroke-width=".8"/>`).join('')}
    <circle cx="98" cy="44" r="10" fill="var(--tomato)" stroke="var(--ink)" stroke-width="2.5"/>
    <rect x="93" y="31" width="10" height="5" rx="1.5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
    <circle cx="70" cy="82" r="8" fill="var(--mustard)" stroke="var(--ink)" stroke-width="2.5"/>
  </svg>`;
}
function artMines() {
  return `<svg viewBox="0 0 120 90">
    <g stroke="var(--ink)" stroke-width="3">
      <rect x="18" y="14" width="28" height="28" rx="4" fill="var(--paper-2)"/><rect x="46" y="14" width="28" height="28" rx="4" fill="var(--paper)"/><rect x="74" y="14" width="28" height="28" rx="4" fill="var(--paper)"/>
      <rect x="18" y="42" width="28" height="28" rx="4" fill="var(--paper)"/><rect x="46" y="42" width="28" height="28" rx="4" fill="var(--paper)"/><rect x="74" y="42" width="28" height="28" rx="4" fill="var(--paper-2)"/>
    </g>
    <text x="60" y="36" font-family="InkMono" font-size="18" text-anchor="middle" fill="var(--teal)" font-weight="700">2</text>
    <text x="32" y="64" font-family="InkMono" font-size="18" text-anchor="middle" fill="var(--teal)" font-weight="700">1</text>
    <circle cx="88" cy="56" r="8" fill="var(--ink)"/><path d="M88 44v24M76 56h24M80 48l16 16M96 48 80 64" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>
    <path d="M27 34V20M27 20h10l-3 4 3 4H27" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>
  </svg>`;
}
function artSpider() {
  return `<svg viewBox="0 0 120 90">
    <g stroke="var(--ink)" stroke-width="3" stroke-linejoin="round">
      <rect x="20" y="10" width="40" height="56" rx="6" fill="var(--paper)"/>
      <rect x="20" y="22" width="40" height="56" rx="6" fill="var(--paper)"/>
    </g>
    <text x="46" y="40" font-family="Bricolage" font-weight="800" font-size="14" fill="var(--ink)">K</text>
    <path d="M40 30c0 0-8 6-8 10 0 2.4 1.8 3.8 3.8 3.8 1.4 0 2.5-.7 3.1-1.6L38 47h4l-.9-4.8c.6.9 1.7 1.6 3.1 1.6 2 0 3.8-1.4 3.8-3.8 0-4-8-10-8-10z" fill="var(--ink)" transform="translate(4 12)"/>
    <g stroke="var(--ink)" stroke-width="3" stroke-linecap="round" fill="none">
      <path d="M86 14v18"/>
      <path d="M78 40l-10-8-4-10M78 46l-14-2-6 6M94 40l10-8 4-10M94 46l14-2 6 6M80 52l-8 10 0 8M92 52l8 10 0 8M82 36l-6-10M90 36l6-10"/>
    </g>
    <ellipse cx="86" cy="46" rx="10" ry="12" fill="var(--tomato)" stroke="var(--ink)" stroke-width="3"/>
    <circle cx="86" cy="33" r="6" fill="var(--ink)"/>
  </svg>`;
}
function artMahjong() {
  return `<svg viewBox="0 0 120 90"><g stroke="var(--ink)" stroke-width="3">
    <rect x="30" y="20" width="34" height="46" rx="5" fill="var(--paper-3)"/><rect x="26" y="16" width="34" height="46" rx="5" fill="var(--paper)"/>
    <rect x="62" y="26" width="34" height="46" rx="5" fill="var(--paper-3)"/><rect x="58" y="22" width="34" height="46" rx="5" fill="var(--paper)"/></g>
    <circle cx="43" cy="39" r="9" fill="none" stroke="var(--teal)" stroke-width="3"/><circle cx="43" cy="39" r="3" fill="var(--tomato)"/>
    <path d="M70 32v26M80 32v26" stroke="var(--teal)" stroke-width="4" stroke-linecap="round"/></svg>`;
}
function artSmash() {
  return `<svg viewBox="0 0 120 90"><polygon points="60,10 66,30 86,22 74,40 96,46 74,52 84,72 64,60 58,82 52,60 32,70 44,52 22,46 44,40 34,22 54,30" fill="var(--mustard)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>
    <g stroke="var(--ink)" stroke-width="3"><rect x="18" y="26" width="30" height="40" rx="5" fill="var(--paper)" transform="rotate(-10 33 46)"/>
    <rect x="72" y="26" width="30" height="40" rx="5" fill="var(--paper)" transform="rotate(10 87 46)"/></g>
    <circle cx="33" cy="46" r="6" fill="var(--tomato)" transform="rotate(-10 33 46)"/><circle cx="87" cy="46" r="6" fill="var(--tomato)" transform="rotate(10 87 46)"/>
    <path d="M12 18l5 4M108 18l-5 4M14 76l6-3M106 76l-6-3" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/></svg>`;
}
function artBlocks() {
  // an 8-wide board with a line about to clear and a piece dropping in
  const sq = (x, y, f) => `<rect x="${x}" y="${y}" width="12" height="12" rx="2.5" fill="${f}"/>`;
  const fills = ['var(--tomato)', 'var(--teal)', 'var(--mustard)', 'var(--lilac)'];
  let cells = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const on = r === 3 ? c !== 4 : (r === 2 ? c % 3 !== 1 : (r === 1 && c < 2));
    cells += sq(24 + c * 13, 26 + r * 13, on ? fills[(r + c) % 4] : 'var(--paper-2)');
  }
  return `<svg viewBox="0 0 120 90">
    <rect x="20" y="22" width="86" height="60" rx="6" fill="var(--ink)"/>
    <g stroke="var(--ink)" stroke-width="1.5">${cells}</g>
    <g stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round">${sq(76, 4, 'var(--teal)')}${sq(76, -9, 'var(--teal)')}${sq(89, 4, 'var(--teal)')}</g>
    <path d="M82 20v6" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`;
}
function artJars() {
  // three jars, the middle one tipping ink into its neighbour
  const jar = (x, inks, tilt = 0) => `<g transform="rotate(${tilt} ${x + 11} 50)">
    ${inks.map((c, i) => `<rect x="${x + 2}" y="${70 - (i + 1) * 12}" width="18" height="12" fill="${c}"/>`).join('')}
    <path d="M${x} 16v48a11 11 0 0 0 22 0V16" fill="none" stroke="var(--ink)" stroke-width="3"/>
    <rect x="${x - 3}" y="12" width="28" height="6" rx="2" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5"/></g>`;
  return `<svg viewBox="0 0 120 90">
    ${jar(18, ['var(--teal)', 'var(--tomato)', 'var(--teal)'])}
    ${jar(50, ['var(--lilac)', 'var(--mustard)'], -14)}
    ${jar(82, ['var(--mustard)', 'var(--mustard)', 'var(--mustard)', 'var(--mustard)'])}
    <rect x="79" y="4" width="28" height="8" rx="3" fill="var(--tomato)" stroke="var(--ink)" stroke-width="2.5"/>
  </svg>`;
}
function artFreecell() {
  // four free cells along the top, one holding a card, over a fanned column
  const card = (x, y, red, rk) => `<g><rect x="${x}" y="${y}" width="20" height="28" rx="3" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5"/>
    <text x="${x + 4}" y="${y + 11}" font-family="InkMono" font-size="9" font-weight="700" fill="${red ? 'var(--tomato)' : 'var(--ink)'}">${rk}</text></g>`;
  return `<svg viewBox="0 0 120 90">
    ${[0, 1, 2, 3].map(i => `<rect x="${12 + i * 25}" y="8" width="20" height="28" rx="3" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="4 3"/>`).join('')}
    ${card(37, 8, true, 'Q')}
    ${card(38, 42, false, 'K')}${card(38, 52, true, 'Q')}${card(38, 62, false, 'J')}
    ${card(64, 42, true, '9')}${card(64, 52, false, '8')}
  </svg>`;
}
function artInkgram() {
  // a 5x5 heart with its clues
  const pic = ['01010', '11111', '11111', '01110', '00100'];
  let sq = '';
  pic.forEach((row, r) => [...row].forEach((v, c) => {
    sq += `<rect x="${46 + c * 12}" y="${26 + r * 12}" width="12" height="12" fill="${v === '1' ? 'var(--tomato)' : 'var(--paper)'}"/>`;
  }));
  const rows = ['1 1', '5', '5', '3', '1'], cols = ['2', '4', '4', '4', '2'];
  return `<svg viewBox="0 0 120 90">
    <g stroke="var(--ink)" stroke-width="1.5">${sq}</g>
    <rect x="46" y="26" width="60" height="60" fill="none" stroke="var(--ink)" stroke-width="3"/>
    ${rows.map((t, r) => `<text x="41" y="${36 + r * 12}" font-family="InkMono" font-size="9" text-anchor="end" fill="var(--ink)">${t}</text>`).join('')}
    ${cols.map((t, c) => `<text x="${52 + c * 12}" y="20" font-family="InkMono" font-size="9" text-anchor="middle" fill="var(--ink)">${t}</text>`).join('')}
  </svg>`;
}
function artPlots() {
  const bed = (x, y, w, h, c, n) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--${c})" stroke="var(--ink)" stroke-width="3"/><text x="${x + 11}" y="${y + 17}" text-anchor="middle" font-family="var(--font-display)" font-weight="800" font-size="16" fill="#1d1b2e">${n}</text>`;
  return `<svg viewBox="0 0 120 90">
    <rect x="24" y="9" width="72" height="72" fill="var(--paper)"/>
    ${bed(24, 9, 48, 24, 'mustard', 2)}${bed(72, 9, 24, 48, 'lilac', 2)}${bed(24, 33, 48, 48, 'moss', 4)}${bed(72, 57, 24, 24, 'tomato', 1)}
    <path d="M58 72V56M58 64q-9 1-9-8 9-1 9 8 0-9 9-9 0 9-9 9z" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="24" y="9" width="72" height="72" rx="3" fill="none" stroke="var(--ink)" stroke-width="3.5"/></svg>`;
}
function artTrails() {
  const run = (d, c) => `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="var(--${c})" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
  const who = (x, y, a, c) => `<circle cx="${x}" cy="${y}" r="12" fill="var(--${c})" stroke="var(--ink)" stroke-width="2.5"/><svg x="${x - 9}" y="${y - 9}" width="18" height="18">${animalSVG(a)}</svg>`;
  return `<svg viewBox="0 0 120 90"><rect x="16" y="5" width="88" height="80" rx="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="3.5"/>
    ${run('M32 20v50h28', 'mustard')}${run('M58 20h30v50', 'lilac')}
    ${who(32, 20, 'frog', 'mustard')}${who(60, 70, 'frog', 'mustard')}${who(58, 20, 'fox', 'lilac')}${who(88, 70, 'fox', 'lilac')}</svg>`;
}
function artLongWalk() {
  const sq = (x, y, c) => `<rect x="${x}" y="${y}" width="22" height="22" fill="var(--${c})" stroke="var(--ink)" stroke-width="2.5"/>`;
  return `<svg viewBox="0 0 120 90"><rect x="16" y="5" width="88" height="80" rx="6" fill="var(--moss)" stroke="var(--ink)" stroke-width="3.5"/>
    ${sq(27, 12, 'mustard')}${sq(49, 12, 'mustard')}${sq(71, 12, 'mustard')}${sq(71, 34, 'mustard')}${sq(49, 34, 'mustard')}${sq(49, 56, 'mustard')}${sq(71, 56, 'paper')}${sq(27, 56, 'paper')}
    <path d="M38 23h44v22H60v22" fill="none" stroke="var(--tomato)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <svg x="47" y="53" width="27" height="27">${animalSVG('fox')}</svg></svg>`;
}
function artKeepers() {
  const n = (x, y, t, c = 'ink') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="var(--font-display)" font-weight="800" font-size="19" fill="var(--${c})">${t}</text>`;
  return `<svg viewBox="0 0 120 90"><rect x="24" y="9" width="72" height="72" fill="var(--paper)"/><path d="M24 9h72v24H48v48H24z" fill="var(--mustard)"/>
    <path d="M48 9v72M72 9v72M24 33h72M24 57h72" stroke="var(--ink)" stroke-width="2"/><rect x="24" y="9" width="72" height="72" rx="3" fill="none" stroke="var(--ink)" stroke-width="3.5"/>
    <g style="--ink:#1d1b2e">${n(60, 28, 7)}${n(84, 28, 4)}${n(36, 52, 4)}${n(36, 76, 7)}</g>${n(60, 52, 6)}${n(84, 52, 4)}${n(60, 76, 7)}${n(84, 76, 2)}
    <path d="M51 37l18 17M69 37L51 54M75 61l18 17M93 61L75 78" stroke="var(--tomato)" stroke-width="3.5" stroke-linecap="round"/>
    <g fill="none" stroke="var(--teal)" stroke-width="3"><circle cx="84" cy="45" r="10"/><circle cx="60" cy="69" r="10"/></g></svg>`;
}
function artTens() {
  const n = (x, y, t, c, o = 1) => `<rect x="${x}" y="${y}" width="22" height="22" fill="var(--${c})" stroke="var(--ink)" stroke-width="2"/><text x="${x + 11}" y="${y + 17}" text-anchor="middle" font-family="var(--font-display)" font-weight="800" font-size="16" fill="${c === 'mustard' ? '#1d1b2e' : 'var(--ink)'}" opacity="${o}">${t}</text>`;
  return `<svg viewBox="0 0 120 90"><rect x="16" y="12" width="88" height="66" fill="var(--paper)"/>
    ${n(16, 12, 7, 'mustard')}${n(38, 12, 1, 'paper')}${n(60, 12, 8, 'paper')}${n(82, 12, 5, 'paper')}${n(16, 34, 4, 'paper')}${n(38, 34, 3, 'mustard')}${n(60, 34, 6, 'paper-2', .35)}${n(82, 34, 9, 'paper')}${n(16, 56, 2, 'paper')}${n(38, 56, 9, 'paper-2', .35)}${n(60, 56, 6, 'mustard')}${n(82, 56, 6, 'mustard')}
    <path d="M20 16l37 37M64 67h36" stroke="var(--tomato)" stroke-width="4.5" stroke-linecap="round"/><rect x="16" y="12" width="88" height="66" rx="3" fill="none" stroke="var(--ink)" stroke-width="3.5"/></svg>`;
}
function artPileup() {
  const b = (x, y, t, c) => `<rect x="${x}" y="${y}" width="22" height="22" rx="4" fill="var(--${c})" stroke="var(--ink)" stroke-width="2.5"/><text x="${x + 11}" y="${y + 16}" text-anchor="middle" font-family="var(--font-display)" font-weight="800" font-size="${String(t).length > 1 ? 12 : 15}" fill="#1d1b2e">${t}</text>`;
  return `<svg viewBox="0 0 120 90"><path d="M22 14v68h76V14" fill="none" stroke="var(--paper)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${b(25, 58, 64, 'tomato')}${b(49, 58, 16, 'lilac')}${b(73, 58, 32, 'mustard')}${b(25, 34, 8, 'mustard')}${b(49, 10, 8, 'mustard')}
    <path d="M60 37v12M55 45l5 5 5-5" fill="none" stroke="var(--paper)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function artDaisy() {
  const d = (x, y, t, c, r = 1) => `<g transform="translate(${x} ${y}) scale(${r})">${Array.from({ length: 9 }, (_, k) => `<ellipse cx="0" cy="-12" rx="4.6" ry="6.5" transform="rotate(${k * 40})" fill="var(--${c})" stroke="var(--ink)" stroke-width="1.8"/>`).join('')}<circle r="10" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/><text y="5" text-anchor="middle" font-family="var(--font-display)" font-weight="800" font-size="14" fill="var(--ink)">${t}</text></g>`;
  return `<svg viewBox="0 0 120 90"><path d="M24 66L46 32 78 56" fill="none" stroke="var(--ink)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 66L46 32 78 56" fill="none" stroke="var(--moss)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${d(24, 66, 2, 'mustard')}${d(46, 30, 2, 'mustard')}${d(84, 52, 4, 'tomato', 1.5)}</svg>`;
}
function artCaps() {
  const st = (x, caps) => `<rect x="${x + 9}" y="22" width="10" height="58" rx="4" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5"/>${caps.map((c, k) => `<path transform="translate(${x} ${62 - k * 13})" d="M0 13Q0 0 14 0T28 13q0 3-3 3H3q-3 0-3-3z" fill="var(--${c})" stroke="var(--ink)" stroke-width="2.5"/>`).join('')}`;
  return `<svg viewBox="0 0 120 90"><path d="M6 81h108" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/>${st(11, ['tomato', 'tomato', 'tomato'])}${st(46, ['mustard', 'lilac', 'mustard'])}${st(81, ['lilac', 'lilac'])}<g transform="translate(81 12) rotate(-10 14 8)"><path d="M0 13Q0 0 14 0T28 13q0 3-3 3H3q-3 0-3-3z" fill="var(--lilac)" stroke="var(--ink)" stroke-width="2.5"/></g></svg>`;
}
function artWriggle() {
  const w = (d, c, x, y, r) => `<path d="${d}" stroke="var(--ink)" stroke-width="15"/><path d="${d}" stroke="var(--${c})" stroke-width="10"/><g transform="translate(${x} ${y}) rotate(${r})" fill="#1d1b2e" stroke="none"><circle cx="-2.6" cy="-1" r="1.8"/><circle cx="2.6" cy="-1" r="1.8"/></g>`;
  return `<svg viewBox="0 0 120 90"><rect x="8" y="6" width="104" height="78" rx="5" fill="var(--moss)" stroke="var(--ink)" stroke-width="3.5"/><g fill="none" stroke-linecap="round" stroke-linejoin="round">${w('M24 68V46H44V24H64', 'mustard', 64, 24, 90)}${w('M46 68H70V46H94', 'lilac', 94, 46, 90)}${w('M94 68V68.1', 'rose', 94, 68, 0)}</g></svg>`;
}
function artRoly() {
  const rows = ['#######', '#xxxxo#', '#x##.##', '#x##..#', '#xxx#.#'], s = 15;
  return `<svg viewBox="0 0 120 90"><g transform="translate(7.5 7.5)">${rows.map((r, y) => [...r].map((c, x) => c === '#' ? '' : `<rect x="${x * s}" y="${y * s}" width="${s}" height="${s}" fill="var(--${c === '.' ? 'paper' : 'tomato'})" stroke="var(--ink)" stroke-width="1.6"/>`).join('')).join('')}<path transform="translate(82.5 22.5)" d="M${Array.from({ length: 28 }, (_, k) => `${((k % 2 ? 9 : 13) * Math.cos(k * Math.PI / 14)).toFixed(1)} ${((k % 2 ? 9 : 13) * Math.sin(k * Math.PI / 14)).toFixed(1)}`).join('L')}z" fill="var(--brown)" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"/></g></svg>`;
}
function artJumble() {
  const sq = [[0, 0, 0, 0], [1, 0, 1, 0], [2, 0, 2, 0], [0, 1, 0, 1], [1, 1, 1, 1], [2, 1, 2, 1], [0, 2, 0, 2], [1, 2, 2, 2]];
  return `<svg viewBox="0 0 120 90"><rect x="22" y="7" width="76" height="76" rx="5" fill="#1d1b2e" stroke="var(--ink)" stroke-width="3"/>${sq.map(([px, py, x, y]) => `<svg x="${25 + x * 24}" y="${10 + y * 24}" width="22" height="22" viewBox="${px * 24} ${py * 24} 24 24"><path d="M0 0h72v72H0z" fill="var(--sky)"/><path d="M0 50Q30 40 72 48V72H0z" fill="var(--moss)"/><circle cx="58" cy="13" r="7" fill="var(--mustard)"/><path d="M14 18l13 9h12l13-9-2 20Q48 54 33 62 18 54 16 38z" fill="var(--tomato)" stroke="#1d1b2e" stroke-width="3" stroke-linejoin="round"/><circle cx="27" cy="38" r="2.6" fill="#1d1b2e"/><circle cx="39" cy="38" r="2.6" fill="#1d1b2e"/><path d="M29 50h8l-4 5z" fill="#1d1b2e"/></svg>`).join('')}</svg>`;
}
function artPeekaboo() {
  const b = (x, y) => `<g transform="translate(${x} ${y})"><rect width="30" height="32" rx="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.8"/><path d="M5 26Q1 21 6 17 6 10 12 11 15 5 19 11 25 10 24 17 29 21 25 26z" fill="var(--teal)" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/><g fill="#1d1b2e"><circle cx="12" cy="20" r="1.8"/><circle cx="18" cy="20" r="1.8"/></g></g>`;
  const f = (x, y) => `<g transform="translate(${x} ${y})"><rect width="30" height="32" rx="5" fill="var(--mustard)" stroke="var(--ink)" stroke-width="2.8"/><path d="M5 6l7 5h6l7-5-1 11Q23 24 15 28 7 24 6 17z" fill="var(--tomato)" stroke="#1d1b2e" stroke-width="2.2" stroke-linejoin="round"/><g fill="#1d1b2e"><circle cx="11.500" cy="17" r="1.700"/><circle cx="18.500" cy="17" r="1.700"/><path d="M13 23h4l-2 2.500z"/></g></g>`.replace(/\.(\d)00/g, '.$1');
  return `<svg viewBox="0 0 120 90">${b(9, 9)}${f(45, 9)}${b(81, 9)}${b(9, 49)}${b(45, 49)}${f(81, 49)}</svg>`;
}
function artChorus() {
  const b = (x, y, c, open) => `<g transform="translate(${x} ${y})" stroke="var(--ink)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M12 30v8M20 30v8" fill="none"/><path d="M4 22L-6 16-4 26z" fill="var(--${c})"/><path d="M2 22Q3 14 9 11 11 2 20 3 29 5 28 14 30 31 15 32 1 32 2 22z" fill="var(--${c})"/>${open ? '<path d="M27 8l9-5-5 8zM27 14l8 3-4-6z" fill="var(--mustard)"/>' : '<path d="M28 9l8 3-8 3z" fill="var(--mustard)"/>'}<circle cx="22" cy="10" r="1.6" fill="#1d1b2e" stroke="none"/></g>`;
  const n = (x, y) => `<g transform="translate(${x} ${y})"><path d="M4 12V1l9-2v11" fill="none" stroke="var(--ink)" stroke-width="2.4"/><ellipse cx="2" cy="12" rx="3.2" ry="2.600" fill="var(--ink)"/><ellipse cx="11" cy="10" rx="3.2" ry="2.600" fill="var(--ink)"/></g>`.replace(/\.600/g, '.6');
  return `<svg viewBox="0 0 120 90"><path d="M6 78H114" stroke="var(--ink)" stroke-width="7" stroke-linecap="round"/><path d="M8 78H112" stroke="var(--brown)" stroke-width="2.5" stroke-linecap="round"/>${b(16, 38, 'tomato', true)}${b(62, 38, 'lilac', false)}${n(56, 17)}${n(80, 10)}</svg>`;
}
function artSudoku() {
  return `<svg viewBox="0 0 120 90"><rect x="30" y="10" width="66" height="66" rx="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/>
    <path d="M52 10v66M74 10v66M30 32h66M30 54h66" stroke="var(--ink)" stroke-width="2"/>
    <text x="41" y="28" font-family="InkMono" font-size="15" text-anchor="middle" fill="var(--ink)">5</text>
    <text x="63" y="50" font-family="InkMono" font-size="15" text-anchor="middle" fill="var(--tomato)">3</text>
    <text x="85" y="72" font-family="InkMono" font-size="15" text-anchor="middle" fill="var(--ink)">9</text></svg>`;
}
function artEmber() {
  // a dragon under a cluster of orbs, one with a bunny in it
  const orb = (x, y, c) => `<circle cx="${x}" cy="${y}" r="9" fill="var(--${c})" stroke="var(--ink)" stroke-width="2.5"/>`;
  const row = (y, x0, cs) => cs.map((c, i) => orb(x0 + i * 18, y, c)).join('');
  return `<svg viewBox="0 0 120 90">
    ${row(8, 15, ['tomato', 'mustard', 'mustard', 'lilac', 'teal', 'tomato'])}${row(23.6, 24, ['tomato', 'lilac', 'paper', 'mustard', 'teal'])}${orb(33, 39, 'lilac')}${orb(87, 39, 'mustard')}
    <svg x="53.5" y="17" width="13" height="13">${animalSVG('bunny')}</svg>
    <path d="M60 45v3M60 53v1" stroke="var(--paper)" stroke-width="3" stroke-linecap="round"/>
    <svg x="42" y="54" width="36" height="36">${animalSVG('dragon')}</svg>
  </svg>`;
}
function artHearts() {
  // the queen nobody wants, a heart, and a fox keeping an eye on them
  const heart = 'M12 21.2C12 21.2 2.6 14.8 2.6 8.4 2.6 5.2 5 2.8 8 2.8c1.8 0 3.2 1 4 2.3.8-1.3 2.2-2.3 4-2.3 3 0 5.4 2.4 5.4 5.6 0 6.4-9.4 12.8-9.4 12.8z';
  return `<svg viewBox="0 0 120 90">
    <g stroke="var(--ink)" stroke-width="3">
      <rect x="24" y="20" width="38" height="54" rx="5" fill="var(--paper)" transform="rotate(-10 43 47)"/>
      <rect x="58" y="20" width="38" height="54" rx="5" fill="var(--paper)" transform="rotate(8 77 47)"/>
    </g>
    <text x="41" y="58" font-family="Bricolage" font-weight="800" font-size="32" text-anchor="middle" fill="var(--ink)" transform="rotate(-10 43 47)">Q</text>
    <g transform="rotate(8 77 47) translate(63 34) scale(1.2)"><path d="${heart}" fill="var(--mustard)" transform="translate(1.6 1.2)"/><path d="${heart}" fill="var(--tomato)"/></g>
    <svg x="44" y="50" width="38" height="38">${animalSVG('fox')}</svg>
  </svg>`;
}
function artFlipside() {
  // a corner of the board, with one disc halfway over
  const disc = (x, y, c) => `<circle cx="${x}" cy="${y}" r="10" fill="var(--${c})" stroke="var(--ink)" stroke-width="2.5"/>`;
  return `<svg viewBox="0 0 120 90">
    <rect x="20" y="6" width="80" height="78" rx="5" fill="var(--teal-deep)" stroke="var(--ink)" stroke-width="3"/>
    <path d="M46.7 6v78M73.3 6v78M20 32h80M20 58h80" stroke="var(--paper)" stroke-width="1.5" opacity=".4"/>
    ${disc(33, 19, 'mustard')}${disc(60, 45, 'lilac')}${disc(87, 71, 'mustard')}${disc(87, 19, 'lilac')}${disc(33, 71, 'mustard')}
    <ellipse cx="60" cy="71" rx="4" ry="11" fill="var(--tomato)" stroke="var(--ink)" stroke-width="2.5"/>
    <circle cx="60" cy="45" r="4" fill="var(--ink)"/><circle cx="87" cy="19" r="4" fill="var(--ink)"/>
  </svg>`;
}
function artDens() {
  // four patches of wood and two sleepy foxes
  const sq = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--${c})"/>`;
  return `<svg viewBox="0 0 120 90">
    ${sq(24, 9, 72, 72, 'paper')}${sq(24, 9, 48, 24, 'mustard')}${sq(24, 33, 24, 48, 'lilac')}${sq(48, 57, 48, 24, 'teal')}
    <path d="M48 9v72M72 9v72M24 33h72M24 57h72" stroke="var(--ink)" stroke-width="1" opacity=".4"/>
    <path d="M72 9v24H24M48 33v48M48 57h48" fill="none" stroke="var(--ink)" stroke-width="3"/>
    <rect x="24" y="9" width="72" height="72" rx="4" fill="none" stroke="var(--ink)" stroke-width="3.5"/>
    <svg x="50" y="11" width="20" height="20">${animalSVG('fox')}</svg><svg x="26" y="59" width="20" height="20">${animalSVG('fox')}</svg>
    <path d="M31 16l10 10M41 16L31 26M79 64l10 10M89 64L79 74" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  </svg>`;
}
function artThicket() {
  // three bunnies in a row among the leaves
  const spot = (x, y, a) => `<svg x="${x}" y="${y}" width="24" height="24">${animalSVG(a)}</svg>`;
  const leaf = (x, y, r) => `<path d="M0 10Q2-6 18-8 16 8 0 10zM2 8 12-2" transform="translate(${x} ${y}) rotate(${r})"/>`;
  return `<svg viewBox="0 0 120 90">
    <rect x="18" y="6" width="84" height="78" rx="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/>
    <rect x="19.5" y="32" width="81" height="26" fill="var(--mustard)"/>
    <g fill="var(--teal)" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round">${leaf(20, 78, 0)}${leaf(100, 12, 180)}${leaf(8, 40, -30)}${leaf(104, 62, 30)}</g>
    ${spot(20, 7, 'fox')}${spot(48, 7, 'frog')}${spot(76, 7, 'owl')}${spot(20, 32, 'bunny')}${spot(48, 32, 'bunny')}${spot(76, 32, 'bunny')}${spot(20, 58, 'owl')}${spot(48, 58, 'bear')}${spot(76, 58, 'fox')}
  </svg>`;
}
function artLogjam() {
  // a raft with a frog aboard, stuck behind a log
  const log = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="var(--brown)"/>`;
  return `<svg viewBox="0 0 120 90">
    <rect x="14" y="8" width="92" height="74" rx="6" fill="var(--sky)" stroke="var(--ink)" stroke-width="3"/>
    <path d="M22 18h12M46 74h14M88 42h12M22 72h8" stroke="var(--paper)" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    <g stroke="var(--ink)" stroke-width="3">${log(40, 12, 44, 18)}${log(72, 32, 18, 46)}${log(20, 60, 46, 18)}</g>
    <g fill="var(--mustard)" stroke="var(--ink)" stroke-width="2.5"><rect x="18" y="34" width="48" height="8" rx="4"/><rect x="18" y="41" width="48" height="8" rx="4"/><rect x="18" y="48" width="48" height="8" rx="4"/></g>
    <svg x="29" y="31" width="27" height="27">${animalSVG('frog')}</svg>
  </svg>`;
}
function artClutch() {
  // a dragon hatching out of a nest of eggs
  const egg = (x, y, r, c) => `<ellipse cx="${x}" cy="${y}" rx="${r * .92}" ry="${r}" fill="var(--${c})"/>`;
  return `<svg viewBox="0 0 120 90">
    <g stroke="var(--ink)" stroke-width="3">${egg(25, 52, 13, 'tomato')}${egg(96, 53, 12, 'lilac')}${egg(38, 34, 8, 'mustard')}${egg(85, 34, 7, 'sky')}</g>
    <svg x="36" y="8" width="50" height="50">${animalSVG('dragon')}</svg>
    <path d="M36 50l7 5 6-6 6 6 6-6 6 6 6-6 6 6 7-5c1 16-8 27-25 27S35 66 36 50z" fill="var(--mustard)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>
    <g fill="none" stroke-linecap="round"><path d="M8 60q16 24 52 23 38 1 52-23" stroke="var(--ink)" stroke-width="11"/><path d="M8 60q16 24 52 23 38 1 52-23" stroke="var(--brown)" stroke-width="6"/><path d="M14 72l16 5M36 76l18 8M66 84l18-7M90 78l16-10" stroke="var(--ink)" stroke-width="2.5"/></g>
  </svg>`;
}
function artRummy() {
  // a run of three fanned out, with a frog keeping an eye on it
  const card = (x, y, r, n) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-17" y="-26" width="34" height="50" rx="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/><text x="-11" y="-9" font-family="var(--font-display)" font-weight="800" font-size="16" fill="var(--tomato)">${n}</text><path d="M4 13C4 13-5 6-5 0c0-6 7-7 9-2 2-5 9-4 9 2 0 6-9 13-9 13z" fill="var(--tomato)"/></g>`;
  return `<svg viewBox="0 0 120 90">
    <svg x="38" y="2" width="44" height="44">${animalSVG('frog')}</svg>
    ${card(34, 58, -14, 7)}${card(60, 55, 0, 8)}${card(86, 58, 14, 9)}
  </svg>`;
}
function artRattle() {
  // three dice mid-tumble
  const die = (x, y, r, fill, pips) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-16" y="-13" width="36" height="36" rx="8" fill="var(--ink)"/><rect x="-18" y="-18" width="36" height="36" rx="8" fill="var(--${fill})" stroke="var(--ink)" stroke-width="3"/>${pips.map(([a, b]) => `<circle cx="${a * 9}" cy="${b * 9}" r="3.6" fill="var(--ink)"/>`).join('')}</g>`;
  return `<svg viewBox="0 0 120 90">
    ${die(30, 56, -14, 'paper', [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]])}${die(88, 60, 12, 'mustard', [[-1, -1], [0, 0], [1, 1]])}${die(60, 27, 20, 'lilac', [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]])}
    <path d="M14 22q5-8 13-9M100 14q8 4 9 12M8 34q0-3 1-5" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}
function artCribbage() {
  // the pegging board with a pair of pegs out in front, and fifteen in two cards
  const card = (x, y, r, n, red) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-15" y="-21" width="30" height="44" rx="4.5" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/><text x="0" y="8" text-anchor="middle" font-family="var(--font-display)" font-weight="800" font-size="23" fill="var(--${red ? 'tomato' : 'ink'})">${n}</text></g>`;
  const holes = [0, 1].map(r => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `<circle cx="${20 + i * 10}" cy="${63 + r * 13}" r="2.1" fill="var(--ink)"/>`).join('')).join('');
  const peg = (x, y, c) => `<circle cx="${x + 1.5}" cy="${y + 2}" r="6.5" fill="var(--ink)"/><circle cx="${x}" cy="${y}" r="6" fill="var(--${c})" stroke="var(--ink)" stroke-width="2.6"/>`;
  return `<svg viewBox="0 0 120 90">
    ${card(38, 28, -12, 7)}${card(80, 28, 12, 8, 1)}
    <rect x="11" y="55" width="102" height="32" rx="9" fill="var(--ink)"/><rect x="8" y="52" width="102" height="32" rx="9" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/>
    <path d="M18 63h84" stroke="var(--mustard)" stroke-width="7" stroke-linecap="round"/><path d="M18 76h84" stroke="var(--lilac)" stroke-width="7" stroke-linecap="round"/>
    ${holes}${peg(40, 63, 'mustard')}${peg(80, 63, 'mustard')}${peg(30, 76, 'lilac')}${peg(60, 76, 'lilac')}
  </svg>`;
}
function artLittleCross() {
  // a small grid with an easy word in it, and a cat looking over the top
  const sq = (x, y, l, ink = 'ink') => `<rect x="${x}" y="${y}" width="24" height="24" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.6"/><text x="${x + 12}" y="${y + 18.5}" text-anchor="middle" font-family="var(--font-display)" font-weight="800" font-size="18" fill="var(--${ink})">${l}</text>`;
  return `<svg viewBox="0 0 120 90">
    <g stroke="var(--ink)" stroke-width="2.6" stroke-linejoin="round"><path d="M40 40V14l11 9h18l11-9v26z" fill="var(--mustard)"/></g>
    <g fill="var(--ink)"><circle cx="52" cy="31" r="2.6"/><circle cx="68" cy="31" r="2.6"/></g>
    <rect x="27" y="41" width="72" height="24" fill="var(--ink)"/><rect x="51" y="41" width="24" height="46" fill="var(--ink)"/>
    ${sq(24, 38, 'C')}${sq(48, 38, 'A', 'tomato')}${sq(72, 38, 'T')}${sq(48, 62, 'T')}
  </svg>`;
}
function artCrossword() {
  // two words crossing, one square still to fill
  const sq = (x, y, l, on) => `<rect x="${x}" y="${y}" width="21" height="21" fill="var(--${on ? 'mustard' : 'paper'})" stroke="var(--ink)" stroke-width="2.6"/>${l ? `<text x="${x + 10.5}" y="${y + 16.5}" text-anchor="middle" font-family="var(--font-display)" font-weight="800" font-size="16" fill="var(--${on ? 'tomato' : 'ink'})">${l}</text>` : ''}`;
  return `<svg viewBox="0 0 120 90">
    <g fill="var(--ink)"><rect x="10.5" y="38" width="105" height="21"/><rect x="52.5" y="17" width="21" height="63"/></g>
    ${sq(7.5, 34.5, 'O')}${sq(28.5, 34.5, 'T')}${sq(70.5, 34.5, 'E')}${sq(91.5, 34.5, 'R')}${sq(49.5, 13.5, 'F')}${sq(49.5, 34.5, '')}${sq(49.5, 34.5, 'T', true)}${sq(49.5, 55.5, 'X')}
  </svg>`;
}
function artSpades() {
  // the ace of trumps with a bear behind it, and the bid
  const spade = 'M12 1.8S2.8 8.6 2.8 13.6c0 2.9 2.2 4.6 4.6 4.6 1.7 0 3-.8 3.8-1.9L10 22h4l-1.2-5.7c.8 1.1 2.1 1.9 3.8 1.9 2.4 0 4.6-1.7 4.6-4.6C21.2 8.6 12 1.8 12 1.8z';
  return `<svg viewBox="0 0 120 90">
    <svg x="8" y="6" width="50" height="50">${animalSVG('bear')}</svg>
    <g transform="rotate(7 72 48)"><rect x="48" y="12" width="48" height="68" rx="6" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/>
      <g transform="translate(53 27) scale(1.6)"><path d="${spade}" fill="var(--sky)" transform="translate(1.6 1.2)"/><path d="${spade}" fill="var(--ink)"/></g></g>
    <circle cx="33" cy="67" r="14" fill="var(--mustard)" stroke="var(--ink)" stroke-width="3"/>
    <text x="33" y="74" font-family="Bricolage" font-weight="800" font-size="19" text-anchor="middle" fill="#1d1b2e">4</text>
  </svg>`;
}
function artHue() {
  // three cards of different inks fanned out, and somebody shouting
  const card = (x, y, r, c, n) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-17" y="-25" width="34" height="50" rx="6" fill="var(--${c})" stroke="var(--ink)" stroke-width="3"/><rect x="-10" y="-13" width="20" height="26" rx="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/><text y="7.5" font-family="Bricolage" font-weight="800" font-size="20" text-anchor="middle" fill="var(--ink)">${n}</text></g>`;
  return `<svg viewBox="0 0 120 90">
    ${card(30, 56, -16, 'teal', 7)}${card(54, 51, -2, 'mustard', 7)}${card(78, 55, 13, 'tomato', 3)}
    <svg x="72" y="2" width="42" height="42">${animalSVG('frog')}</svg>
    <path d="M70 12l-9-4M68 21l-10 1M71 30l-7 4" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}
function artProof() {
  // three sorts of type, one of them ringed by the proofreader's pencil
  const sort = (x, y, r, c, l, ink = 'var(--ink)') => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-15" y="-17" width="30" height="34" rx="5" fill="var(--${c})" stroke="var(--ink)" stroke-width="3"/><text y="8" font-family="Bricolage" font-weight="800" font-size="23" text-anchor="middle" fill="${ink}">${l}</text></g>`;
  return `<svg viewBox="0 0 120 90"><rect x="8" y="14" width="104" height="60" rx="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="3" transform="rotate(-3 60 44)"/>
    ${sort(28, 45, -5, 'teal', 'A', 'var(--paper)')}${sort(60, 44, -2, 'mustard', 'B', '#1d1b2e')}${sort(92, 42, 3, 'paper-3', 'C')}
    <path d="M60 22c-17-2-23 9-22 22s9 24 24 23 21-12 20-24-9-21-26-20" fill="none" stroke="var(--tomato)" stroke-width="3" stroke-linecap="round"/>
    <path d="M80 56l25-28" stroke="var(--tomato)" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}
function artBalloons() {
  // a hedgehog under three balloons, over the water
  const b = (x, y, c) => `<path d="M${x} ${y + 14}L60 56" stroke="var(--ink)" stroke-width="2"/><ellipse cx="${x}" cy="${y}" rx="12" ry="14" fill="var(--${c})" stroke="var(--ink)" stroke-width="3"/><path d="M${x - 5} ${y - 4}q1-4 5-5" fill="none" stroke="var(--paper)" stroke-width="2.5" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 120 90">
    <path d="M4 80q8-7 16 0t16 0 16 0 16 0 16 0 16 0 16 0V90H4z" fill="var(--teal)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>
    ${b(39, 23, 'tomato')}${b(81, 23, 'lilac')}${b(60, 17, 'mustard')}
    <svg x="42" y="42" width="36" height="36">${animalSVG('hedgehog')}</svg>
  </svg>`;
}
function artSpiderette() {
  // a small spider on a thread, with a short run of cards
  const card = (x, y, l) => `<rect x="${x}" y="${y}" width="32" height="44" rx="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/><text x="${x + 6}" y="${y + 14}" font-family="Bricolage" font-weight="800" font-size="13" fill="var(--ink)">${l}</text>`;
  return `<svg viewBox="0 0 120 90">${card(60, 8, 'K')}${card(66, 24, 'Q')}${card(72, 40, 'J')}
    <path d="M32 0v34" stroke="var(--ink)" stroke-width="2.5"/>
    <path d="M20 42q-10-7-13 1M19 48q-12-2-13 7M20 54q-9 3-8 11M44 42q10-7 13 1M45 48q12-2 13 7M44 54q9 3 8 11" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>
    <circle cx="32" cy="48" r="14" fill="var(--tomato)" stroke="var(--ink)" stroke-width="3"/>
    <circle cx="27" cy="46" r="3.6" fill="var(--paper)"/><circle cx="37" cy="46" r="3.6" fill="var(--paper)"/><circle cx="27.5" cy="46.5" r="1.7" fill="#1d1b2e"/><circle cx="36.5" cy="46.5" r="1.7" fill="#1d1b2e"/><path d="M28 54q4 3 8 0" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}
function artMasquerade() {
  // a cat in a red mask and a party hat
  return `<svg viewBox="0 0 120 90"><svg x="25" y="18" width="70" height="70">${animalSVG('cat')}</svg>
    <path d="M35 49q15 6 25 6t25-6q-1 21-15 21-7 0-10-7-3 7-10 7Q36 70 35 49z" fill="var(--tomato)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="50" cy="58" r="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/><circle cx="70" cy="58" r="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/><circle cx="50.5" cy="58" r="2.4" fill="var(--ink)"/><circle cx="70.5" cy="58" r="2.4" fill="var(--ink)"/>
    <path d="M50 35l10-25 10 25q-10 4-20 0z" fill="var(--mustard)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/><circle cx="60" cy="9" r="4.5" fill="var(--teal)" stroke="var(--ink)" stroke-width="2.5"/>
  </svg>`;
}
