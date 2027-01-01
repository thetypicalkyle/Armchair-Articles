'use strict';
/* chapter fan */
const deck = by('deck'),
  leaves = by('leaves'),
  veil = by('veil');
let foldT = 0,
  geo = null,
  hot = -1;
chapters.forEach(c => {
  const T = idx.filter(b => b.c === c && b.th),
    th = (T.find(b => b.th.startsWith('media/')) || T[0])?.th,
    /* our own photo, not one from YouTube: it is always there */ l = el(
      'a',
      'leaf',
      `<span class="fold"><span class="t">${typo(c.h)}</span><span class="tile"><img src="${th}" alt="" loading="lazy"><b>${c.no}</b></span></span>`,
    );
  l.href = '#' + c.id;
  l.onclick = e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    swell(e);
    const goal = chapters[hot] || c;
    if (goal !== cur || move) return visit(goal.id);
    fold();
    scrollTo({ top: 0, behavior: 'smooth' });
  };
  c.leaf = l;
  c.in = l.firstChild;
  leaves.append(l);
});
/* about seven chapters are shown in full size, over and under them come smaller and smaller ones, so it is clear that the list goes on.
   The list is a normal scrolling layer (#pan), and every chapter really lies in it, one under another. So the browser moves them itself, as fast as the screen can show, and exactly as far as the hand. Added to that is only a small correction: the slant, and the smaller rows near the edges. It depends on nothing but how far the list is scrolled, so it is given to the browser in advance as an animation that is driven by the scroll and runs without this code.
   Before, the chapters stood still and the code put all of them in place on every frame, with a new size for each. The browser drew all the letters and photos again every time, 41 of 58 milliseconds of work per frame, and near the ends the list went only half as far as the hand (bug 79).
   Heights are counted in rows from the lower edge of the list. u = where a chapter lies in the layer, rb and rt = how many rows are out of sight under and over the list */
const ROWS = 7,
  LESS = 0.23,
  HALF = 1 / LESS / 2,
  TAIL = 3.4,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  pan = by('pan'),
  rowNow = () => clamp(geo.range - pan.scrollTop / geo.step, 0, geo.range);
/* near an edge the rows get smaller evenly and take less room, so a few more fit there. The closer the list is to its end, the weaker this is, and at the end the last chapter has its full size. v = distance from the edge, R = rows out of sight behind it. The answer: how far the row is moved and its size */
const squeeze = (v, R) => {
  R = Math.min(R, HALF);
  const k = 2 * R * LESS * LESS,
    x = 1 / LESS - R - v;
  if (x <= 0 || !R) return [0, 1];
  const q = Math.min(x, 1 / k);
  return [x - q + (k * q * q) / 2, 1 - k * q];
};
const poseAt = (i, rb) => {
  const { n, V, Z, step, range } = geo,
    u = n - 1 - i + 0.5 - rb,
    [d1, s1] = squeeze(u, rb),
    [d2, s2] = squeeze(Z - u, range - rb),
    y = u + d1 - d2,
    s = s1 * s2,
    t = y / V;
  return {
    x: -(t ** 2) * Math.min(120, innerWidth * 0.07),
    y,
    dy: (u - y) * step,
    turn: -t * (innerWidth < 700 ? 4 : Math.min(6, innerWidth / 200)),
    s,
    o: clamp(s * 1.3 - 0.12, 0, 1),
  };
};
const css = p =>
    `translate(${p.x.toFixed(2)}px,${p.dy.toFixed(2)}px) rotate(${p.turn.toFixed(3)}deg) scale(${Math.max(0.02, p.s).toFixed(4)})`,
  still1 = () => {
    const rb = rowNow();
    chapters.forEach((c, i) => {
      const p = poseAt(i, rb);
      c.leaf.style.transform = css(p);
      c.leaf.style.opacity = p.o.toFixed(3);
    });
  };
