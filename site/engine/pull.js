/* on a phone and an upright iPad search lies under the home page. It is pulled up with a finger: at first the page gives way slowly, and after some effort it snaps to search at once. Pulled down, search goes back. A tap on the words at the lower edge does the same.
   Both pages, the title that shrinks into the logo and the strip behind it are animations that stand still. p says how far they are, 0 is home and 1 is search, and a spring or the finger moves p. So the motion can turn back at any point */
import { bodyClass, byId, cover, el, find, handheld, onNewWidth, spot, view } from './core.js';
import { chapter } from './state.js';
import { chapterAt } from './address.js';
import { calm, endTransition, lockScroll, setTransition, springPath, transition } from './motion.js';
import { pauseVideos } from './video.js';
import { flow } from './home.js';
import { logoWords, openAddress, titleWords } from './route.js';
import { logoBack, titleFlight, wordSpots } from './title.js';
import { clamp } from './chapters.js';
import { hideT, openSearch, placeSearch, results, searchCloses, searchOpens, showResults } from './search.js';
export { lure, FULL_PULL, RESISTANCE, pulling, pullSearch, nudge };

const below = byId('below'),
  lure = byId('lure'),
  FULL_PULL = 110,
  RESISTANCE = 0.36;
/* the words at the lower edge hang on the page like a thread: the page takes their middle along at once, and the farther from the middle, the later a letter follows. So they bend against the way of the finger, more the faster it goes, and get straight when it rests. --arc = how late a letter is, --bend = how far the page has run ahead of the ends, in pixels (home.css) */
const LATE = 110,
  MOST_BEND = 18;
{
  const letters = [...below.textContent];
  below.replaceChildren(
    ...letters.map((x, i) => {
      const s = el('span');
      s.textContent = x;
      s.style.setProperty('--arc', ((2 * i) / (letters.length - 1) - 1).toFixed(3));
      return s;
    }),
  );
}
const bendWords = y => below.style.setProperty('--bend', y.toFixed(2));
let pulling = null;
/* A phone opens the keyboard only for a field that gets the focus right in the tap or the swipe, and it moves the page to that field. So the focus first goes to an empty field that already stands in the right place, and to the real one when the page has arrived.
   The very first keyboard is special: an iPhone loads it only then, and everything on the screen stands still for up to a second. That is most likely the stop in the middle of the first way down (bug 138). So the first time the field asks for no keyboard, and for the real one as soon as nothing moves any more */
let keyboardWarm = false;
const focusWaitingField = () => {
    lure.inputMode = keyboardWarm ? '' : 'none';
    lure.focus({ preventScroll: true });
  },
  focusSearchField = () => {
    if (document.activeElement !== lure) return;
    const go = () => document.activeElement === lure && find.focus({ preventScroll: true });
    if (keyboardWarm) return go();
    keyboardWarm = true;
    lure.inputMode = '';
    window.visualViewport?.addEventListener('resize', go, { once: true });
    setTimeout(go, 1200);
  };
