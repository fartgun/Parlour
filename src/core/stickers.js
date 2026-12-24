// Animal stickers for friends: a dozen or so little die-cut animals, each
// with a word or two, sent from the Friends or Daily screen. A new one is
// slapped onto the hub, Friends or Daily screen as a card; during a game it
// only shows a slip and waits. How they travel is in core/friends.js.
// The drawings are the card-back animals (core/cardbacks.js), so they
// reprint themselves in whatever theme the friend is using.
import { h, modal, toast } from './ui.js';
import { sfx, haptic } from './audio.js';
import { animalParts } from './cardbacks.js';
import { friendList, onFriends, sendSticker, stickersFrom, unseenStickers, markStickersSeen } from './friends.js';

// `when` puts the fitting ones first: 'won' after you beat their time,
// 'lost' after they beat yours. Ids travel between players, so never rename
// one; an id this version doesn't know is ignored.
// `edge` is any part of the drawing outside its silhouette, for the cut line.
export const STICKERS = [
  { id: 'bunny', text: 'Well played', when: 'lost' },
  { id: 'fox', text: 'Too quick!', when: 'won' },
  { id: 'dragon', text: 'On fire' },
  { id: 'lovebirds', text: 'Love you', edge: '<path d="M30 21 24 13h12z"/><path d="M15 24q1-6 6-6M41 24q1-6 6-6" style="fill:none"/>' },
  { id: 'hedgehog', text: 'Hugs' },
  { id: 'redpanda', text: 'You got this' },
  { id: 'cat', text: 'So close', when: 'won' },
  { id: 'bear', text: 'Rematch?', when: 'lost' },
  { id: 'owl', text: 'Big brain', when: 'lost' },
  { id: 'deer', text: 'Oh deer', when: 'won', edge: '<path d="M22 19 18 9M19.5 13.5 13 11M18 9l1-5M38 19l4-10M40.5 13.5 47 11M42 9l-1-5" style="fill:none"/>' },
  { id: 'unicorn', text: 'Magic!', when: 'lost', edge: '<path d="M27 16 30 1l3 15z"/>' },
  { id: 'octopus', text: 'High eight' },
  { id: 'frog', text: 'Hop to it' },
  { id: 'penguin', text: 'Cool!', edge: '<circle cx="30" cy="9" r="4.2"/>' },
  { id: 'squirrel', text: 'Nuts!' },
];
const byId = Object.fromEntries(STICKERS.map(s => [s.id, s]));

const INK = 'var(--cb-ink, var(--ink))', PAPER = 'var(--cb-light, var(--paper))';
// The animal cut out with a paper border, on a hard printed shadow.
export function stickerSVG(id) {
  const a = animalParts(id), cut = a.sil + (byId[id].edge || '');
  const ring = (ink, w, move = '') => `<g${move} style="fill:${ink};stroke:${ink};stroke-width:${w};stroke-linejoin:round;stroke-linecap:round">${cut}</g>`;
  return `<svg class="stk-art" viewBox="-7 -7 76 74" aria-hidden="true">
    ${ring(INK, 13, ' transform="translate(2.5 2.5)"')}${ring(INK, 13)}${ring(PAPER, 9)}
    <g style="fill:${a.body};stroke:${INK};stroke-width:2.4;stroke-linejoin:round">${a.sil}</g>
    ${a.art()}</svg>`;
}
const face = (s) => [h('span', { class: 'stk-cut', html: stickerSVG(s.id) }), h('span', { class: 'stk-text' }, s.text)];

