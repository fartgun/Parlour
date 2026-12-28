// Achievements: badges earned across every game, kept on this device under
// `pp.ach` ({ id: date unlocked }). Almost all of them are worked out from
// the records in stats.js, so wins from before this existed still count.
// A few depend on the moment of a win (time of day, a long game) and the
// days you won on (`pp.ach.days`). Games need no code of their own: every
// game already calls recordWin(), and stats.js tells us through onWin().
import { h } from './ui.js';
import { sfx, haptic } from './audio.js';
import { store } from './store.js';
import { GAME_META, getRecord, onWin } from './stats.js';
import { giftLine } from './cardbacks.js';

// Names for each game's three badges: first win, win on the top level,
// and 25 wins. A game missing here still gets badges with plain names.
const GAME_NAMES = {
  spider:      ['First web', 'Four suits', 'Spider regular'],
  solitaire:   ['Kings home', 'Three passes', 'Klondike regular'],
  peaks:       ['First summit', 'High altitude', 'Peaks regular'],
  freecell:    ['Cells cleared', 'Three cells', 'FreeCell regular'],
  mahjong:     ['First pair', 'Tall stacks', 'Mahjong regular'],
  smash:       ['Smashed it', 'Tight tray', 'Smash regular'],
  inkbelt:     ['First print', 'Full belt', 'Belt regular'],
  blocks:      ['Lines cleared', 'Heavy press', 'Blockprint regular'],
  jars:        ['Sorted', 'Steady hand', 'Jars regular'],
  inkgram:     ['First picture', 'Big picture', 'Inkgram regular'],
  pyramid:     ['Thirteen', 'One pass', 'Pyramid regular'],
  pipes:       ['Ink flowing', 'Waterworks', 'Pipes regular'],
  words:       ['First find', 'Every which way', 'Wordsearch regular'],
  typetray:    ['First word', 'Seven letters', 'Tray regular'],
  merge:       ['First double', 'Two thousand', 'Doubles regular'],
  kakuro:      ['Adds up', 'Big sums', 'Kakuro regular'],
  ember:       ['First flight', 'Dragon hearted', 'Ember regular'],
  hearts:      ['Light hand', 'Card sharp', 'Hearts regular'],
  flipside:    ['Turned over', 'Outfoxed the owl', 'Flipside regular'],
  dens:        ['First den', 'Deep in the wood', 'Dens regular'],
  thicket:     ['Path cleared', 'Brambles beaten', 'Thicket regular'],
  logjam:      ['Down the river', 'White water', 'Logjam regular'],
  clutch:      ['It’s a dragon', 'Full clutch', 'Clutch regular'],
  larder:      ['Safe for winter', 'Not on my watch', 'Larder regular'],
  rummy:       ['Knock knock', 'Wise to the owl', 'Rummy regular'],
  rattle:      ['Lucky roll', 'Outrolled the owl', 'Rattle regular'],
  cribbage:    ['Round the board', 'Bandit beaten', 'Cribbage regular'],
  crossword:   ['First words', 'Big grid', 'Crossword regular'],
  littlecross: ['Little by little', 'Nine by nine', 'Little regular'],
  checkers:    ['First crown', 'Bear beaten', 'Checkers regular'],
  mancala:     ['Full store', 'Raccoon robbed', 'Mancala regular'],
  whales:      ['Thar she blows', 'Dragon outspotted', 'Whale Watch regular'],
  fourrow:     ['Four!', 'Bear blocked', 'Four in a Row regular'],
  tictactoe:   ['Three in a line', 'Owl out-crossed', 'Tic Tac Toe regular'],
  dots:        ['Boxed in', 'Owl outfenced', 'Dots and Boxes regular'],
  plots:       ['First bed', 'Head gardener', 'Plots regular'],
  trails:      ['Home safe', 'Every which way home', 'Trails regular'],
  longwalk:    ['Out for a stroll', 'The long way round', 'Walk regular'],
  keepers:     ['It adds up', 'Head for figures', 'Keepers regular'],
  chess:       ['Checkmate', 'Wiser than the owl', 'Chess regular'],
  chesspuzzles: ['Mate in one', 'Three moves deep', 'Puzzle regular'],
  backgammon:  ['All home', 'Dragon outrun', 'Backgammon regular'],
  ludo:        ['Home safe', 'Quick lap', 'Ludo regular'],
  dominoes:    ['Domino!', 'Bear outplayed', 'Dominoes regular'],
  tens:        ['Crossed off', 'Eight rows down', 'Strike Ten regular'],
  pileup:      ['First stack', 'Two thousand up', 'Pileup regular'],
  daisy:       ['First bloom', 'Giant daisy', 'Daisy regular'],
  spades:      ['Bid and made', 'Bear necessities', 'Spades regular'],
  hue:         ['Loud and clear', 'Town crier', 'Hue and Cry regular'],
  caps:        ['Good crop', 'Eight tidy patches', 'Caps regular'],
  wriggle:     ['Clear lawn', 'Eight lawns', 'Wriggle regular'],
  roly:        ['Wet paint', 'Eight mazes', 'Roly Poly regular'],
  jumble:      ['Picture perfect', 'Full gallery', 'Jumble regular'],
  peekaboo:    ['Peek', 'Eight good memories', 'Peekaboo regular'],
  chorus:      ['Early bird', 'Eight mornings', 'Dawn Chorus regular'],
  snake:       ['Full belly', 'Through the logs', 'Snake regular'],
  treehouse:   ['Moved in', 'Room at the top', 'Treehouse regular'],
  flutter:     ['First flight home', 'Ace flyer', 'Flutter regular'],
  woodpile:    ['Dry for winter', 'Lumberjack', 'Woodpile regular'],
  sandfall:    ['First wave', 'Five colours deep', 'Sandfall regular'],
  hollow:      ['Down the tree', 'Deepest roots', 'Hollow regular'],
  rollaway:    ['Rolled home', 'Downhill all the way', 'Rollaway regular'],
  totter:      ['Steady paws', 'Sixteen high', 'Totter regular'],
  tangle:      ['Top of the grass', 'Out-tangled them all', 'Tangle regular'],
  fidget:      ['Feeling better', 'The big sheet', 'Fidget regular'],
  pool:        ['Off the break', 'Sharked the owl', 'Pool regular'],
  kickabout:   ['First whistle', 'Beat the raccoon', 'Kickabout regular'],
  pingpong:    ['Match point', 'Cat outplayed', 'Table Tennis regular'],
  darts:       ['On the board', 'Double out', 'Darts regular'],
  archery:     ['Straight arrow', 'Outfoxed the fox', 'Archery regular'],
  proof:       ['Off the press', 'Proof reader', 'First Proof regular'],
  balloons:    ['Up and away', 'High flyer', 'Balloons regular'],
  spiderette:  ['Small web', 'Fine thread', 'Spiderette regular'],
  masquerade:  ['Unmasked', 'Belle of the ball', 'Masquerade regular'],
  sudoku:      ['First grid', 'Expert grid', 'Sudoku regular'],
  minesweeper: ['Still standing', 'Minefield', 'Mines regular'],
};
// Games where a win with nothing to count (no mistakes, no shuffles...) is
// a feat of its own. `fewest` in the records is that count.
const FLAWLESS = {
  sudoku:  ['Clean grid', 'Solve a Sudoku with no mistakes'],
  plots: ['Straight furrows', 'Plant a whole garden in Plots without a hint'],
  trails: ['Knows the way', 'Finish a Trails board without a hint'],
  longwalk: ['No map needed', 'Finish a Long Walk without a hint'],
  keepers: ['In your head', 'Finish Keepers without a hint'],
  tens: ['As dealt', 'Clear a Strike Ten board without using More'],
  dens: ['Good nose', 'Find every fox in a wood without a hint'],
  crossword: ['No help needed', 'Finish a Crossword without a hint or a check'],
  larder: ['Every last acorn', 'Hold a Larder wood without losing an acorn'],
  kakuro:  ['Sharp sums', 'Solve a Kakuro with no mistakes'],
  typetray: ['Own words', 'Clear a Type Tray without a hint'],
  inkgram: ['Steady pen', 'Solve an Inkgram with no mistakes'],
  mahjong: ['No reshuffle', 'Clear a Mahjong board without a shuffle'],
  smash:   ['No take-backs', 'Win Tile Smash without an undo'],
  inkbelt: ['Never parked', 'Finish an Ink Belt picture without parking a pot'],
};
const REGULAR = 25;