/* the browser moves both pages and the strip itself, along a way that is known from start to end. Before, the code put them in place on every frame, and each time the keyboard or the page had something to do, the motion stumbled (bug 94). A finger is the only one that moves them step by step. The way is a spring (motion.js) */
const buildPull = p => {
  const H = innerHeight,
    A = wordSpots(titleWords);
  clearTimeout(hideT);
  clearTimeout(nudgeT);
  placeSearch();
  spot.className = 'over moving';
  spot.hidden = false;
  const B = wordSpots(logoWords);
  bodyClass.add('sliding');
  bodyClass.add('pulling');
  const T = titleFlight(A, B, false);
  pulling = {
    p,
    goal: p,
    hand: false,
    H,
    draw: T.draw,
    extra: T.extra,
    moves: [
      [cover, p => shiftBy(-H * p)],
      [spot, p => shiftBy(H * (1 - p))],
      [T.extra[0], p => shiftBy(T.lid(p))],
    ],
    late: p,
    still: [],
    ride: [],
    path: null,
  };
  lockScroll();
  posePull(p);
  drawFrames(pulling);
  setTransition({
    goal: null,
    turn(h) {
      if (chapterAt(h)) {
        landNow();
        openAddress(h);
      }
    },
  });
};
const shiftBy = y => ({ transform: `translateY(${y.toFixed(2)}px)` });
/* one exact place, under a finger or where a motion was stopped */
const posePull = p => {
  pulling.p = p = clamp(p, 0, 1);
  const L = pulling.moves.map(([x, y]) => x.animate([y(p), y(p)], { duration: 1, fill: 'both' }));
  L.forEach(a => a.pause());
  pulling.still.forEach(a => a.cancel());
  pulling.still = L;
  pulling.draw(p);
};
const motionTime = P => P.ride[0]?.currentTime ?? 0;
/* what the browser can't move by itself: the title, and the words at the edge. Once per frame, as long as the page is on its way, under a finger and alone */
const drawFrames = (P, was = performance.now()) =>
  requestAnimationFrame(now => {
    if (pulling !== P) return;
    if (P.path) P.draw((P.p = clamp(P.path(motionTime(P)), 0, 1)));
    P.late += (P.p - P.late) * (1 - Math.exp(-Math.max(0, now - was) / LATE));
    const ahead = (P.p - P.late) * P.H;
    bendWords((MOST_BEND * ahead) / (Math.abs(ahead) + 40));
    drawFrames(P, now);
  });