// ---- sending ------------------------------------------------------------------
// friend: { uid, name }; when: 'won' | 'lost' | undefined
export function pickSticker(friend, when) {
  const first = when ? STICKERS.filter(s => s.when === when) : [];
  const list = [...first, ...STICKERS.filter(s => !first.includes(s))];
  let close = () => {};
  const send = (s) => {
    if (!sendSticker(friend.uid, s.id)) { sfx.nope(); toast('Sign in to send stickers'); return close(); }
    close();
    sfx.stamp(3); haptic([14, 30, 20]);
    toast(navigator.onLine ? `${s.text} sent to ${friend.name}` : `${friend.name} gets it once you’re online`);
  };
  const grid = h('div', { class: 'stk-grid' }, ...list.map(s =>
    h('button', { class: 'stk-pick', 'aria-label': `Send ${s.id}: ${s.text}`, onclick: () => send(s) }, ...face(s))));
  close = modal({ title: 'Send a sticker', body: h('div', { class: 'stk-sheet' }, h('p', {}, 'To ', h('strong', {}, friend.name)), grid),
    buttons: [{ label: 'Cancel', dismiss: true }] });
}

// The round button that opens the sheet, for a friend's row.
export function stickerButton(friend, when) {
  return h('button', { class: 'btn stk-btn', 'aria-label': `Send ${friend.name} a sticker`, title: 'Send a sticker',
    onclick: () => { sfx.tap(); pickSticker(friend, when); }, html: stickerSVG('bunny') });
}
// The last sticker a friend sent you, small, for their row (null if none).
export function lastSticker(uid) {
  const s = stickersFrom(uid).filter(x => byId[x.s]).at(-1);
  return s ? h('span', { class: 'stk-mini', role: 'img', 'aria-label': `Last sticker from them: ${byId[s.s].text}`, title: byId[s.s].text, html: stickerSVG(s.s) }) : null;
}

// ---- receiving ------------------------------------------------------------------
const SHOW = 3; // newest few on the card
let told = 0;   // newest sticker already mentioned during a game
const inGame = () => !/^#?\/?(friends(\/.*)?|daily|settings|stats(\/.*)?|achievements(\/.*)?)?$/.test(location.hash);

let timer = null;
const checkSoon = (ms) => { clearTimeout(timer); timer = setTimeout(check, ms); };
function check() {
  if (document.visibilityState !== 'visible') return; // looks again when you're back
  const list = unseenStickers().filter(x => byId[x.s]);
  if (!list.length) return;
  const name = (uid) => friendList().find(f => f.uid === uid)?.name || 'A friend';
  const newest = list.at(-1);
  if (inGame()) {
    if (newest.t > told) { told = newest.t; sfx.flip(); haptic(15); toast(`${name(newest.uid)} sent you a sticker`); }
    return; // the card waits for you to leave the game
  }
  // never on top of another card, or while typing a code or name
  if (document.querySelector('.modal-wrap') || document.activeElement?.matches?.('input')) return checkSoon(2500);
  markStickersSeen();
  const people = [...new Set(list.map(x => x.uid))];
  const one = people.length === 1 ? { uid: people[0], name: name(people[0]) } : null;
  const shown = list.slice(-SHOW).reverse();
  modal({
    title: one ? `From ${one.name}` : 'New stickers',
    body: h('div', { class: 'stk-got' + (shown.length > 1 ? ' is-many' : '') }, ...shown.map((x, i) =>
      h('div', { class: 'stk-in', style: `--i:${i}` }, ...face(byId[x.s]), one ? null : h('span', { class: 'stk-from mono' }, name(x.uid))))),
    buttons: [
      one ? { label: 'Send one back', kind: 'btn--teal', onClick: () => setTimeout(() => pickSticker(one), 200) } : null,
      { label: 'Lovely', dismiss: true }].filter(Boolean),
  });
  setTimeout(() => { sfx.stamp(4); haptic([20, 40, 30]); }, 150);
}

let begun = false;
export function startStickers() {
  if (begun) return;
  begun = true;
  // a short wait lets cloud sync say it was already seen on another device
  onFriends(() => checkSoon(1200));
  window.addEventListener('hashchange', () => checkSoon(700));
  document.addEventListener('visibilitychange', () => checkSoon(1200));
}