// Totals the badges are worked out from.
function snapshot() {
  const games = {};
  let won = 0, bestStreak = 0, fastest = Infinity;
  for (const [id, meta] of Object.entries(GAME_META)) {
    const g = { won: 0, topWon: 0, flawless: false };
    const top = meta.levels[meta.levels.length - 1][0];
    for (const [lv] of meta.levels) {
      const r = getRecord(id, lv);
      g.won += r.won;
      if (lv === top) g.topWon = r.won;
      if (r.won && r.fewest === 0) g.flawless = true;
      bestStreak = Math.max(bestStreak, r.bestStreak);
      if (r.won && r.bestTime != null) fastest = Math.min(fastest, r.bestTime);
    }
    games[id] = g;
    won += g.won;
  }
  const ids = Object.keys(games);
  return {
    games, won, bestStreak, fastest,
    gamesWon: ids.filter(id => games[id].won).length,
    gamesTop: ids.filter(id => games[id].topWon).length,
    gameCount: ids.length,
    days: store.get('ach.days', []).length,
    feats: feats(),
  };
}

// Moments a game reports itself, for badges records can't show: the most
// bonus words in one tray, the biggest tile made, and so on. Kept under
// `pp.ach.feats` as { key: number }; 'max' keeps the best, 'add' counts up.
const feats = () => store.get('ach.feats', {});
export function noteFeat(key, value, how = 'max') {
  const f = feats(), old = f[key] || 0;
  const next = how === 'add' ? old + value : Math.max(old, value);
  if (next === old) return;
  f[key] = next;
  store.set('ach.feats', f);
  line(evaluate(), 500);
}
// best time on one level of a game, from its records (Infinity if none)
const bestTime = (game, level) => getRecord(game, level).bestTime ?? Infinity;

