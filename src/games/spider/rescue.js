// Asks the solver, on its own thread, whether a game can still be won, and
// if not, how far back it could have been.
//
// `tables` are the positions of this game, newest first (see tableOf() in
// solver.js). A position you can get to a win from can be won itself, so
// once a win is found the ones before it needn't be looked at: a binary
// search finds the newest winnable position in a handful of solves.
import { solve } from './solver.js';

// Quick first, then thorough, each within a time limit in ms. When dealing
// onto empty columns is allowed, both ways of playing are searched, because
// a search that only looks at full tables finds wins the freer one misses.
const TRIES = [{ width: 60, ms: 1500 }, { width: 400, ms: 5000, full: true }, { width: 400, ms: 5000 }];

function tryToWin(table, strict) {
  for (const { width, ms, full } of TRIES) {
    if (full && strict) continue; // the same as the last one
    const until = Date.now() + ms;
    const { log } = solve(table, { width, strict: strict || full, stop: () => Date.now() > until });
    if (log) return log;
  }
  return null;
}

// Returns { back, log } (back = how many positions ago) or null.
export function findWayBack(tables, strict, onStep = () => {}) {
  const now = tryToWin(tables[0], strict);
  if (now) return { back: 0, log: now };
  if (tables.length < 2) return null;
  let lo = 1, hi = tables.length - 1, found = null, step = 0;
  const steps = Math.ceil(Math.log2(hi - lo + 2));
  while (lo <= hi) {
    onStep(Math.min(++step, steps), steps);
    const mid = (lo + hi) >> 1, log = tryToWin(tables[mid], strict);
    if (log) { found = { back: mid, log }; hi = mid - 1; } else lo = mid + 1;
  }
  return found;
}

// In the worker: one question per worker, then the page ends it.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data }) => {
    const answer = findWayBack(data.tables, data.strict, (step, steps) => self.postMessage({ step, steps }));
    self.postMessage({ answer });
  };
}

// On the page: returns { result: Promise, stop() }.
export function askRescue(tables, strict, onStep) {
  let worker = null, stop = () => {};
  const result = new Promise((resolve, reject) => {
    worker = new Worker(new URL('./rescue.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { if ('answer' in data) { worker.terminate(); resolve(data.answer); } else onStep?.(data.step, data.steps); };
    worker.onerror = (e) => { worker.terminate(); reject(e); };
    worker.postMessage({ tables, strict });
    stop = () => worker.terminate();
  });
  return { result, stop: () => stop() };
}
