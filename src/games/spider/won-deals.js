// Deals for "Winnable deals", as stretches of seeds for openingPiles(). The
// solver has won every one (tools/spider-deals.mjs) except those in `skip`,
// counted from `first`, which it gave up on and which are never dealt.
// The race has its own list in race-deals.js.
import { openingPiles, seeded } from './replay.js';
import { store } from '../../core/store.js';

export const DEALS = {
  1: { first: 100000, count: 600, skip: [ // 1 suit: 600 deals
  ] },
  2: { first: 200000, count: 600, skip: [ // 2 suits: 597 deals
    181, 478, 495,
  ] },
  3: { first: 300000, count: 600, skip: [ // 3 suits: 558 deals
    32, 39, 40, 43, 48, 62, 93, 107, 119, 121, 132, 150, 162, 165, 169, 186, 195, 250, 251,
    277, 284, 309, 326, 352, 376, 383, 404, 408, 418, 435, 438, 444, 450, 464, 479, 506,
    535, 540, 546, 549, 577, 591,
  ] },
  4: { first: 400000, count: 700, skip: [ // 4 suits: 502 deals
    3, 6, 12, 15, 17, 18, 19, 20, 26, 29, 31, 33, 35, 36, 39, 40, 42, 44, 45, 50, 55, 56,
    62, 66, 68, 76, 81, 88, 89, 93, 97, 110, 120, 126, 136, 141, 144, 147, 152, 160, 161,
    164, 174, 180, 187, 188, 189, 190, 191, 192, 200, 201, 202, 207, 209, 213, 222, 223,
    227, 229, 240, 241, 243, 244, 250, 253, 255, 256, 260, 263, 266, 269, 276, 281, 286,
    289, 294, 296, 302, 305, 308, 310, 317, 321, 324, 326, 332, 335, 338, 348, 349, 350,
    351, 356, 357, 360, 370, 371, 372, 373, 374, 375, 377, 378, 380, 381, 384, 387, 391,
    392, 397, 399, 402, 403, 404, 414, 418, 426, 428, 432, 442, 444, 445, 446, 451, 454,
    464, 468, 470, 475, 476, 483, 488, 491, 492, 496, 503, 507, 510, 514, 516, 517, 518,
    524, 526, 528, 542, 545, 549, 551, 553, 559, 561, 562, 563, 574, 576, 579, 582, 586,
    587, 589, 590, 593, 594, 596, 598, 599, 600, 601, 604, 607, 611, 613, 615, 617, 619,
    621, 622, 634, 635, 637, 640, 646, 653, 661, 671, 673, 674, 679, 681, 682, 688, 689,
    690, 696, 697, 699,
  ] },
};

const KEY = 'spider.dealt', REMEMBER = 150;
const cache = {};
const seedsFor = (suits) => {
  const { first, count, skip } = DEALS[suits] || DEALS[1], out = new Set(skip);
  return cache[suits] ||= Array.from({ length: count }, (_, i) => first + i).filter((_, i) => !out.has(i));
};

// An opening for a new game, avoiding the ones dealt lately.
export function wonOpening(suits) {
  const dealt = store.get(KEY, {}), late = Array.isArray(dealt[suits]) ? dealt[suits] : [];
  const all = seedsFor(suits), left = all.filter(s => !late.includes(s)), from = left.length ? left : all;
  const seed = from[Math.floor(Math.random() * from.length)];
  store.set(KEY, { ...dealt, [suits]: [seed, ...late].slice(0, REMEMBER) });
  return openingPiles(seeded(seed));
}
