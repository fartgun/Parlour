// Masquerade: a ball full of masked animals. Work out who your opponent came
// with before they work out yours. Rules and the animals' wits, free of the DOM.
//
// Seat 0 is you and seat 1 the other side; each has a secret guest, and a
// list of guests it has ruled out. Either seat could be a person.
import { rng } from '../hearts/rules.js';
export { rng };

// What a guest can be wearing. Each trait's first value is "none" where a
// guest can go without.
export const TRAITS = {
  animal: ['cat', 'bunny', 'bear', 'fox', 'owl', 'frog'],
  mask: ['none', 'tomato', 'teal', 'mustard'],
  hat: ['none', 'top', 'crown', 'party', 'flower'],
  neck: ['none', 'bow', 'scarf', 'pearls'],
};
// wits: how often the animal asks the best question it can think of;
// first: who asks first, which is worth a lot
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '12 guests', cols: 3, guests: 12, foe: 'Hedgehog', art: 'hedgehog', wits: .15, first: 0 },
  medium: { label: 'Medium', sub: '16 guests', cols: 4, guests: 16, foe: 'Squirrel', art: 'squirrel', wits: .6, first: 0 },
  hard:   { label: 'Hard',   sub: '20 guests', cols: 4, guests: 20, foe: 'Raccoon', art: 'raccoon', wits: 1, first: 1 },
};
const is = (k, v) => (g) => g[k] === v, any = (k) => (g) => g[k] !== 'none';
// Every question: { id, group, text, no, test }. `text` is asked; `yes` and
// `no` say the answer in words.
export const QUESTIONS = [
  ...[['cat', 'a cat'], ['bunny', 'a bunny'], ['bear', 'a bear'], ['fox', 'a fox'], ['owl', 'an owl'], ['frog', 'a frog']].map(([v, a]) => ({ id: 'animal.' + v, group: 'Animal', chip: v[0].toUpperCase() + v.slice(1), text: `Is it ${a}?`, yes: `It’s ${a}`, no: `Not ${a}`, test: is('animal', v) })),
  { id: 'mask', group: 'Mask', chip: 'Any mask', text: 'Is there a mask?', yes: 'Wears a mask', no: 'No mask', test: any('mask') },
  ...[['tomato', 'red'], ['teal', 'green'], ['mustard', 'yellow']].map(([v, a]) => ({ id: 'mask.' + v, group: 'Mask', chip: a[0].toUpperCase() + a.slice(1), text: `Is the mask ${a}?`, yes: `The mask is ${a}`, no: `No ${a} mask`, test: is('mask', v) })),
  { id: 'hat', group: 'On the head', chip: 'Anything', text: 'Anything on the head?', yes: 'Something on the head', no: 'Nothing on the head', test: any('hat') },
  ...[['top', 'Top hat', 'a top hat'], ['crown', 'Crown', 'a crown'], ['party', 'Party hat', 'a party hat'], ['flower', 'Flower', 'a flower']].map(([v, chip, a]) => ({ id: 'hat.' + v, group: 'On the head', chip, text: `Is there ${a}?`, yes: `Wears ${a}`, no: `No ${chip.toLowerCase()}`, test: is('hat', v) })),
  { id: 'neck', group: 'Round the neck', chip: 'Anything', text: 'Anything round the neck?', yes: 'Something round the neck', no: 'Nothing round the neck', test: any('neck') },
  ...[['bow', 'Bow tie', 'a bow tie'], ['scarf', 'Scarf', 'a scarf'], ['pearls', 'Pearls', 'pearls']].map(([v, chip, a]) => ({ id: 'neck.' + v, group: 'Round the neck', chip, text: `Is there ${a}?`.replace('Is there pearls', 'Are there pearls'), yes: `Wears ${a}`, no: `No ${chip.toLowerCase()}`, test: is('neck', v) })),
];
export const question = (id) => QUESTIONS.find(q => q.id === id);

