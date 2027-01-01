/* how one page turns into another */
import { apple, bodyClass, byId, cover, find, main, root } from './core.js';
import { chapter, chapters } from './state.js';
import { chapterAt } from './address.js';
import {
  endTransition,
  hurry,
  lockScroll,
  PAGE,
  SCROLL,
  setTransition,
  SOFT,
  startWhenDrawn,
  transition,
  turnBack,
} from './motion.js';
import { makeReady } from './ready.js';
import { fitShelf, flow, moveShelf, partCovers, resetShelf } from './home.js';
import { LINE, savePlace } from './place.js';
import { landing, logoWords, openAddress, showPage, titleWords } from './route.js';
import { logoBack, titleFlight, wordSpots } from './title.js';
import { restartHeader } from './header.js';
import { placeSearch } from './search.js';
export { turnPage, slidePage };

/* only one transition runs at a time: transition = the one running (motion.js), transition.goal = the chapter it leads to (null = home). A new click doesn't start a second one, it changes the goal of the first */
/* between chapters: like turning a page. The next chapter comes from the right, the previous one from the left, so it is clear that the chapter changed and which way. A jump inside one chapter goes up. arrive = the old chapter is already covered, only the new one moves */
function turnPage(h, end, arrive) {
  let run = null,
    out = !arrive;
  const look = () => {
      const s = getComputedStyle(main);
      return { opacity: s.opacity, transform: s.transform };
    },
    far = Math.min(72, innerWidth * 0.12);
  const play = (K, ms, easing, then) => {
      run?.cancel();
      run = main.animate(K, { duration: ms, easing, fill: 'both' });
      run.onfinish = then;
    },
    stop = () => {
      run.cancel();
      endTransition();
    };
  const at = (d, k) => (d ? `translateX(${d * far * k}px)` : `translateY(${28 * k}px)`),
    /* another article is always ahead */
    way = () => {
      const c = chapterAt(h);
      return c.article === chapter.article ? Math.sign(c.no - chapter.no) : 1;
    };
  const come = d => {
    end ? end() : showPage(h);
    out = false;
    play(
      [
        { opacity: 0, transform: at(d, 1) },
        { opacity: 1, transform: 'none' },
      ],
      320,
      SOFT,
      stop,
    );
    startWhenDrawn([run]);
  };
  const leave = () => {
    const from = look(),
      d = way();
    out = true;
    bodyClass.remove('away');
    /* the next chapter is laid out while this one leaves, so nothing heavy is left between them */
    makeReady(chapterAt(h));
    play([from, { opacity: 0, transform: at(d, -0.5) }], Math.max(30, 90 * from.opacity), 'ease-in', () => come(d));
  };
  setTransition({
    goal: chapterAt(h),
    turn(to, c) {
      h = to;
      end = null;
      transition.goal = c;
      if (!c) {
        const now = look();
        run.cancel();
        endTransition();
        return slidePage(h, now);
      }
      if (c !== chapter) {
        if (!out) leave();
        return;
      }
      if (out) {
        out = false;
        play([look(), { opacity: 1, transform: 'none' }], 160, 'ease-out', stop);
      }
      if (h !== c.way || landing) showPage(h);
    },
  });
  arrive ? come(way()) : leave();
}

/* between home and article: one long page that is scrolled by one screen. The home page goes up and the article follows right under it, on the way back it is the reverse. The big title is above both: it shrinks into the logo in the corner, as titles do on an iPhone. The covers part on the way, each with a speed of its own (partCovers in home.js), and nothing cuts them. The caption of the home page is gone before it reaches the title. Everything has one curve and one duration, so nothing runs ahead. If you change your mind halfway, it all goes back from the same place.
   via = the open search: it leaves instead of the home page, and the header already stands */
