'use strict';
/* reading place: the chapter, the block at the top of the screen and how much of it is already read. Blocks and not pixels, so the place is right on a screen of any size and after the text changes a little */
let stopped = null;
try {
  stopped = JSON.parse(localStorage.place);
} catch {}
/* the place is kept for a week after the last reading. Safari itself erases what a site stored after seven days without a visit, so it is the same on all devices */
if (!(Date.now() - stopped?.at < 7 * 864e5)) stopped = null;
const LINE = 84; /* the line under the header where reading goes on */
/* the picture on the home page leads to the chapter where the reader stopped */
const resume = () => {
  const d = ARTICLES[0];
  d.to = (chapters.find(c => c.id === stopped?.id) || chapters[0]).id;
  PICS.find(p => p.d === d).a.href = '#' + d.to;
};
const keep = () => {
  if (!cur || move || anew) return;
  const L = [...cur.a.children],
    i = L.findIndex(x => x.getBoundingClientRect().bottom > LINE),
    r = L[i]?.getBoundingClientRect();
  if (!r) return;
  /* the article is read to the end: next time it opens from the start */
  stopped =
    cur === chapters.at(-1) && page.contains('ended')
      ? null
      : { id: cur.id, i, k: scrollY < 40 ? 0 : +((LINE - r.top) / r.height).toFixed(4), at: Date.now() };
  try {
    stopped ? (localStorage.place = JSON.stringify(stopped)) : localStorage.removeItem('place');
  } catch {}
  resume();
};
/* held = the place just returned to. If a font arrives a little later, the lines move and the place is found again, until the reader moves on */
let held = null;
const toPlace = () => {
  const p = (held ||= { ...stopped }),
    r = p.id === cur?.id && cur.a.children[p.i]?.getBoundingClientRect();
  scrollTo(0, r && (p.i || p.k > 0) ? scrollY + r.top + p.k * r.height - LINE : 0);
};
for (const k of ['wheel', 'touchmove', 'keydown', 'pointerdown'])
  addEventListener(k, () => (held = null), { passive: true, capture: true });
document.fonts?.addEventListener?.('loadingdone', () =>
  later(() => {
    if (held) {
      toPlace();
      settle();
    }
  }),
);
let keepT = 0;
addEventListener(
  'scroll',
  () => {
    clearTimeout(keepT);
    keepT = setTimeout(keep, 250);
  },
  { passive: true },
);
addEventListener('pagehide', keep);
document.addEventListener('visibilitychange', () => document.hidden && keep());
resume();