// Badges for one game beyond the usual three, shown in that game's group.
const SPECIALS = [
  { group: 'typetray', id: 'typetray-hoard', mark: '+5', name: 'Word hoard', desc: 'Find 5 bonus words in one Type Tray', goal: 5, value: s => s.feats['typetray.bonus'] || 0 },
  { group: 'typetray', id: 'typetray-lexicon', mark: '+50', name: 'Lexicon', desc: 'Find 50 bonus words in all', goal: 50, value: s => s.feats['typetray.bonusTotal'] || 0 },
  { group: 'typetray', id: 'typetray-quick', mark: '<2m', name: 'Quick study', desc: 'Clear a Hard Type Tray in under two minutes', test: () => bestTime('typetray', 'hard') < 120 },
  { group: 'merge', id: 'merge-4096', mark: '4096', name: 'Off the chart', desc: 'Make a 4096 tile in Doubles', test: s => (s.feats['merge.tile'] || 0) >= 12 },
  { group: 'merge', id: 'merge-score', mark: '20k', name: 'High scorer', desc: 'Score 20,000 in one game of Doubles', goal: 20000, value: s => s.feats['merge.score'] || 0 },
  { group: 'merge', id: 'merge-clean', mark: '0', name: 'No regrets', desc: 'Reach the target in Doubles without an undo', test: s => !!s.feats['merge.clean'] },
  { group: 'kakuro', id: 'kakuro-quick', mark: '<5m', name: 'Mental arithmetic', desc: 'Solve a Medium Kakuro in under five minutes', test: () => bestTime('kakuro', 'medium') < 300 },
  { group: 'kakuro', id: 'kakuro-unaided', mark: 'HRD', name: 'Unaided', desc: 'Solve a Hard Kakuro without a hint', test: s => !!s.feats['kakuro.unaided'] },
  { group: 'hearts', id: 'hearts-moon', mark: '26', name: 'Moonshot', desc: 'Take all 26 points in one hand of Hearts', goal: 1, value: s => s.feats['hearts.moon'] || 0 },
  { group: 'hearts', id: 'hearts-clean', mark: '0', name: 'Butter wouldn’t melt', desc: 'Finish 10 hands of Hearts without a point', goal: 10, value: s => s.feats['hearts.clean'] || 0 },
  { group: 'ember', id: 'ember-few', mark: '<20', name: 'Sharpshooter', desc: 'Free everyone on Hard in under 20 shots', test: () => (getRecord('ember', 'hard').fewest ?? 99) < 20 },
  { group: 'flipside', id: 'flipside-landslide', mark: '+30', name: 'Landslide', desc: 'Win Flipside by 30 discs or more', goal: 30, value: s => s.feats['flipside.margin'] || 0 },
  { group: 'dens', id: 'dens-unaided', mark: 'HRD', name: 'Tracker', desc: 'Solve a Hard Dens without a hint', test: s => !!s.feats['dens.unaided'] },
  { group: 'plots', id: 'plots-unaided', mark: 'HRD', name: 'Prize marrow', desc: 'Plant a Hard garden without a hint', test: s => !!s.feats['plots.unaided'] },
  { group: 'trails', id: 'trails-unaided', mark: 'HRD', name: 'Pathfinder', desc: 'Finish a Hard Trails board without a hint', test: s => !!s.feats['trails.unaided'] },
  { group: 'longwalk', id: 'longwalk-unaided', mark: 'HRD', name: 'Rambler', desc: 'Finish a Hard Long Walk without a hint', test: s => !!s.feats['longwalk.unaided'] },
  { group: 'keepers', id: 'keepers-unaided', mark: 'HRD', name: 'Bookkeeper', desc: 'Finish a Hard Keepers without a hint', test: s => !!s.feats['keepers.unaided'] },
  { group: 'pileup', id: 'pileup-chain', mark: 'x5', name: 'Domino effect', desc: 'Set off five joins with one block in Pileup', goal: 5, value: s => s.feats['pileup.chain'] || 0 },
  { group: 'daisy', id: 'daisy-long', mark: 'x10', name: 'Garland', desc: 'Draw a chain of ten in Daisy Chain', goal: 10, value: s => s.feats['daisy.long'] || 0 },
  { group: 'caps', id: 'caps-unaided', mark: 'H', name: 'Forager', desc: 'Sort a Hard patch in Caps without a hint', goal: 1, value: s => s.feats['caps.unaided'] || 0 },
  { group: 'wriggle', id: 'wriggle-clean', mark: '0', name: 'After you', desc: 'Clear a Hard lawn in Wriggle without a single bump', goal: 1, value: s => s.feats['wriggle.clean'] || 0 },
  { group: 'roly', id: 'roly-best', mark: 'x5', name: 'Short and sweet', desc: 'Paint five Roly Poly mazes in the shortest way known', goal: 5, value: s => s.feats['roly.best'] || 0 },
  { group: 'jumble', id: 'jumble-unaided', mark: '24', name: 'Restorer', desc: 'Put a Hard picture back together in Jumble without a hint', goal: 1, value: s => s.feats['jumble.unaided'] || 0 },
  { group: 'peekaboo', id: 'peekaboo-row', mark: 'x5', name: 'Elephant', desc: 'Find five pairs in a row in Peekaboo', goal: 5, value: s => s.feats['peekaboo.row'] || 0 },
  { group: 'chorus', id: 'chorus-perfect', mark: 'x5', name: 'Perfect pitch', desc: 'Finish five songs in Dawn Chorus with no slips and no hints', goal: 5, value: s => s.feats['chorus.perfect'] || 0 },
  { group: 'thicket', id: 'thicket-chain', mark: 'x6', name: 'Stampede', desc: 'Set off a chain of six from one swap in Thicket', goal: 6, value: s => s.feats['thicket.chain'] || 0 },
  { group: 'clutch', id: 'clutch-chain', mark: 'x5', name: 'Chain reaction', desc: 'Set off five joins with one egg in Clutch', goal: 5, value: s => s.feats['clutch.chain'] || 0 },
  { group: 'larder', id: 'larder-chain', mark: 'x25', name: 'Bug stampede', desc: 'Beat 25 bugs in a row in Larder, each within a second of the last', goal: 25, value: s => s.feats['larder.chain'] || 0 },
  { group: 'larder', id: 'larder-grown', mark: '4x', name: 'All grown up', desc: 'Have 4 fully grown animals in one Larder wood', goal: 4, value: s => s.feats['larder.grown'] || 0 },
  { group: 'larder', id: 'larder-woods', mark: '6/6', name: 'Keeper of the woods', desc: 'Hold all six Larder woods, on any level', goal: 6, value: () => { const at = { easy: 12, medium: 16, hard: 20 }; return new Set(Object.entries(store.get('larder.held', {})).filter(([k, n]) => n >= at[k.split('.')[1]]).map(([k]) => k.split('.')[0])).size; } },
  { group: 'larder', id: 'larder-long', mark: '30', name: 'Long winter', desc: 'Hold on to wave 30 in Larder', goal: 30, value: s => s.feats['larder.wave'] || 0 },
  { group: 'rummy', id: 'rummy-gin', mark: 'GIN', name: 'Nothing left over', desc: 'Go gin 5 times in Rummy', goal: 5, value: s => s.feats['rummy.gin'] || 0 },
  { group: 'rummy', id: 'rummy-undercut', mark: '+10', name: 'Undercut', desc: 'Undercut an animal that knocks in Rummy', test: s => !!s.feats['rummy.undercut'] },
  { group: 'rattle', id: 'rattle-five', mark: '5x', name: 'Five of them!', desc: 'Roll five alike in Rattle', test: s => !!s.feats['rattle.five'] },
  { group: 'rattle', id: 'rattle-250', mark: '250', name: 'High roller', desc: 'Score 250 in one game of Rattle', goal: 250, value: s => s.feats['rattle.best'] || 0 },
  { group: 'cribbage', id: 'cribbage-dozen', mark: '12', name: 'A good dozen', desc: 'Count 12 or more in one hand of Cribbage', goal: 12, value: s => s.feats['cribbage.hand'] || 0 },
  { group: 'cribbage', id: 'cribbage-mile', mark: '+31', name: 'By a mile', desc: 'Win a Medium or Hard Cribbage by more than 30', test: s => !!s.feats['cribbage.mile'] },
  { group: 'crossword', id: 'crossword-unaided', mark: 'HRD', name: 'Wordsmith', desc: 'Finish a Hard Crossword without a hint or a check', test: () => getRecord('crossword', 'hard').fewest === 0 },
  { group: 'crossword', id: 'crossword-quick', mark: '<2m', name: 'Tea break', desc: 'Finish an Easy Crossword in under two minutes', test: () => bestTime('crossword', 'easy') < 120 },
  { group: 'logjam', id: 'logjam-par', mark: 'x5', name: 'No wasted slides', desc: 'Clear 5 Logjam rivers in the fewest slides, without a hint', goal: 5, value: s => s.feats['logjam.par'] || 0 },
  { group: 'checkers', id: 'checkers-many', mark: '8', name: 'Hardly a scratch', desc: 'Win Checkers with 8 pieces left', goal: 8, value: s => s.feats['checkers.left'] || 0 },
  { group: 'mancala', id: 'mancala-hoard', mark: '35', name: 'Hoarder', desc: 'Finish a game of Mancala with 35 acorns in your store', goal: 35, value: s => s.feats['mancala.store'] || 0 },
  { group: 'whales', id: 'whales-hidden', mark: '3', name: 'Good hiding', desc: 'Win Whale Watch with 3 of your animals never seen', goal: 3, value: s => s.feats['whales.hidden'] || 0 },
  { group: 'dots', id: 'dots-landslide', mark: '+10', name: 'Landowner', desc: 'Win Dots and Boxes by 10 boxes or more', goal: 10, value: s => s.feats['dots.margin'] || 0 },
  { group: 'chess', id: 'chess-quick', mark: '<20', name: 'Swift justice', desc: 'Win a game of Chess in 20 moves or fewer', test: s => (s.feats['chess.quick'] || 0) >= 80 },
  { group: 'chesspuzzles', id: 'chesspuzzles-clean', mark: 'HRD', name: 'Saw it coming', desc: 'Solve a Hard Chess Puzzle first try, without a hint', test: s => !!s.feats['chesspuzzles.clean'] },
  { group: 'chesspuzzles', id: 'chesspuzzles-hundred', mark: '100', name: 'Problem solver', desc: 'Solve 100 Chess Puzzles', goal: 100, value: s => s.feats['chesspuzzles.solved'] || 0 },
  { group: 'backgammon', id: 'backgammon-gammon', mark: 'x2', name: 'Not one home', desc: 'Win a gammon in Backgammon', test: s => !!s.feats['backgammon.gammon'] },
  { group: 'ludo', id: 'ludo-clean', mark: '4-0', name: 'Clean sweep', desc: 'Win at Ludo before the animal gets one home', test: s => !!s.feats['ludo.clean'] },
  { group: 'dominoes', id: 'dominoes-shutout', mark: '0', name: 'Not a spot', desc: 'Win a game of Dominoes without the animal scoring', test: s => !!s.feats['dominoes.shutout'] },
  { group: 'spades', id: 'spades-nil', mark: 'NIL', name: 'Nothing doing', desc: 'Bid nil and make it 3 times in Spades', goal: 3, value: s => s.feats['spades.nil'] || 0 },
  { group: 'spades', id: 'spades-exact', mark: '=', name: 'On the nose', desc: 'Make your bid exactly, with no bags, 10 times in Spades', goal: 10, value: s => s.feats['spades.exact'] || 0 },
  { group: 'hue', id: 'hue-caught', mark: 'AHA', name: 'Sharp ears', desc: 'Catch 5 animals keeping quiet in Hue and Cry', goal: 5, value: s => s.feats['hue.caught'] || 0 },
  { group: 'hue', id: 'hue-haul', mark: '100', name: 'Full hands', desc: 'Score 100 or more from one round of Hue and Cry', goal: 100, value: s => s.feats['hue.haul'] || 0 },
  { group: 'snake', id: 'snake-acorns', mark: '25', name: 'Acorn snake', desc: 'Eat 25 acorns in Snake', goal: 25, value: s => s.feats['snake.acorns'] || 0 },
  { group: 'treehouse', id: 'treehouse-run', mark: 'x8', name: 'Spirit level', desc: 'Land 8 rooms dead on in a row in Treehouse', goal: 8, value: s => s.feats['treehouse.run'] || 0 },
  { group: 'flutter', id: 'flutter-clean', mark: 'x10', name: 'Needle’s eye', desc: 'Fly 10 hoops clean in a row in Flutter', goal: 10, value: s => s.feats['flutter.clean'] || 0 },
  { group: 'woodpile', id: 'woodpile-rows', mark: 'x4', name: 'Clean sweep', desc: 'Clear four rows at once in Woodpile', goal: 4, value: s => s.feats['woodpile.rows'] || 0 },
  { group: 'sandfall', id: 'sandfall-chain', mark: 'x3', name: 'Undertow', desc: 'Wash away three colours with one block in Sandfall', goal: 3, value: s => s.feats['sandfall.chain'] || 0 },
  { group: 'hollow', id: 'hollow-fall', mark: 'x7', name: 'Free fall', desc: 'Fall past 7 shelves in one go in Hollow', goal: 7, value: s => s.feats['hollow.fall'] || 0 },
  { group: 'rollaway', id: 'rollaway-berries', mark: '30', name: 'Snack stop', desc: 'Pick up 30 berries in one Rollaway run', goal: 30, value: s => s.feats['rollaway.berries'] || 0 },
  { group: 'tangle', id: 'tangle-caught', mark: 'x5', name: 'Tripwire', desc: 'Have 5 snakes run into you in one game of Tangle', goal: 5, value: s => s.feats['tangle.caught'] || 0 },
  { group: 'fidget', id: 'fidget-pops', mark: '500', name: 'Pop, pop, pop', desc: 'Pop 500 bubbles in finished sheets in Fidget', goal: 500, value: s => s.feats['fidget.pops'] || 0 },
  { group: 'pingpong', id: 'pingpong-rally', mark: '40', name: 'Tick tock', desc: 'Keep a rally going for 40 hits in Table Tennis', goal: 40, value: s => s.feats['pingpong.rally'] || 0 },
  { group: 'darts', id: 'darts-turn', mark: '100', name: 'Ton up', desc: 'Score 100 or more with three darts in Darts', goal: 100, value: s => s.feats['darts.turn'] || 0 },
  { group: 'archery', id: 'archery-tens', mark: '4', name: 'Dead centre', desc: 'Shoot four tens in one match of Archery', goal: 4, value: s => s.feats['archery.tens'] || 0 },
  { group: 'proof', id: 'proof-three', mark: '3', name: 'Eagle eye', desc: 'Find the word in 3 tries or fewer, 5 times in First Proof', goal: 5, value: s => s.feats['proof.three'] || 0 },
  { group: 'proof', id: 'proof-clean', mark: 'OK', name: 'Passed for print', desc: 'Win First Proof on Hard with no hints', goal: 1, value: s => s.feats['proof.clean'] || 0 },
  { group: 'balloons', id: 'balloons-none', mark: '0', name: 'Not one pop', desc: 'Finish a flight in Balloons without popping any', goal: 1, value: s => s.feats['balloons.none'] || 0 },
  { group: 'balloons', id: 'balloons-last', mark: '1', name: 'By a string', desc: 'Finish a flight in Balloons with one balloon left', goal: 1, value: s => s.feats['balloons.last'] || 0 },
  { group: 'masquerade', id: 'masquerade-quick', mark: '4', name: 'Sharp questions', desc: 'Find their guest in 4 turns or fewer, 3 times in Masquerade', goal: 3, value: s => s.feats['masquerade.quick'] || 0 },
  { group: 'words', id: 'words-quick', mark: '<3m', name: 'Sharp eyes', desc: 'Clear a Hard Wordsearch in under three minutes', test: () => bestTime('words', 'hard') < 180 },
  { group: 'pipes', id: 'pipes-quick', mark: '<2m', name: 'Plumber', desc: 'Connect a Hard Ink Pipes board in under two minutes', test: () => bestTime('pipes', 'hard') < 120 },
  { group: 'pyramid', id: 'pyramid-quick', mark: '<2m', name: 'Steep climb', desc: 'Clear a Pyramid in under two minutes', test: () => ['easy', 'medium', 'hard'].some(l => bestTime('pyramid', l) < 120) },
];

