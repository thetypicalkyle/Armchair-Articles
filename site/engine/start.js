/* the start of the page, and the way a new version gets to a reader */
import { bodyClass, cover, el, isDrawn, loaded, main, nap, root, ROOT, spot, view, whenDecoded } from './core.js';
import { loadArticle } from './library.js';
import { chapter } from './state.js';
import { chapterAt, currentAddress, fullAddress, splitAddress, writeAddress } from './address.js';
import { calm, EASE, transition } from './motion.js';
import { loading } from './wait.js';
import { players } from './video.js';
import { middle, PICS } from './home.js';
import { prepareHome, turnIn } from './opening.js';
import { goToPlace, placeIn, seenFrom } from './place.js';
import { firstPhotos, landAt, showPage } from './route.js';
import { restartHeader } from './header.js';
import './theme.js';
import './scrollbar.js';
import './keyboard.js';
import './dock.js';
import './press.js';
import './turning.js';

/* a new version loads by itself: at once on your own computer, on the site when the reader returns after five minutes or more. A page that starts anew in the middle of reading looks broken (bug 72) */

const busy = () =>
  transition ||
  bodyClass.contains('fanned') ||
  !view.hidden ||
  !spot.hidden ||
  players.some(p => (p.v ? !p.v.paused : p.info().state === 1));
const reload = () => location.reload();
addEventListener('pagehide', () => {
  try {
    sessionStorage.at = scrollY + ' ' + currentAddress();
  } catch {}
});
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  let was = null;
  setInterval(async () => {
    try {
      const v = await (await fetch(ROOT + 'stamp.js', { cache: 'no-store' })).text();
      was ??= v;
      if (v !== was && !busy()) reload();
    } catch {}
  }, 1200);
}
let hiddenAt = performance.now();
const reloadIfNew = async () => {
  if (performance.now() - hiddenAt < 3e5) return;
  const m = document.querySelector('meta[name=version]')?.content;
  if (!m || document.hidden || busy()) return;
  try {
    const r = await fetch(ROOT + 'version.txt', { cache: 'no-store' }),
      v = r.ok && (await r.text()).trim();
    if (v && v !== m && sessionStorage.got !== v) {
      sessionStorage.got = v;
      reload();
    }
  } catch {}
};
document.addEventListener('visibilitychange', () => (document.hidden ? (hiddenAt = performance.now()) : reloadIfNew()));
addEventListener('pageshow', e => e.persisted && reloadIfNew());
/* the first page: the home page is complete at once, an article waits for its text */
const showFirstPage = () => {
  const from = currentAddress(),
    h = fullAddress(from),
    c = chapterAt(h),
    /* an address of an article without a chapter opens where the reader stopped */
    resumes = c && !from.includes('#'),
    L = c ? firstPhotos(c, resumes ? seenFrom(c) : 0) : null;
  loading(false);
  document.body.inert = false;
  if (h !== from) writeAddress(h, 'replace');
  if (resumes) landAt({ go: goToPlace });
  showPage(h);
  /* the page of an article gets the home page ready when it has all it needs itself */
  const home = c ? loaded.then(prepareHome) : prepareHome();
  if (!calm.matches) {
    /* the page appears when its first photo, or the covers of the home page, and its letters are here, not piece by piece */
    const x = (chapter ? main : cover).animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 300,
      easing: EASE,
      fill: 'backwards',
    });
    if (!L?.every(isDrawn)) {
      x.pause();
      /* fonts.ready: every letter that is on the page now has its font */
      Promise.all([
        L ? whenDecoded(L, 1500) : Promise.race([home, nap(1500)]),
        Promise.race([document.fonts?.ready, nap(1500)]),
      ]).then(() => {
        x.play();
        if (!chapter) turnIn();
      });
    }
  }
  root.classList.add('run');
  /* after a reload the page opens at the same place */
  try {
    const [, y, was] = /^([\d.]+) (.*)$/.exec(sessionStorage.at || '') || [];
    if (y && was === currentAddress() && performance.getEntriesByType('navigation')[0]?.type !== 'navigate') {
      scrollTo(0, +y);
      restartHeader();
    }
  } catch {}
};
const firstArticle = splitAddress(currentAddress())[0];
if (firstArticle) {
  document.body.inert = true;
  loading(true);
  loadArticle(firstArticle).then(showFirstPage, () => {
    loading(false);
    document.body.inert = false;
    main.append(el('p', 'lost', 'The article did not load. <a href="" target="_self">Try again</a>'));
  });
} else showFirstPage();
addEventListener('load', () =>
  setTimeout(
    () => {
      const s = getComputedStyle(root);
      /* the slanted one stands in tables */
      for (const [kind, f] of [
        ['400', '--text'],
        ['400', '--show'],
        ['400', '--sans'],
        ['italic 600', '--sans'],
      ])
        document.fonts?.load(`${kind} 20px ${s.getPropertyValue(f)}`, 'Жж Aa').catch(() => {});
    },
    /* a returning reader goes straight to the article text */ placeIn(PICS[middle()].d) ? 0 : 600,
  ),
);
