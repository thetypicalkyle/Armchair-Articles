/* on a phone and an upright iPad search lies under the home page. It is pulled up with a finger: at first the page gives way slowly, and after some effort it snaps to search at once. Pulled down, search goes back. A tap on the words at the lower edge does the same.
   Both pages, the title that shrinks into the logo, the strip behind it and the words at the edge all stand where p puts them. p says how far they are, 0 is home and 1 is search, and a spring or the finger moves p. So the motion can turn back at any point */
import { apple, bodyClass, byId, cover, find, handheld, nap, onNewWidth, spot, view } from './core.js';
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
/* the words at the lower edge lie deeper than the page: they go up only half as fast, and are gone before the page of search is there. Their place depends on nothing but the place of the page, so they begin, turn and end together with it. They had a motion of their own once, and it was cut off when the page had arrived (bug 154) */
const words = below.firstElementChild,
  DEPTH = 0.5,
  GONE_AT = 0.3;
let pulling = null;
/* A phone opens the keyboard only for a field that gets the focus right in the tap or the swipe, and it moves the page to that field. So the focus first goes to an empty field that already stands in the right place, and to the real one when the page has arrived.
   An iPhone draws nothing while it gets its keyboard ready: up to a tenth of a second each time, and up to a second the very first time (bugs 138, 153). What moves must never stand still for that. So there are two orders, and it depends only on whether something moves already.
   A tap: nothing moves yet. The keyboard is asked for first, and the page goes with the news that it rises.
   A finger: the page moves already, so it goes on at once. The field asks for no keyboard at first (quiet), and for the real one when the page is nearly there. The very first keyboard always comes this way, also after a tap */
let keyboardWarm = !apple,
  risen = null;
try {
  keyboardWarm ||= !!sessionStorage.keyboard;
} catch {}
const NEARLY = 0.97,
  focusWaitingField = fromHand => {
    risen = null;
    lure.inputMode = apple && (fromHand || !keyboardWarm) ? 'none' : '';
    lure.focus({ preventScroll: true });
  },
  wakeKeyboard = () => {
    if (lure.inputMode !== 'none' || document.activeElement !== lure) return;
    keyboardWarm = true;
    try {
      sessionStorage.keyboard = 1;
    } catch {}
    risen = Promise.race([
      new Promise(f => window.visualViewport.addEventListener('resize', f, { once: true })),
      nap(1200),
    ]);
    lure.inputMode = '';
  },
  focusSearchField = async () => {
    wakeKeyboard();
    await risen;
    if (!pulling && document.activeElement === lure) find.focus({ preventScroll: true });
  };
/* A tap waits until everything that stops the phone is over. Otherwise the page stands still on its way and then jumps to where it should be by the clock, a third of the screen in one frame, seen in a recording (bug 153). The change between home and search is drawn: two frames. With a keyboard the page goes with the news that it rises, the same news that starts the theme button: page, keyboard and button begin together. If no keyboard comes, the page goes after six frames. Frames are counted and not the time, because a phone that stands still draws none */
const phoneIsFree = keyboard =>
  new Promise(done => {
    let frames = keyboard && apple ? 6 : 2;
    const go = () => {
        window.visualViewport.removeEventListener('resize', go);
        frames = 0;
        done();
      },
      count = () => frames && (--frames ? requestAnimationFrame(count) : go());
    if (keyboard) window.visualViewport.addEventListener('resize', go);
    requestAnimationFrame(count);
  });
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
  const T = titleFlight(A, B, false, true);
  pulling = {
    p,
    goal: p,
    hand: false,
    H,
    title: T,
    moves: [
      [cover, p => shiftBy(-H * p)],
      [spot, p => shiftBy(H * (1 - p))],
      [T.strip, p => shiftBy(T.lid(p))],
      [words, p => ({ ...shiftBy(H * p * DEPTH), opacity: clamp(1 - p / GONE_AT, 0, 1).toFixed(3) })],
      ...T.words.map((w, i) => [w, p => T.poseWord(i, p)]),
    ],
    ride: [],
    path: null,
  };
  lockScroll();
  posePull(p);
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
  pulling.title.moved();
  pulling.title.thicken(p);
  for (const [x, y] of pulling.moves) Object.assign(x.style, y(p));
};
const motionTime = P => P.ride[0]?.currentTime ?? 0,
  /* the way of one part, as the browser wants it: one place for every 16 milliseconds */
  wayOf = (P, y) => P.stops.map(y);
