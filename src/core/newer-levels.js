// Ink Jars and Ink Belt got new kinds of level after people had already
// played a long way in. Levels a player had reached by then stay exactly as
// they were; the newer kind starts just past them. `<id>.from.<level>` keeps
// that starting number (synced, and the higher of two devices wins).
import { store } from './store.js';

// The first newer level on this difficulty: 1 for someone who has never
// played it.
export function newerFrom(id, level) {
  const kept = store.get(`${id}.from.${level}`);
  if (typeof kept === 'number') return kept;
  const next = store.get(`${id}.next.${level}`, 1), save = store.get('save.' + id);
  const begun = next > 1 || store.get('record.' + id)?.[level]?.played > 0
    || (save && save.level === level && save.from === undefined); // saves from before
  if (!begun) return 1; // not kept until they make a move, so a new phone can still sync first
  store.set(`${id}.from.${level}`, next + 1);
  return next + 1;
}
export function keepFrom(id, level, from) {
  if (from != null && store.get(`${id}.from.${level}`) == null) store.set(`${id}.from.${level}`, from);
}

// Which of a level's new ideas this player hasn't been shown yet. Asking
// counts as showing them.
export function unseen(id, keys) {
  return keys.filter(k => !store.get(`${id}.seen.${k}`) && (store.set(`${id}.seen.${k}`, 1), true));
}
