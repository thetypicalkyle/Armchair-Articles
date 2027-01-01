/* chapter fan */
import { faceOf } from './content.js';
import { bodyClass, byId, el, handheld, loaded, pictureUrl, spot } from './core.js';
import { chapter, chapters } from './state.js';
import { afterTransition, lockScroll, springPath, transition } from './motion.js';
import { dropWish, whenDrawn } from './wait.js';
import { hideHint, typography } from './text.js';
import { pauseVideos } from './video.js';
import { visit } from './route.js';
import { fan, followPointer, lightUp, litNo, wakeFan } from './fan.js';
import { closeSearch, openSearch } from './search.js';
export { deck, leaves, veil, listSize, listChapters, clamp, pan, rowNow, poseAt, closeList, labelButton };

const deck = byId('deck'),
  leaves = byId('leaves'),
  veil = byId('veil');
let foldT = 0,
  listSize = null;
const leafOf = c => {
  const u = pictureUrl(faceOf(c.article.data.chapters[c.no - 1])),
    l = el(
      'a',
      'leaf',
      `<span class="fold"><span class="t">${typography(c.title)}</span><span class="tile">${u ? `<img src="${u}" alt="" loading="lazy">` : `<i>${c.title.match(/[\p{L}\p{N}]/u)?.[0] || ''}</i>`}<b>${c.no}</b></span></span>`,
    );
  l.href = '#' + c.id;
  l.onclick = e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    followPointer(e);
    const goal = chapters[litNo] || c;
    if (goal !== chapter || transition) return visit(goal.way);
    closeList();
    scrollTo({ top: 0, behavior: 'smooth' });
  };
  c.leaf = l;
  c.in = l.firstChild;
  return l;
};
/* the list of the open article (library.js) */
const listChapters = () => {
  leaves.replaceChildren(...chapters.map(c => c.leaf || leafOf(c)));
  surveyedFor = '';
  loaded.then(() => setTimeout(inAdvance, 900));
};
/* about seven chapters are shown in full size, over and under them come smaller and smaller ones, so it is clear that the list goes on.
   The list is a normal scrolling layer (#pan), and every chapter really lies in it, one under another. So the browser moves them itself, as fast as the screen can show, and exactly as far as the hand. Added to that is only a small correction: the slant, and the smaller rows near the edges. It depends on nothing but how far the list is scrolled, so it is given to the browser in advance as an animation that is driven by the scroll and runs without this code.
   Before, the chapters stood still and the code put all of them in place on every frame, with a new size for each. The browser drew all the letters and photos again every time, 41 of 58 milliseconds of work per frame, and near the ends the list went only half as far as the hand (bug 79).
   Heights are counted in rows from the lower edge of the list. u = where a chapter lies in the layer, rb and rt = how many rows are out of sight under and over the list */
const ROWS = 7,
  LESS = 0.23,
  HALF = 1 / LESS / 2,
  TAIL = 3.4,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  pan = byId('pan'),
  rowNow = () => clamp(listSize.range - pan.scrollTop / listSize.step, 0, listSize.range);