// Every badge. `group` is 'all' or a game id. `goal` + `value` give a
// progress count; `test` is for yes/no badges. `ev` is the win that just
// happened, if any: { game, level, time, at }.
export function definitions() {
  const list = [];
  const add = (a) => list.push({ group: 'all', ...a });
  add({ id: 'first-win', mark: '1st', name: 'Ink on paper', desc: 'Win any game', goal: 1, value: s => s.won });
  for (const [n, name] of [[10, 'Warming up'], [50, 'Regular'], [100, 'Centurion'], [250, 'Devoted'], [500, 'Parlour legend']])
    add({ id: 'wins-' + n, mark: String(n), name, desc: `Win ${n} games in all`, goal: n, value: s => s.won });
  for (const [n, name] of [[3, 'Hat trick'], [5, 'On a roll'], [10, 'Unstoppable'], [20, 'Twenty straight']])
    add({ id: 'streak-' + n, mark: 'x' + n, name, desc: `Win ${n} in a row at one game and level`, goal: n, value: s => s.bestStreak });
  add({ id: 'sampler', mark: '4', name: 'Sampler', desc: 'Win four different games', goal: 4, value: s => s.gamesWon });
  add({ id: 'full-house', mark: 'ALL', name: 'Full house', desc: 'Win every game at least once', goal: s => s.gameCount, value: s => s.gamesWon });
  add({ id: 'hard-copy', mark: 'TOP', name: 'Hard copy', desc: 'Win every game on its hardest level', goal: s => s.gameCount, value: s => s.gamesTop });
  add({ id: 'quick-draw', mark: '<1m', name: 'Quick draw', desc: 'Win any game in under a minute', test: s => s.fastest < 60 });
  add({ id: 'long-sitting', mark: '30m', name: 'Long sitting', desc: 'Win a game that took half an hour or more', test: (s, ev) => ev && ev.time >= 1800 });
  add({ id: 'night-owl', mark: '2am', name: 'Night owl', desc: 'Win a game between midnight and 5 AM', test: (s, ev) => ev && ev.at.getHours() < 5 });
  add({ id: 'early-bird', mark: '6am', name: 'Early bird', desc: 'Win a game between 5 and 7 AM', test: (s, ev) => ev && ev.at.getHours() >= 5 && ev.at.getHours() < 7 });
  add({ id: 'days-7', mark: '7d', name: 'Regular visitor', desc: 'Win on seven different days', goal: 7, value: s => s.days });
  add({ id: 'days-30', mark: '30d', name: 'Part of the furniture', desc: 'Win on thirty different days', goal: 30, value: s => s.days });
  add({ id: 'quests-first', mark: '1', name: 'On the trail', desc: 'Finish a weekly quest', goal: 1, value: s => s.feats['quests.done'] || 0 });
  add({ id: 'quests-25', mark: '25', name: 'Well-worn path', desc: 'Finish 25 weekly quests', goal: 25, value: s => s.feats['quests.done'] || 0 });
  add({ id: 'quests-dragon', mark: '4', name: 'A dragon for all seasons', desc: 'Bring home all four season dragons', goal: 4, value: s => s.feats['quests.dragons'] || 0 });
  add({ id: 'christmas-day', mark: '25', name: 'Christmas cracker', desc: 'Finish the Christmas Day daily on the day', test: s => !!s.feats.christmas });
  add({ id: 'new-years-eve', mark: '31', name: 'Seen it out', desc: 'Finish the New Year’s Eve daily on the day', test: s => !!s.feats.newyearseve });
  add({ id: 'new-years-day', mark: '01', name: 'First footer', desc: 'Finish the New Year’s Day daily on the day', test: s => !!s.feats.newyearsday });

  for (const [id, meta] of Object.entries(GAME_META)) {
    const [first, top, regular] = GAME_NAMES[id] || [`First ${meta.name}`, `${meta.name} on top`, `${meta.name} regular`];
    const topLabel = meta.levels[meta.levels.length - 1][1];
    list.push({ group: id, id: id + '-first', mark: '1st', name: first, desc: `Win a game of ${meta.name}`, goal: 1, value: s => s.games[id].won });
    list.push({ group: id, id: id + '-top', mark: 'TOP', name: top, desc: `Win ${meta.name} on ${topLabel}`, goal: 1, value: s => s.games[id].topWon });
    list.push({ group: id, id: id + '-regular', mark: String(REGULAR), name: regular, desc: `Win ${REGULAR} games of ${meta.name}`, goal: REGULAR, value: s => s.games[id].won });
    if (FLAWLESS[id]) list.push({ group: id, id: id + '-flawless', mark: '0', name: FLAWLESS[id][0], desc: FLAWLESS[id][1], test: s => s.games[id].flawless });
    list.push(...SPECIALS.filter(a => a.group === id));
  }
  return list;
}

