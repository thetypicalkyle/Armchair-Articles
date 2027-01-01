/* the way from an address to what stands on the page */
import {
  bodyClass,
  byId,
  cover,
  firstTime,
  handheld,
  main,
  markOpened,
  pageName,
  ROOT,
  spot,
  whenDecoded,
} from './core.js';
import { guest } from './guest.js';
import { loadArticle } from './library.js';
import { chapter, chapters, putInPage, setChapter } from './state.js';
import { addressOfLink, chapterAt, currentAddress, fullAddress, splitAddress, writeAddress } from './address.js';
import { afterTransition, calm, dissolve, transition } from './motion.js';
import { hideReady, makeReady, prepareNext } from './ready.js';
import { holdPressed, loading, newWish, whenArrived, whenDrawn } from './wait.js';
import { hideHint } from './text.js';
import { dropSparePlayers, pauseVideos } from './video.js';
import { fitArrows } from './article.js';
import { flow } from './home.js';
import { goToPlace, letGoOfPlace, placeIn, savePlace, seenFrom } from './place.js';
import { slidePage, turnPage } from './transitions.js';
import { checkEnd, restartHeader } from './header.js';
import { closeList, labelButton, veil } from './chapters.js';
import { endHighlight } from './highlight.js';
import { closeSearch } from './search.js';
import { raiseDock } from './dock.js';
import { nudge } from './pull.js';
import { pressedAt, SEEN } from './press.js';
export {
  neverMind,
  landing,
  landAt,
  showPage,
  logo,
  bigTitle,
  titleWords,
  logoWords,
  firstPhotos,
  openAddress,
  visit,
  decodeFirstPhotos,
};

/* landing = where to stop in the chapter, if not at its start: the found place or the reading place. node = the block that will be seen there, go = the page gets there. showPage uses it once */
let landing = null;
const landAt = to => (landing = to);
/* h = the address to show, always an exact one (address.js) */
function showPage(h, jump) {
  const c = chapterAt(h);
  hideReady();
  hideHint();
  closeList();
  bodyClass.remove('away');
  endHighlight();
  if (chapter !== c) {
    pauseVideos();
    if (c) {
      putInPage(c.article);
      guest.chapter?.(c);
    }
    chapters.forEach(x => {
      x.a.hidden = x !== c;
      x.leaf?.classList.toggle('cur', x === c);
    });
    cover.hidden = !!c;
    main.hidden = !c;
    bodyClass.toggle('front', !c);
    if (c) raiseDock();
    setChapter(c);
    document.title = c ? c.title + ' · Armchair Articles' : 'Armchair Articles';
    if (!c) scrollTo(0, 0);
  }
  fitArrows();
  /* the arrow titles get their width first: it changes the height of the page, and the place at its end would move later */ if (
    jump !== false
  ) {
    const to = c && landing;
    landing = null;
    to ? to.go() : !c || h === c.way ? scrollTo(0, 0) : (byId(pageName(splitAddress(h)[1])) || main).scrollIntoView();
  }
  restartHeader();
  checkEnd(true);
  labelButton();
  afterTransition(savePlace);
  afterTransition(prepareNext);
  setTimeout(() =>
    afterTransition(dropSparePlayers),
  ); /* a moment later the transition has begun, so the players leave after it and not from a page that is still seen */
  if (!c) afterTransition(nudge);
}
const logo = byId('logo'),
  bigTitle = cover.querySelector('h1'),
  titleWords = [...bigTitle.querySelectorAll('span')],
  logoWords = [...logo.children];
