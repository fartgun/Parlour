// The weekly Spider race on screen: the race page (#/race), the race game
// itself (#/race/play) and the hub's race button. The deals, weeks and saved
// progress are in core/race.js; friends' results come from core/friends.js.
import { h, topBar, toast } from './core/ui.js';
import { sfx, haptic } from './core/audio.js';
import { store, setStoreScope, fmtTime } from './core/store.js';
import { syncState, onSyncState } from './core/sync.js';
import { friendList, onFriends, refresh, watchFriends, raceBoard, raceTally } from './core/friends.js';
import { thisWeek, weekBefore, isRaceWeek, endsIn, weekDates, raceFor, raceOpening, myRace, raceLog, finishRace, readEntry, setsDone, saveKey, tidyRaces } from './core/race.js';

const go = (hash) => { sfx.tap(); location.hash = hash; };
const racing = () => !!syncState().user && friendList().length > 0;
const suitsText = (n) => n + (n === 1 ? ' suit' : ' suits');
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 >= 11 && n % 100 <= 13 ? 0 : n % 10] || 'th');
const firstName = (s) => s.split(' ')[0].slice(0, 9);

// Friends in this race, best first (without you).
const rivals = (week) => raceBoard(week).filter(r => !r.me);

// ---- the hub's button --------------------------------------------------------
export function raceBanner() {
  const race = raceFor(thisWeek()), mine = myRace(race.week);
  const lead = racing() ? rivals(race.week).find(r => r.state === 'done') : null;
  let sub = `${race.label} · ${endsIn(race.week)}`;
  if (lead && mine.state !== 'done') sub = `${firstName(lead.name)} did it in ${fmtTime(lead.time)}`;
  else if (mine.state === 'playing') sub = `${mine.sets} of 8 sets · ${endsIn(race.week)}`;
  return h('button', { class: 'race-banner panel', 'aria-label': `Weekly Spider race: ${sub}`, onclick: () => go('#/race') },
    h('span', { class: 'race-banner-text' },
      h('strong', {}, 'Weekly Spider race'),
      h('span', { class: 'mono' }, sub)),
    h('span', { class: 'race-banner-go mono' + (mine.state === 'done' ? ' is-done' : '') },
      mine.state === 'done' ? fmtTime(mine.time) : mine.state === 'playing' ? 'Resume' : 'Race'));
}