const goalOf = (a, s) => typeof a.goal === 'function' ? a.goal(s) : a.goal;
const met = (a, s, ev) => a.test ? !!a.test(s, ev) : a.value(s) >= goalOf(a, s);

// What the screen shows for each badge.
export function progress() {
  const s = snapshot(), got = unlocked();
  return definitions().map(a => ({
    ...a, at: got[a.id] || null,
    goal: a.test ? null : goalOf(a, s),
    value: a.test ? null : Math.min(a.value(s), goalOf(a, s)),
  }));
}

export const unlocked = () => store.get('ach', {});

// Unlock whatever is now earned. Returns the badges that are new.
export function evaluate(ev = null) {
  const got = unlocked(), s = snapshot(), fresh = [];
  for (const a of definitions()) {
    if (got[a.id] || !met(a, s, ev)) continue;
    got[a.id] = new Date().toISOString();
    fresh.push(a);
  }
  if (fresh.length) store.set('ach', got);
  return fresh;
}

// First run: quietly unlock what past wins have already earned, so nobody
// gets a pile of slips at once.
if (store.get('ach') == null) { store.set('ach', {}); evaluate(); }

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

onWin(({ game, level, time }) => {
  const at = new Date();
  const days = store.get('ach.days', []);
  if (!days.includes(dayKey(at))) store.set('ach.days', [...days, dayKey(at)]);
  const fresh = evaluate({ game, level, time, at });
  line(fresh, 700);
});