/* the browser moves a chapter as a ready picture. A slanted picture is blurred when its pixels are as large as those of the screen, and that is the case on most monitors. So Chrome has to draw it finer. It takes the size from the largest scale in the animation, also when that is never reached: the animation is twice as long as the list, and at its far end the chapter would be this many times larger. Then the letters are as sharp as standing text, at rest and in motion (bug 92) */
const finer = () => (!navigator.userAgentData || devicePixelRatio > 2.5 ? 1 : devicePixelRatio < 2 ? 2 : 1.5);
let tied = false;
/* the heavy part: where every chapter stands at every place of the list. It depends only on the size of the window, so it is made once and ahead of time, and the list opens at once */
let made = '';
const survey = () => {
  const size = [innerWidth, innerHeight, devicePixelRatio].join();
  if (size === made) return;
  made = size;
  const n = chapters.length,
    room = innerHeight - 106,
    best = innerWidth < 700 ? 56 : innerWidth < 1080 ? 66 : 78,
    most = Math.min(n, ROWS, Math.max(3, Math.floor(room / 34 - TAIL))),
    /* on a phone the first row stands two rows lower than it could, so a thumb reaches it (user's decision). The rows keep their size */
    V = innerWidth < 700 ? Math.max(3, most - 2) : most,
    Z = Math.min(n, V + TAIL),
    step = Math.min(best, room / Math.min(n, most + TAIL)),
    range = n - Z;
  leaves.style.setProperty('--s', step - 9 + 'px');
  leaves.style.setProperty('--step', step + 'px');
  pan.style.setProperty('--more', range * step + 'px');
  geo = { n, V, Z, step, range, base: 0 };
  chapters.forEach((c, i) => {
    c.leaf.style.cssText = `--j:${n - 1 - i}`;
    c.tie?.cancel();
  });
  tied = false;
  if (window.ScrollTimeline && range)
    try {
      const timeline = new window.ScrollTimeline({ source: pan }),
        N = Math.ceil(range * 5),
        fine = finer();
      chapters.forEach((c, i) => {
        const P = Array.from({ length: N + 1 }, (_, k) => poseAt(i, range * (1 - k / N)));
        const K = P.map((p, k) => ({ offset: k / N, transform: css(p), opacity: p.o.toFixed(3) })),
          way = { timeline, fill: 'both', easing: 'linear' };
        if (fine > 1) {
          K.forEach(k => (k.offset /= 2));
          K.push({ ...K[N], offset: 1, transform: css({ ...P[N], s: fine }) });
          way.rangeEnd = '200%';
        }
        c.tie = c.leaf.animate(K, way);
      });
      tied = true;
    } catch {}
};
function spread() {
  const j = chapters.length - 1 - Math.max(0, chapters.indexOf(cur));
  survey();
  cancelAnimationFrame(fan.frame);
  fan.frame = fan.a = fan.on = 0;
  light(-1);
  leaves.classList.remove('live');
  chapters.forEach(c => (c.in.style.transform = ''));
  geo.base = pan.clientHeight - parseFloat(getComputedStyle(leaves).bottom);
  pan.scrollTop = (geo.range - clamp(j + 0.5 - geo.Z / 2, 0, geo.range)) * geo.step;
  /* also with the animation: it begins to work only on the next frame */
  still1();
}
/* a browser without such animations (Safari before 26, Firefox): the same correction by hand. The list itself is still moved by the browser */
pan.addEventListener(
  'scroll',
  () => {
    if (!page.contains('fanned')) return;
    if (!tied) still1();
    if (fan.on) wake();
  },
  { passive: true },
);
/* the way out of the button and back into it belongs to the inner part of a chapter, so it doesn't meet the correction. It is counted from where the chapter stands now to the icon of the button */
const gather = () => {
  const rb = rowNow();
  chapters.forEach((c, i) => {
    const p = poseAt(i, rb),
      M = new DOMMatrix()
        .translate(p.x, 0)
        .rotate(p.turn)
        .scale(Math.max(0.02, p.s))
        .inverse()
        .multiply(new DOMMatrix().translate(-20, p.y * geo.step + 39).scale(0.12));
    c.in.style.setProperty('--in', p.s < 0.1 ? 'none' : M.toString());
  });
};
/* like the Dock: the chapter under the mouse grows, its neighbors grow less and move apart, the total height stays the same.
   The pointer only sets the goal (aim), and the fan catches up frame by frame. So a trackpad, which sends uneven movement more often than a mouse, doesn't shake the list.
   y = height of the pointer over the lower edge of the list in rows, a = growth from 0 to 1 */
