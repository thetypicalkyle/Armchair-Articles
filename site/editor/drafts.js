/* the copy of the drafts on GitHub, on a branch of their own. They never show on the site, and they can be continued on another computer. The device comes first: everything is there at once, and goes to GitHub a little later */
import { mediaIn, photosIn } from '../../scripts/article.js';
import { photoFile } from '../engine/content.js';
import { own } from '../engine/core.js';
import { blobAt, commit, headOf, treeOf } from './github.js';
import { allMoments } from './moments.js';
import { tell } from './menus.js';
import { whenChanged } from './session.js';
import { dropFile, drafts, fileOf, keepDraft, keepFile, theKey } from './store.js';
export { startDrafts, sendDrafts, forgetDraft, sending };

const BRANCH = 'drafts',
  WAIT = 20e3,
  fileName = d => `drafts/${d.key}.json`,
  filesOf = d => [
    ...photosIn(d.article).flatMap(n => ['', 900, 300].map(w => photoFile(n, w).split('?')[0])),
    ...mediaIn(d.article),
    ...['cover.webp', 'cover-400.webp', 'card.jpg'].map(e => `media/web/${d.id}-${e}`),
  ];
/* state = wait, going, done, fail */
const sending = { state: '', says: '' };
let timer = 0,
  busy = null,
  gone = [];
const sendNow = async () => {
  const L = drafts.filter(d => d.changed > (d.saved || 0));
  if (!theKey() || (!L.length && !gone.length)) return;
  sending.state = 'going';
  const at = Date.now(),
    lost = gone;
  await commit(BRANCH, 'Drafts', async head => {
    const there = head ? await treeOf(head) : {},
      out = lost.filter(p => there[p]).map(path => ({ path, gone: true }));
    for (const d of L) {
      const { saved, ...rest } = d;
      out.push({ path: fileName(d), text: JSON.stringify(rest) });
      for (const f of filesOf(d))
        if (own.has(f) && (!there[f] || /-(cover(-400)?\.webp|card\.jpg)$/.test(f)))
          out.push({ path: f, blob: await fileOf(f) });
    }
    return out;
  });
  gone = gone.filter(x => !lost.includes(x));
  for (const d of L) {
    d.saved = at;
    keepDraft(d);
  }
  sending.state = 'done';
};
const sendDrafts = () =>
  (busy ??= sendNow()
    .catch(e => {
      sending.state = 'fail';
      sending.says = e.message;
    })
    .finally(() => (busy = null)));
const forgetDraft = d => {
  if (!d) return;
  gone.push(fileName(d));
  return sendDrafts();
};
/* drafts of another computer: a newer one takes the place of the older one. When both have changed, both stay */
const fetchDrafts = async () => {
  const head = await headOf(BRANCH);
  if (!head) return;
  const there = await treeOf(head);
  let came = 0;
  for (const path of Object.keys(there).filter(p => p.startsWith('drafts/'))) {
    const d = JSON.parse(await (await blobAt(there[path].sha)).text()),
      mine = drafts.find(x => x.key === d.key);
    if (mine && mine.changed >= d.changed) continue;
    for (const f of filesOf(d)) if (there[f] && !own.has(f)) await keepFile(f, await blobAt(there[f].sha));
    if (mine && mine.changed > (mine.saved || 0)) {
      /* the other one comes as an article of its own */
      Object.assign(d, { key: crypto.randomUUID(), id: d.id + '-other', base: 0, published: 0 });
      d.article.title += ' (other computer)';
    } else if (mine) drafts.splice(drafts.indexOf(mine), 1);
    await keepDraft({ ...d, saved: d.changed });
    came++;
  }
  if (came) tell('There are newer drafts from another computer.', { says: 'Show them', run: () => location.reload() });
};
const startDrafts = async () => {
  const there = [...own.keys()];
  whenChanged(() => {
    if (!theKey() || !drafts.some(d => d.changed > (d.saved || 0))) return;
    if (sending.state !== 'going') sending.state = 'wait';
    clearTimeout(timer);
    timer = setTimeout(sendDrafts, WAIT);
  });
  document.addEventListener('visibilitychange', () => document.hidden && sendDrafts());
  if (theKey()) await fetchDrafts().catch(() => {});
  /* photos and videos that neither a draft nor its history needs any more make room. What came in meanwhile stays */
  const old = (await allMoments(drafts)).map(m => ({ id: '', article: JSON.parse(m.text) })),
    needed = new Set([...drafts, ...old].flatMap(filesOf));
  for (const f of there) if (!needed.has(f)) dropFile(f);
};