function slidePage(h, start = { opacity: 1, transform: 'none' }, via = null, first = false) {
  savePlace();
  if (via) {
    /* first the page is no longer the home page, whose buttons go at once, so the theme button slides back behind the other one */
    bodyClass.remove('front');
    bodyClass.remove('seeking');
    lockScroll();
    bodyClass.remove('away');
    find.blur();
  }
  const H = innerHeight,
    old = via ? null : chapter,
    dest = chapterAt(h),
    y0 = scrollY,
    top = byId('mast').offsetHeight,
    head = old && !bodyClass.contains('away') ? top : 0,
    from = via || (old ? main : cover),
    to = old ? cover : main,
    A = via ? null : wordSpots(old ? logoWords : titleWords),
    b = from.getBoundingClientRect(),
    /* there and back in the same time. The covers are seen on the longest part of it: with a curve that begins fast they were gone in a tenth of a second, and on the way back they crept to their places for a third of one */
    t = via
      ? { duration: 500, easing: SCROLL, fill: 'both' }
      : { duration: first ? 860 : 680, easing: PAGE, fill: 'both' };
  let back = false,
    wish = null;
  flow.on = false;
  flow.still = [flow.mx, flow.my];
  showPage(h);
  bodyClass.add('sliding');
  if (via) bodyClass.add('steady');
  if (old) {
    old.a.hidden = false;
    resetShelf();
    fitShelf();
  } else moveShelf();
  /* the leaving page freezes at its old width and shows only what was on screen */
  const edge = Math.max(0, b.top, head);
  /* a page that moves is a part of the page too and not a layer fixed to the screen: otherwise Safari on an iPhone takes the color for its address bar from it and keeps it (bug 97). So the place the page is scrolled to is added, and the page keeps its length until the end */
  const y1 = scrollY,
    deep = !old && y1 > 0;
  if (deep) document.body.style.minHeight = root.scrollHeight + 'px';
  if (via) placeSearch();
  /* an article is frozen a little longer than the window: an iPhone shows the page also behind its address bar. Without this there was an empty strip under the bar, and at the end of the motion it jumped into the photo that belongs there (bug 97) */
  const under = 240,
    /* how far both pages go: as far as the phone shows them, and that is also behind its address bar. They went by the height of the window, so the article stopped there and its upper part vanished behind the bar in one frame (bug 165) */
    reach = H + (apple ? Math.min(under, Math.max(0, window.screen.height - H)) : 0);
  from.style.cssText = `position:absolute;z-index:1;top:${edge + (via ? 0 : y1)}px;left:${b.left}px;width:${b.width}px;height:${H - edge + (via ? -8 : old ? under : 0)}px;overflow:hidden`;
  from.hidden = false;
  from.classList.add('froze');
  from.scrollTop = Math.max(0, edge - b.top);
  /* the article opens in the middle: it is frozen at that place in the same way */
  if (deep) {
    const r = main.getBoundingClientRect();
    main.style.cssText = `position:absolute;z-index:2;top:${top + y1}px;left:${r.left}px;width:${r.width}px;height:${H - top + under}px;overflow:hidden`;
    main.classList.add('froze');
    main.scrollTop = top - r.top;
  }
  const B = via ? null : wordSpots(chapter ? logoWords : titleWords),
    far = y => ({ transform: `translateY(${y}px)` }),
    dir = old ? 1 : -1,
    begin = new DOMMatrix(start.transform === 'none' ? '' : start.transform).f,
    blocks = first ? [...chapter.a.children].slice(1).filter(x => x.getBoundingClientRect().top < H * 1.2) : [],
    run = [
      from.animate(
        [
          { ...far(begin), opacity: start.opacity },
          { ...far(dir * reach), opacity: 1 },
        ],
        t,
      ),
      to.animate([far(-dir * reach), far(0)], t),
    ],
    extra = [];
  if (!via) {
    const T = titleFlight(A, B, !dest, false);
    extra.push(...T.extra);
    /* the words of the home page */
    for (const x of [byId('about'), byId('below')])
      run.push(
        x.animate(
          old
            ? [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }]
            : [{ opacity: 1 }, { opacity: 0, offset: 0.65 }, { opacity: 0 }],
          t,
        ),
      );
    partCovers(run[0].effect.target === cover ? run[0] : run[1], !!old);
    const step = () => {
      if (!T.extra[0].isConnected) return;
      T.draw(run[0].effect.getComputedTiming().progress ?? 0);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  /* the first opening: under the title everything comes one after another */
  const rise = blocks.map((x, i) =>
    x.animate(
      [
        { opacity: 0, transform: 'translateY(46px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 760, delay: 560 + i * 170, easing: SOFT, fill: 'backwards' },
    ),
  );
  startWhenDrawn([...run, ...rise]);
  setTransition({
    goal: dest,
    turn(h2, c) {
      if (c === transition.goal) {
        wish = c && (h2 !== c.way || landing) ? h2 : null;
        return;
      }
      if (!via && c === (back ? dest : old)) {
        wish = null;
        back = !back;
        transition.goal = c;
        turnBack(run);
        return;
      }
      wish = h2;
      hurry(run, 2.5);
    },
  });
  run[0].onfinish = () => {
    if (run[0].playState !== 'finished') return;
    from.classList.remove('froze');
    from.scrollTop = 0;
    from.style.cssText = '';
    from.hidden = true;
    if (deep) {
      /* the reader keeps looking at the same line, even if the heights changed on the way */ const x = [
          ...chapter.a.children,
        ].find(x => x.getBoundingClientRect().bottom > LINE),
        y = x?.getBoundingClientRect().top;
      main.classList.remove('froze');
      main.scrollTop = 0;
      main.style.cssText = document.body.style.minHeight = '';
      scrollTo(0, y1);
      if (x) scrollBy(0, x.getBoundingClientRect().top - y);
      restartHeader();
    }
    run.forEach(x => x.cancel());
    extra.forEach(x => x.remove());
    partCovers(null);
    if (back) rise.forEach(x => x.cancel());
    if (back) {
      showPage(old ? old.way : '', false);
      scrollTo(0, y0);
      restartHeader();
    }
    logoBack();
    cover.hidden = !!chapter;
    main.hidden = !chapter;
    if (chapter) resetShelf();
    chapters.forEach(x => (x.a.hidden = x !== chapter));
    endTransition();
    if (wish !== null) openAddress(wish);
  };
}
