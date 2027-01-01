'use strict';
/* transitions */
const cover = by('cover'),
  whose = h => {
    const a = h && by(h)?.closest?.('.ch');
    return chapters.find(x => x.a === a) || null;
  };
/* land = where to stop in the chapter, if not at its start: the found place or the reading place. go uses it once */
let land = null;
function go(hash, jump) {
  const t = hash && by(hash),
    c = whose(hash),
    a = c?.a;
  unready();
  uncard();
  fold();
  page.remove('away');
  unglow();
  if (cur !== c) {
    hush();
    chapters.forEach(x => {
      x.a.hidden = x !== c;
      x.leaf?.classList.toggle('cur', x === c);
    });
    cover.hidden = !!c;
    main.hidden = !c;
    page.toggle('front', !c);
    if (c) raiseDock();
    cur = c;
    document.title = c ? c.h + ' · Armchair Articles' : 'Armchair Articles';
    if (!c) scrollTo(0, 0);
  }
  rule();
  /* the arrow titles get their width first: it changes the height of the page, and the place at its end would move later */ if (
    jump !== false
  ) {
    const to = c && land;
    land = null;
    to ? to() : !c || t === a ? scrollTo(0, 0) : t.scrollIntoView();
  }
  settle();
  ends(true);
  label();
  later(keep);
  later(foresee);
  setTimeout(() =>
    later(sweep),
  ); /* a moment later the transition has begun, so the players leave after it and not from a page that is still seen */
  if (!c) later(nudge);
}
const logo = by('logo'),
  big = cover.querySelector('h1'),
  WB = [...big.querySelectorAll('span')],
  WL = [...logo.children];
for (const x of [big.firstElementChild, logo])
  x.addEventListener('click', e => {
    /* a phone has no cross in search: there the logo leads back to what lies under it */
    const back = cur && page.contains('seeking') && touchy.matches;
    if ((cur && !back) || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (back) return unseek();
    unseek();
    scrollTo({ top: 0, behavior: 'smooth' });
  });

/* only one transition runs at a time: move = the one running, move.goal = the chapter it leads to (null = home). A new click doesn't start a second one, it changes the goal of the first */
/* the photos of the first screen of a chapter: at its start, at the reading place or around a found word */
let near1 = null;
const seenFirst = (h, c) => {
  const L = [...c.a.children],
    n =
      near1 && c.a.contains(near1)
        ? L.findIndex(x => x.contains(near1)) - 1
        : !cur && c.id === stopped?.id
          ? stopped.i
          : 0;
  return L.slice(Math.max(0, n), Math.max(0, n) + 3)
    .flatMap(x => [...x.querySelectorAll('figure>img,.reel img.on')])
    .slice(0, 2);
};
let lastPress = null;
addEventListener(
  'pointerdown',
  e => {
    lastPress = e.target.closest?.('.flap,.leaf,#res button,.next a,.in') || null;
    const h = lastPress?.getAttribute('href')?.slice(1);
    /* a moment later: first the press is seen */
    if (h && !move) setTimeout(() => move || makeReady(whose(h)), 60);
  },
  { capture: true, passive: true },
);
/* fresh = the address doesn't say it yet. It is written only when the way begins: a chapter that never came stood in the address before (bug 117) */
function route(h, fresh) {
  const c = whose(h);
  if (move || !c || (c === cur && !page.contains('seeking'))) {
    wishNo++;
    pending = false;
    hold(null);
    return enterPage(h, fresh);
  }
  const start = () => whenDrawn(seenFirst(h, c), 900, lastPress, () => enterPage(h, fresh)),
    left = !cur && flow.finger ? SEEN - performance.now() + pressedAt : 0;
  if (left <= 0) return start();
  /* a quick tap on the picture of the home page: the page leaves as soon as the press is seen, as fast as on a computer, and the picture goes on sinking and tilting on its way. Before, it waited until the picture had sunk, a third of a second, and that felt like loading (bug 121) */
  const mine = ++wishNo;
  pending = true;
  setTimeout(() => mine === wishNo && start(), left);
}
function enterPage(h, fresh) {
  if (fresh && h !== location.hash.slice(1))
    history.pushState(null, '', h ? '#' + h : location.pathname + location.search);
  const c = whose(h),
    under = spot.hidden ? (page.contains('fanned') ? veil : null) : spot,
    shade = under ? +getComputedStyle(under).opacity : 0;
  held = null;
  if (!cur && c && !land && h === c.id) land = toPlace;
  if (!cur && c && anew) opened();
  /* a result of the search always opens like the article from the home page, from below. Also inside the article that is already open */
  if (!move && c && !calm.matches && page.contains('seeking')) return slide(h, undefined, spot);
  unseek();
  if (move) return move.turn(h, c);
  if (calm.matches || c === cur) return go(h);
  /* open search or the chapter list already covers the old chapter, so only the arrival of the new one is shown */
  /* first = there is no reading place, so the article is opened for the first time or again after a long break. It opens slower, from its title: this is how the reader sees that it is the beginning */
  if (!cur !== !c) shade > 0.8 ? go(h) : slide(h, undefined, null, !!c && !stopped && h === c.id);
  else swap(h, null, shade > 0.8);
}
/* the page handles its own links: the browser would jump to the top before the transition */
function visit(h, to = null) {
  land = to;
  route(h, true);
}
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#"]');
  if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  visit(a.getAttribute('href').slice(1));
});
/* an old chapter address turns into the current one */
const address = () => {
  const h = location.hash.slice(1),
    n = h.replace(/^[a-z]+/, x => chapters.find(c => c.was === x)?.id || x);
  if (n !== h) history.replaceState(history.state, '', '#' + n);
  return n;
};
addEventListener('hashchange', () => {
  land = null;
  route(address());
});
history.scrollRestoration = 'manual';
/* the first photos are prepared as soon as the mouse is on a link */
const warmUp = h => {
  const c = whose(h);
  for (const i of c
    ? [...c.a.children]
        .slice(!cur && c.id === stopped?.id ? stopped.i : 0)
        .flatMap(x => [...x.querySelectorAll('img')])
        .slice(0, 2)
    : PICS.map(p => p.a.firstChild)) {
    i.loading = 'eager';
    i.decode().catch(() => {});
  }
};
document.addEventListener('pointerover', e => {
  const a = e.target.closest?.('a[href^="#"]');
  if (a && !a.contains(e.relatedTarget)) warmUp(a.getAttribute('href').slice(1));
});