// ---- the race page -------------------------------------------------------------
export function mount(root, { exit, games }) {
  tidyRaces();
  const art = games.find(g => g.id === 'spider').art;
  const { bar } = topBar({ title: 'Spider race', onBack: exit });
  const main = h('main', { class: 'dl race' });
  root.append(bar, main);

  function card(race, mine) {
    const state = { done: `done in ${fmtTime(mine.time || 0)} · ${mine.moves} moves`, playing: `${mine.sets} of 8 sets cleared`, waiting: 'not started' }[mine.state];
    const again = mine.state === 'done';
    const resume = again ? !!store.get(saveKey(race.week)) : mine.state === 'playing';
    return h('section', { class: 'dl-card panel', style: '--tile-ink:var(--tomato)' },
      h('div', { class: 'dl-art', html: art() }),
      h('div', { class: 'dl-info' },
        h('span', { class: 'dl-date mono' }, `${weekDates(race.week)} · ${endsIn(race.week)}`),
        h('h2', { class: 'dl-name ink-title' }, 'This week'),
        h('div', { class: 'dl-meta' },
          h('span', { class: 'stamp dl-level dl-level--' + race.level }, race.label),
          h('span', { class: 'dl-state mono' }, suitsText(race.suits))),
        h('span', { class: 'dl-state mono' }, state),
        h('button', { class: 'btn dl-play' + (again ? '' : ' btn--tomato'), onclick: () => go('#/race/play') },
          resume ? 'Resume' : again ? 'Play for practice' : 'Start the race')));
  }

  const result = (r) => (r.state === 'done' ? [fmtTime(r.time), `${r.moves} moves`]
    : r.state === 'playing' ? [`${r.sets}/8`, 'sets so far'] : ['–', 'not yet']);

  function standings(week) {
    return h('ol', { class: 'fr-board' }, ...raceBoard(week).map((r) => {
      const [big, small] = result(r);
      return h('li', { class: 'fr-row' + (r.me ? ' is-me' : '') + (r.rank === 1 ? ' is-top' : '') + (r.state === 'waiting' ? ' is-none' : '') },
        h('span', { class: 'fr-rank mono' }, r.rank ? ord(r.rank) : '·'),
        h('span', { class: 'fr-name' }, h('strong', {}, r.name), r.me ? h('span', { class: 'fr-you mono' }, 'you') : null),
        h('span', { class: 'fr-score' }, h('strong', { class: 'mono' }, big), h('span', { class: 'fr-sub mono' }, small)));
    }));
  }

  function boardCard(week) {
    if (!racing()) {
      return h('section', { class: 'fr-card panel' },
        h('h3', { class: 'set-head mono' }, 'Race a friend'),
        h('p', { class: 'race-note' }, syncState().user
          ? 'Swap friend codes and you’ll see each other’s sets and times here as you play.'
          : 'Sign in and swap friend codes, and you’ll see each other’s sets and times here as you play.'),
        h('button', { class: 'btn btn--teal', onclick: () => go('#/friends') }, syncState().user ? 'Add a friend' : 'Open Friends'));
    }
    return h('section', { class: 'fr-card panel' },
      h('h3', { class: 'set-head mono' }, 'Standings'),
      standings(week));
  }

  // last week's result, if anyone on the board played it
  function lastWeek() {
    const week = weekBefore(thisWeek());
    if (!racing() || !isRaceWeek(week)) return null;
    if (!raceBoard(week).some(r => r.state !== 'waiting')) return null;
    return h('section', { class: 'fr-card panel' },
      h('h3', { class: 'set-head mono' }, `Last week · ${raceFor(week).label}`),
      standings(week));
  }

  function tallyCard() {
    const rows = racing() ? friendList().map(f => ({ name: f.name, ...raceTally(f.uid) })).filter(r => r.w + r.l + r.t) : [];
    if (!rows.length) return null;
    return h('section', { class: 'fr-card panel' },
      h('h3', { class: 'set-head mono' }, 'Races won'),
      h('ul', { class: 'fr-list' }, ...rows.map(r => h('li', {},
        h('span', {}, r.name),
        h('span', { class: 'fr-sub mono fr-h2h' + (r.w > r.l ? ' is-up' : r.w < r.l ? ' is-down' : '') },
          `you ${r.w} · ${r.l} them` + (r.t ? ` · ${r.t} tied` : ''))))));
  }

  function pastCard() {
    const now = thisWeek();
    const past = Object.entries(raceLog()).filter(([w]) => w !== now).sort(([a], [b]) => b.localeCompare(a)).slice(0, 8);
    if (!past.length) return null;
    return h('section', { class: 'fr-card panel' },
      h('h3', { class: 'set-head mono' }, 'Your past races'),
      h('ul', { class: 'fr-list' }, ...past.map(([w, r]) => h('li', {},
        h('span', { class: 'fr-list-name' }, weekDates(w), h('span', { class: 'fr-sub mono' }, `${raceFor(w).label} · ${r.moves} moves`)),
        h('strong', { class: 'mono' }, fmtTime(r.time))))));
  }

  function paint() {
    const race = raceFor(thisWeek());
    main.replaceChildren(...[card(race, myRace(race.week)), boardCard(race.week), lastWeek(), tallyCard(), pastCard()].filter(Boolean),
      h('p', { class: 'st-foot mono' }, 'One Spider deal a week, the same for everyone, new every Monday. Every deal can be won. Fastest finish wins, and only your first finish counts. Restarting keeps the clock running.'));
  }
  paint();
  let unwatch = () => {};
  const follow = () => { unwatch(); unwatch = racing() ? watchFriends() : () => {}; if (racing()) refresh().catch(() => {}); };
  follow();
  let user = syncState().user?.uid;
  const offFriends = onFriends(paint);
  const offSync = onSyncState((s) => { if (s.user?.uid !== user) { user = s.user?.uid; follow(); paint(); } });
  return () => { offFriends(); offSync(); unwatch(); };
}