// ---- The rosette badge ------------------------------------------------------
const INKS = ['var(--tomato)', 'var(--teal)', 'var(--mustard)', 'var(--lilac)'];
export function inkFor(a, gameInk) { return gameInk || INKS[[...a.id].reduce((n, c) => n + c.charCodeAt(0), 0) % INKS.length]; }

// A scalloped seal with two ribbon tails, and the badge's mark printed on it
// twice, the second copy nudged off-register.
export function seal(a, ink, locked = false) {
  const pts = [];
  for (let i = 0; i < 32; i++) {
    const r = i % 2 ? 19 : 22, t = (i / 32) * Math.PI * 2;
    pts.push(`${(24 + r * Math.sin(t)).toFixed(2)},${(22 - r * Math.cos(t)).toFixed(2)}`);
  }
  const fill = locked ? 'var(--paper-2)' : ink;
  const small = a.mark.length > 2;
  const fs = small ? 10.5 : 14;
  return `<svg class="seal${locked ? ' is-locked' : ''}" viewBox="0 0 48 56" aria-hidden="true">
    <path d="M14 34 9 54l7-4 5 5 4-18M34 34l5 20-7-4-5 5-4-18" fill="${fill}" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/>
    <polygon points="${pts.join(' ')}" fill="${fill}" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"${locked ? ' stroke-dasharray="3 3"' : ''}/>
    <circle cx="24" cy="22" r="13" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
    ${locked ? '' : `<text x="25.2" y="${22 + fs * .36 + .8}" text-anchor="middle" font-family="InkMono, monospace" font-weight="700" font-size="${fs}" fill="var(--tomato)">${a.mark}</text>`}
    <text x="24" y="${22 + fs * .36}" text-anchor="middle" font-family="InkMono, monospace" font-weight="700" font-size="${fs}" fill="var(--ink)" opacity="${locked ? .35 : 1}">${a.mark}</text>
  </svg>`;
}

