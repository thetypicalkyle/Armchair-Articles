/* reading place: the chapter, the block at the top of the screen and how much of it is already read. Blocks and not pixels, so the place is right on a screen of any size and after the text changes a little */
import { bodyClass, firstTime, PLACE } from './core.js';
import { ARTICLES } from './library.js';
import { article, chapter, chapters } from './state.js';
import { afterTransition, transition } from './motion.js';
import { fitArrows } from './article.js';
import { restartHeader } from './header.js';
import { near01 } from './wheel.js';
export { placeIn, lastRead, progressOf, seenFrom, LINE, savePlace, letGoOfPlace, goToPlace };

/* the editor remembers places of its own: who writes an article isn't reading it */
const PLACES = PLACE ? 'placesEdit' : 'places',
  FINISHED = PLACE ? 'finishedEdit' : 'finished';
const readPlaces = () => {
  try {
    return JSON.parse(localStorage[PLACES]) || {};
  } catch {
    return {};
  }
};
let places = readPlaces();
/* before every article had a place of its own, there was one for the whole site */
try {
  if (localStorage.place) {
    places[ARTICLES.find(a => a.first)?.id] ??= JSON.parse(localStorage.place);
    localStorage[PLACES] = JSON.stringify(places);
    localStorage.removeItem('place');
  }
} catch {}
/* a place is kept for a week after the last reading. Safari itself erases what a site stored after seven days without a visit, so it is the same on all devices */
const placeIn = a => {
  const p = places[a.id];
  return Date.now() - p?.at < 7 * 864e5 ? p : null;
};
/* the article that is being read now: the last one where the reader went on from the start and did not reach the end */
const lastRead = () =>
  ARTICLES.filter(a => placeIn(a)?.part > 0).sort((a, b) => places[b.id].at - places[a.id].at)[0] || null;
/* the articles that were read to the end */
let finished = [];
try {
  const was = JSON.parse(localStorage[FINISHED]);
  if (Array.isArray(was)) finished = was;
} catch {}
/* for the label of an article (labels.js). An article that was only opened and stands at its very start is not being read yet, its part is 0. One read to the end stays finished until it is read again from an earlier place. part = null: there is no place in it, opened = something of it was read once */
const progressOf = a => {
  const p = placeIn(a),
    part = p ? p.part || 0 : null,
    done = finished.includes(a.id);
  return { finished: done && !(part > 0 && part < 0.9), part, opened: places[a.id]?.part > 0 || done };
};
/* how much of the article lies before a place, by the length of its text. The text is measured once */
const partRead = (i, k) => {
  const L = (article.lengths ??= chapters.map(c => [...c.a.children].map(x => x.textContent.length))),
    no = chapters.indexOf(chapter),
    sum = A => A.reduce((a, b) => a + b, 0);
  return (sum(L.slice(0, no).map(sum)) + sum(L[no].slice(0, i)) + L[no][i] * near01(k)) / sum(L.map(sum));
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
  if (chapter === chapters.at(-1) && bodyClass.contains('ended')) {
    delete places[article.id];
    if (!finished.includes(article.id)) finished.push(article.id);
  } else {
    const k = scrollY < 40 ? 0 : +((LINE - r.top) / r.height).toFixed(4);
    const begun = i || k || chapter !== chapters[0],
      part = begun ? Math.max(0.001, +partRead(i, k).toFixed(3)) : 0;
    places[article.id] = { id: chapter.id, i, k, part, at: Date.now() };
  }
  try {
    localStorage[PLACES] = JSON.stringify(places);
    localStorage[FINISHED] = JSON.stringify(finished);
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
