// "Your Parlour so far": a look back over everything the records already
// hold. Nothing new is stored for it, apart from `recap.seen`, the New Year
// whose hub banner has been opened. Reached from the Stats screen all year,
// and from a banner on the hub in the New Year theme's season.
import { h, topBar, toast } from './core/ui.js';
import { sfx, haptic } from './core/audio.js';
import { icon } from './core/icons.js';
import { store, fmtTime } from './core/store.js';
import { GAME_META, getRecord } from './core/stats.js';
import { SEASONS } from './core/settings.js';
import { progress, seal, inkFor } from './core/achievements.js';
import { dailySummary } from './daily.js';
import { raceLog } from './core/race.js';
import { critter } from './core/critters.js';

const plural = (n, one, many = one + 's') => `${n.toLocaleString()} ${n === 1 ? one : many}`;

// Everything the screen says, worked out from the records. Wins in dailies
// and races are kept apart from a game's own records, so they have lines of
// their own and aren't in the totals.
export function recap() {
  const games = [];
  let streak = null, quick = null;
  for (const [id, meta] of Object.entries(GAME_META)) {
    const g = { id, name: meta.name, played: 0, won: 0, topWon: false };
    meta.levels.forEach(([lv, label], i) => {
      const r = getRecord(id, lv);
      g.played += r.played; g.won += r.won;
      if (r.won && i === meta.levels.length - 1) g.topWon = true;
      if (r.bestStreak > 1 && r.bestStreak > (streak?.n || 0)) streak = { n: r.bestStreak, id, name: meta.name, label };
      if (r.won && r.bestTime > 0 && r.bestTime < (quick?.time ?? Infinity)) quick = { time: r.bestTime, id, name: meta.name, label };
    });
    games.push(g);
  }
  const sum = (k) => games.reduce((n, g) => n + g[k], 0);
  const badges = progress(), daily = dailySummary();
  return {
    played: sum('played'), won: sum('won'), streak, quick,
    top: games.filter(g => g.played).sort((a, b) => b.played - a.played || b.won - a.won),
    untried: games.filter(g => !g.played), unbeaten: games.filter(g => g.played && !g.topWon),
    hardest: games.filter(g => g.topWon).length, count: games.length,
    daily: { done: daily.done, best: Math.max(daily.best, daily.streak) },
    races: Object.keys(raceLog()).length,
    badges: badges.length, earned: badges.filter(b => b.at).sort((a, b) => (a.at < b.at ? 1 : -1)),
  };
}
const anything = (r) => r.played || r.daily.done || r.races;

export function recapText(r) {
  const lines = [`My Parlour so far: ${plural(r.played, 'game')} played, ${r.won.toLocaleString()} won.`];
  if (r.top[0]) lines.push(`Most played: ${r.top[0].name}.`);
  if (r.streak) lines.push(`Best streak: ${r.streak.n} in a row at ${r.streak.name}, ${r.streak.label}.`);
  if (r.quick) lines.push(`Quickest win: ${fmtTime(r.quick.time)} at ${r.quick.name}, ${r.quick.label}.`);
  if (r.daily.done) lines.push(`Dailies done: ${r.daily.done}.`);
  lines.push(`Badges: ${r.earned.length} of ${r.badges}.`);
  return lines.join('\n');
}
async function share(r) {
  sfx.tap();
  const text = recapText(r), url = location.origin + location.pathname;
  try {
    if (navigator.share) return await navigator.share({ title: 'My Parlour so far', text, url });
    await navigator.clipboard.writeText(text + '\n' + url);
    toast('Copied, ready to paste');
  } catch (e) {
    if (e?.name !== 'AbortError') { sfx.nope(); toast('Couldn’t share from this browser'); }
  }
}

// ---- the hub's banner --------------------------------------------------------
// The New Year a date belongs to: late December counts towards the next one.
const newYear = (d = new Date()) => d.getFullYear() + (d.getMonth() === 11 ? 1 : 0);
export function recapBanner() {
  const now = new Date();
  if (!SEASONS.newyear.open(now.getMonth(), now.getDate()) || store.get('recap.seen') === newYear(now)) return null;
  const r = recap();
  if (r.played < 5) return null; // too little to look back on
  return h('button', { class: 'race-banner recap-banner panel', onclick: () => { sfx.tap(); location.hash = '#/recap'; } },
    h('span', { class: 'race-banner-text' },
      h('strong', {}, 'Your Parlour so far'),
      h('span', { class: 'mono' }, `${plural(r.played, 'game')}, looked back on`)),
    h('span', { class: 'race-banner-go mono' }, 'Open'));
}