/* between chapters: like turning a page. The next chapter comes from the right, the previous one from the left, so it is clear that the chapter changed and which way. A jump inside one chapter goes up. arrive = the old chapter is already covered, only the new one moves */
function swap(h, end, arrive) {
  let run = null,
    out = !arrive;
  const no = c => chapters.indexOf(c),
    look = () => {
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
      done();
    };
  const at = (d, k) => (d ? `translateX(${d * far * k}px)` : `translateY(${28 * k}px)`),
    way = () => Math.sign(no(whose(h)) - no(cur));
  const come = d => {
    end ? end() : go(h);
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
    poised([run]);
  };
  const leave = () => {
    const from = look(),
      d = way();
    out = true;
    page.remove('away');
    /* the next chapter is laid out while this one leaves, so nothing heavy is left between them */
    makeReady(whose(h));
    play([from, { opacity: 0, transform: at(d, -0.5) }], Math.max(30, 90 * from.opacity), 'ease-in', () => come(d));
  };
  move = {
    goal: whose(h),
    turn(to, c) {
      h = to;
      end = null;
      move.goal = c;
      if (!c) {
        const now = look();
        run.cancel();
        done();
        return slide(h, now);
      }
      if (c !== cur) {
        if (!out) leave();
        return;
      }
      if (out) {
        out = false;
        play([look(), { opacity: 1, transform: 'none' }], 160, 'ease-out', stop);
      }
      if (h !== c.id || land) go(h);
    },
  };
  arrive ? come(way()) : leave();
}

/* between home and article: one long page that is scrolled by one screen. The home page goes up and the article follows right under it, on the way back it is the reverse. The big title is above both: it shrinks into the logo in the corner, and the white strip behind it shrinks into the header, as titles do on an iPhone. Everything has one curve and one duration, so nothing runs ahead. If you change your mind halfway, it all goes back from the same place.
   via = the open search: it leaves instead of the home page, and the header already stands */