/* while the browser moves everything, the page has one thing to do: the thickness of the title */
const followMotion = (P, path) =>
  requestAnimationFrame(() => {
    if (pulling !== P || P.path !== path) return;
    P.p = clamp(path(motionTime(P)), 0, 1);
    P.title.thicken(P.p);
    if (P.goal && P.p > NEARLY) wakeKeyboard();
    if (P.title.moved()) P.moves.forEach(([, y], i) => P.ride[i].effect.setKeyframes(wayOf(P, y)));
    followMotion(P, path);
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
/* fromHand = a finger has moved the page until now. Then the clock of the way runs from this moment. Otherwise the browser starts it itself, two frames later: nobody sees that after a tap, but under a finger it is a stop */
const playMotion = (path, ms, fromHand) => {
  const P = pulling,
    n = Math.ceil(ms / 16);
  P.stops = Array.from({ length: n + 1 }, (_, k) => clamp(path((k * ms) / n), 0, 1));
  P.stops[n] = P.goal;
  P.path = path;
  P.ride = P.moves.map(([x, y]) => x.animate(wayOf(P, y), { duration: ms, easing: 'linear', fill: 'both' }));
  if (fromHand) for (const a of P.ride) a.startTime = document.timeline.currentTime;
  P.ride[0].onfinish = () => pulling === P && landNow();
  followMotion(P, path);
};
/* the end: only the page that stays is left, everything stands where it stands without an animation */
const landNow = () => {
  const P = pulling,
    home = P.goal === 0;
  pulling = null;
  spot.classList.remove('moving');
  if (home) {
    spot.hidden = true;
    spot.className = '';
    find.value = '';
    nudge();
  }
  /* empty again after the way home. After the way to search the texts are fetched now and not at the start: getting them ready is work too */
  showResults();
  logoBack();
  P.ride.forEach(a => a.cancel());
  for (const [x] of P.moves) x.style.transform = x.style.opacity = '';
  P.title.extra.forEach(x => x.remove());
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
/* speed = of the finger that has sent the page, in pages per second */
const sendTo = async (goal, speed = 0) => {
  const P = pulling,
    fromHand = P.hand,
    v = stopMotion() || speed,
    change = goal !== +bodyClass.contains('seeking');
  P.goal = goal;
  P.hand = false;
  const wish = (P.wish = {});
  if (change) {
    if (goal) {
      if (!fromHand) focusWaitingField();
      searchOpens();
      rememberPull();
    } else searchCloses();
    /* under a finger the page is on its way already and goes on in the very next frame (bug 156) */
    if (!fromHand) await phoneIsFree(!!goal);
    /* meanwhile a finger has taken the page again, or it was sent elsewhere */
    if (pulling !== P || P.wish !== wish) return;
  }
  playMotion(springPath(P.p, v, goal), 640, fromHand);
};
const dropFocus = () => {
  find.blur();
  lure.blur();
};
/* true = this file does it */
function pullSearch(open) {
  if (chapter || !handheld.matches || (transition && !pulling)) return false;
  /* asked for less motion: after a tap search only fades in. A finger moves the page itself, so a swipe is the same for everyone */
  if (calm.matches && !pulling) return false;
  if (!pulling) buildPull(open ? 0 : 1);
  if (open) pauseVideos();
  else dropFocus();
  sendTo(+open);
  return true;
}
below.onclick = () => openSearch();
{
  let x0 = 0,
    y0 = 0,
    t0 = 0,
    own = null,
    held = 0,
    at = 0,
    turn = 0,
    from = 0,
    trail = [],
    snapped = false;
  /* the speed of the finger over its last 50 milliseconds, one step alone says little. The page takes it over and is never slower than a calm pull */
  const send = () => {
    const [[a, b], [c, d]] = [trail[0], trail.at(-1)];
    sendTo(1 - from, (from ? -1 : 1) * clamp((d - b) / Math.max(1, c - a) / (pulling.H / 1000), 1.2, 6));
  };
  const start = e => {
    own = null;
    snapped = false;
    trail = [];
    if (e.touches.length > 1 || chapter || !handheld.matches || !view.hidden || (transition && !pulling)) {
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
    trail = [...trail.filter(x => e.timeStamp - x[0] < 50), [e.timeStamp, d]];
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
      pulling.wish = null;
      held = pulling.p;
      flow.drag = null;
    }
    e.preventDefault();
    if (snapped || !pulling) return;
    if (d > FULL_PULL) {
      snapped = true;
      send();
      return;
    }
    /* the page goes on from where the finger took it, also in the middle of a motion. Before, it jumped to where a pull begins (bug 155). A finger tells its place more often than the screen can show it */
    at = held + ((from ? -1 : 1) * Math.max(0, d) * RESISTANCE) / pulling.H;
    turn ||= requestAnimationFrame(() => {
      turn = 0;
      if (!pulling?.hand) return;
      posePull(at);
    });
  };
  const stop = e => {
    if (!own) return;
    own = null;
    const d = (from ? 1 : -1) * (e.changedTouches[0].clientY - y0);
    if (!snapped && pulling) {
      if (e.type === 'touchend' && d > 45 && d / (e.timeStamp - t0) > 0.6) send();
      else sendTo(from);
    }
    /* the last moment in which a phone lets a field have the focus. The page is on its way by now. If the finger stayed until it had arrived, the real field is there already */
    if (!from && bodyClass.contains('seeking')) pulling ? focusWaitingField(true) : find.focus({ preventScroll: true });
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
