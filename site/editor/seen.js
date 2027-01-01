/* who can open an article that has been published: everyone, only who has the link, or nobody but the author in the editor.
   On the site (edit/site.json) an article for everyone stands in the list, the others stand aside. One for the link has a page at an address that can't be guessed, a private one has none. Their text and photos lie in the repository all the same, and the repository is public */
import { ROOT } from '../engine/core.js';
import { commit, treeOf } from './github.js';
import { ARTICLES } from '../engine/library.js';
import { askSure } from './window.js';
import { copyLink, tell, working } from './menus.js';
import { connect, pagesFor, published, siteAt, watchSite } from './publish.js';
import { draftFor } from './session.js';
import { keepDraft } from './store.js';
import { SEEN, gonePages, lineFor, place, takeOut, wordsFor } from './places.js';
export { changeSeen, deleteForGood };

const changeSeen = async (a, seen) => {
  if (!(await connect())) return;
  const word = working('One moment');
  let version, entry;
  try {
    await commit('main', `Editor: ${a.id}, ${SEEN[seen].note}`, async head => {
      const site = await siteAt(head),
        there = await treeOf(head),
        was = takeOut(site, a.id);
      if (!was) throw Error('This article is not on the site.');
      entry = lineFor(was.entry, seen);
      place(site, entry, was.no);
      if (!site.list.length) throw Error('One article has to stay for everyone, a site without any shows nothing.');
      const pages = pagesFor(site);
      version = pages.version;
      return [...pages.files, ...gonePages(there, was.entry, pages.files)];
    });
  } catch (e) {
    return word.end(e.message);
  }
  const d = draftFor(a),
    same = !d.published && !d.changed;
  Object.assign(d, { seen, entry, published: d.published || (same ? Date.now() : 0) });
  a.seen = entry.seen;
  a.way = entry.way;
  await keepDraft(d);
  published.done();
  watchSite(version, word, () => (word.end(), sayWhere(a)));
};
const sayWhere = a =>
  a.seen === 'link'
    ? tell('Only people with the link can open it now.', {
        says: 'Copy the link',
        run: () => copyLink(location.origin + ROOT + a.way + '/'),
      })
    : tell(wordsFor(a.seen));
/* only for a private one: first it leaves the eyes of the readers, and then it can go */
const deleteForGood = (a, then) =>
  askSure(
    'Delete this article?',
    'Its text, its versions and its history will be gone from the editor and from the site.',
    'Delete',
    async () => {
      if (!(await connect())) return false;
      await commit('main', `Editor: ${a.id} is deleted`, async head => {
        const site = await siteAt(head),
          there = await treeOf(head),
          was = takeOut(site, a.id);
        delete site.cards[a.id];
        const pages = pagesFor(site);
        return [
          ...pages.files,
          ...(was ? gonePages(there, was.entry, pages.files) : []),
          ...Object.keys(there)
            .filter(p => p.startsWith(`articles/${a.id}/`) || p.startsWith(`media/web/${a.id}-c`))
            .filter(p => /^articles|-(cover(-400)?\.webp|card\.jpg)$/.test(p))
            .map(path => ({ path, gone: true })),
        ];
      });
      ARTICLES.splice(ARTICLES.indexOf(a), 1);
      await then();
    },
  );
