/* reading place: the chapter, the block at the top of the screen and how much of it is already read. Blocks and not pixels, so the place is right on a screen of any size and after the text changes a little */
import { bodyClass, firstTime } from './core.js';
import { ARTICLES } from './library.js';
import { article, chapter, chapters } from './state.js';
import { afterTransition, transition } from './motion.js';
import { fitArrows } from './article.js';
import { restartHeader } from './header.js';
export { placeIn, seenFrom, LINE, savePlace, letGoOfPlace, goToPlace };

const readPlaces = () => {
  try {
    return JSON.parse(localStorage.places) || {};
  } catch {
    return {};
  }
};
let places = readPlaces();
/* before every article had a place of its own, there was one for the whole site */
try {
  if (localStorage.place) {
    places[ARTICLES.find(a => a.first)?.id] ??= JSON.parse(localStorage.place);
    localStorage.places = JSON.stringify(places);
    localStorage.removeItem('place');
  }
} catch {}
/* a place is kept for a week after the last reading. Safari itself erases what a site stored after seven days without a visit, so it is the same on all devices */
const placeIn = a => {
  const p = places[a.id];
  return Date.now() - p?.at < 7 * 864e5 ? p : null;
};
/* the block a chapter will be seen from: on the way from the home page that is the reading place */
const seenFrom = c => {
  const p = chapter ? null : placeIn(c.article);
  return p?.id === c.id ? p.i : 0;
};
const LINE = 84; /* the line under the header where reading goes on */
const savePlace = () => {
  if (!chapter || transition || firstTime) return;
  const L = [...chapter.a.children],
    i = L.findIndex(x => x.getBoundingClientRect().bottom > LINE),
    r = L[i]?.getBoundingClientRect();
  if (!r) return;
  /* the article is read to the end: next time it opens from the start */
  /* another tab can have written the place of another article meanwhile */
  places = { ...places, ...readPlaces() };
  if (chapter === chapters.at(-1) && bodyClass.contains('ended')) delete places[article.id];
  else
    places[article.id] = {
      id: chapter.id,
      i,
      k: scrollY < 40 ? 0 : +((LINE - r.top) / r.height).toFixed(4),
      at: Date.now(),
    };
  try {
    localStorage.places = JSON.stringify(places);
  } catch {}
};
/* returnedTo = the place just returned to. If a font arrives a little later, the lines move and the place is found again, until the reader moves on */
let returnedTo = null;
const letGoOfPlace = () => (returnedTo = null);
const goToPlace = () => {
  const p = (returnedTo ||= { ...placeIn(article) }),
    r = p.id === chapter?.id && chapter.a.children[p.i]?.getBoundingClientRect();
  scrollTo(0, r && (p.i || p.k > 0) ? scrollY + r.top + p.k * r.height - LINE : 0);
};
for (const k of ['wheel', 'touchmove', 'keydown', 'pointerdown'])
  addEventListener(k, letGoOfPlace, { passive: true, capture: true });
document.fonts?.addEventListener?.('loadingdone', () =>
  afterTransition(() => {
    if (returnedTo) {
      /* the arrows at the end of the chapter get their width first, it changes the height of the page */
      fitArrows();
      goToPlace();
      restartHeader();
    }
  }),
);
let keepT = 0;
addEventListener(
  'scroll',
  () => {
    clearTimeout(keepT);
    keepT = setTimeout(savePlace, 250);
  },
  { passive: true },
);
addEventListener('pagehide', savePlace);
document.addEventListener('visibilitychange', () => document.hidden && savePlace());