// ---- Unlock slip: slaps down from the top, one badge at a time -------------
const queue = [];
let showing = false;
function line(slips, wait) {
  queue.push(...slips);
  if (!queue.length || showing) return;
  showing = true;
  setTimeout(showNext, wait);
}
// Something other than a badge on the same slip, waiting its turn behind any
// that are showing: { html, label, name, desc }.
export const announce = (slip) => line([slip], 700);
function showNext() {
  const a = queue.shift();
  if (!a) { showing = false; return; }
  const slip = h('div', { class: 'ach-slip panel', role: 'status' },
    h('span', { class: 'ach-slip-seal', html: a.html || seal(a, inkFor(a, gameInk(a))) }),
    h('span', { class: 'ach-slip-text' },
      h('b', { class: 'mono' }, a.label || 'Achievement'),
      h('strong', {}, a.name),
      h('span', {}, a.desc),
      a.id && giftLine(a.id) ? h('em', { class: 'ach-slip-gift mono' }, giftLine(a.id).replace('Unlocks', 'Unlocked')) : null));
  document.body.append(slip);
  sfx.score(4); setTimeout(() => sfx.score(8), 110);
  haptic(18);
  setTimeout(() => {
    slip.classList.add('out');
    setTimeout(() => { slip.remove(); showNext(); }, 220);
  }, 2600);
}

// tile inks, filled in by app.js so slips match the hub tiles
const gameInks = {};
export function setGameInks(map) { Object.assign(gameInks, map); }
const gameInk = (a) => a.group !== 'all' ? gameInks[a.group] : null;
