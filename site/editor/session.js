/* the article that is being written. Every change goes into its data, and a moment later into the store of this device. The first change of an article that is on the site makes a draft of it, the site itself stays as it is until it is published */
import { article } from '../engine/state.js';
import { blocksOf } from './doc.js';
import { addMoment, momentsOf, sinceMoment } from './moments.js';
import { draftOf, keepDraft, storeFails } from './store.js';
export { touch, flush, save, stateOf, whenChanged, draftFor, remember };

/* a moment of the history comes by itself after so much writing */
const EVERY = 10 * 60e3;

const listeners = [],
  whenChanged = f => listeners.push(f),
  news = () => listeners.forEach(f => f());
/* chapters whose text has changed since it was taken from them: the data of the chapter and its view */
const written = new Map(),
  /* the drafts that have to go into the store. The author can be in another article by then */
  waiting = new Set();
let late = 0;
const flush = () => {
  clearTimeout(late);
  late = 0;
  for (const [c, view] of written) c.blocks = blocksOf(view.state.doc).blocks;
  written.clear();
  /* one that was deleted meanwhile stays deleted */
  const L = [...waiting].filter(d => draftOf(d.id) === d);
  waiting.clear();
  for (const d of L) if (isOpen(d) && sinceMoment(d) > EVERY) addMoment(d, 'auto');
  return Promise.all(L.map(keepDraft)).then(() => L.length && news());
};
/* something was written since the last Save */
const isOpen = d => d.changed > (d.kept || 0);
/* the button Save: Cancel leads back to here */
const save = async (why = 'saved') => {
  await flush();
  const d = article && draftOf(article.id);
  if (!d) return;
  d.kept = Date.now();
  addMoment(d, why);
  await keepDraft(d);
  news();
};
/* how an article was before its first change. Asked when its page comes, before anything can be written */
const starts = new WeakMap();
const remember = a => {
  const d = draftOf(a.id);
  if (!d) {
    if (!starts.has(a)) starts.set(a, JSON.stringify(a.data));
  } else
    /* a draft from another computer comes without its history: it begins here */
    momentsOf(d).then(L => {
      if (L.length) return;
      d.kept = d.changed;
      addMoment(d, 'start');
      news();
    });
};
/* the draft of an article. base = the version of the site it was made from */
const draftFor = a => {
  let d = draftOf(a.id);
  if (!d) {
    d = { key: crypto.randomUUID(), id: a.id, article: a.data, base: a.version, changed: 0, published: 0 };
    d.kept = 0;
    d.same = true;
    addMoment(d, 'start', starts.get(a) || JSON.stringify(a.data));
    d.same = false;
    starts.delete(a);
    keepDraft(d);
  }
  return d;
};
/* something has changed in an article, mostly in the open one */
const touch = (c, view, a = article) => {
  if (c) written.set(c, view);
  const d = draftFor(a);
  waiting.add(d);
  d.changed = Date.now();
  d.same = false;
  a.texts = a.lengths = null;
  clearTimeout(late);
  late = setTimeout(flush, 350);
  news();
};
addEventListener('pagehide', () => late && flush());
document.addEventListener('visibilitychange', () => document.hidden && late && flush());
/* what the bar says: new = never published, changed = other than on the site, same */
const stateOf = a => {
  const d = draftOf(a.id);
  return {
    draft: d,
    open: !!d && isOpen(d),
    fails: storeFails,
    is: !d ? 'same' : !d.published && !d.base ? 'new' : d.changed > d.published && !d.same ? 'changed' : 'same',
  };
};
