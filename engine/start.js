'use strict';
/* a new version loads by itself: at once on your own computer, on the site when the reader returns after five minutes or more. A page that starts anew in the middle of reading looks broken (bug 72) */
const busy = () =>
  move ||
  page.contains('fanned') ||
  !view.hidden ||
  !spot.hidden ||
  players.some(p => (p.v ? !p.v.paused : p.info().state === 1));
const again = () => location.reload();
addEventListener('pagehide', () => {
  try {
    sessionStorage.at = scrollY + location.hash;
  } catch {}
});
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  let was = null;
  setInterval(async () => {
    try {
      const v = await (await fetch('stamp.js', { cache: 'no-store' })).text();
      was ??= v;
      if (v !== was && !busy()) again();
    } catch {}
  }, 1200);
}
let gone0 = performance.now();
const fresh = async () => {
  if (performance.now() - gone0 < 3e5) return;
  const m = document.querySelector('meta[name=version]')?.content;
  if (!m || !online || document.hidden || busy()) return;
  try {
    const r = await fetch('version.txt', { cache: 'no-store' }),
      v = r.ok && (await r.text()).trim();
    if (v && v !== m && sessionStorage.got !== v) {
      sessionStorage.got = v;
      again();
    }
  } catch {}
};
document.addEventListener('visibilitychange', () => (document.hidden ? (gone0 = performance.now()) : fresh()));
addEventListener('pageshow', e => e.persisted && fresh());
go(address(), !!location.hash);
const wheelReady = coverReady();
if (!calm.matches) {
  /* the page appears when its first photo and its letters are here, not piece by piece */ const x = (
      cur ? main : cover
    ).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: EASE, fill: 'backwards' }),
    L = cur ? seenFirst('', cur) : [PICS[mid()].a.firstChild];
  if (!cur) {
    /* the wheel turns in when all its covers are here */
    x.pause();
    Promise.all([Promise.race([wheelReady, nap(3000)]), Promise.race([document.fonts?.ready, nap(1500)])]).then(() => {
      x.play();
      turnIn();
    });
  } else if (!L.every(drawn)) {
    x.pause();
    /* fonts.ready: every letter that is on the page now has its font */
    Promise.all([decoded(L, 1500), Promise.race([document.fonts?.ready, nap(1500)])]).then(() => x.play());
  }
}
root.classList.add('run');
/* after a reload the page opens at the same place */
try {
  const [, y, h] = /^([\d.]+)(.*)$/.exec(sessionStorage.at || '') || [];
  if (y && h === location.hash && performance.getEntriesByType('navigation')[0]?.type !== 'navigate') {
    scrollTo(0, +y);
    settle();
  }
} catch {}
addEventListener('load', () =>
  setTimeout(
    () => {
      const s = getComputedStyle(root);
      for (const f of ['--text', '--show', '--sans'])
        for (const i of ['', 'italic '])
          document.fonts?.load(`${i}400 20px ${s.getPropertyValue(f)}`, 'Жж Aa').catch(() => {});
    },
    /* a returning reader goes straight to the article text */ stopped ? 0 : 600,
  ),
);