for (const x of [bigTitle.firstElementChild, logo]) {
  x.href = ROOT;
  x.addEventListener('click', e => {
    /* a phone has no cross in search: there the logo leads back to what lies under it */
    const back = chapter && bodyClass.contains('seeking') && handheld.matches;
    if (chapter === undefined || (chapter && !back) || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (back) return closeSearch();
    closeSearch();
    scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/* the photos of the first screen of a chapter: at its start, at the reading place or around a found word */
const firstPhotos = (c, n) =>
    [...c.a.children]
      .slice(n, n + 3)
      .flatMap(x => [...x.querySelectorAll('figure>img,.reel img.on')])
      .slice(0, 2),
  photosSeenFirst = c => {
    const found = landing?.node?.(c);
    return firstPhotos(c, found ? Math.max(0, [...c.a.children].findIndex(x => x.contains(found)) - 1) : seenFrom(c));
  };
let lastPress = null,
  aheadT = 0;
/* the press became a swipe: nothing will open. The chapter that was laid out for it goes away now, while the finger has only begun, and not 0.9 seconds later in the middle of the throw. In a list of 26 chapters a throw takes longer than that, and it stopped there for a moment and then stood at its end */
const neverMind = () => {
  clearTimeout(aheadT);
  if (!transition) hideReady();
};
addEventListener('pointercancel', neverMind);
addEventListener(
  'pointerdown',
  e => {
    lastPress = e.target.closest?.('.flap,.leaf,#res button,.next a,.in') || null;
    const h = addressOfLink(lastPress);
    /* a moment later: first the press is seen */
    clearTimeout(aheadT);
    if (h && !transition) aheadT = setTimeout(() => transition || makeReady(chapterAt(h)), 60);
  },
  { capture: true, passive: true },
);
/* fresh = the address doesn't say it yet. It is written only when the way begins: a chapter that never came stood in the address before (bug 117) */
function openAddress(h, fresh) {
  const a = splitAddress(h)[0];
  /* the article is not here yet: what was pressed waits for its text and its first photos. If it can't come, the browser goes to its page in the usual way and says itself what is wrong */
  if (a && !a.data) {
    whenArrived(
      loadArticle(a).then(() => whenDecoded(photosSeenFirst(chapterAt(h)), 900)),
      lastPress,
      () => openAddress(h, fresh),
      () => (fresh ? location.assign(ROOT + h) : location.reload()),
    );
    return loading(true);
  }
  h = fullAddress(h);
  if (!fresh && h !== currentAddress()) writeAddress(h, 'replace');
  const c = chapterAt(h);
  if (transition || !c || (c === chapter && !bodyClass.contains('seeking'))) {
    newWish(false);
    holdPressed(null);
    return beginTransition(h, fresh);
  }
  const start = () => whenDrawn(photosSeenFirst(c), 900, lastPress, () => beginTransition(h, fresh)),
    left = !chapter && flow.finger ? SEEN - performance.now() + pressedAt : 0;
  if (left <= 0) return start();
  /* a quick tap on the picture of the home page: the page leaves as soon as the press is seen, as fast as on a computer, and the picture goes on sinking and tilting on its way. Before, it waited until the picture had sunk, a third of a second, and that felt like loading (bug 121) */
  const newest = newWish(true);
  setTimeout(() => newest() && start(), left);
}
function beginTransition(h, fresh) {
  if (fresh && h !== currentAddress()) writeAddress(h);
  const c = chapterAt(h),
    under = spot.hidden ? (bodyClass.contains('fanned') ? veil : null) : spot,
    shade = under ? +getComputedStyle(under).opacity : 0;
  letGoOfPlace();
  if (!chapter && c && !landing && h === c.way) landing = { go: goToPlace };
  if (!chapter && c && firstTime) markOpened();
  /* a result of the search always opens like the article from the home page, from below. Also inside the article that is already open */
  if (!transition && c && !calm.matches && bodyClass.contains('seeking')) return slidePage(h, undefined, spot);
  closeSearch();
  if (transition) return transition.turn(h, c);
  if (c === chapter) return showPage(h);
  if (calm.matches) return dissolve(() => showPage(h));
  /* open search or the chapter list already covers the old chapter, so only the arrival of the new one is shown */
  /* first = there is no reading place, so the article is opened for the first time or again after a long break. It opens slower, from its title: this is how the reader sees that it is the beginning */
  if (!chapter !== !c)
    shade > 0.8 ? showPage(h) : slidePage(h, undefined, null, !!c && !placeIn(c.article) && h === c.way);
  else turnPage(h, null, shade > 0.8);
}
/* the page handles its own links: the browser would load the whole page anew */
function visit(h, to = null) {
  landAt(to);
  openAddress(h, true);
}
document.addEventListener('click', e => {
  const h = addressOfLink(e.target.closest?.('a'));
  if (
    h === null ||
    chapter === undefined ||
    e.defaultPrevented ||
    e.button ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    e.altKey
  )
    return;
  e.preventDefault();
  visit(h);
});
history.scrollRestoration = 'manual';
/* the first photos are prepared as soon as the mouse is on a link */
const decodeFirstPhotos = h => {
  const c = chapterAt(h);
  if (!c) return;
  for (const i of [...c.a.children]
    .slice(seenFrom(c))
    .flatMap(x => [...x.querySelectorAll('img')])
    .slice(0, 2)) {
    i.loading = 'eager';
    i.decode().catch(() => {});
  }
};
document.addEventListener('pointerover', e => {
  const a = e.target.closest?.('a'),
    h = addressOfLink(a);
  if (h !== null && !a.contains(e.relatedTarget)) decodeFirstPhotos(h);
});
