/* search */
import { chapterCount } from './content.js';
import { bodyClass, byId, el, find, handheld, mac, pictureUrl, spot } from './core.js';
import { ARTICLES, loadTexts, searchForm, textsOnTheWay } from './library.js';
import { chapter } from './state.js';
import { calm, lockScroll } from './motion.js';
import { hideHint } from './text.js';
import { pauseVideos } from './video.js';
import { magnifyText } from './loupe.js';
import { visit } from './route.js';
import { closeList, deck, labelButton } from './chapters.js';
import { excerpt, highlight } from './highlight.js';
import { seatDock, sinkDock } from './dock.js';
import { FULL_PULL, pullSearch, RESISTANCE } from './pull.js';
export {
  results,
  rowNo,
  rows,
  pickRow,
  searchOpens,
  searchCloses,
  placeSearch,
  openSearch,
  hideT,
  closeSearch,
  showResults,
};

const results = byId('res');
let rowNo = -1,
  focusBefore = null;
const rows = () => [...results.querySelectorAll('button')],
  lightRow = i => {
    if (i !== rowNo) {
      rowNo = i;
      rows().forEach((x, j) => x.classList.toggle('on', j === i));
    }
  },
  pickRow = i => {
    const L = rows();
    if (!L.length) return;
    lightRow((i + L.length) % L.length);
    const x = L[rowNo];
    x.scrollIntoView({ block: 'nearest' });
    magnify(null);
    x.querySelector('img')?.style.setProperty('transform', 'scale(1.1)');
    magnifiedRow = x;
  };
/* magnifier in search: only the block under the pointer reacts, but all of it: photo, title, date or text. The others stay still */
let magnifiedRow = null,
  strength = 0,
  pointerWas = [0, 0];
const settlingRows = new Map();
/* measure everything first, then move everything: otherwise the browser recalculates the page on every word */
const magnifyRow = (b, [x, y], k) => {
  const long = !b.classList.contains('title'),
    T = [...b.querySelectorAll('.t>span,.t>small')].map(t => [t, t.getBoundingClientRect()]);
  for (const [t, r] of T)
    magnifyText(t, k ? x - r.left : null, y - r.top, (long ? 0.09 : 0.17) * k, 130, long ? 60 : 400);
};
const magnify = (x, y) => {
  const b = x != null && rowNo >= 0 ? rows()[rowNo] : null;
  if (!b && !magnifiedRow && !settlingRows.size) return;
  /* the block the pointer has left settles over a few frames. Every letter with its own transition would be ten times as heavy */
  if (magnifiedRow && magnifiedRow !== b) {
    const i = magnifiedRow.querySelector('img');
    if (i) i.style.transform = '';
    settlingRows.set(magnifiedRow, [pointerWas, strength]);
  }
  settlingRows.delete(b);
  for (const [f, [p, k]] of settlingRows) {
    const z = k * 0.68;
    magnifyRow(f, p, z < 0.05 ? 0 : z);
    z < 0.05 ? settlingRows.delete(f) : settlingRows.set(f, [p, z]);
  }
  if (magnifiedRow !== b) strength = 0;
  magnifiedRow = b;
  if (b) {
    pointerWas = [x, y];
    strength += (1 - strength) * 0.3;
    const i = b.querySelector('img');
    if (i && !calm.matches) i.style.transform = 'scale(1.07)';
    magnifyRow(b, pointerWas, strength);
  }
  if (settlingRows.size || (b && strength < 0.98)) trailSoon();
};
let mouseY = null,
  mouseX = 0,
  trailFrame = 0;
const trailSoon = () =>
  (trailFrame ||= requestAnimationFrame(() => {
    trailFrame = 0;
    mouseY != null ? magnify(mouseX, mouseY) : magnify(null);
  }));
/* the state of the page while search is open. searchOpens and searchCloses are the only two places where it changes. The buttons: dock.js */
const searchOpens = () => {
    if (!chapter && handheld.matches) sinkDock(true);
    bodyClass.add('seeking');
    lockScroll();
    labelButton();
  },
  searchCloses = () => {
    seatDock(0);
    if (!chapter && handheld.matches) sinkDock(false);
    bodyClass.remove('seeking');
    lockScroll();
    labelButton();
  };
