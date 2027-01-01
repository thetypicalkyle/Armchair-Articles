/* the list of the articles with the drafts of this device in it. It runs before the site starts, so the site never knows the difference */
import { dateOf } from '../../scripts/article.js';
import { own } from '../engine/core.js';
import { ARTICLES } from '../engine/library.js';
import { drafts } from './store.js';
export { coverOf, refreshEntry };

const coverOf = (id, article) => {
  const f = end => `media/web/${id}-${end}`;
  return own.has(f('cover.webp'))
    ? { photo: article.cover.photo, large: f('cover.webp'), small: f('cover-400.webp') }
    : null;
};
/* the line of an article in the list says what its draft says */
const refreshEntry = (a, article) => {
  Object.assign(a, {
    title: article.title || 'Untitled',
    words: article.words || '',
    date: dateOf(article.date),
    language: article.language,
    chapters: article.chapters.length,
    cover: coverOf(a.id, article) || a.cover,
  });
};
for (const d of drafts) {
  let a = ARTICLES.find(x => x.id === d.id);
  /* a draft of an article that is not on the site, or not any more */
  if (!a) {
    d.base = 0;
    ARTICLES.push((a = { id: d.id, version: 1 }));
  }
  a.data = d.article;
  a.cover ||= { photo: '', large: '', small: '' };
  refreshEntry(a, d.article);
}