/* stops the motion where it is. The answer is its speed */
const stopMotion = () => {
  const P = pulling,
    t = motionTime(P);
  if (!P.path) return 0;
  const v = t > 0 ? ((P.path(t + 1) - P.path(t - 1)) / 2) * 1000 : 0;
  posePull(P.path(t));
  P.ride.forEach(a => a.cancel());
  P.ride = [];
  P.path = null;
  return v;
};
const playMotion = (path, ms) => {
  const P = pulling,
    n = Math.ceil(ms / 16),
    L = Array.from({ length: n + 1 }, (_, k) => clamp(path((k * ms) / n), 0, 1));
  L[n] = P.goal;
  P.path = path;
  P.ride = P.moves.map(([x, y]) => x.animate(L.map(y), { duration: ms, easing: 'linear', fill: 'both' }));
  P.ride[0].onfinish = () => pulling === P && landNow();
};
/* the end: only the page that stays is left, everything stands where it stands without an animation */
const landNow = () => {
  const P = pulling,
    home = P.goal === 0;
  pulling = null;
  bendWords(0);
  spot.classList.remove('moving');
  if (home) {
    spot.hidden = true;
    spot.className = '';
    nudge();
  }
  logoBack();
  [...P.ride, ...P.still].forEach(a => a.cancel());
  P.extra.forEach(x => x.remove());
  bodyClass.remove('pulling');
  lockScroll();
  endTransition();
  if (!home) focusSearchField();
};
/* the device is turned on its side in the middle of the way: there search is no page under the home page, so the way ends at once where it was going. Before, its end came later and closed the search that had just been opened by the button (bug 131) */
onNewWidth(() => {
  if (!pulling || handheld.matches) return;
  pulling.goal = +bodyClass.contains('seeking');
  landNow();
});
/* speed = of the finger */
const sendTo = (goal, speed = 0) => {
  const v = stopMotion() || speed;
  pulling.goal = goal;
  pulling.hand = false;
  if (goal !== +bodyClass.contains('seeking'))
    if (goal) {
      searchOpens();
      rememberPull();
    } else searchCloses();
  playMotion(springPath(pulling.p, v, goal), 640);
};
const dropFocus = () => {
  find.blur();
  lure.blur();
};
/* true = this file does it */
function pullSearch(open) {
  if (chapter || !handheld.matches || calm.matches || (transition && !pulling)) return false;
  if (!pulling) buildPull(open ? 0 : 1);
  if (open) {
    pauseVideos();
    find.value = '';
    showResults();
    focusWaitingField();
  } else dropFocus();
  sendTo(+open);
  return true;
}
below.onclick = () => openSearch();
{
  let x0 = 0,
    y0 = 0,
    t0 = 0,
    own = null,
    at = 0,
    turn = 0,
    from = 0,
    snapped = false;
  const start = e => {
    own = null;
    snapped = false;
    if (
      e.touches.length > 1 ||
      chapter ||
      !handheld.matches ||
      calm.matches ||
      !view.hidden ||
      (transition && !pulling)
    ) {
      own = false;
      return;
    }
    [x0, y0, t0] = [e.touches[0].clientX, e.touches[0].clientY, e.timeStamp];
    from = bodyClass.contains('seeking') ? 1 : 0;
    clearTimeout(nudgeT);
    if (pulling?.hint) {
      pulling.hint = false;
      sendTo(0);
    }
  };
  const go1 = e => {
    if (own === false) return;
    const dx = e.touches[0].clientX - x0,
      dy = e.touches[0].clientY - y0,
      d = from ? dy : -dy;
    if (own === null) {
      /* only the way to search belongs to us, and Safari has to be told at the very first movement. Down on the home page is its own pull to reload (bug 101) */
      if (d > 0 && Math.abs(dy) > Math.abs(dx) && e.cancelable) e.preventDefault();
      if (Math.hypot(dx, dy) < 7) return;
      own =
        d > 0 &&
        Math.abs(dy) > Math.abs(dx) * 1.2 &&
        !flow.drag?.moved &&
        !(from && results.scrollTop > 0) &&
        e.cancelable;
      if (!own) return;
      if (!pulling) buildPull(from);
      else if (pulling.goal !== from) {
        own = false;
        return;
      }
      /* the keyboard starts to go at the first movement. When it left at the end of the pull, it came in the middle of the snap */
      if (from) dropFocus();
      stopMotion();
      pulling.hand = true;
      flow.drag = null;
    }
    e.preventDefault();
    if (snapped || !pulling) return;
    if (d > FULL_PULL) {
      snapped = true;
      sendTo(1 - from, (from ? -1 : 1) * 1.2);
      return;
    }
    /* a finger tells its place more often than the screen can show it */
    const o = (Math.max(0, d) * RESISTANCE) / pulling.H;
    at = from ? 1 - o : o;
    turn ||= requestAnimationFrame(() => {
      turn = 0;
      if (!pulling?.hand) return;
      posePull(at);
    });
  };
  const stop = e => {
    if (!own) return;
    own = null;
    if (snapped) {
      if (!from) focusWaitingField();
      return;
    }
    if (!pulling) return;
    const d = (from ? 1 : -1) * (e.changedTouches[0].clientY - y0),
      quick = e.type === 'touchend' && d > 45 && d / (e.timeStamp - t0) > 0.6;
    if (quick) {
      sendTo(1 - from);
      if (!from) focusWaitingField();
    } else sendTo(from);
  };
  for (const x of [cover, spot]) {
    x.addEventListener('touchstart', start, { passive: true });
    x.addEventListener('touchmove', go1, { passive: false });
    x.addEventListener('touchend', stop);
    x.addEventListener('touchcancel', stop);
  }
}
/* three seconds after the home page has opened it moves up a little and comes back, so it is seen that something lies below. Only until the reader has opened search once, and never under a finger */
let nudgeT = 0;
const rememberPull = () => {
    try {
      localStorage.pulled = 1;
    } catch {}
  },
  nudge = () => {
    let was;
    try {
      was = localStorage.pulled;
    } catch {}
    clearTimeout(nudgeT);
    if (was || chapter || !handheld.matches || calm.matches) return;
    nudgeT = setTimeout(() => {
      if (
        chapter ||
        !handheld.matches ||
        transition ||
        pulling ||
        document.hidden ||
        !view.hidden ||
        bodyClass.contains('seeking') ||
        document.querySelector('.pressed')
      )
        return;
      buildPull(0);
      pulling.hint = true;
      const high = 34 / pulling.H;
      playMotion(t => high * Math.sin(Math.PI * Math.min(1, t / 1150)) ** 2, 1150);
    }, 3000);
  };