const fan = { y: 0, a: 0, to: 0, on: 0, frame: 0, then: 0, open: 0 };
/* for each chapter: how much it grows, how far it moves, where its middle and half of its height are */
const grown1 = (y, a, rb) => {
  const P = chapters.map((c, i) => poseAt(i, rb)).reverse(),
    big = P.map(p => p.s * (1 + 0.42 * a * Math.exp(-(((p.y - y) / 1.5) ** 2)))),
    q = P.reduce((x, p) => x + p.s, 0) / big.reduce((x, s) => x + s, 0);
  let h = 0,
    H = 0;
  return P.map((p, j) => {
    const s = big[j] * q,
      m = H + s / 2 - h - p.s / 2;
    h += p.s;
    H += s;
    return { k: p.s > 0.05 ? s / p.s : 1, d: p.s > 0.05 ? m / p.s : 0, y: p.y + m, half: s / 2 };
  }).reverse();
};
const light = i => {
  if (i === hot) return;
  chapters[hot]?.leaf.classList.remove('hot');
  chapters[i]?.leaf.classList.add('hot');
  hot = i;
};
const rowAt = G => {
  let best = -1,
    far = 1.25;
  G.forEach((g, i) => {
    const d = Math.abs(g.y - fan.to) / g.half;
    if (g.half > 0.04 && d < far) {
      far = d;
      best = i;
    }
  });
  return best;
};
const chase = now => {
  const dt = Math.min(50, now - (fan.then || now - 16)),
    q = 1 - Math.exp(-dt / 60),
    rb = rowNow(),
    early = now - fan.open < 420;
  fan.then = now;
  if (!early) {
    fan.y += (fan.to - fan.y) * q;
    fan.a += (fan.on - fan.a) * q;
  }
  const moved = rb !== fan.rb,
    rest = !early && !moved && Math.abs(fan.to - fan.y) < 0.002 && Math.abs(fan.on - fan.a) < 0.002;
  fan.rb = rb;
  if (rest) {
    fan.y = fan.to;
    fan.a = fan.on;
  }
  if (!early) {
    leaves.classList.toggle('live', !rest || fan.a > 0);
    grown1(fan.y, fan.a, rb).forEach((g, i) => {
      const t =
          Math.abs(g.k - 1) < 0.001 && Math.abs(g.d) < 0.001
            ? ''
            : `translateY(${(-g.d * geo.step).toFixed(2)}px) scale(${g.k.toFixed(4)})`,
        c = chapters[i];
      if (c.big !== t) c.in.style.transform = c.big = t;
    });
  }
  if (fan.on) light(rowAt(grown1(fan.to, 1, rb)));
  if (rest) sharpT = setTimeout(() => leaves.classList.remove('busy'), 200);
  fan.frame = rest || !page.contains('fanned') ? 0 : requestAnimationFrame(chase);
};
/* while chapters grow and shrink, their drawing is only stretched. It is drawn anew once, when they have stood still for a moment */
let sharpT = 0;
const wake = () => {
  leaves.classList.add('busy');
  clearTimeout(sharpT);
  if (!fan.frame) {
    fan.then = 0;
    fan.frame = requestAnimationFrame(chase);
  }
};
const aim = y => {
  if (y != null) {
    if (fan.a < 0.01) fan.y = y;
    fan.to = y;
  }
  fan.on = +(y != null);
  light(y == null ? -1 : rowAt(grown1(y, 1, rowNow())));
  wake();
};
const swell = e => {
  if (e.pointerType !== 'mouse' || !page.contains('fanned')) return;
  const y = (geo.base - e.clientY) / geo.step,
    on = y >= 0 && y < geo.Z && e.clientX > innerWidth - Math.min(innerWidth, geo.step * 8);
  if (on || hot >= 0) aim(on ? y : null);
};
addEventListener('pointermove', swell, { passive: true });
veil.addEventListener('wheel', e => e.preventDefault(), { passive: false });
function unfold() {
  clearTimeout(foldT);
  hush();
  uncard();
  /* a list that is still on its way back just turns around where it is. Before, it began anew from the button (bug 107) */
  if (veil.hidden) {
    veil.hidden = pan.hidden = false;
    /* the chapters take their place in the button at once, only the way out of it is a motion */
    leaves.classList.add('set');
    spread();
    gather();
    void leaves.offsetWidth;
    leaves.classList.remove('set');
  }
  page.add('fanned');
  lock();
  page.remove('away');
  fan.open = performance.now();
  label();
  cur?.leaf.focus({ preventScroll: true });
}
function fold() {
  if (!page.contains('fanned')) return;
  gather();
  page.remove('fanned');
  lock();
  leaves.classList.remove('live');
  cancelAnimationFrame(fan.frame);
  fan.frame = 0;
  chapters.forEach(c => (c.in.style.transform = c.big = ''));
  light(-1);
  label();
  clearTimeout(foldT);
  foldT = setTimeout(() => (veil.hidden = pan.hidden = true), 280);
}
/* the corner button closes what is open. With nothing open it is search on the home page and the chapters in an article */
deck.onclick = () =>
  page.contains('seeking')
    ? unseek()
    : !cur
      ? seek()
      : page.contains('fanned')
        ? fold()
        : (dropWish(), whenDrawn(chapters.map(c => c.leaf.querySelector('img')).slice(0, 10), 400, deck, unfold));
function label() {
  const open = page.contains('fanned') || page.contains('seeking'),
    t = open ? 'Close' : cur ? 'Chapters' : 'Search';
  deck.setAttribute('aria-expanded', open);
  deck.setAttribute('aria-label', t);
  deck.title = open ? 'Close (Esc)' : cur ? t : by('ask').title;
}
/* between two lines of the list a click opens the chapter that is lit, not the empty space */
veil.onclick = pan.onclick = e => {
  if (e.target.closest('.leaf')) return;
  const c = chapters[hot];
  c && e.clientX > c.leaf.getBoundingClientRect().left - 8 ? c.leaf.onclick(e) : fold();
};
let sizeT = 0;
addEventListener('resize', () => {
  if (page.contains('fanned')) return spread();
  clearTimeout(sizeT);
  sizeT = setTimeout(() => later(survey), 400);
});
/* the list and search are laid out once in advance, unseen, like a chapter (foresee in motion.js): the very first opening took up to three times as long as the next ones (bug 129) */
const rehearse = () => {
  survey();
  if (!pan.hidden || !spot.hidden) return;
  pan.hidden = spot.hidden = false;
  spread();
  void leaves.offsetWidth;
  pan.hidden = spot.hidden = true;
};
addEventListener('load', () =>
  setTimeout(() => {
    later(rehearse);
    chapters.forEach(c => {
      const i = c.leaf.querySelector('img');
      i.loading = 'eager';
      i.decode().catch(() => {});
    });
  }, 900),
);
