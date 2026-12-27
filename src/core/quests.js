// Keeps track of the weekly quests (the rules are in quest-rules.js). Games
// need no code of their own: every counted win is noted here through onWin().
//
// quest.wins.<week>  { time: 'game level' }, every win of that week, so two
//                    devices' wins add up exactly when they sync
// quest.done         { '<week>/<n>': date }, each one a pawprint for good
// quest.seen         { season: prints } when the player last looked
import { store } from './store.js';
import { GAME_META, onWin } from './stats.js';
import { noteFeat, announce } from './achievements.js';
import { dailyLog } from '../daily.js';
import { SEASONS, weekOf, dayOf, daysOf, questsFor, seasonOf, printsIn, movedIn, nextIn } from './quest-rules.js';
import { seasonPortrait } from './season-art.js';

const WINS = 'quest.wins.';
const done = () => store.get('quest.done', {});
export const thisWeek = () => weekOf(new Date());
export const thisSeason = () => seasonOf(thisWeek());
export const prints = (season) => printsIn(season, done());

const kindOf = {};
function counted(week) {
  const log = dailyLog(), days = daysOf(week);
  return {
    dailies: days.filter(d => log[d]).length,
    wins: Object.entries(store.get(WINS + week, {})).map(([t, what]) => {
      const [game, level] = what.split(' ');
      return { game, kind: kindOf[game], rank: GAME_META[game]?.levels.findIndex(([id]) => id === level) ?? 0, day: dayOf(new Date(parseInt(t, 36))) };
    }),
  };
}

// This week's three, with how far along each is. One that has been finished
// stays finished, whatever else changes.
export function progress(week = thisWeek()) {
  const c = counted(week), got = done();
  return questsFor(week).map((q, i) => {
    const isDone = !!got[`${week}/${i}`];
    return { ...q, isDone, n: isDone ? q.goal : Math.min(q.goal, q.count(c)),
      parts: q.parts?.(c).map(p => ({ ...p, done: p.done || isDone })),
      games: q.games?.map(id => ({ id, done: c.wins.some(w => w.game === id) })) };
  });
}

// Leave a print for whatever has been finished: this week, or an earlier one
// whose wins have only now arrived from another device. Returns the new ones.
export function settle() {
  const now = thisWeek(), weeks = new Set([now]);
  for (const k of Object.keys(localStorage)) if (k.startsWith('pp.' + WINS)) weeks.add(k.slice(3 + WINS.length));
  const got = done(), fresh = [];
  for (const week of weeks) {
    const c = counted(week);
    questsFor(week).forEach((q, i) => {
      if (got[`${week}/${i}`] || q.count(c) < q.goal) return;
      got[`${week}/${i}`] = new Date().toISOString();
      fresh.push({ ...q, season: seasonOf(week) });
    });
  }
  if (fresh.length) {
    store.set('quest.done', got);
    noteFeat('quests.done', Object.keys(got).length);
    noteFeat('quests.dragons', SEASONS.filter(s => !nextIn(s, printsIn(s, got))).length);
  }
  // a month on, a week's list of wins has nothing left to tell
  const old = weekOf(new Date(Date.now() - 28 * 864e5));
  for (const week of weeks) if (week < old) store.del(WINS + week);
  return fresh;
}

// ---- who has moved in ------------------------------------------------------------
export const seenPrints = () => store.get('quest.seen', {});
export const newcomers = () => SEASONS.filter(s => { const was = seenPrints()[s.id] || 0, n = prints(s); return s.animals.some(a => a.at > was && a.at <= n); });
export function markSeen() {
  const was = seenPrints(), next = { ...was };
  for (const s of SEASONS) { const n = prints(s); if (n > (was[s.id] || 0)) next[s.id] = n; }
  if (JSON.stringify(next) !== JSON.stringify(was)) store.set('quest.seen', next);
}

// ---- noticing --------------------------------------------------------------------
const more = (n) => `${n} more ${n === 1 ? 'print' : 'prints'}`;
export const article = (name) => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name.toLowerCase();
export const nextLine = (season, n = prints(season)) => {
  const next = nextIn(season, n);
  return next ? `${more(next.at - n)} until ${next.id === 'lovebirds' ? 'the lovebirds move' : article(next.name) + ' moves'} in` : `Everyone’s home for ${season.id}`;
};
export function startQuests(games) {
  for (const g of games) kindOf[g.id] = g.kind;
  settle();
  window.addEventListener('parlour:synced', () => settle());
  onWin(({ game, level }) => {
    const key = WINS + thisWeek();
    store.set(key, { ...store.get(key, {}), [Date.now().toString(36)]: `${game} ${level}` });
    const fresh = settle();
    fresh.forEach((q, i) => {
      const n = prints(q.season) - (fresh.length - 1 - i); // two at once: each says its own
      const here = movedIn(q.season, n).find(a => a.at === n);
      announce({ html: here ? seasonPortrait(here.id) : paw('var(--tomato)'), label: here ? 'Someone new' : 'Quest done',
        name: here ? `${here.name} moved in` : q.id === 'spotlight' ? 'Two out of three' : q.text, desc: here ? 'Say hello in the forest.' : nextLine(q.season, n) + '.' });
    });
  });
}

// A pawprint, the mark each finished quest leaves.
export const paw = (ink, cls = '') => `<svg class="qs-paw ${cls}" viewBox="0 0 48 48" aria-hidden="true"><g style="fill:${ink};stroke:var(--ink);stroke-width:2.6;stroke-linejoin:round">
  <path d="M24 22c7 0 13 7 13 13 0 5-4 7-7 6-2-.6-4-1-6-1s-4 .4-6 1c-3 1-7-1-7-6 0-6 6-13 13-13z"/><ellipse cx="8.5" cy="21" rx="4.2" ry="5.8" transform="rotate(-24 8.5 21)"/><ellipse cx="18" cy="11" rx="4.4" ry="6.2" transform="rotate(-8 18 11)"/><ellipse cx="30" cy="11" rx="4.4" ry="6.2" transform="rotate(8 30 11)"/><ellipse cx="39.5" cy="21" rx="4.2" ry="5.8" transform="rotate(24 39.5 21)"/></g></svg>`;