// A room of guests, no two closer than two differences, so a glance tells
// them apart, and each side's secret.
export function newBall(seed, level) {
  const rnd = rng(seed), n = LEVELS[level].guests, guests = [];
  const order = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // each trait's values are shared out evenly, so no question gives it away
  const deal = (vals) => order(Array.from({ length: n }, (_, i) => vals[i % vals.length]));
  for (let tries = 0; tries < 400; tries++) {
    const cols = Object.fromEntries(Object.entries(TRAITS).map(([k, v]) => [k, deal(order(v))]));
    const room = Array.from({ length: n }, (_, i) => Object.fromEntries(Object.keys(TRAITS).map(k => [k, cols[k][i]])));
    const apart = (a, b) => Object.keys(TRAITS).filter(k => a[k] !== b[k]).length;
    if (room.every((a, i) => room.every((b, j) => i <= j || apart(a, b) >= (tries < 300 ? 2 : 1)))) { guests.push(...room); break; }
  }
  // nobody came with the guest you came with, so each side starts with its own
  // one ruled out
  const mine = Math.floor(rnd() * n), theirs = (mine + 1 + Math.floor(rnd() * (n - 1))) % n;
  return { guests, secret: [mine, theirs], out: [[mine], [theirs]], asked: [[], []], turn: LEVELS[level].first, winner: -1 };
}
// The guests a seat still has standing.
export const left = (B, p) => B.guests.map((_, i) => i).filter(i => !B.out[p].includes(i));
// Seat p asks about the other side's guest. Returns the answer and who it rules out.
export function ask(B, id, p = B.turn) {
  const q = question(id), yes = q.test(B.guests[B.secret[1 - p]]);
  const gone = left(B, p).filter(i => q.test(B.guests[i]) !== yes);
  B.asked[p].push({ id, yes });
  B.turn = 1 - p;
  return { yes, gone };
}
export function ruleOut(B, p, list) { B.out[p].push(...list.filter(i => !B.out[p].includes(i))); }
// Seat p names a guest. A wrong name rules out that guest and ends the turn.
export function name(B, i, p = B.turn) {
  const right = B.secret[1 - p] === i;
  B.asked[p].push({ guess: i, yes: right });
  if (right) B.winner = p; else { ruleOut(B, p, [i]); B.turn = 1 - p; }
  return right;
}

// ---- wits ------------------------------------------------------------------
// Questions that would rule somebody out whatever the answer, evenest first.
export function useful(B, p) {
  const room = left(B, p).map(i => B.guests[i]);
  return QUESTIONS.map(q => ({ q, n: room.filter(q.test).length })).filter(x => x.n && x.n < room.length)
    .sort((a, b) => Math.abs(a.n - room.length / 2) - Math.abs(b.n - room.length / 2));
}
// What an animal does with its turn: { name: guest } or { ask: id }.
export function think(B, p, level, rnd) {
  const room = left(B, p), qs = useful(B, p);
  if (room.length <= 2 || !qs.length) return { name: room[Math.floor(rnd() * room.length)] };
  if (level === 'easy' && room.length <= 4 && rnd() < .3) return { name: room[Math.floor(rnd() * room.length)] };
  if (rnd() < LEVELS[level].wits) { const best = qs.filter(x => Math.abs(x.n - qs[0].n) < 1); return { ask: best[Math.floor(rnd() * best.length)].q.id }; }
  return { ask: qs[Math.floor(rnd() * qs.length)].q.id };
}

// ---- in words --------------------------------------------------------------
const WORDS = { tomato: 'red', teal: 'green', mustard: 'yellow', top: 'a top hat', crown: 'a crown', party: 'a party hat', flower: 'a flower', bow: 'a bow tie', scarf: 'a scarf', pearls: 'pearls' };
export function describe(g) {
  const on = [g.mask !== 'none' && `a ${WORDS[g.mask]} mask`, g.hat !== 'none' && WORDS[g.hat], g.neck !== 'none' && WORDS[g.neck]].filter(Boolean);
  return `${g.animal === 'owl' ? 'an' : 'a'} ${g.animal}` + (on.length ? ` wearing ${on.length > 1 ? on.slice(0, -1).join(', ') + ' and ' : ''}${on.at(-1)}` : ' with no costume');
}
