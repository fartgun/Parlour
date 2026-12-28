// Friends screen: daily challenge leaderboards (today, this week, streaks),
// your friend code to share, and adding or removing friends. Opened from the
// hub's friends button and the daily screen. #/friends/<CODE> opens it with
// that code ready to add, so a shared link is one tap.
import { h, topBar, modal, toast } from './core/ui.js';
import { icon } from './core/icons.js';
import { sfx, haptic } from './core/audio.js';
import { fmtTime } from './core/store.js';
import { syncAvailable, syncState, onSyncState, signIn, warmSync } from './core/sync.js';
import {
  friendsState, onFriends, startFriendsNow, refresh, watchFriends, addFriend, removeFriend, blockFriend, rename,
  board, friendList, showCode, tidyCode, weekStart, shiftDay, NAME_MAX, headToHead,
} from './core/friends.js';
import { stickerButton, lastSticker } from './core/stickers.js';
import { challengeFor, todayKey, dailyLog } from './daily.js';
import { togetherCard } from './core/match-sheet.js';
import { onMatches } from './core/match.js';

const TABS = [['day', 'Today'], ['week', 'This week'], ['streak', 'Streaks']];
const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const short = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };

export function mount(root, { exit, games, focus }) {
  const { bar } = topBar({ title: 'Friends', onBack: exit });
  const main = h('main', { class: 'fr' });
  root.append(bar, main);

  let tab = 'day';
  let pending = focus ? tidyCode(focus) : '';
  let addErr = '';
  let busy = false;
  let unwatch = () => {};

  // ---- signed out -------------------------------------------------------------
  function signedOutView(s) {
    const err = s.error ? h('p', { class: 'sync-err mono', role: 'alert' }, s.error) : null;
    if (!syncAvailable()) {
      return [h('section', { class: 'fr-intro panel' }, h('h2', { class: 'ink-title fr-intro-title' }, 'Friends'),
        h('p', {}, 'Friends need cloud sync, which isn’t switched on for this copy of Parlour.'))];
    }
    const loading = s.status === 'loading';
    return [h('section', { class: 'fr-intro panel' },
      h('span', { class: 'fr-intro-art ghost', html: icon.friends }),
      h('h2', { class: 'ink-title fr-intro-title' }, 'Play with friends'),
      h('p', {}, 'Sign in with Google, swap friend codes, and see who wins each daily challenge and who keeps the longest streak.'),
      pending ? h('p', { class: 'fr-pending mono' }, 'Code ' + showCode(pending) + ' will be added once you’re in.') : null,
      h('button', { class: 'btn btn--teal fr-signin', disabled: loading, onclick: async () => {
        sfx.tap();
        if (await signIn()) { sfx.score(4); haptic(18); toast('Signed in'); }
      } }, loading ? 'Opening…' : 'Sign in with Google'),
      err,
      h('p', { class: 'sync-note' }, 'This is the same sign-in as Sync in Settings, so your progress follows you too.'))];
  }

  // ---- the board ------------------------------------------------------------------
  function boardView() {
    const today = todayKey();
    const chips = h('div', { class: 'hub-chips fr-tabs', role: 'tablist' }, ...TABS.map(([id, label]) =>
      h('button', { class: 'chip', role: 'tab', 'aria-pressed': String(tab === id), 'aria-selected': String(tab === id),
        onclick: () => { if (tab === id) return; sfx.flip(); haptic(8); tab = id; paint(); } }, label)));
    let caption;
    if (tab === 'day') {
      const c = challengeFor(today), g = games.find(x => x.id === c.game);
      caption = `${g.name} · ${c.label}`;
    } else if (tab === 'week') {
      const from = weekStart(today);
      caption = `${short(from)} to ${short(shiftDay(from, 6))} · days done`;
    } else caption = 'daily streak, on-the-day days only';

    const rows = board(tab);
    const list = h('ol', { class: 'fr-board' }, ...rows.map((r) => {
      let main, sub = '';
      if (tab === 'day') { main = r.none ? '–' : fmtTime(r.main); sub = r.none ? (r.playing ? 'racing now' : 'not yet') : r.late ? 'late' : ''; }
      else if (tab === 'week') { main = String(r.main); sub = r.main ? fmtTime(r.total) + ' total' : 'none yet'; }
      else { main = String(r.main); sub = 'best ' + r.best; }
      return h('li', { class: 'fr-row' + (r.me ? ' is-me' : '') + (r.rank === 1 && rows.length > 1 ? ' is-top' : '') + (r.none ? ' is-none' : '') },
        h('span', { class: 'fr-rank mono' }, r.rank ? ord(r.rank) : '·'),
        h('span', { class: 'fr-name' }, h('strong', {}, r.name), r.me ? h('span', { class: 'fr-you mono' }, 'you') : null,
          r.missing ? h('span', { class: 'fr-sub mono' }, 'hasn’t synced yet') : null),
        h('span', { class: 'fr-score' }, h('strong', { class: 'mono' }, main), sub ? h('span', { class: 'fr-sub mono' }, sub) : null));
    }));
    const doneToday = !!dailyLog()[today];
    return h('section', { class: 'fr-card panel' },
      chips,
      h('p', { class: 'fr-caption mono' }, caption),
      list,
      !friendList().length ? h('p', { class: 'fr-empty' }, 'Just you so far. Share your code below, or add a friend’s.') : null,
      tab === 'day' && !doneToday ? h('button', { class: 'btn btn--tomato fr-play', onclick: () => { sfx.tap(); location.hash = '#/daily/' + today; } }, 'Play today’s daily') : null);
  }

  // ---- your code and name -------------------------------------------------------------
  function meView(me) {
    const link = location.href.split('#')[0] + '#/friends/' + me.code;
    const text = `Add me on Parlour. My friend code is ${showCode(me.code)}`;
    const copy = h('button', { class: 'btn fr-small', onclick: async () => {
      sfx.tap();
      try { await navigator.clipboard.writeText(showCode(me.code)); haptic(12); toast('Code copied'); }
      catch { toast(showCode(me.code)); }
    }, html: icon.copy + '<span>Copy</span>' });
    const share = navigator.share ? h('button', { class: 'btn btn--teal fr-small', onclick: async () => {
      sfx.tap();
      try { await navigator.share({ title: 'Parlour', text, url: link }); } catch { /* closed */ }
    }, html: icon.share + '<span>Share</span>' }) : null;
    const nameBtn = h('button', { class: 'st-clear', onclick: () => editName(me.name) }, 'Change');
    return h('section', { class: 'fr-card panel fr-me' },
      h('h2', { class: 'set-head mono' }, 'Your friend code'),
      h('p', { class: 'fr-code mono', 'aria-label': 'Friend code ' + me.code.split('').join(' ') }, showCode(me.code)),
      h('div', { class: 'set-btns' }, copy, share),
      h('div', { class: 'fr-me-name' }, h('span', {}, 'Friends see you as ', h('strong', {}, me.name)), nameBtn));
  }

  function editName(cur) {
    sfx.tap();
    const input = h('input', { class: 'fr-input', type: 'text', maxlength: String(NAME_MAX), value: cur, 'aria-label': 'Your name', autocomplete: 'nickname' });
    const save = async () => { if (await rename(input.value)) { sfx.score(2); toast('Name saved'); } else sfx.nope(); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); document.querySelector('.modal .fr-save')?.click(); } });
    modal({ owner: main, title: 'Your name', body: h('div', { class: 'fr-name-edit' }, h('p', {}, 'What friends see on the boards.'), input), buttons: [
      { label: 'Save', kind: 'btn--teal fr-save', onClick: save },
      { label: 'Cancel', dismiss: true }] });
    setTimeout(() => { input.focus(); input.select(); }, 60);
  }

  // ---- adding and the list ----------------------------------------------------------------
  async function doAdd(code) {
    if (busy) return;
    busy = true; addErr = ''; paint();
    const res = await addFriend(code);
    busy = false;
    if (res.ok) {
      pending = '';
      sfx.score(5); haptic([14, 30, 20]);
      toast(`${res.name} added`);
      history.replaceState(null, '', '#/friends');
      unwatch(); unwatch = watchFriends();
    } else { sfx.nope(); haptic(30); addErr = res.why; }
    paint();
  }

  function addView() {
    const input = h('input', { class: 'fr-input mono', type: 'text', inputmode: 'text', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false',
      maxlength: '12', placeholder: 'ABCD-2345', 'aria-label': 'Friend code', value: pending ? showCode(pending) : '' });
    const go = () => { sfx.tap(); doAdd(input.value); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    input.addEventListener('input', () => { pending = tidyCode(input.value); });
    return h('section', { class: 'fr-card panel' },
      h('h2', { class: 'set-head mono' }, 'Add a friend'),
      h('div', { class: 'fr-add' }, input, h('button', { class: 'btn btn--tomato', disabled: busy, onclick: go }, busy ? 'Adding…' : 'Add')),
      addErr ? h('p', { class: 'sync-err mono', role: 'alert' }, addErr) : null,
      h('p', { class: 'fr-hint' }, 'Adding someone puts you on their board too.'));
  }

  // "you 5 · 3 them" over every daily you've both finished
  function h2hLine(uid) {
    const t = headToHead(uid), n = t.w + t.l + t.t;
    if (!n) return h('span', { class: 'fr-sub mono' }, 'no dailies head to head yet');
    return h('span', { class: 'fr-sub mono fr-h2h' + (t.w > t.l ? ' is-up' : t.w < t.l ? ' is-down' : '') },
      `you ${t.w} · ${t.l} them` + (t.t ? ` · ${t.t} tied` : ''));
  }

  function listView() {
    const list = friendList();
    if (!list.length) return null;
    return h('section', { class: 'fr-card panel' },
      h('h2', { class: 'set-head mono' }, 'Friends · head to head'),
      h('ul', { class: 'fr-list' }, ...list.map(f => h('li', {},
        lastSticker(f.uid),
        h('span', { class: 'fr-list-name' }, f.name, h2hLine(f.uid)),
        stickerButton(f),
        h('button', { class: 'st-clear', onclick: () => {
          sfx.tap();
          modal({ owner: main, title: 'Remove ' + f.name + '?', body: 'They leave your boards. You stay on theirs until they remove you. Blocking also stops them adding you again, and reports their name to Parlour’s developer.', buttons: [
            { label: 'Remove', kind: 'btn--tomato', onClick: () => { removeFriend(f.uid); sfx.undo(); toast(f.name + ' removed'); unwatch(); unwatch = watchFriends(); paint(); } },
            { label: 'Block and report', onClick: async () => { const sent = blockFriend(f.uid, f.name); sfx.undo(); unwatch(); unwatch = watchFriends(); paint(); toast(await sent ? f.name + ' blocked and reported' : f.name + ' blocked. The report didn’t send'); } },
            { label: 'Keep', dismiss: true }] });
        } }, 'Remove')))));
  }

  // ---- painting -------------------------------------------------------------------------------
  function paint() {
    const s = syncState(), f = friendsState();
    if (!s.user) return main.replaceChildren(...signedOutView(s));
    if (!f.me) {
      return main.replaceChildren(h('section', { class: 'fr-intro panel' },
        h('p', { class: 'mono fr-wait' }, f.status === 'error' ? f.error : 'Setting up your friend code…'),
        f.status === 'error' ? h('button', { class: 'btn', onclick: () => { sfx.tap(); startFriendsNow(); } }, 'Try again') : null));
    }
    const keep = document.activeElement?.classList.contains('fr-input') ? document.activeElement.selectionStart : null;
    main.replaceChildren(...[togetherCard(), boardView(), addView(), meView(f.me), listView(),
      f.error ? h('p', { class: 'sync-err mono' }, f.error) : null,
      h('p', { class: 'st-foot mono' }, 'Friends see your name, friend code, daily challenge times, the stickers you send them and the games you play together. Nothing else.')].filter(Boolean));
    if (keep != null) { const i = main.querySelector('.fr-add .fr-input'); i?.focus(); i?.setSelectionRange(keep, keep); }
  }

  let ready = false;
  async function whenReady() {
    if (ready || !syncState().user) return;
    ready = true;
    await startFriendsNow();
    const added = await refresh().catch(() => []);
    if (added.length) { sfx.score(4); toast(added.join(', ') + ' added you'); }
    unwatch(); unwatch = watchFriends();
    if (pending && pending.length === 8 && friendsState().me) doAdd(pending);
  }

  warmSync();
  paint();
  whenReady();
  const offSync = onSyncState((s) => { if (!s.user) { ready = false; unwatch(); } paint(); whenReady(); });
  const offFriends = onFriends(() => { if (!document.querySelector('.modal-wrap')) paint(); });
  const offMatches = onMatches(() => { if (!document.querySelector('.modal-wrap')) paint(); });
  return () => { offSync(); offFriends(); offMatches(); unwatch(); };
}
