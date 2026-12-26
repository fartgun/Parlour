// Each game's own options sheet, opened from the sliders button in its top
// bar. Global things (theme, sound, vibration) stay on the Settings screen;
// anything that only matters to one game lives here, next to the game.
//
// To give a game a switch: add a default for its key in core/settings.js
// DEFAULTS, list it under the game's `toggles` below, and read it in the game
// with setting(key). Every game also gets a short "How to play" and a link
// to its records.
import { h } from './ui.js';
import { icon } from './icons.js';
import { sfx } from './audio.js';
import { setting, setSetting } from './settings.js';
import { hasBoardKeys } from './a11y.js';

// A mounted game can add its own section to the sheet (Spider lists its
// replays): sheetExtras[id] = (close) => elements. The game removes it when
// it unmounts.
export const sheetExtras = {};
// A mounted game with a picture guide (core/intro.js) puts the function that
// opens it here.
export const GUIDE = {};

export const GAME_OPTIONS = {
  spider: {
    toggles: [
      { key: 'spiderWinnable', title: 'Winnable deals', note: 'Every new deal is one that has been won before, on all four levels. Off deals any shuffle. Starts with your next deal.' },
      { key: 'spiderStrictDeal', title: 'Fill columns to deal', note: 'The classic rule: no dealing from the stock while a column is empty. Off lets you deal any time.' },
    ],
    rules: 'Build each column down by rank. Runs of one suit move together. Complete a run from King to Ace and it leaves the table; clear all eight to win. Tap the stock to deal a card onto every column. Easy deals one suit, Medium two, Tricky three and Hard all four. Rescue checks if your table can still be won. If it can’t find a way, it looks back through your moves for the last point where you could. Every win is kept as a replay you can watch from this sheet.',
  },
  solitaire: {
    rules: 'Build the four foundations up from Ace to King, one suit each. On the table, build down in alternating colours; only a King can fill an empty column. Easy turns one card at a time from the stock, and every Easy deal can be won. Medium turns three. Hard turns three and lets you go through the stock only three times.',
  },
  peaks: {
    rules: 'Play a card one rank above or below the pile to clear it. Every card played without turning the stock keeps the run going. Clear all three peaks to win. Medium lets King and Ace wrap round; Hard does not.',
  },
  pyramid: {
    rules: 'Take away two free cards whose ranks add up to 13: Queen and Ace, Jack and 2, 10 and 3, and so on. Kings go on their own. A card is free once nothing overlaps it. The top card of the pile counts too, so turn the stock when you run out of pairs. Clear the pyramid to win. Easy lets you go through the stock three times, Medium twice and Hard once.',
  },
  freecell: {
    rules: 'Every card is face up. Build the foundations up from Ace by suit. On the table, build down in alternating colours. The free cells each hold one card while you dig.',
  },
  mahjong: {
    rules: 'Match two of a kind to clear them. A tile is free when nothing sits on it and its left or right side is open. Clear the board to win; shuffle if you get stuck.',
  },
  smash: {
    rules: 'Tap any free tile to send it up to the tray. Two of a kind in the tray smash together. Fill the tray with tiles that don’t match and the round is lost. A combo only breaks on a tap that can’t go anywhere.',
  },
  inkbelt: {
    toggles: [
      { key: 'inkMarks', title: 'Shapes on colours', note: 'Prints a different shape on each ink, for when the colours are hard to tell apart.' },
    ],
    rules: 'Tap an ink pot to send it once round the belt. At each stop it stamps out the first square it sees if that square is its colour. Pots with ink left park in the tray; if the tray is full, the game ends. Clear the picture to win. Further on you meet acorns, which drop when a square beside them is stamped out; squares with a folded corner, which have another colour underneath; and wrapped pots, which show their colour when they reach the front. Every tenth of these is a dragon’s egg.',
  },
  blocks: {
    rules: 'Drag blocks onto the board. Fill a whole row or column to clear it; clears in a row build a combo. Reach the target to win, then keep going for a best score until nothing fits.',
  },
  jars: {
    toggles: [
      { key: 'inkMarks', title: 'Shapes on colours', note: 'Prints a different shape on each ink, for when the colours are hard to tell apart.' },
    ],
    rules: 'Tap a jar, then another, to pour. Ink only pours onto the same colour or into an empty jar. Finish with every jar holding one colour. Every level can be solved. Further on you meet hidden layers, which show their colour once they reach the top; labelled jars, which take only the colour on the label; little flasks, which hold two layers and must end up empty; and corked jars, which open once you have finished as many jars as the cork says. Each of these levels prints a strip of a picture, and ten finish it.',
  },
  inkgram: {
    rules: 'The numbers say how many filled squares run together in each row and column, in order, with gaps between runs. Fill the grid to match and a picture appears.',
  },
  pipes: {
    rules: 'Tap a piece to turn it a quarter clockwise. Ink runs from the red pot through every pipe that joins up. Turn the pieces until the ink reaches every piece and fills every well, with no pipe left open. Easy is 5 by 5, Medium 7 by 7 and Hard 9 by 9.',
  },
  words: {
    rules: 'Every word in the list is hidden in the grid in a straight line. Drag across a word to ring it, or tap its first letter and then its last. Easy hides words across and down. Medium adds diagonals. Hard hides them every way, backwards too.',
  },
  typetray: {
    rules: 'Drag across the letter blocks to spell a word and let go to set it, or tap the blocks one by one and then the tick in the middle. Each block is used once per word. Find every word on the board to win; other real words count as bonus words. Easy is 5 letters, Medium 6, Hard 7 with words of 4 letters or more. A hint prints the next letter of a word.',
  },
  merge: {
    rules: 'Swipe (or use the arrow keys) to slide every tile as far as it goes. Two equal tiles that meet merge into their double. A new 2 or 4 lands after every slide. Make the target tile to win, then keep going for a best score until the board locks up. Easy is 5 by 5 to 512, Medium 4 by 4 to 1024 and Hard 4 by 4 to 2048, with fewer undos.',
  },
  kakuro: {
    rules: 'Fill each white square with a digit from 1 to 9. The number in a clue square is the sum of the run of white squares to its right (top number) or below it (bottom number). A run never uses the same digit twice. Every puzzle has one answer. On Easy, digits that can’t fit the selected square are dimmed.',
  },
  ember: {
    rules: 'Drag to aim and let go to puff the orb. Three or more of a colour joined together pop, and anything they were holding up falls. A trapped animal floats free when an orb beside its bubble pops, or when it falls. Free every animal to win. Tap the waiting orb to swap. The dots by the dragon count the puffs you can waste before the ceiling comes down a row. On Easy any pop fills them up again; on Medium and Hard a pop wins back one. If the orbs cross the dashed line, the round is lost.',
  },
  hearts: {
    toggles: [
      { key: 'heartsQuick', title: 'Quicker animals', note: 'They play their cards and sweep up tricks in half the time.' },
    ],
    rules: 'You play against a fox, an owl and a bear. Before most hands, pass three cards on. Then everyone plays one card in turn; follow the suit that was led if you can, and the highest card of that suit takes all four. Each heart you take is a point and the queen of spades is 13. Hearts can’t lead until one has been thrown away. Take all 26 points and everyone else gets them instead. When someone reaches the limit, the lowest score wins. On Easy the animals play on a whim, on Medium they slip up now and then, and on Hard they rarely do and Owl thinks each card through. They only know what they have seen, like you. Once every point is taken the rest of the hand is skipped.',
  },
  flipside: {
    toggles: [
      { key: 'flipsidePlain', title: 'No stones', note: 'Play on a plain board. Starts with your next board.' },
      { key: 'flipsideSharp', title: 'Wide-awake Owl', note: 'On Hard, Owl looks further ahead and never slips. Very tough.' },
    ],
    rules: 'You play the suns and go first. Put a disc down so that a straight line of moons is trapped between it and another of your suns: across, down or diagonally. Every trapped moon turns over to your side. If you can’t trap any, your turn is skipped. The board is over when neither side can move, and the most discs wins; a tie is yours. Stones belong to nobody and break a line. A disc in a corner can never be turned back. You play Frog on Easy, Fox on Medium and Owl on Hard.',
  },
  dens: {
    toggles: [
      { key: 'densMarks', title: 'Cross out for me', note: 'When you find a fox, faint crosses show the squares it rules out.' },
    ],
    rules: 'A fox sleeps in every row, every column and every coloured patch, and never next to another fox, not even at a corner. Tap a square once to cross it out, again for a fox, and once more to clear it. Drag to cross out several at once. Every wood has one answer, and you never have to guess. A hint crosses out what it can, finds a fox and says why it’s there. Easy is 6 by 6, Medium 8 by 8 and Hard 10 by 10.',
  },
  thicket: {
    rules: 'Swipe an animal, or tap two neighbours, to swap them. Three or more of a kind in a line scamper off, clearing a layer of leaves from the squares they stood on. Clear every leaf before you run out of swaps; dark squares need clearing twice. Four in a line leave an animal that clears its whole row or column. A corner or a T leaves one that clears the squares around it. Five in a line leave a pinwheel: swap it with an animal to clear every one of that kind. Swapping two specials sets both off. On Easy, a good swap stirs if you stop to think for a while.',
  },
  logjam: {
    rules: 'Logs have jammed the river. Each one slides only along its own length: across, or up and down. Clear a way for the raft and slide it out through the gap on the right. Sliding one log any distance counts as one slide, and so does nudging the same log again. Best shows the fewest slides the river can be cleared in, so see how close you can get. On Hard there is a rock that never moves.',
  },
  clutch: {
    rules: 'Drag to aim and let go to drop an egg into the nest. Two matching eggs that touch become one bigger egg. The row at the top shows what each one grows into; the last is a baby dragon, and hatching it wins. If an egg is left sitting over the dashed rim, the nest is lost. Shake hops every egg about, which can free one that is stuck, and you only get a few. Harder levels need a bigger egg.',
  },
  larder: {
    toggles: [
      { key: 'larderAuto', title: 'Waves keep coming', note: 'The next wave starts by itself a few seconds after the last one is beaten, unless you’re busy placing.' },
    ],
    rules: 'Bugs follow the trail to your larder and carry off acorns. Pick an animal and tap a square beside the trail, or drag it there. Every bug you beat drops berries to spend on more animals, or on growing the ones you have: tap one to see how. The third step is a choice of two paths. Animals on a stump reach further, and only a frog can sit on a lily pad. The top row shows who is coming next; tap it to learn about them. Once a wave is all out you can send the next one early for extra berries. Undo takes back anything since the last wave. If the larder empties you can go back three waves: three times on Easy, twice on Medium, once on Hard. After the last wave you can stay and see how long you last. On a computer, 1 to 8 pick an animal, Space starts and pauses, F changes speed, N sends the next wave, U grows and X sends home.',
  },
  rummy: {
    rules: 'Collect sets (three or four of a kind) and runs (three or more in a row in one suit). Each turn, take a card from the stock or the pile, then throw one away. Cards that fit nowhere are left over: aces count 1, face cards 10. When you’d have 10 or less left over, you can knock. You score the difference between the two hands, and the other side may first add spare cards to the knocker’s sets and runs. Have nothing left over and it’s gin, worth 20 more. If the other hand has no more left over than the one who knocked, that’s an undercut: it scores the difference plus 10. If the stock runs down to two cards, nobody scores. You play Frog to 50 on Easy, Fox to 75 on Medium and Owl to 100 on Hard. They only know what they’ve seen, like you.',
  },
  rattle: {
    rules: 'Each turn you get three rolls. After a roll, tap the dice you want to keep and roll the rest. Then write a score in one of your open boxes. Ones to Sixes add up only that number, and 63 or more there earns 35 extra. Three alike, Four alike and Anything add up all five dice. Full house (three and two) is 25, a run of four 30, a run of five 40 and five alike 50. A box can be used once, and scores 0 if the dice don’t fit it. The small number in a box is the animal’s score. After thirteen turns the bigger total wins, and a tie is yours. You play Frog on Easy, Fox on Medium and Owl on Hard; they roll the same fair dice as you.',
  },
  cribbage: {
    toggles: [
      { key: 'cribbageQuick', title: 'Quick counting', note: 'Shows a whole hand’s score at once instead of a line at a time.' },
    ],
    rules: 'You each get six cards and lay two away. Those four make the crib, an extra hand that belongs to the dealer, and you take turns to deal. A starter card is turned up; if it’s a jack, the dealer scores 2. Then you take turns playing cards onto one running count, which can’t go over 31. Making 15 or 31 scores 2, a pair 2, three alike 6, four alike 12, and a run of three or more a point a card, in any order. If you can’t play without passing 31 the other side carries on alone, and whoever plays last scores 1. Then the hands are counted, with the starter as a fifth card in each: 2 for every set of cards that adds up to 15, pairs and runs as before, 4 for a hand all in one suit (5 with the starter; a crib needs all five), and 1 for the jack of the starter’s suit. The dealer counts second, then the crib. Aces are 1 and faces are 10. The first to reach the end of the board wins on the spot. You play Hedgehog to 61 on Easy, and Squirrel or Raccoon to 121. They only know what they’ve seen, like you.',
  },
  crossword: {
    toggles: [
      { key: 'crosswordMarks', title: 'Mark mistakes', note: 'Crosses out a wrong letter as soon as you type it. Each one counts as a help.' },
      { key: 'crosswordSkip', title: 'Skip filled squares', note: 'Typing jumps over letters you already have.' },
    ],
    rules: 'Tap a square to see its clue, and tap it again to switch between across and down. The number after a clue is how many letters the answer has. The arrows beside the clue move to the next one, and tapping the clue itself switches direction. Clues shows the whole list. Check crosses out any wrong letters, and a hint fills in the selected square; both count as helps, and the record keeps the fewest you’ve needed. Spellings are British. Easy grids are 7 by 7, Medium 9 by 9 and Hard 11 by 11, with sneakier clues. The new game button opens every puzzle, so you can pick one or play an old one again.',
  },
  littlecross: {
    toggles: [
      { key: 'littlecrossMarks', title: 'Mark mistakes', note: 'Crosses out a wrong letter as soon as you type it. It costs nothing.' },
      { key: 'crosswordSkip', title: 'Skip filled squares', note: 'Typing jumps over letters you already have.' },
    ],
    rules: 'The gentle crossword: everyday words and plain clues. Tap a square to see its clue, and tap it again to switch between across and down. The number after a clue is how many letters the answer has. If a word won’t come, Clue 2 gives you another one, as often as you like. A hint fills in the selected square. Right answers lock in. Easy is 5 by 5 and gives you the first letter of every word, Medium is 7 by 7 with the first letters of the words across, and Hard is 9 by 9 with none. The new game button opens every puzzle. For something tougher, try Crossword.',
  },
  checkers: {
    rules: 'You are red and go first. Pieces move one square forward, corner to corner, on the dark squares. Jump over a piece next to you into the gap behind it to take it. If you can jump you must, and if the same piece can jump again it carries on. Reach the far side and your piece is crowned: a king can go backwards too, but its turn ends there. Take every piece, or leave them with no move, to win. Eighty moves without a jump or a plain piece moving is a draw, which counts for nobody. You play Bunny on Easy, Squirrel on Medium and Bear on Hard. 2P is for two people passing one phone, and isn’t counted in your records.',
  },
  mancala: {
    rules: 'Your six pits run down the left to your store at the bottom. Pick a pit and its acorns are dropped one at a time into the pits that follow, round the board and into your store, but never into the other store. If the last one lands in your store you go again; a yellow number marks the pits that will. If it lands in an empty pit on your side, you take it and everything in the pit across from it. When one side has no acorns left, whatever is on the board goes to the side it’s on, and the fuller store wins. Easy starts with three acorns a pit against Hedgehog. Medium and Hard start with four, against Squirrel and Raccoon. 2P is for two people passing one phone, and isn’t counted in your records.',
  },
  whales: {
    rules: 'Hide your animals first: drag one to move it, or tap it to turn it. Then take turns to look at one square of the other sea. Waves mean nobody is there. A tail means somebody is, and you look again. Once you have seen every square of an animal it surfaces: an otter is 2 squares long, a seal 3, a dolphin 4 and a whale 5. Animals can lie side by side. The first to find them all wins, and the record keeps your fewest looks. On a small phone you see one sea at a time. You play Penguin on Easy, who looks about at random, Octopus on Medium and Dragon on Hard, who works out where they could still be. They never peek.',
  },
  fourrow: {
    rules: 'Take turns to drop a disc down one of the seven columns. It falls to the lowest gap. Get four of yours in a row to win: across, up or corner to corner. If the tray fills up first it’s a draw, which counts for nobody. You go first, with the acorns. You play Bunny on Easy, Raccoon on Medium and Bear on Hard, who looks six moves ahead. 2P is for two people passing one phone, and isn’t counted in your records.',
  },
  tictactoe: {
    toggles: [
      { key: 'tictactoeClassic', title: 'Marks that stay', note: 'The classic rule on every level: nothing is rubbed out, so a careful game is often a draw. Starts with your next match.' },
    ],
    rules: 'Get three of your marks in a line to win a round, and three rounds to win the match. You are the crosses, and you take turns to start. On Medium and Hard you may only have three marks down: when you play a fourth, your oldest is rubbed out, so watch for the faint one. A round that goes on too long, or fills up, is nobody’s, and after nine rounds whoever has won more takes the match. You play Frog on Easy, Cat on Medium and Owl on Hard. 2P is for two people passing one phone, and isn’t counted in your records.',
  },
  dots: {
    rules: 'Take turns to plant a hedge between two dots. If yours is the fourth side of a box, the box is yours and you go again. Most boxes at the end wins. The dark hedges were there before you started. Planting the third side of a box hands it over, so save those for as long as you can; near the end the last boxes come in long runs, and whoever has to open one gives it away. Easy is 4 by 4 against Hedgehog, Medium 5 by 5 against Fox and Hard 6 by 6 against Owl, who will leave you two boxes to win the rest. 2P is for two people passing one phone, and isn’t counted in your records.',
  },
  plots: {
    rules: 'Split the whole garden into rectangular beds. Every bed holds exactly one number, and covers that many squares: a 6 could be 2 by 3 or 1 by 6. Drag from one corner of a bed to the opposite one, or tap the two corners. A bed that could be right fills with plants; it may still be in the wrong place. Tap a bed to dig it up. Every garden has one answer. Easy is 6 by 6, Medium 8 by 8 and Hard 10 by 10.',
  },
  trails: {
    rules: 'Every animal has a twin somewhere on the board. Drag from one to the other to walk a trail between them, up, down and sideways. Trails can’t cross: walking through another trail cuts it short. Joining every pair isn’t quite enough, because every square needs a trail on it too. Drag back along a trail to shorten it, or drag from its middle to take it another way. Every board has one answer. Easy is 5 by 5, Medium 7 by 7 and Hard 9 by 9.',
  },
  longwalk: {
    rules: 'Walk over every square exactly once. Drag to move up, down or sideways; you can’t cross your own tracks or go through a bush. Drag back, or tap a square you’ve been on, to retrace your steps to it. There is often more than one way round, and any of them counts. A hint takes the next step, after going back to where it could still be done if you’ve gone wrong.',
  },
  keepers: {
    toggles: [
      { key: 'keepersCount', title: 'Running count', note: 'Under each total, how much still has to go from that line.' },
    ],
    rules: 'Every row and column has a total. Cross out numbers until the ones left in each line add up to it. Tap a number once to cross it out, again to circle it as one you’re keeping, and once more to clear it; drag to mark several. Circles are only notes. A total turns green when its line fits, though the right sum can still be the wrong numbers. Every square can be worked out without guessing. Easy is 4 by 4, Medium 6 by 6 and Hard 8 by 8.',
  },
  chess: {
    toggles: [
      { key: 'chessBlack', title: 'Play the dark side', note: 'You take the dark pieces, and the animal goes first. Starts with your next game.' },
    ],
    rules: 'Tap a piece to see where it can go, then tap a square to move it there. Pawns go forward one square, or two on their first move, and take corner to corner; they can also take a pawn that has just gone two squares past them. Knights jump in an L. Bishops go corner to corner, rooks in straight lines, the queen both, and the king one square any way. To castle, move the king two squares towards a rook if neither has moved and nothing is in the way. A pawn that reaches the far side becomes a piece of your choice. If your king turns red it’s in check, and you must get it out. A king in check with no way out is checkmate. No legal move without check, the same position three times, or fifty moves each with nothing taken and no pawn moved is a draw, which counts for nobody. The number by a name shows who is ahead on pieces. You play Bunny on Easy, Fox on Medium and Owl on Hard, who looks four moves ahead. 2P is for two people passing one phone, and isn’t counted in your records.',
  },
  chesspuzzles: {
    rules: 'You’re always at the bottom of the board. Force checkmate in the number of moves it asks for: one on Easy, two on Medium and three on Hard. Whatever the other side does, there must be no way out. Only one first move works. A wrong move is shown and taken back, and the record keeps the fewest wrong tries. A hint shows which piece to move. The new puzzle button skips to the next one.',
  },
  backgammon: {
    rules: 'You are red and move towards the bottom right, which is your home. Roll, then move one piece by each number on the dice, or one piece by both. Doubles are played four times. Tap a piece, then where it should go; tap it twice to play the bigger number. You can’t land on a point held by two or more of theirs. A piece on its own can be hit: it goes to the bar in the middle, and must come back in before anything else moves. If you can play both numbers you have to. Once all fifteen are home you can take them off with exact rolls, or from your furthest point with a bigger one. First to take off all fifteen wins, and it’s a gammon if the other side hasn’t taken off any. Undo works until you press Done, but never takes back a roll. There is no doubling cube. You play Frog on Easy, Red panda on Medium and Dragon on Hard. 2P is for two people passing one phone, and isn’t counted in your records.',
  },
  ludo: {
    rules: 'Roll a six to bring a piece out onto your start square. Pieces go clockwise once round the board, then up their own colour to the middle, which needs the exact number. A six gives another roll, and so does sending a piece home, or getting one home, but three sixes in a row lose the turn. Land on one of theirs to send it back to its yard. Stars and start squares are safe, and any number of pieces can share a square. First to get all four home wins. You play Bunny on Easy, Penguin on Medium and Raccoon on Hard, who is always watching for a piece to catch. There is no undo, as you’d see the next roll. 2P is for two people passing one phone, and isn’t counted in your records.',
  },
  dominoes: {
    rules: 'You each start with seven tiles from a double-six set. Add one to either end of the line so that the numbers touching match. If nothing fits, draw from the stock until something does; when the stock is gone, you miss your turn. Go out first and you score all the spots left in the other hand. If neither of you can go, whoever holds fewer spots scores the difference. The highest double starts, then whoever won the last round. The game is to 50 on Easy, 75 on Medium and 100 on Hard. You play Squirrel on Easy, Cat on Medium and Bear on Hard, who remembers what you had to draw for. There is no undo, as you’d see the next tile.',
  },
  tens: {
    rules: 'Strike out digits two at a time. A pair can be two of the same, or two that add up to ten: 1 and 9, 2 and 8, 3 and 7, 4 and 6. They have to be neighbours along a row, down a column or on a diagonal, but digits already struck out don’t count as being in the way. The end of a row also carries on into the start of the next. A row with nothing left disappears. If you run out of pairs, More writes everything that’s left out again at the end: you get 3 on Easy, 2 on Medium and 1 on Hard. Every board can be cleared without it.',
  },
  pileup: {
    rules: 'Tap one of the five columns to drop the block there. You can see the one that comes after it. When a block lands touching others with the same number, below it or beside it, they join into one: two make double, three make four times as much. Whatever was on top falls, and may join again. Make the block for your level to win: 512 on Easy, 1024 on Medium, 2048 on Hard. If there’s no column with room for the next block, the pile is lost. A full column still takes a block that matches its top one. On a computer, 1 to 5 drop on a column.',
  },
  daisy: {
    rules: 'Draw a chain through daisies that touch, up, down, sideways or diagonally. The first two have to match. After that each one must be the same number as the one before it, or double it. Lift your finger and the whole chain grows into one daisy, where it ended, worth the total rounded up to the next doubling: 2, 2 and 4 make 8, and so do three 2s. New daisies drop in from the top. Go back along the chain to undo a step. Grow the daisy for your level before your chains run out: 512 on Easy, 1024 on Medium, 2048 on Hard. You can also tap daisies one by one, then tap the last again.',
  },
  spades: {
    toggles: [
      { key: 'spadesQuick', title: 'Quicker animals', note: 'They bid, play their cards and sweep up tricks in half the time.' },
    ],
    rules: 'You and Bear play against Fox and Owl. Everyone looks at their thirteen cards and bids how many tricks they’ll win; yours and Bear’s are added together. Then play one card each in turn, following the suit that was led if you can. The highest card of that suit wins the trick, unless somebody who couldn’t follow plays a spade: spades beat everything. Spades can’t lead until one has been played. Make your bid and you score 10 for each trick you bid; miss it and you lose as much. Every trick over the bid is a bag, worth 1 point, but every fifth bag costs 50. A bid of nil says you’ll take nothing: 50 points if you do it, 50 off if you don’t, on top of what your partner makes. The first pair to the target wins, and sinking as far below zero loses. Under each name is tricks won and tricks bid. They only know what they’ve seen, like you.',
  },
  hue: {
    toggles: [
      { key: 'hueAuto', title: 'Cry for me', note: 'Shouts by itself when you’re down to one card, so you can’t be caught.' },
      { key: 'hueQuick', title: 'Quicker animals', note: 'They take their turns in about half the time.' },
    ],
    rules: 'Everyone starts with seven cards. In turn, put one on the pile that matches the top card’s colour or its number, or picture. If you can’t, draw one from the stock; if that fits you may play it or keep it. Zzz sends the next player to sleep for a turn, the two arrows turn play round the other way, and +2 gives the next player two cards and skips them. A card with all four colours goes on anything and lets you pick the colour; the ones marked +3 also hand over three cards. When you’re down to one card, press Cry before the bar runs out, or you take two more. The animals forget as well: if one is down to a single card and didn’t cry out, tap it or press Catch before its next turn. Whoever goes out scores what everyone else is holding: numbers count as they are, pictures 15 and four-colour cards 30. First to the target wins. You play Frog and Bunny on Easy, Fox and Cat on Medium, and Owl, Raccoon and Fox on Hard. Every colour has its own shape too.',
  },
  caps: {
    rules: 'Tap a stalk to lift its top cap, then tap another stalk to thread it on. A cap can go on an empty stalk, or on top of a cap of the same colour. Caps of one colour sitting together move together, as many as will fit. Some caps are hidden on Medium and Hard: you see their colour once they reach the top. Fill each stalk with a single colour to finish the patch. One of the spare stalks is a short one on Medium and Hard. Undo is always there if you get stuck.',
  },
  wriggle: {
    rules: 'Tap a worm and it crawls off the lawn, head first and in a straight line, with the rest of it following. If another worm is in the way it bumps its nose and stays where it is. Send every worm off to clear the lawn. Three bumps and the lawn is lost. There is always an order that works, and a worm that can leave can always leave safely.',
  },
  roly: {
    rules: 'Swipe and the hedgehog rolls that way until it hits a wall, painting every square it passes. Paint the whole maze to finish. There are no dead ends, so you can always get back to a square you missed. Best, at the top, is the shortest way I know: matching it is the real puzzle. You can keep your finger down and turn corners, tap a square in line with the ball, or use the arrow keys.',
  },
  jumble: {
    toggles: [
      { key: 'jumbleNumbers', title: 'Numbers', note: 'Every piece has a small number. It turns yellow when the piece is home.' },
    ],
    rules: 'The picture has been cut into squares, with one missing. Tap a square next to the gap to slide it in, or one further along the same line to push them all. The finished picture is shown above the board, with the gap at the bottom right. A good way to start is the top row, then the left side, and work in from there. A hint slides the next piece or two into place for you. Every picture can be finished. The arrow keys move around the board and Enter slides.',
  },
  peekaboo: {
    rules: 'There are two of every animal, each hiding behind a bush. On your turn look behind two. If they match you keep the pair and go again. If not, they’re covered up and it’s the other player’s turn. Whoever has the most pairs at the end wins. The animals you play only know what has been turned over, and they forget things too: Frog a lot, Cat a bit, Owl hardly at all. A hint points at a bush using everything both of you have seen. On 2P, two people share one phone.',
  },
  chorus: {
    rules: 'Tap Listen and one bird sings. Tap the same bird to sing it back. Then the song starts again with one more note, and so on until you’ve sung all of it: 8 notes on Easy, 10 on Medium, 12 on Hard. The dots show how far you’ve got. A wrong note is a slip: you’ll hear the song again, but the third one ends it. A hint sings the song once more. Every bird also lights up and opens its beak, so you can play with the sound off. On a computer, keys 1 to 6 work too.',
  },
  snake: {
    rules: 'Swipe anywhere to turn the snake; you don’t have to lift your finger between turns. Every berry makes it one longer and a little faster. After every six berries an acorn turns up for a short while, worth three berries without making you longer. Eat enough berries to win. Easy is 20 berries, and the snake goes off one side and comes back on the other. Medium is 28 with a fence round the edge. Hard is 36, with logs lying about too.',
  },
  treehouse: {
    rules: 'Rooms slide in from either side. Tap to drop one on the house. Whatever hangs over the edge falls off, so the next room is that much smaller, and missing the house altogether ends it. Land a room dead on and it keeps its size, and an animal moves in. From three dead on in a row, each one makes the house bigger again. Rooms speed up as you climb. Easy is 15 rooms, Medium 25 and Hard 40, and dead on has to be closer on harder levels.',
  },
  flutter: {
    rules: 'Tap to flap; without a tap the robin drops. Fly through every hoop that comes along. Going through the middle of one is clean, and clean hoops add up until you brush a rim. Missing a hoop or hitting the ground costs a feather, and the flight is over when they run out. Easy is 15 hoops with three feathers, Medium 25 smaller ones with three, and Hard 35 smaller still, with two, and after the first few they sway.',
  },
  woodpile: {
    rules: 'Bundles of logs drop into the shed one at a time. Drag sideways to move one, tap to turn it, pull down to hurry it and flick down to drop it. The outline shows where it will land. Fill a row from wall to wall and it’s carted off. Swap puts the bundle by for later, once for each bundle. The pile must not reach the roof. Bundles fall faster as you go. Easy is 15 rows, Medium 25 and Hard 40, and harder levels have odder bundles.',
  },
  sandfall: {
    rules: 'Blocks of coloured sand drop into the box and crumble where they land, and the sand slides downhill. Drag sideways to move a block, tap to turn it and flick down to drop it. When one colour is joined up all the way from the left wall to the right, every grain of it washes away. Grains count as joined if they touch, even at a corner. Don’t let the sand block the top. Easy has three colours, Medium four and Hard five.',
  },
  hollow: {
    rules: 'An acorn bounces down the middle of a hollow tree. Drag sideways to turn the shelves and bring a gap under it. Brambles cost a life. Fall past three shelves without a bounce and the acorn turns red: it smashes the next shelf, brambles and all. Reach the leaves at the bottom to win. Easy is 20 shelves with three lives, Medium 35 with three, and Hard 50 with two, where some shelves turn by themselves.',
  },
  rollaway: {
    rules: 'The hedgehog rolls along by itself, faster and faster. Drag sideways to steer it. Falling through a gap or hitting a boulder costs a life, and it carries on from the next tile. A green row is a springboard that throws you over the missing stretch behind it, and you can still steer in the air. There’s always a way through. Reach the checkered line to win. Easy is 600 metres with three lives, Medium 1000 with three and Hard 1500 with two.',
  },
  totter: {
    rules: 'Wooden animals arrive one at a time. Drag to choose the spot and let go to drop one, and wait for the pile to stand still. Turn stands the animal on another side before you drop it. The box in the corner shows who’s next. If anybody falls off the log, it’s over. Keep the weight over the middle, and flat sides on flat sides. Easy is 8 animals on a wide log, Medium 12 on a shorter one and Hard 16 on the shortest.',
  },
  tangle: {
    rules: 'Hold a finger where you want to go and your snake follows. Every seed makes you longer. If your nose runs into another snake or the fence you burst into seeds, lose a life and come back shorter. If somebody runs into you, they burst, and the big seeds they leave are worth two. Hold Dash to go faster, which slowly uses up your tail. The map in the corner shows everyone. Reach the length for your level to win: 80 on Easy, 130 on Medium and 180 on Hard.',
  },
  fidget: {
    rules: 'Something for your thumbs, with nothing to lose. The Toy button goes round three of them. Bubbles: pop every one, and slide a finger to pop a whole row. Switches: flick them all over. Sand: rake it until it’s all in lines, going round the stones. The level sets how much there is to do.',
  },
  pool: {
    rules: 'Drag on the table to turn your aim, or tap where you want to point. Pull the strip at the side down for strength and let go to shoot; let go near the top to change your mind. Your first pot decides whether you’re suns or moons. Pot all four of yours and then the black. Pot one of your own and you go again. It’s a foul if the white goes down, hits nothing, or hits the wrong ball first, and then the other player may drag the white anywhere. Sinking the black too soon, or on a foul, loses the game, except on the first shot. The animals get better with each level, and your aiming line gets shorter. Hint turns the cue to the best shot and marks how hard to hit it. 2P is for two people sharing the phone.',
  },
  kickabout: {
    rules: 'Pull one of your players back like a slingshot and let go to flick it. Knock the ball into the goal at the top. You take turns, one flick each, and whoever lets in a goal goes next. Own goals count. First to three wins. If nobody scores for thirty flicks, the ball goes back to the middle. The bunny on Easy kicks wildly, the bear on Medium is steadier and the raccoon on Hard rarely misses. Hint shows a good flick. 2P is for two people sharing the phone, one shooting up and one down.',
  },
  pingpong: {
    rules: 'Slide a finger anywhere to move your bat, and it hits the ball when they meet. The side of the bat you meet it with sends the ball that way, the very middle hits fastest, and moving as you hit makes it curve. Every hit in a rally is a little quicker. Miss it and the other side gets the point. The serve changes every two points. Easy is first to 5, Medium first to 7 and Hard first to 9 with a smaller bat. In 2P each player keeps a finger on their own half.',
  },
  darts: {
    rules: 'Hold a finger on the board and a sight floats above it, never quite still. Let go to throw. You get three darts a turn, and what they score comes off your number. The thin outer ring counts double, the inner ring treble, and the middle is worth 25 or 50. Get to exactly nothing to win. Go past it and the whole turn counts for nothing. Easy starts at 101, Medium at 201 and Hard at 301, where the last dart must be a double or the bull. Hint shows what to aim for. 2P is 201 for two people sharing the phone.',
  },
  archery: {
    rules: 'Hold a finger down to draw the bow. The sight floats above it and settles after about a second, but hold for too long and your arm starts to shake. Let go to shoot. The flag and the number under it show the wind, which carries the arrow that way, so aim off to the other side. The rings are worth 1 at the edge to 10 in the middle. You each shoot three rounds of three arrows, and if it’s level after that, one arrow each decides it. On Hard the target swings while you draw. Hint rings the spot to aim at in this wind. 2P is for two people sharing the phone.',
  },
  proof: {
    rules: 'A word is hidden. Type any word of the same length and press the tick, and every letter comes back marked. Green is the right letter in the right place. Yellow with a ring is in the word, but somewhere else. A letter crossed out isn’t in it. If you use a letter twice and the word only has it once, only one of them is marked. The keyboard keeps track of what you’ve found. Easy gives you eight tries at a five-letter word, and a clue after the fifth. Medium gives you six tries. Hard is a six-letter word, and every guess has to use what the earlier ones found. A hint shows you one letter in its place.',
  },
  balloons: {
    rules: 'A hedgehog is crossing a pond under a bunch of balloons. Guess the hidden words a letter at a time: a letter that’s there is filled in everywhere it appears, and one that isn’t pops a balloon. The line above the letters says what the words are about. A flight is three rounds, two words and then a saying, and each one you finish ties a few balloons back on. Get through all three before the balloons run out. Easy starts with nine, Medium with seven, and Hard with six and shorter, trickier words. A hint fills in a letter that’s there.',
  },
  spiderette: {
    rules: 'Spider with one pack instead of two, so a game takes a few minutes. Build down on the columns in any suit, but only a run of one suit can be moved together. An empty column takes anything. A run from king down to ace in one suit goes home by itself, and four of them clear the table. When you run out of moves, tap the stock: it puts a new card on every column, empty ones too, and the last deal only has three. Easy is all spades, Medium has two suits and Hard has all four. Every deal has been checked and can be won.',
  },
  masquerade: {
    toggles: [
      { key: 'masqueradeByHand', title: 'Turn them over yourself', note: 'Tap guests to turn them over after each answer, instead of having it done for you.' },
    ],
    rules: 'Everybody at the ball came with a guest, and nobody will say which. You can see yours at the top right. On your turn, press Ask and choose a yes or no question about the guest your opponent came with. Everyone it can’t be is turned over. Then they ask about yours. When you think you know, tap a guest and name them: right and you win, wrong and you lose your turn. The first to name the other’s guest wins. Easy has 12 guests and Hedgehog, who asks whatever comes to mind. Medium has 16 and Squirrel, who thinks a bit. Hard has 20 and Raccoon, who picks every question carefully and goes first. They only know what you’ve answered, never who your guest is.',
  },
  sudoku: {
    rules: 'Fill every row, column and 3×3 box with the numbers 1 to 9. Notes let you pencil in candidates. Number first lets you pick a number, then tap the squares it goes in.',
  },
  minesweeper: {
    rules: 'Dig a square to open it. A number counts the mines touching it. Switch to flagging to mark the mines you’ve found. Open every safe square to win; the first dig is always safe.',
  },
};

