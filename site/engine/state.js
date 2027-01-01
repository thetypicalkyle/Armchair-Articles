/* the open article. chapter = the open one, null on the home page, undefined before the first page has been shown */
import { main } from './core.js';
import { buildArticle } from './article.js';
import { listChapters } from './chapters.js';
export { rebuild, chapter, setChapter, article, chapters, chaptersOf, putInPage, source };

let chapter;
const setChapter = c => (chapter = c);
/* article = the one whose chapters lie in the page now, chapters = these chapters. On the home page it is the one that opened last or will open next */
let article = null,
  chapters = [];
/* the chapters as they stand in the page (article.js). They are made once, when somebody needs them for the first time, and stay. null = the text is not here yet */
const chaptersOf = a => a.built || (a.data ? (a.built = buildArticle(a)) : null);
/* puts the chapters of an article into the page */
const putInPage = a => {
  if (a === article) return;
  article = a;
  chapters = chaptersOf(a);
  main.lang = a.language;
  main.replaceChildren(...chapters.map(c => c.a));
  listChapters();
};
/* the chapters are made anew from the data: one was added, moved or removed (the editor). The open one stays open, unless it is the one that is gone */
const rebuild = a => {
  const c = chapter?.article === a && a.data.chapters.indexOf(chapter.data);
  a.built = null;
  if (a !== article) return;
  article = null;
  putInPage(a);
  if (c !== false && c >= 0) {
    setChapter(chapters[c]);
    chapter.a.hidden = false;
  }
};
/* a source of the open article */
const source = k => article.data.sources[k];
