/* the article that is being written. Every change goes into its data, and a moment later into the store of this device. The first change of an article that is on the site makes a draft of it, the site itself stays as it is until it is published */
import { article } from '../engine/state.js';
import { blocksOf } from './doc.js';
import { draftOf, keepDraft, storeFails } from './store.js';
export { touch, flush, stateOf, whenChanged, draftFor };

const listeners = [],
  whenChanged = f => listeners.push(f),
  news = () => listeners.forEach(f => f());
/* chapters whose text has changed since it was taken from them: the data of the chapter and its view */
const written = new Map();
let late = 0;
const flush = () => {
  clearTimeout(late);
  late = 0;
  for (const [c, view] of written) c.blocks = blocksOf(view.state.doc).blocks;
  written.clear();
  const d = article && draftOf(article.id);
  return d ? keepDraft(d).then(news) : Promise.resolve();
};
/* the draft of an article. base = the version of the site it was made from */
const draftFor = a => {
  let d = draftOf(a.id);
  if (!d) {
    d = { key: crypto.randomUUID(), id: a.id, article: a.data, base: a.version, changed: 0, published: 0 };
    keepDraft(d);
  }
  return d;
};
/* something has changed in the open article */
const touch = (c, view) => {
  if (c) written.set(c, view);
  const d = draftFor(article);
  d.changed = Date.now();
  article.texts = article.lengths = null;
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
    saving: !!late,
    fails: storeFails,
    is: !d ? 'same' : !d.published && !d.base ? 'new' : d.changed > d.published ? 'changed' : 'same',
  };
};
