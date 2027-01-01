'use strict';
/* viewer over the page: photos, videos and source windows.
   The order is always the same: show opens, shut closes, clean removes every trace. Until the photo is ready the window waits (class wait), so nothing flickers or jumps */
const calm = matchMedia('(prefers-reduced-motion:reduce)'),
  EASE = 'cubic-bezier(.4,0,.2,1)',
  SOFT = 'cubic-bezier(.32,.72,0,1)',
  SCROLL =
    'cubic-bezier(.3,.5,.1,1)'; /* SOFT is the curve of iPhone windows: it answers at once and lands softly. SCROLL is a page pushed with a finger */
const view = by('view'),
  stage = by('stage'),
  cross = by('shut');
let last = null,
  stop = null,
  gone = 0;

/* Back closes the viewer. history.back fires with a delay, so the next opening waits for it, otherwise the late step would close the new window */
let owed = false,
  queued = false;
/* on an iPhone every such step makes Safari bring back its bars, and the page jumps in the middle of the motion. There is no Back button there either, so the step is skipped */
const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (mac && navigator.maxTouchPoints > 1);
const enter = () => {
  if (apple) return;
  if (owed) queued = true;
  else history.pushState({ view: 1 }, '');
};
const leave = () => {
  if (apple) return;
  if (queued) queued = false;
  else {
    owed = true;
    history.back();
  }
};
addEventListener('popstate', () => {
  if (!owed) return shut(false);
  owed = false;
  if (queued) {
    queued = false;
    history.pushState({ view: 1 }, '');
  }
});

/* while a photo is open, its place on the page is empty (class lent). It returns at once, without a fade. A link lends its words, its gray ground stays and shows where they belong, and they come back softly when the window lands */
const lend = i => i.classList.add('lent');
const giveBack = i => {
  if (!i?.classList.contains('lent')) return;
  if (!i.matches('img')) return i.classList.remove('lent');
  i.style.transition = 'transform var(--grow),outline-color var(--grow)';
  i.classList.remove('lent');
  void i.offsetWidth;
  i.style.transition = '';
};

/* Over the very top of a page an iPhone shows only the ground of the page behind the clock, no layer of the site gets up there. So while the dark lies over the top of a page, the ground gets the same dark in the same time (.dusky in viewer.css). Further down the page itself is seen there and the dark covers it (bug 124) */
const shadeTop = on => root.classList.toggle('dusky', !!on && apple && scrollY < 130);
/* something else is opened while a window still closes: the window gets home faster and only then the next one opens. Before, it vanished on its way (bug 107) */
let after = null,
  wordsT = 0;
const whenShut = f => {
  if (!gone) return f();
  after = f;
  hurry([...view.getAnimations({ subtree: true }), ...by('dusk').getAnimations()]);
};
const clean = () => {
  clearTimeout(gone);
  clearTimeout(wordsT);
  gone = 0;
  unzoom();
  shadeTop();
  view.classList.remove('off');
  view.hidden = true;
  lock();
  stage.getAnimations({ subtree: true }).forEach(x => x.cancel());
  stage.className = '';
  view.append(cross);
  stage.replaceChildren();
  view.querySelectorAll('.skin').forEach(x => x.remove());
  stage.style.left = stage.style.top = '';
  giveBack(last);
  settle();
  const f = after;
  after = null;
  f?.();
};
const show = (node, text, from, end) => {
  if (gone) clean();
  unzoom();
  dropWish();
  hold(from);
  hush();
  uncard();
  last = from;
  stop = end;
  stage.replaceChildren(node);
  if (text) stage.append(el('p', '', text));
  stage.append(cross);
  sized.observe(node);
  view.hidden = false;
  lock();
  view.scrollTop = 0;
  enter();
  seat();
  cross.focus({ preventScroll: true });
};
/* the close button stands over the right edge of what is open: the cross itself, not its invisible 44 pixel area, is in line with the edge. On a phone it keeps the margin of the text. Everything stands on whole pixels, otherwise the lines of the cross and the letters are blurred */
const seat = () => {
  const o = stage.firstElementChild;
  if (!o || o === cross || gone) return;
  stood = stands();
  /* while it flies, its place in whole pixels stays as it is. Before, it was forgotten now and then, and the caption and the cross stood a pixel lower (bug 116). When it has arrived, it is looked at again */
  const fly = o.getAnimations().find(a => a.playState !== 'finished');
  if (fly) return void fly.finished.then(seat, () => {});
  stage.style.left = stage.style.top = '';
  const r = o.getBoundingClientRect(),
    s = stage.getBoundingClientRect(),
    [x, y] = [Math.round(r.left), Math.round(r.top)];
  stage.style.left = x - r.left + 'px';
  stage.style.top = y - r.top + 'px';
  cross.style.left = Math.min(x + o.offsetWidth - 30, innerWidth - 50) - (s.left + x - r.left) + 'px';
  cross.style.top = y - 44 - (s.top + y - r.top) + 'px';
};
const sized = new ResizeObserver(seat);
sized.observe(stage);
/* what is open always stands in the middle of the free area: between the bar with the clock and the address bar of an iPhone, or down to the edge when that bar is small. The browser itself lays it out by the height it has at this moment (100dvh in viewer.css), nothing is copied here. Some browsers tell the new height step by step while their bar moves, then the window goes with it. If it is told in one piece, the window goes the rest of the way softly */
let high = innerHeight,
  wide = innerWidth,
  stood = 0,
  keeps = null;