function slide(h, start = { opacity: 1, transform: 'none' }, via = null, first = false) {
  keep();
  if (via) {
    /* first the page is no longer the home page, whose buttons go at once, so the theme button slides back behind the other one */
    page.remove('front');
    page.remove('seeking');
    lock();
    page.remove('away');
    find.blur();
  }
  const H = innerHeight,
    old = via ? null : cur,
    dest = whose(h),
    y0 = scrollY,
    top = by('mast').offsetHeight,
    head = old && !page.contains('away') ? top : 0,
    from = via || (old ? main : cover),
    to = old ? cover : main,
    A = via ? null : spots(old ? WL : WB),
    b = from.getBoundingClientRect(),
    t = { duration: first ? 860 : 500, easing: first ? SOFT : SCROLL, fill: 'both' };
  let back = false,
    wish = null;
  const pale = getComputedStyle(logo.firstElementChild).opacity;
  flow.on = false;
  flow.still = [flow.mx, flow.my];
  if (!via) leaveHome(!old, !!old);
  go(h);
  page.add('sliding');
  if (via) page.add('steady');
  if (old) {
    old.a.hidden = false;
    flow.at = flow.to;
    flow.vat = 0;
    calmed();
    fit();
  } else stir();
  /* the leaving page freezes at its old width and shows only what was on screen */
  const edge = Math.max(0, b.top, head);
  /* a page that moves is a part of the page too and not a layer fixed to the screen: otherwise Safari on an iPhone takes the color for its address bar from it and keeps it (bug 97). So the place the page is scrolled to is added, and the page keeps its length until the end */
  const y1 = scrollY,
    deep = !old && y1 > 0;
  if (deep) document.body.style.minHeight = root.scrollHeight + 'px';
  if (via) digPit();
  /* an article is frozen a little longer than the window: an iPhone shows the page also behind its address bar. Without this there was an empty strip under the bar, and at the end of the motion it jumped into the photo that belongs there (bug 97) */
  const under = 240;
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
  const B = via ? null : spots(cur ? WL : WB),
    far = y => ({ transform: `translateY(${y}px)` }),
    dir = old ? 1 : -1,
    begin = new DOMMatrix(start.transform === 'none' ? '' : start.transform).f,
    blocks = first ? [...cur.a.children].slice(1).filter(x => x.getBoundingClientRect().top < H * 1.2) : [],
    run = [
      from.animate(
        [
          { ...far(begin), opacity: start.opacity },
          { ...far(dir * H), opacity: 1 },
        ],
        t,
      ),
      to.animate([far(-dir * H), far(0)], t),
    ],
    extra = [];
  if (!via) {
    const T = titleFlight(A, B, !dest, t);
    run.push(...T.run);
    extra.push(...T.extra);
    /* a pressed logo is pale, its flight begins with the same letters */
    if (old) T.extra[1].animate([{ opacity: pale }, { opacity: 1 }], 200);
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
  poised([...run, ...rise]);
  move = {
    goal: dest,
    turn(h2, c) {
      if (c === move.goal) {
        wish = c && (h2 !== c.id || land) ? h2 : null;
        return;
      }
      if (!via && c === (back ? dest : old)) {
        wish = null;
        back = !back;
        move.goal = c;
        leaveHome(!!c);
        turnBack(run);
        return;
      }
      wish = h2;
      hurry(run, 2.5);
    },
  };
  run[0].onfinish = () => {
    if (run[0].playState !== 'finished') return;
    from.classList.remove('froze');
    from.scrollTop = 0;
    from.style.cssText = '';
    from.hidden = true;
    if (deep) {
      /* the reader keeps looking at the same line, even if the heights changed on the way */ const x = [
          ...cur.a.children,
        ].find(x => x.getBoundingClientRect().bottom > LINE),
        y = x?.getBoundingClientRect().top;
      main.classList.remove('froze');
      main.scrollTop = 0;
      main.style.cssText = document.body.style.minHeight = '';
      scrollTo(0, y1);
      if (x) scrollBy(0, x.getBoundingClientRect().top - y);
      settle();
    }
    run.forEach(x => x.cancel());
    extra.forEach(x => x.remove());
    if (back) rise.forEach(x => x.cancel());
    if (back) {
      go(old ? old.id : '', false);
      scrollTo(0, y0);
      settle();
    }
    logoBack();
    cover.hidden = !!cur;
    main.hidden = !cur;
    if (cur) calmed();
    chapters.forEach(x => (x.a.hidden = x !== cur));
    done();
    if (wish !== null) route(wish);
  };
}