// ---- the screen ----------------------------------------------------------------
export function mount(root, { exit, games }) {
  const now = new Date();
  if (SEASONS.newyear.open(now.getMonth(), now.getDate()) && store.get('recap.seen') !== newYear(now)) store.set('recap.seen', newYear(now));
  const r = recap(), of = Object.fromEntries(games.map(g => [g.id, g]));
  const { bar } = topBar({ title: 'So far', onBack: exit });
  const main = h('main', { class: 'st recap' });
  root.append(bar, main);
  const play = (id) => { sfx.tap(); location.hash = '#/' + id; };
  const card = (title, ...kids) => h('section', { class: 'rc-card panel' }, h('h2', { class: 'set-head mono' }, title), ...kids);

  const cover = h('section', { class: 'rc-cover panel' },
    h('span', { class: 'rc-critter', html: critter() }),
    h('span', { class: 'mono rc-date' }, now.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })),
    h('h2', { class: 'ink-title' }, 'Your Parlour so far'),
    h('p', { class: 'rc-big' }, h('strong', {}, r.played.toLocaleString()), h('span', {}, r.played === 1 ? 'game played' : 'games played')),
    h('p', { class: 'rc-sub' }, r.played ? `You won ${r.won.toLocaleString()} of them. That’s ${Math.round(100 * r.won / r.played)}%.` : 'Nothing finished yet. Win or lose a game and it shows up here.'));

  const most = () => {
    const [g, ...rest] = r.top, top = [g, ...rest].slice(0, 5);
    return card('Most played',
      h('button', { class: 'rc-most', 'aria-label': `Play ${g.name}`, onclick: () => play(g.id) },
        h('span', { class: 'rc-art', style: `--tile-ink:${of[g.id]?.ink || 'var(--mustard)'}`, html: of[g.id]?.art() || '' }),
        h('span', { class: 'rc-most-text' }, h('strong', {}, g.name), h('span', { class: 'mono' }, `${plural(g.played, 'game')}, ${g.won} won`))),
      top.length > 1 ? h('ol', { class: 'rc-bars' }, ...top.map(x => h('li', {},
        h('span', { class: 'rc-bar-name' }, x.name),
        h('span', { class: 'rc-bar' }, h('i', { style: `width:${Math.max(3, 100 * x.played / g.played).toFixed(1)}%` })),
        h('b', { class: 'mono' }, String(x.played))))) : null);
  };

  const fact = (big, title, sub) => h('li', {}, h('strong', { class: 'rc-num' }, big), h('span', { class: 'rc-fact' }, h('b', {}, title), h('span', {}, sub)));
  const facts = [
    r.streak && fact(String(r.streak.n), 'wins in a row', `${r.streak.name}, ${r.streak.label}`),
    r.quick && fact(fmtTime(r.quick.time), 'quickest win', `${r.quick.name}, ${r.quick.label}`),
    r.hardest && fact(String(r.hardest), r.hardest === 1 ? 'game beaten at its hardest' : 'games beaten at their hardest', `out of ${r.count}`),
    r.daily.done && fact(String(r.daily.done), r.daily.done === 1 ? 'daily done' : 'dailies done', r.daily.best ? `best streak ${plural(r.daily.best, 'day')}` : 'all caught up later'),
    r.races && fact(String(r.races), r.races === 1 ? 'Spider race finished' : 'Spider races finished', 'one deal a week'),
  ].filter(Boolean);

  const badges = () => card('Badges',
    h('button', { class: 'rc-badges', onclick: () => { sfx.tap(); location.hash = '#/achievements'; } },
      h('span', { class: 'rc-badge-count' }, h('strong', {}, String(r.earned.length)), h('span', { class: 'mono' }, `of ${r.badges}`)),
      h('span', { class: 'rc-seals' }, ...r.earned.slice(0, 3).map(a => h('span', {},
        h('span', { class: 'rc-seal', html: seal(a, inkFor(a, a.group === 'all' ? null : of[a.group]?.ink)) }), h('em', {}, a.name))))));

  // something to go on with: games never opened, then ones not beaten at the top
  const next = () => {
    const fresh = r.untried.length > 0, list = (fresh ? r.untried : r.unbeaten).filter(g => of[g.id]).slice(0, 3);
    if (!list.length) return null;
    return card(fresh ? 'Still to try' : 'Still to beat at the top level',
      h('div', { class: 'rc-next' }, ...list.map(g => h('button', { class: 'rc-try', onclick: () => play(g.id) },
        h('span', { class: 'rc-art', style: `--tile-ink:${of[g.id].ink}`, html: of[g.id].art() }), h('strong', {}, g.name)))));
  };

  main.append(...[cover,
    r.top.length ? most() : null,
    facts.length ? card('Best of it', h('ul', { class: 'rc-facts' }, ...facts)) : null,
    r.earned.length ? badges() : null,
    next(),
    anything(r) ? h('button', { class: 'btn btn--tomato rc-share', html: icon.share + '<span>Share it</span>', onclick: () => share(r) }) : null,
    h('p', { class: 'st-foot mono' }, 'Worked out from your stats. Dailies and races are counted on their own, not in the games played.'),
  ].filter(Boolean));
  if (r.played) haptic(12);
  return () => {};
}