// ---- playing the race -------------------------------------------------------------
// The ordinary Spider game, with its save and records redirected to this
// week's race (store scope) and a strip showing how friends are doing.
export async function mountRaceGame(root) {
  const race = raceFor(thisWeek()), week = race.week;
  const spider = await import('./games/spider/spider.js');
  const prefix = `race.${week}.`;
  setStoreScope({
    map: (k) => (k === 'save.spider' || k.startsWith('save.spider.') || k === 'record.spider' || k === 'spider.suits' ? prefix + k : null),
    preset: { 'spider.suits': race.suits },
  });

  const stage = h('div', { class: 'stage is-daily is-race' });
  root.replaceChildren(stage);
  const strip = h('button', { class: 'streak-strip daily-strip mono', 'aria-label': 'Open the race standings', onclick: () => go('#/race') });

  let now = { time: 0, sets: 0 }; // the game on screen, from its last repaint
  const finished = () => raceLog()[week];
  // the friend to beat: the fastest finisher, otherwise whoever has most sets
  const rival = () => (racing() ? rivals(week).find(r => r.state !== 'waiting') : null);
  const cell = (label, value, cls = '') => h('span', { class: 'ss-cell ' + cls }, h('b', {}, label), h('em', {}, value));

  function rivalCell(done) {
    const r = rival();
    if (!r) return cell('level', race.label);
    const label = 'vs ' + firstName(r.name).toLowerCase();
    if (r.state === 'playing') return cell(label, `${r.sets}/8`, 'race-cell' + (done || now.sets > r.sets ? ' is-ahead' : now.sets < r.sets ? ' is-behind' : ''));
    if (done) return cell(label, done.time < r.time ? 'won' : done.time > r.time ? 'lost' : 'tie', 'race-cell' + (done.time < r.time ? ' is-ahead' : done.time > r.time ? ' is-behind' : ''));
    return cell(label, fmtTime(r.time), 'race-cell ' + (now.time < r.time ? 'is-ahead' : 'is-behind'));
  }
  let painted = '';
  function paintStrip() {
    const done = finished();
    const next = [cell('race', endsIn(week)), rivalCell(done), done ? cell('your time', fmtTime(done.time), 'is-hot') : cell('sets', `${now.sets}/8`, now.sets ? 'is-hot' : '')];
    const html = next.map(c => c.outerHTML).join('');
    if (html === painted) return;
    painted = html;
    strip.replaceChildren(...next);
  }

  function verdict(mine) {
    const others = racing() ? rivals(week) : [];
    const done = others.filter(r => r.state === 'done'); // fastest first
    const lead = done[0];
    if (!lead) return others.length ? 'First to finish. That’s the time to beat.' : 'Your time for this week is in.';
    if (mine < lead.time) return `You beat ${lead.name} by ${fmtTime(lead.time - mine)}.`;
    if (mine > lead.time) return `${lead.name} was ${fmtTime(mine - lead.time)} quicker.`;
    return `Dead heat with ${lead.name}.`;
  }

  let ahead = null;
  const exit = () => { location.hash = '#/race'; };
  const cleanup = spider.mount(stage, { exit, race: {
    suits: race.suits,
    opening: () => raceOpening(race),
    // every move and every second on the clock
    onPaint(game) {
      now = { time: game.time, sets: setsDone(game) };
      const r = rival();
      if (!finished() && r?.state === 'done') {
        const still = now.time < r.time;
        if (ahead && !still) { sfx.nope(); haptic(25); toast(`Past ${r.name}’s ${fmtTime(r.time)}`); }
        ahead = still;
      }
      paintStrip();
    },
    // a win: returns the lines for the win card
    onWin(game) {
      if (!finishRace(week, game)) return { stamp: 'Practice', line: `Your race time stays ${fmtTime(finished().time)}.` };
      paintStrip();
      return { stamp: 'Race done', line: verdict(game.time) };
    },
  } });
  const theirs = stage.querySelector('.streak-strip');
  theirs.after(strip);
  paintStrip();

  const unwatch = racing() ? watchFriends((f, before, after) => {
    if (!strip.isConnected) return;
    const was = readEntry(before?.days?.spider?.[week]), is = readEntry(after?.days?.spider?.[week]);
    if (is.state === 'done' && was.state !== 'done') { sfx.flip(); haptic(15); toast(`${after.name} finished in ${fmtTime(is.time)}`); }
    else if (is.state === 'playing' && is.sets > was.sets) { sfx.flip(); haptic(8); toast(`${after.name} has cleared ${is.sets} of 8`); }
    paintStrip();
  }) : () => {};
  if (racing()) refresh().then(() => strip.isConnected && paintStrip()).catch(() => {});

  return () => {
    unwatch();
    try { cleanup(); } finally { setStoreScope(null); }
  };
}