/* near an edge the rows get smaller evenly and take less room, so a few more fit there. The closer the list is to its end, the weaker this is, and at the end the last chapter has its full size. v = distance from the edge, R = rows out of sight behind it. The answer: how far the row is moved and its size */
const squeezeAtEdge = (v, R) => {
  R = Math.min(R, HALF);
  const k = 2 * R * LESS * LESS,
    x = 1 / LESS - R - v;
  if (x <= 0 || !R) return [0, 1];
  const q = Math.min(x, 1 / k);
  return [x - q + (k * q * q) / 2, 1 - k * q];
};
const poseAt = (i, rb) => {
  const { n, V, Z, step, range } = listSize,
    u = n - 1 - i + 0.5 - rb,
    [d1, s1] = squeezeAtEdge(u, rb),
    [d2, s2] = squeezeAtEdge(Z - u, range - rb),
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
const poseStyle = p =>
    `translate(${p.x.toFixed(2)}px,${p.dy.toFixed(2)}px) rotate(${p.turn.toFixed(3)}deg) scale(${Math.max(0.02, p.s).toFixed(4)})`,
  drawStill = () => {
    const rb = rowNow();
    chapters.forEach((c, i) => {
      const p = poseAt(i, rb);
      c.leaf.style.transform = poseStyle(p);
      c.leaf.style.opacity = p.o.toFixed(3);
    });
  };
/* the browser moves a chapter as a ready picture. A slanted picture is blurred when its pixels are as large as those of the screen, and that is the case on most monitors. So Chrome has to draw it finer. It takes the size from the largest scale in the animation, also when that is never reached: the animation is twice as long as the list, and at its far end the chapter would be this many times larger. Then the letters are as sharp as standing text, at rest and in motion (bug 92) */
const drawScale = () => (!navigator.userAgentData || devicePixelRatio > 2.5 ? 1 : devicePixelRatio < 2 ? 2 : 1.5);
let scrollDriven = false;
/* only the points between which the way is not straight, and nothing of a chapter that can't be seen. The browser carries all points of all chapters through every frame of the scroll. An article of 26 chapters had 2300 of them, and Safari fell behind a long throw (bug of 1 January 2027). UNSEEN = the error nobody sees: half a pixel, a part of a degree, of the size and of the opacity */
const UNSEEN = { x: 0.4, dy: 0.4, turn: 0.08, s: 0.002, o: 0.02 },
  bendsOf = P => {
    const K = [0],
      wrong = (a, b) => {
        for (let i = a + 1; i < b; i++)
          for (const k in UNSEEN)
            if (
              (P[i].o || k === 'o') &&
              Math.abs(P[a][k] + ((P[b][k] - P[a][k]) * (i - a)) / (b - a) - P[i][k]) > UNSEEN[k]
            )
              return true;
      };
    for (let b = 2; b < P.length; b++) if (wrong(K.at(-1), b)) K.push(b - 1);
    return [...K, P.length - 1];
  };
/* the heavy part: where every chapter stands at every place of the list. It depends only on the size of the window, so it is made once and ahead of time, and the list opens at once */
let surveyedFor = '';
const measureList = () => {
  const size = [innerWidth, innerHeight, devicePixelRatio].join();
  if (size === surveyedFor || !chapters.length) return;
  surveyedFor = size;
  const n = chapters.length,
    room = innerHeight - 106,
    small = innerWidth < 700,
    best = small ? Math.min(74, innerWidth * 0.163) : innerWidth < 1080 ? 66 : 78,
    most = Math.min(n, ROWS, Math.max(3, Math.floor(room / 34 - TAIL))),
    /* on a phone there are two rows fewer, and the rows are larger: a thumb reaches all of them and the eye sees what it is about to press (user's decisions) */
    V = small ? Math.max(3, most - 2) : most,
    Z = Math.min(n, V + TAIL),
    step = Math.min(best, (room - (small ? 30 : 0)) / Z),
    range = n - Z;
  leaves.style.setProperty('--s', step - 9 + 'px');
  leaves.style.setProperty('--step', step + 'px');
  pan.style.setProperty('--more', range * step + 'px');
  listSize = { n, V, Z, step, range, base: 0 };
  chapters.forEach((c, i) => {
    c.leaf.style.cssText = `--j:${n - 1 - i}`;
    c.tie?.cancel();
  });
  scrollDriven = false;
  if (window.ScrollTimeline && range)
    try {
      const timeline = new window.ScrollTimeline({ source: pan }),
        N = Math.ceil(range * 8),
        fine = drawScale();
      chapters.forEach((c, i) => {
        const P = Array.from({ length: N + 1 }, (_, k) => poseAt(i, range * (1 - k / N)));
        const K = bendsOf(P).map(k => ({ offset: k / N, transform: poseStyle(P[k]), opacity: P[k].o.toFixed(3) })),
          way = { timeline, fill: 'both', easing: 'linear' };
        if (fine > 1) {
          K.forEach(k => (k.offset /= 2));
          K.push({ ...K.at(-1), offset: 1, transform: poseStyle({ ...P[N], s: fine }) });
          way.rangeEnd = '200%';
        }
        c.tie = c.leaf.animate(K, way);
      });
      scrollDriven = true;
    } catch {}
};
function spreadList() {
  const j = chapters.length - 1 - Math.max(0, chapters.indexOf(chapter));
  measureList();
  cancelAnimationFrame(fan.frame);
  fan.frame = fan.a = fan.on = 0;
  lightUp(-1);
  leaves.classList.remove('live');
  chapters.forEach(c => (c.in.style.transform = ''));
  listSize.base = pan.clientHeight - parseFloat(getComputedStyle(leaves).bottom);
  pan.scrollTop = (listSize.range - clamp(j + 0.5 - listSize.Z / 2, 0, listSize.range)) * listSize.step;
  /* also with the animation: it begins to work only on the next frame */
  drawStill();
}
/* a browser without such animations (Safari before 26, Firefox): the same correction by hand. The list itself is still moved by the browser */
pan.addEventListener(
  'scroll',
  () => {
    if (!bodyClass.contains('fanned')) return;
    if (!scrollDriven) drawStill();
    if (fan.on) wakeFan();
  },
  { passive: true },
);
/* the two ends of the list on a phone are soft, like in every list of an iPhone, only shorter: the native give is half a screen, and the list felt endless. pulled = how far the finger has gone past the end. The list follows it at once, but less and less (the formula of iPhone lists), and never farther than ROOM. When the finger lets go, or a throw runs into the end with its speed, a spring brings it back. A finger can take it again at any point of that way. So there is one place for the list at any moment, and it never has to jump. Before, a transition of its own ran after the finger, and it felt like a fault (bug 150) */
{
  const ROOM = 70;
  let pulled = 0,
    lastY = null,
    spring = null,
    wasAtEnd = false,
    lastTop = 0,
    lastTime = 0,
    speed = 0;
  const past = d => Math.sign(d) * ROOM * (1 - 1 / ((Math.abs(d) * 0.55) / ROOM + 1)),
    fingerFor = y => (Math.sign(y) * ROOM * (1 / (1 - Math.abs(y) / ROOM) - 1)) / 0.55,
    put = y => ({ translate: `0 ${y.toFixed(2)}px` }),
    /* 1 = the list stands at its upper end, -1 at the lower one */
    atEnd = () => (pan.scrollTop <= 0 ? 1 : pan.scrollTop >= pan.scrollHeight - pan.clientHeight - 1 ? -1 : 0),
    letGo = v => {
      const path = springPath(past(pulled), v, 0),
        ms = 560;
      pulled = 0;
      leaves.style.translate = '';
      spring = leaves.animate(
        Array.from({ length: 36 }, (_, k) => put(k < 35 ? path((k * ms) / 35) : 0)),
        ms,
      );
      spring.path = path;
    };
  pan.addEventListener(
    'touchstart',
    e => {
      lastY = e.touches[0].clientY;
      if (spring?.playState !== 'running') return;
      pulled = fingerFor(spring.path(spring.currentTime));
      leaves.style.translate = put(past(pulled)).translate;
      spring.cancel();
    },
    { passive: true },
  );
  pan.addEventListener(
    'touchmove',
    e => {
      const y = e.touches[0].clientY,
        d = y - lastY,
        side = Math.sign(pulled) || (d * atEnd() > 0 && Math.sign(d));
      lastY = y;
      if (!side) return;
      pulled = side * Math.max(0, side * (pulled + d));
      leaves.style.translate = put(past(pulled)).translate;
    },
    { passive: true },
  );
  for (const k of ['touchend', 'touchcancel'])
    pan.addEventListener(k, () => {
      lastY = null;
      if (pulled) letGo(0);
    });
  pan.addEventListener(
    'scroll',
    e => {
      const top = pan.scrollTop,
        v = ((lastTop - top) / Math.max(1, e.timeStamp - lastTime)) * 1000,
        end = atEnd(),
        /* the last step is cut off by the end, so the one before it counts too */
        fast = Math.min(1500, Math.max(v * end, speed * end));
      if (handheld.matches && end && !wasAtEnd && lastY === null && fast > 150 && bodyClass.contains('fanned'))
        letGo(end * fast);
      [lastTop, lastTime, speed, wasAtEnd] = [top, e.timeStamp, v, !!end];
    },
    { passive: true },
  );
}
/* the way out of the button and back into it belongs to the inner part of a chapter, so it doesn't meet the correction. It is counted from where the chapter stands now to the icon of the button */
const gatherList = () => {
  const rb = rowNow();
  chapters.forEach((c, i) => {
    const p = poseAt(i, rb),
      M = new DOMMatrix()
        .translate(p.x, 0)
        .rotate(p.turn)
        .scale(Math.max(0.02, p.s))
        .inverse()
        .multiply(new DOMMatrix().translate(-20, p.y * listSize.step + 39).scale(0.12));
    c.in.style.setProperty('--in', p.s < 0.1 ? 'none' : M.toString());
  });
};
veil.addEventListener('wheel', e => e.preventDefault(), { passive: false });
function openList() {
  clearTimeout(foldT);
  pauseVideos();
  hideHint();
  /* a list that is still on its way back just turns around where it is. Before, it began anew from the button (bug 107) */
  if (veil.hidden) {
    veil.hidden = pan.hidden = false;
    /* the chapters take their place in the button at once, only the way out of it is a motion */
    leaves.classList.add('set');
    spreadList();
    gatherList();
    void leaves.offsetWidth;
    leaves.classList.remove('set');
  }
  bodyClass.add('fanned');
  lockScroll();
  bodyClass.remove('away');
  fan.open = performance.now();
  labelButton();
  chapter?.leaf.focus({ preventScroll: true });
}
function closeList() {
  if (!bodyClass.contains('fanned')) return;
  gatherList();
  bodyClass.remove('fanned');
  lockScroll();
  leaves.classList.remove('live');
  cancelAnimationFrame(fan.frame);
  fan.frame = 0;
  chapters.forEach(c => (c.in.style.transform = c.big = ''));
  lightUp(-1);
  labelButton();
  clearTimeout(foldT);
  foldT = setTimeout(() => (veil.hidden = pan.hidden = true), 280);
}
/* the corner button closes what is open. With nothing open it is search on the home page and the chapters in an article */
deck.onclick = () =>
  bodyClass.contains('seeking')
    ? closeSearch()
    : !chapter
      ? openSearch()
      : bodyClass.contains('fanned')
        ? closeList()
        : (dropWish(), whenDrawn([...leaves.querySelectorAll('img')].slice(0, 10), 400, deck, openList));
function labelButton() {
  const open = bodyClass.contains('fanned') || bodyClass.contains('seeking'),
    t = open ? 'Close' : chapter ? 'Chapters' : 'Search';
  deck.setAttribute('aria-expanded', open);
  deck.setAttribute('aria-label', t);
  deck.title = open ? 'Close (Esc)' : chapter ? t : byId('ask').title;
}
/* between two lines of the list a click opens the chapter that is lit, not the empty space */
veil.onclick = pan.onclick = e => {
  if (e.target.closest('.leaf')) return;
  const c = chapters[litNo];
  c && e.clientX > c.leaf.getBoundingClientRect().left - 8 ? c.leaf.onclick(e) : closeList();
};
let sizeT = 0;
addEventListener('resize', () => {
  if (bodyClass.contains('fanned')) return spreadList();
  clearTimeout(sizeT);
  sizeT = setTimeout(() => afterTransition(measureList), 400);
});
/* the list and search are laid out once in advance, unseen, like a chapter (prepareNext in motion.js): the very first opening took up to three times as long as the next ones (bug 129) */
const rehearse = () => {
  measureList();
  if (!pan.hidden || !spot.hidden) return;
  pan.hidden = spot.hidden = false;
  if (chapters.length) spreadList();
  void leaves.offsetWidth;
  pan.hidden = spot.hidden = true;
};
const inAdvance = () => {
  afterTransition(rehearse);
  for (const i of leaves.querySelectorAll('img')) {
    i.loading = 'eager';
    i.decode().catch(() => {});
  }
};
loaded.then(() => setTimeout(inAdvance, 900));