const stands = () => stage.offsetTop + (stage.firstElementChild?.offsetTop || 0);
addEventListener('resize', () => {
  const go = (x, d) =>
    Math.abs(d) > 8 &&
    x.animate([{ translate: `0 ${d}px` }, { translate: '0 0' }], { duration: 300, easing: SOFT, composite: 'add' });
  if (innerWidth === wide && !calm.matches) {
    const d = view.hidden ? 0 : stood - stands();
    go(by('load'), (high - innerHeight) / 2);
    /* a window on its way home doesn't go along: its link stands still too */
    if (gone) {
      keeps?.cancel();
      const at = [{ translate: `0 ${d}px` }, { translate: `0 ${d}px` }];
      keeps = stage.animate(at, { duration: 1e3, composite: 'add' });
    } else go(stage, d);
  }
  [high, wide] = [innerHeight, innerWidth];
  seat();
});
const shut = back => {
  if (view.hidden || gone) return;
  const waiting = stage.classList.contains('wait');
  /* closed in the moment when the opened photo already lies over the one in the article: the one under it leaves the page now and gets its full size at once, and the window flies to that. Before, it grew back under the window, two photos were seen at once, and the end was a jump (bug 103) */
  if (!waiting && last?.matches?.('img')) lend(last);
  hold(null);
  stop?.();
  stop = null;
  view.classList.add('off');
  shadeTop();
  const f = ((!waiting && fly(stage.firstElementChild, last, true, cross)) ||
    [...stage.children].map(x =>
      x.animate([{}, { opacity: 0, transform: 'translateY(14px)' }], {
        duration: calm.matches || waiting ? 1 : 220,
        easing: EASE,
        fill: 'forwards',
      }),
    ))[0];
  /* the same time as the motion, and a little more: some browsers forget to say that a motion has ended */
  gone = setTimeout(clean, f.effect.getComputedTiming().endTime + 80);
  if (last?.matches?.('.ref')) wordsT = setTimeout(giveBack, BACK * LANDED, last);
  const mine = gone;
  f.finished
    .then(() => {
      if (gone !== mine) return;
      clean();
    })
    .catch(() => {});
  last?.focus?.({ preventScroll: true });
  if (back !== false) leave();
};
view.addEventListener('click', e => {
  if (e.target.closest('#shut')) shut();
  else if (dragged) dragged = false;
  else if (e.target.closest('.pic')) tapPhoto(e);
  else if (e.target === view || e.target === stage) shut();
});
/* the wheel and a finger move only the window, the page under it stays still */
const still = e => {
  const n = e.target.closest?.('.note .read') || view;
  if (n.scrollHeight <= n.clientHeight + 1) e.preventDefault();
};
for (const k of ['wheel', 'touchmove']) view.addEventListener(k, still, { passive: false });