// The options sheet: a printed card that rises from the bottom of the screen.
export function openGameOptions(id, name) {
  const opts = GAME_OPTIONS[id] || {};
  const wrap = h('div', { class: 'modal-wrap sheet-wrap' });
  const close = () => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };

  const toggles = (opts.toggles || []).map(t => {
    const btn = h('button', { class: 'switch', role: 'switch', 'aria-label': t.title });
    const paint = () => btn.setAttribute('aria-checked', String(!!setting(t.key)));
    btn.addEventListener('click', () => { setSetting(t.key, !setting(t.key)); paint(); sfx.tap(); });
    paint();
    return h('div', { class: 'set-row' },
      h('div', { class: 'set-label' }, h('strong', {}, t.title), h('span', {}, t.note)), btn);
  });

  const keys = [['undo', 'Ctrl+Z to undo'], ['redo', 'Ctrl+Y to redo'], ['hint', 'H for a hint']]
    .filter(([b]) => document.querySelector(`.play-btn[data-id="${b}"]`) && !(b === 'hint' && (id === 'typetray' || id === 'crossword' || id === 'littlecross'))).map(k => k[1]);
  if (hasBoardKeys()) keys.unshift('arrows to move', 'Enter to play');
  const sheet = h('div', { class: 'sheet panel', role: 'dialog', 'aria-label': `${name} options` },
    h('div', { class: 'sheet-head' },
      h('h2', { class: 'ink-title' }, name),
      h('button', { class: 'btn btn--icon', 'aria-label': 'Close options', html: icon.close, onclick: () => { sfx.tap(); close(); } })),
    h('p', { class: 'set-head mono' }, 'Options'),
    toggles.length ? toggles : h('p', { class: 'sheet-none' }, `No rule switches for ${name} yet. Sound, theme and vibration are in Settings on the home screen.`),
    sheetExtras[id] ? sheetExtras[id](close) : null,
    opts.rules ? h('p', { class: 'set-head mono' }, 'How to play') : null,
    opts.rules ? h('p', { class: 'sheet-rules' }, opts.rules) : null,
    GUIDE[id] ? h('button', { class: 'btn sheet-guide', onclick: () => { const show = GUIDE[id]; sfx.tap(); close(); show?.(); } }, 'Show the picture guide') : null,
    // only on a computer, and only the keys this game has buttons for
    matchMedia('(hover: hover) and (pointer: fine)').matches && keys.length
      ? h('p', { class: 'sheet-none' }, 'Keyboard: ' + keys.join(', ') + '.') : null,
    h('div', { class: 'sheet-btns' },
      h('button', { class: 'btn', onclick: () => { sfx.tap(); close(); location.hash = '#/stats/' + id; }, html: icon.chart + '<span>Records</span>' }),
      h('button', { class: 'btn btn--teal', onclick: () => { sfx.tap(); close(); } }, 'Done')),
  );
  wrap.append(sheet);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  sfx.open();
  return close;
}
