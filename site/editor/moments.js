/* the history of a draft: how its text stood at certain moments. A moment: at = when, why = start (before the first change), saved (the button Save), published, auto (by itself, now and then while writing), before (just before something took the text away), text = the whole article, auto = the names of chapters that are not fixed yet (names.js), same = the site has the same text.
   They lie on this device beside the draft, and nothing that was written is ever lost by a press */
import { dropMoments, keepMoments, readMoments } from './store.js';
export { momentsOf, addMoment, forgetSame, lastSave, loseMoments, sinceMoment, allMoments };

const MOST = 80,
  lists = new Map(),
  times = new Map();
let line = Promise.resolve();
const momentsOf = async d => {
  if (!lists.has(d.key)) lists.set(d.key, (await readMoments(d.key).catch(() => null)) || []);
  return lists.get(d.key);
};
/* the text is taken at once, the writing waits for its turn */
const addMoment = (d, why, text = JSON.stringify(d.article)) => {
  const m = { at: Date.now(), why, text, auto: [...(d.auto || [])], same: !!d.same };
  times.set(d.key, m.at);
  return (line = line.then(async () => {
    const L = await momentsOf(d),
      last = L.at(-1);
    if (last?.text === text) {
      /* nothing new was written: the moment gets the stronger name */
      if (why === 'auto' || why === 'before') return last;
      Object.assign(last, m);
    } else L.push(m);
    while (L.length > MOST) {
      const i = L.findIndex(x => x.why === 'auto' || x.why === 'before');
      L.splice(Math.max(0, i), 1);
    }
    await keepMoments(d.key, L);
    return m;
  }));
};
/* where Cancel leads */
const lastSave = async d => {
  await line;
  return (await momentsOf(d)).findLast(m => ['start', 'saved', 'published'].includes(m.why));
};
/* the site has got another text, so no older moment is like it */
const forgetSame = async d => {
  await line;
  for (const m of await momentsOf(d)) m.same = false;
};
const loseMoments = d => {
  lists.delete(d.key);
  return (line = line.then(() => dropMoments(d.key)));
};
/* the clock starts when a draft is written in for the first time today */
const sinceMoment = d => {
  if (!times.has(d.key)) times.set(d.key, Date.now());
  return Date.now() - times.get(d.key);
};
const allMoments = async drafts => (await Promise.all(drafts.map(momentsOf))).flat();
