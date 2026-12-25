// The animals think here, away from the screen, so nothing stutters while a
// long think goes on. See think() in versus.js.
import { rng } from './dice.js';
self.onmessage = async ({ data: { n, id, S, level, seed } }) => {
  const rules = await import(`../games/${id}/rules.js`);
  self.postMessage({ n, move: rules.bot(S, level, rng(seed)) });
};