/* photo */
const TALL = 5 / 4; /* a photo in the article is never taller than this, the rest is cropped */
/* a photo and the first picture of a video start loading two and a half screens ahead: Safari starts too late on its own, and a video takes its picture right away, even in a chapter that is not open */
const ahead = new IntersectionObserver(
  L =>
    L.forEach(e => {
      if (e.isIntersecting) {
        ahead.unobserve(e.target);
        if (e.target.dataset.poster) e.target.poster = e.target.dataset.poster;
        else e.target.loading = 'eager';
      }
    }),
  { rootMargin: '250% 0px' },
);
const img = b => {
  const i = el('img'),
    c = plain(b.cap),
    [w, h, y = 50] = dim(b.img);
  photo(i, b.img);
  i.alt = c;
  i.loading = 'lazy';
  i.decoding = 'async';
  i.style.setProperty('--ar', w / h);
  i.style.setProperty('--cut', Math.max(TALL, w / h));
  i.style.objectPosition = `50% ${y}%`;
  i.dataset.img = b.img;
  i.dataset.cap = c;
  if (b.s) i.dataset.s = b.s;
  i.tabIndex = 0;
  i.onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      i.click();
    }
  };
  ahead.observe(i);
  return i;
};
const size = (o, w, h) => {
  o.style.setProperty('--w', w + 'px');
  o.style.setProperty('--r', w / h);
};
/* the window waits until the photo is decoded, then shows it together with the caption. The first frames of a large photo are the heavy ones, so it stands still in its place for two frames while the browser prepares it, and only then moves */
/* a picture that is already on the page doesn't wait for anything: before, a busy phone could prepare it for a second while the picture stayed pressed (bug 71). */
const reveal = (i, from) =>
  (from.matches('img') && drawn(from)
    ? Promise.race([i.decode().catch(() => {}), nap(260)])
    : i.decode().catch(() => {})
  ).then(async () => {
    await seenPress();
    const o = i.closest('.pic');
    if (!o?.isConnected || gone || !i.naturalWidth) return false;
    seat();
    /* over the haze of a long loading the photo appears softly */
    const hazy = root.classList.contains('loading');
    const L = fly(o, from, false, cross);
    if (L && !from.matches('img')) lend(from);
    stage.className = L ? 'set' : 'up';
    if (!L) {
      shadeTop(true);
      hold(null);
      return true;
    }
    L.forEach(x => x.pause());
    if (hazy) o.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], 160);
    await (hazy ? nap(170) : tickle());
    await tickle();
    if (!o.isConnected || gone) return false;
    /* the photo of the article disappears only now, when the one over it is surely drawn. The words of a link are gone from the first frame */
    lend(from);
    hold(null);
    stage.className = 'flown';
    shadeTop(true);
    L.forEach(x => x.play());
    return L[0].finished.catch(() => {});
  });
const frame = (c, from, more) => {
  const o = el('div', 'pic', '<div class="core"><img></div>'),
    i = o.querySelector('img');
  i.alt = c;
  i.decoding = 'sync';
  show(o, typo(c) + more, from);
  stage.className = 'wait';
  return i;
};
/* the picture already visible in the article flies out first, so there is no wait. The full size is put over it when it is ready: changing the address of the same picture makes it blink on a phone */
const openPhoto = p => {
  if (gone) return whenShut(() => openPhoto(p));
  const k = p.dataset.img,
    s = p.dataset.s,
    i = frame(p.dataset.cap, p, s ? out(s) : ''),
    small = (p.complete && p.currentSrc) || full(k);
  size(i.closest('.pic'), ...dim(k));
  i.src = small;
  reveal(i, p).then(async ok => {
    if (!ok || small.endsWith(full(k))) return;
    const f = new Image();
    f.src = full(k);
    f.alt = '';
    await f.decode().catch(() => {});
    await tickle();
    if (f.naturalWidth && i.isConnected && !gone) i.after(f);
  });
};

/* everything is prepared in advance: on a computer while the pointer is on a link, on a phone at the moment of touch */
const kept = new Map(),
  load = u => {
    let i = kept.get(u);
    if (!i) {
      i = new Image();
      i.src = u;
      kept.set(u, i);
      i.onerror = () => kept.delete(u);
      if (kept.size > 12) kept.delete(kept.keys().next().value);
    }
    return i;
  };
const ready = (e, hand) => {
  const p = e.closest('[data-img]'),
    a = e.closest('.ref[data-k]');
  if (p && hand) load(full(p.dataset.img));
  if (!a) return;
  const k = a.dataset.k,
    n = !here(k) && note(k, a.textContent);
  if (n?.img) load(full(n.img));
  else if (here(k) && kind(k) === 'photo')
    locate(k)
      .then(load)
      .catch(() => {});
};
let hovering = 0;
main.addEventListener(
  'pointerover',
  e => {
    clearTimeout(hovering);
    hovering = setTimeout(ready, 70, e.target, true);
  },
  { passive: true },
);
main.addEventListener('pointerdown', e => ready(e.target, e.pointerType === 'mouse'), {
  passive: true,
}); /* on a phone the large photo starts to load only when the window has opened, so it doesn't get in the way of the motion */

main.addEventListener('click', e => {
  const p = e.target.closest('[data-img]');
  if (p) return openPhoto(p);
  const a = e.target.closest('.ref[data-k]');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    aimAt(a, e);
    openRef(a.dataset.k, a);
  }
});
