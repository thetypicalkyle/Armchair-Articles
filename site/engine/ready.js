/* what will be needed next is made ready in advance: the article in front, the chapters beside the open one */
import { bodyClass, loaded, main, spot, view } from './core.js';
import { guest } from './guest.js';
import { loadArticle } from './library.js';
import { article, chapter, chapters, putInPage } from './state.js';
import { chapterAt } from './address.js';
import { transition } from './motion.js';
import { scrolledAt } from './video.js';
import { isStill, middle, PICS } from './home.js';
import { decodeFirstPhotos } from './route.js';
export { askAhead, hideReady, makeReady, prepareNext };

/* a page that is about to be opened is laid out in advance, unseen: while the finger is still down, or while the page before it leaves. Then nothing heavy is left for the moment when it comes */
let readyT = 0;
const hideReady = () => {
    clearTimeout(readyT);
    for (const x of document.querySelectorAll('.soon')) {
      x.classList.remove('soon');
      x.hidden = true;
      if (x === main) chapters.forEach(c => (c.a.hidden = c !== chapter));
    }
  },
  makeReady = c => {
    if (!c || c === chapter || !c.a.hidden) return;
    hideReady();
    if (c.article !== article) {
      /* the chapters of another article take the place of this one only when nobody sees them */
      if (chapter) return;
      putInPage(c.article);
    }
    guest.chapter?.(c);
    c.a.hidden = false;
    const x = main.hidden ? main : c.a;
    x.classList.add('soon');
    x.hidden = false;
    readyT = setTimeout(hideReady, 900);
  };
/* the texts of the article that comes to the front and of the ones beside it. They are small and cost the page nothing, so they are asked for while the wheel still turns. Before, an article was asked for only when the wheel stood, and a quick click had to wait for it */
const askAhead = no =>
  loaded.then(async () => {
    for (const k of [0, 1, -1]) await loadArticle(PICS.at((no + k) % PICS.length).d).catch(() => {});
  });
/* a long chapter takes its longest time when it is laid out for the very first time. So the ones beside the open chapter, and on the home page the one that opens from there, are laid out once in advance, one at a time, while nothing moves and nobody touches the page */
let prepareT = 0;
const prepareNext = (after = 700) => {
  clearTimeout(prepareT);
  const again = () => prepareNext(after);
  /* the article in front comes as soon as the home page has all it needs */
  const front = PICS[middle()].d;
  if (!chapter && !front.data) return loaded.then(() => loadArticle(front)).then(again, () => {});
  prepareT = setTimeout(() => {
    if (
      transition ||
      !view.hidden ||
      !spot.hidden ||
      bodyClass.contains('fanned') ||
      (chapter ? performance.now() - Math.max(scrolledAt, touchedAt) < 600 : !isStill())
    )
      return again();
    const i = chapters.indexOf(chapter),
      c = (chapter ? [chapters[i + 1], chapters[i - 1]] : [chapterAt(front.id + '/')]).find(c => c && !c.known);
    if (!c) return;
    c.known = true;
    makeReady(c);
    void c.a.offsetHeight;
    hideReady();
    /* and its first two photos are loaded and decoded: a finger, unlike a mouse, gives no time for that (bug 121) */
    decodeFirstPhotos(c.way);
    again();
  }, after);
};
let touchedAt = 0;
for (const k of ['pointerdown', 'wheel', 'keydown'])
  addEventListener(k, () => (touchedAt = performance.now()), { passive: true });