/* search lies in the page at the place it is scrolled to (search.css) */
const searchPlace = byId('pit');
let searchAt = 0;
const placeSearch = () => searchPlace.style.setProperty('--at', (searchAt = scrollY) + 'px');
addEventListener('resize', () => bodyClass.contains('seeking') && placeSearch());
/* nothing may move the page under search. An iPhone wants to bring the field into view when its keyboard comes, and moves the page or only its own view of it. Then the logo stood a little too high with its top cut off. The field is in view already, so the page goes back (bug 136) */
const holdPage = () =>
  bodyClass.contains('seeking') &&
  window.visualViewport.scale < 1.01 &&
  Math.abs(Math.max(0, scrollY) - searchAt) + window.visualViewport.offsetTop > 0.5 &&
  scrollTo(0, searchAt);
addEventListener('scroll', holdPage, { passive: true });
window.visualViewport.addEventListener('scroll', holdPage);
const openSearch = () => {
  if (bodyClass.contains('seeking') || pullSearch(true)) return;
  focusBefore = document.activeElement.closest('#fan') ? deck : document.activeElement;
  pauseVideos();
  hideHint();
  clearTimeout(hideT);
  const over = bodyClass.contains('fanned');
  spot.classList.toggle('over', over);
  if (spot.hidden) spot.classList.add('off');
  placeSearch();
  spot.hidden = false;
  void spot.offsetWidth;
  spot.classList.remove('off');
  closeList();
  bodyClass.remove('away');
  searchOpens();
  find.value = '';
  find.focus({ preventScroll: true });
  showResults();
};
/* in an article search is left the same way as on the home page: pulled down, or with a tap on the logo. The page of search follows the finger, and after some effort it goes (--down in motion.css) */
const closingMotion = y => {
  spot.classList.toggle('hand', y > 0);
  spot.style.setProperty('--down', y.toFixed(1) + 'px');
};
/* nothing under search moves: a finger or the wheel scrolls only the results, and only when there is something to scroll. The browser has to be told at the very first movement, later it doesn't listen. A pull down at the start of the results belongs to pull.js */
{
  let y0 = 0,
    mine = false;
  spot.addEventListener(
    'touchstart',
    e => {
      y0 = e.touches[0].clientY;
      mine =
        !!chapter &&
        handheld.matches &&
        e.touches.length === 1 &&
        !(results.contains(e.target) && results.scrollTop > 0);
    },
    { passive: true },
  );
  const still = e => {
    const inside = results.contains(e.target) && results.scrollHeight > results.clientHeight + 1,
      pulled = e.touches && results.scrollTop <= 0 && e.touches[0].clientY > y0;
    if ((!inside || pulled) && e.cancelable && !(e.touches?.length > 1)) e.preventDefault();
  };
  for (const k of ['wheel', 'touchmove']) spot.addEventListener(k, still, { passive: false });
  spot.addEventListener(
    'touchmove',
    e => {
      const d = e.touches[0].clientY - y0;
      if (!mine || spot.classList.contains('off') || (d < 7 && !spot.classList.contains('hand'))) return;
      find.blur();
      closingMotion(Math.max(0.1, d * RESISTANCE));
      if (d < FULL_PULL) return;
      mine = false;
      spot.classList.remove('hand');
      closeSearch();
    },
    { passive: true },
  );
  for (const k of ['touchend', 'touchcancel'])
    spot.addEventListener(k, () => mine && ((mine = false), closingMotion(0)));
}
let hideT = 0;
const closeSearch = () => {
  if (spot.hidden || spot.classList.contains('off') || pullSearch(false)) return;
  /* over = it came without a motion, from the chapters. It still leaves with one */ spot.classList.remove('over');
  void spot.offsetWidth;
  spot.classList.add('off');
  searchCloses();
  clearTimeout(hideT);
  hideT = setTimeout(
    () => {
      spot.hidden = true;
      spot.classList.remove('off');
      closingMotion(0);
    },
    calm.matches ? 0 : 260,
  );
  focusBefore?.focus?.({ preventScroll: true });
};
const drawThumb = u => {
  const i = el('img');
  i.src = u;
  i.alt = '';
  i.loading = 'lazy';
  return i;
};
/* a word from the chapter title is found at the start of the chapter, everything else stands in the middle of the screen */
const openFound = (way, at, w) => {
  const node = c => (at < 0 ? c.a.firstChild : c.nodes[at]);
  visit(way, {
    node,
    go() {
      const n = node(chapter);
      if (at < 0) scrollTo(0, 0);
      else n.scrollIntoView({ block: 'center' });
      highlight(n, chapter.a, w);
    },
  });
};
function showResults() {
  /* inside an article only it is searched, on the home page all of them */
  const where = chapter ? [chapter.article] : ARTICLES,
    q = searchForm(find.value.trim()),
    stem = q.split(/\s+/).map(x => (x.length > 5 ? x.slice(0, -2) : x.length > 4 ? x.slice(0, -1) : x));
  results.innerHTML = '';
  results.scrollTop = 0;
  rowNo = -1;
  const line = (kind, picture, n, open) => {
    const x = el('button', kind),
      t = el('span', 't'),
      u = pictureUrl(picture);
    x.type = 'button';
    if (u) x.append(drawThumb(u));
    t.append(n);
    x.append(t);
    x.onclick = open;
    return x;
  };
  /* search is empty until something is typed. Meanwhile the texts come */
  if (!q) return loadTexts(where, () => find.value.trim() && showResults());
  /* the home page searches articles: by title and by the text inside */
  if (!chapter) {
    const L = q.split(/\s+/),
      A = ARTICLES.filter(a => L.every(x => a.words.includes(x)));
    A.forEach(a => {
      const x = line('title art', a.cover, excerpt(a.title, searchForm(a.title), L, true), () => visit(a.id + '/'));
      x.lastChild.append(el('small', '', `${a.date[1]}&ensp;${chapterCount(a)}&ensp;(${a.language.toUpperCase()})`));
      results.append(x);
    });
  }
  if (q.length < 2) return;
  const w = stem;
  /* the chapter and the place in it share one block: chapter title on top, text below. If the word is only in the title, the start of the chapter is shown */
  for (const a of where)
    for (const c of a.texts || []) {
      const top = c.found[0],
        hits = c.found.filter(f => w.every(x => f.k.includes(x))),
        L = hits
          .filter(f => f !== top)
          .sort((a, z) => (z.kind === 'heading') - (a.kind === 'heading'))
          .slice(0, 6);
      if (!L.length && hits.length)
        L.push({ ...(c.found.find(f => f.kind === 'text') || top), at: -1, photo: '', youtube: '' });
      for (const f of L) {
        const x = line('', f, excerpt(f.says, f.k, w, f.kind === 'heading'), () =>
            openFound(`${a.id}/#${c.id}`, f.at, w),
          ),
          name = el('small');
        name.append(excerpt(top.says, top.k, w, true));
        x.querySelector('.t').prepend(name);
        results.append(x);
      }
    }
  /* as long as texts are on their way, nothing can be said about them */
  if (!rows().length && !textsOnTheWay) results.append(el('p', '', 'Nothing found'));
}
if (mac) byId('ask').title = 'Search (⌘ K)';
find.oninput = showResults;
byId('ask').onclick = openSearch;
results.onpointermove = e => {
  if (e.pointerType !== 'mouse') return;
  mouseY = e.clientY;
  mouseX = e.clientX;
  lightRow(rows().indexOf(e.target.closest('button')));
  trailSoon();
};
results.onpointerleave = () => {
  mouseY = null;
  lightRow(-1);
  magnify(null);
};
results.onscroll = trailSoon;
spot.addEventListener('mousedown', e => {
  if (e.target === spot) closeSearch();
});
