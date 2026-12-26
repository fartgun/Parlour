// Choosing a friend to play: the sheet behind a game's 2 players button, the
// "Play together" buttons on the Friends screen, and the hub's "your go" slip.
import { h, modal, toast } from './ui.js';
import { store } from './store.js';
import { sfx, haptic } from './audio.js';
import { GAME_META } from './stats.js';
import { syncState } from './sync.js';
import { friendList } from './friends.js';
import { VERSUS, DUO, CLOSED, matches, matchStatus, onMatches, onFriendMove, startMatch } from './match.js';

export const shortName = (s) => s.split(' ')[0].slice(0, 10);
const nameOf = (game) => GAME_META[game]?.name || game;
const go = (hash) => { location.hash = hash; };
export const matchHash = (game, uid) => `#/vs/${game}/${uid}`;

// What's going on with one friend in one game, in a few words.
function standing(uid, game) {
  const m = matches().find(x => x.friend.uid === uid && x.game === game);
  if (!m) return { word: 'New game' };
  if (m.news) return { m, word: 'See how it ended', hot: true };
  if (m.doc.state === 'over') return { m, word: 'Play again' };
  return m.yours ? { m, word: 'Your go', hot: true } : { m, word: 'Their go' };
}
async function open(uid, game) {
  const { m } = standing(uid, game);
  if (!m || (m.doc.state === 'over' && !m.news)) {
    const res = await startMatch(uid, game);
    if (!res.ok) { sfx.nope(); toast(res.why); return; }
    sfx.shuffle(); haptic(14);
  }
  go(matchHash(game, uid));
}
function button(uid, game, label, close) {
  const { word, hot } = standing(uid, game);
  const b = h('button', { class: 'btn vs-pick' + (hot ? ' btn--mustard' : ''), onclick: async () => {
    sfx.tap(); b.disabled = true; await open(uid, game); b.disabled = false; close?.();
  } }, h('strong', {}, label), h('span', { class: 'mono' }, word));
  return b;
}

// The sheet for one game. "On this phone" comes first and needs no account:
// `onPhone` picks a board's own two-player level, and DUO games have a screen.
export function friendSheet(game, { owner, onPhone } = {}) {
  let close = () => {};
  const going = DUO[game] && store.get('duo.' + game)?.moves?.length && !store.get('duo.' + game).done;
  if (DUO[game]) onPhone = () => go('#/duo/' + game);
  const list = friendList(), signedIn = !!syncState().user, shut = matchStatus() === 'closed';
  const body = h('div', { class: 'vs-sheet' });
  if (onPhone) body.append(h('button', { class: 'btn vs-pick', onclick: () => { sfx.tap(); close(); onPhone(); } }, h('strong', {}, 'On this phone'), h('span', { class: 'mono' }, going ? 'Carry on' : 'Share it')));
  const need = !signedIn ? 'To play from two phones, sign in and swap friend codes.' : !list.length ? 'To play from two phones, add a friend first.' : shut ? CLOSED : '';
  if (need) body.append(h('p', {}, need));
  else body.append(...list.map(f => button(f.uid, game, f.name, () => close())), h('p', {}, 'Take your go whenever you like. The game waits for you both.'));
  close = modal({ owner, title: 'Two players', body, buttons: [
    need && !shut ? { label: signedIn ? 'Add a friend' : 'Sign in', kind: 'btn--teal', onClick: () => go('#/friends') } : null, { label: 'Close', dismiss: true }].filter(Boolean) });
}

// The Friends screen's card: every two-player game, for each friend.
export function togetherCard() {
  const list = friendList();
  if (!list.length) return null;
  const shut = matchStatus() === 'closed';
  return h('section', { class: 'fr-card panel vs-together' },
    h('h2', { class: 'set-head mono' }, 'Play together'),
    ...(shut ? [h('p', { class: 'fr-hint' }, CLOSED)] : list.flatMap(f => [
      list.length > 1 ? h('h3', { class: 'vs-friend' }, f.name) : null,
      h('div', { class: 'vs-grid' }, ...Object.keys(VERSUS).map(g => button(f.uid, g, nameOf(g))))]).filter(Boolean)),
    shut ? null : h('p', { class: 'fr-hint' }, list.length > 1 ? 'A move at a time, each on your own phone.' : `You and ${list[0].name}, a move at a time, each on your own phone.`));
}

// On the hub: games waiting for you. Keeps itself up to date while it's up.
export function matchBanner() {
  const box = h('div', { class: 'vs-banners' });
  function paint() {
    const list = matches().filter(m => m.yours || m.news);
    box.replaceChildren(...list.slice(0, 3).map(({ game, friend, news }) => h('button', { class: 'vs-banner panel', onclick: () => { sfx.tap(); go(matchHash(game, friend.uid)); } },
      h('span', { class: 'vs-banner-text' }, h('strong', {}, nameOf(game)), h('span', { class: 'mono' }, `with ${friend.name}`)),
      h('span', { class: 'vs-banner-go mono' }, news ? 'It’s over' : 'Your go'))));
    box.hidden = !list.length;
  }
  paint();
  repaint = () => { if (box.isConnected) paint(); else repaint = null; };
  return box;
}
let repaint = null; // the hub on screen now: only ever one, so old hubs aren't kept
onMatches(() => repaint?.());

// A slip when a friend plays while you're somewhere else in the app.
let viewing = null;
export const setViewing = (id) => { viewing = id; };
let begun = false;
export function startMatchNews() {
  if (begun) return;
  begun = true;
  onFriendMove((m, fresh) => {
    if (m.id === viewing || document.hidden) return;
    const who = shortName(m.friend.name), what = nameOf(m.game);
    const text = m.news ? `Your ${what} game with ${who} is over` : m.doc.how === 'off' ? '' : m.yours ? (fresh && !m.doc.moves.length ? `${who} started ${what}. Your go` : `${who} played. Your go in ${what}`) : fresh ? `${who} started a game of ${what}` : '';
    if (text) { sfx.flip(); haptic(15); toast(text); }
  });
}
