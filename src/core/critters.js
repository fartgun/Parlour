// A little printed animal that keeps you company: it sits by the Parlour
// title on the hub and peeks over the top of win and loss cards. It's the
// animal on your card backs when you've picked one, otherwise the theme's
// own: a cat on Paper, an owl on Night, a bunny on Sweetpea, a fox on
// Forest, a dragon on Dragon. The drawings are the card-back animals (core/cardbacks.js).
import { currentTheme } from './settings.js';
import { currentBack, animalSVG } from './cardbacks.js';

const FOR_THEME = { paper: 'cat', night: 'owl', sweetpea: 'bunny', forest: 'fox', dragon: 'dragon',
  ocean: 'octopus', candy: 'unicorn', space: 'spacecat', snow: 'penguin', christmas: 'robin', newyear: 'raccoon', blossom: 'redpanda', autumn: 'squirrel', halloween: 'bat',
  valentine: 'lovebirds', sunset: 'cat', gold: 'owl' };
export function critterName() {
  const back = currentBack();
  return back.id !== 'classic' ? back.id : FOR_THEME[currentTheme().id] || 'cat';
}
// The player's own animal for a game against animals: never the same as one
// they're playing, so a theme's fox doesn't sit down opposite a fox.
export function critterAgainst(...foes) {
  const mine = critterName();
  return foes.includes(mine) ? animalSVG(['cat', 'bunny'].find(a => !foes.includes(a))) : critter();
}
export const critter = () => animalSVG(critterName(), 'critter critter--' + critterName());
