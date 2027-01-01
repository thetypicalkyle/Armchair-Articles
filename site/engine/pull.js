'use strict';
/* on a phone and an upright iPad search lies under the home page. It is pulled up with a finger: at first the page gives way slowly, and after some effort it snaps to search at once. Pulled down, search goes back. A tap on the two arrows does the same.
   Both pages, the title that shrinks into the logo and the strip behind it are animations that stand still. p says how far they are, 0 is home and 1 is search, and a spring or the finger moves p. So the motion can turn back at any point */
const below = by('below'),
  lure = by('lure'),
  EFFORT = 110,
  GIVE = 0.36,
  arrows = [...below.children];
let pass = null;
/* the browser moves both pages and the strip itself, along a way that is known from start to end. Before, the code put them in place on every frame, and each time the keyboard or the page had something to do, the motion stumbled (bug 94). A finger is the only one that moves them step by step.
   path(t) = how far the motion is after t milliseconds. It is a formula, so a motion can be stopped or turned at any moment from exactly where it is, with the speed it has */
const pull1 = 14.5;
const springPath = (p, v, goal) => {
  const d = p - goal,
    c = v + pull1 * d;
  return t => goal + (d + (c * t) / 1000) * Math.exp((-pull1 * t) / 1000);
};
const build = (p, tap = false) => {
  const H = innerHeight,
    A = spots(WB);
  clearTimeout(unspot);
  clearTimeout(nudging);
  digPit();
  spot.className = 'over moving';
  spot.hidden = false;
  const B = spots(WL);
  page.add('sliding');
  page.add('pulling');
  const T = titleFlight(A, B, false),
    /* the two arrows point the way: while the page goes up under the finger, they go down, as fast as the finger, and fade. The lower one is ahead. Back home they return the same way */
    sinkArrow = far => p => ({
      ...shift1(H * p * (1 + far)),
      opacity: tap ? 1 : clamp(1 - (H * p * far) / 56, 0, 1).toFixed(3),
    });
  pass = {
    p,
    goal: p,
    hand: false,
    H,
    draw: T.draw,
    extra: T.extra,
    moves: [
      [cover, p => shift1(-H * p)],
      [spot, p => shift1(H * (1 - p))],
      [T.extra[0], p => shift1(T.lid(p))],
      [arrows[0], sinkArrow(tap ? 0 : 1)],
      [arrows[1], sinkArrow(tap ? 0 : 1.4)],
    ],
    drop: [],
    still: [],
    ride: [],
    path: null,
    wait: 0,
    frame: 0,
  };
  lock();
  pose(p);
  move = {
    goal: null,
    turn(h) {
      if (whose(h)) {
        land1();
        route(h);
      }
    },
  };
};
const shift1 = y => ({ transform: `translateY(${y.toFixed(2)}px)` });
/* one exact place, under a finger or where a motion was stopped */
const pose = p => {
  pass.p = p = clamp(p, 0, 1);
  const L = pass.moves.map(([x, y]) => x.animate([y(p), y(p)], { duration: 1, fill: 'both' }));
  L.forEach(a => a.pause());
  pass.still.forEach(a => a.cancel());
  pass.still = L;
  pass.draw(p);
};
const since = P => (P.ride[0]?.currentTime ?? 0) - P.wait;
/* stops the motion where it is. The answer is its speed */
const halt = () => {
  const P = pass,
    t = Math.max(0, since(P));
  cancelAnimationFrame(P.frame);
  if (!P.path) return 0;
  const v = since(P) > 0 ? ((P.path(t + 1) - P.path(t - 1)) / 2) * 1000 : 0;
  pose(P.path(t));
  P.ride.forEach(a => a.cancel());
  P.ride = [];
  P.path = null;
  return v;
};
const ride = (path, ms, wait = 0) => {
  const P = pass,
    n = Math.ceil(ms / 16),
    L = Array.from({ length: n + 1 }, (_, k) => clamp(path((k * ms) / n), 0, 1));
  L[n] = P.goal;
  P.path = path;
  P.wait = wait;
  P.ride = P.moves.map(([x, y]) => x.animate(L.map(y), { duration: ms, delay: wait, easing: 'linear', fill: 'both' }));
  P.ride[0].onfinish = () => pass === P && land1();
  const follow = () => {
    if (pass !== P || P.path !== path) return;
    P.p = clamp(path(Math.max(0, since(P))), 0, 1);
    P.draw(P.p);
    P.frame = requestAnimationFrame(follow);
  };
  P.frame = requestAnimationFrame(follow);
};
/* the end: only the page that stays is left, everything stands where it stands without an animation */
const land1 = () => {
  const P = pass,
    home = P.goal === 0;
  pass = null;
  cancelAnimationFrame(P.frame);
  spot.classList.remove('moving');
  if (home) {
    spot.hidden = true;
    spot.className = '';
    nudge();
  }
  logoBack();
  [...P.ride, ...P.still, ...P.drop].forEach(a => a.cancel());
  P.extra.forEach(x => x.remove());
  below.classList.remove('near');
  page.remove('pulling');
  lock();
  done();
  if (!home && document.activeElement === lure) find.focus({ preventScroll: true });
};
/* the device is turned on its side in the middle of the way: there search is no page under the home page, so the way ends at once where it was going. Before, its end came later and closed the search that had just been opened by the button (bug 131) */
resized(() => {
  if (!pass || touchy.matches) return;
  pass.goal = +page.contains('seeking');
  land1();
});
/* speed = of the finger. tap = the arrows were pressed: they run down at their own speed, one ahead of the other, and the page goes after them */
const send = (goal, speed = 0, tap = false) => {
  const v = halt() || speed;
  pass.goal = goal;
  pass.hand = false;
  if (goal !== +page.contains('seeking'))
    if (goal) {
      arrive();
      used();
    } else depart();
  if (tap)
    pass.drop = arrows.map((x, i) =>
      x.animate(
        { translate: '0 52px', opacity: 0 },
        { duration: 260, delay: i ? 0 : 50, easing: 'cubic-bezier(.35,0,.8,.7)', fill: 'forwards' },
      ),
    );
  else if (!goal && pass.drop.length) turnBack(pass.drop);
  ride(springPath(pass.p, v, goal), 640, tap ? 120 : 0);
};
const quiet = () => {
  find.blur();
  lure.blur();
};
/* true = this file does it. A phone opens the keyboard only for a field that gets the focus right in the tap, and it moves the page to that field. So the focus first goes to an empty field that already stands in the right place, and to the real one when it has arrived */
function lower(open, tap = false) {
  if (cur || !touchy.matches || calm.matches || (move && !pass)) return false;
  if (!pass) build(open ? 0 : 1, tap);
  if (open) {
    hush();
    find.value = '';
    look();
    lure.focus({ preventScroll: true });
  } else quiet();
  send(+open, 0, tap);
  return true;
}
below.onclick = () => seek(true);
{
  let x0 = 0,
    y0 = 0,
    t0 = 0,
    own = null,
    at = 0,
    turn = 0,
    from = 0,
    snapped = false;
  const near = () =>
    below.classList.toggle('near', !!pass && !from && own && !snapped && pass.p * pass.H > EFFORT * GIVE * 0.7);
  const start = e => {
    own = null;
    snapped = false;
    if (e.touches.length > 1 || cur || !touchy.matches || calm.matches || !view.hidden || (move && !pass)) {
      own = false;
      return;
    }
    [x0, y0, t0] = [e.touches[0].clientX, e.touches[0].clientY, e.timeStamp];
    from = page.contains('seeking') ? 1 : 0;
    clearTimeout(nudging);
    if (pass?.hint) {
      pass.hint = false;
      send(0);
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
        d > 0 && Math.abs(dy) > Math.abs(dx) * 1.2 && !flow.drag?.moved && !(from && res.scrollTop > 0) && e.cancelable;
      if (!own) return;
      if (!pass) build(from);
      else if (pass.goal !== from) {
        own = false;
        return;
      }
      /* the keyboard starts to go at the first movement. When it left at the end of the pull, it came in the middle of the snap */
      if (from) quiet();
      halt();
      pass.hand = true;
      flow.drag = null;
    }
    e.preventDefault();
    if (snapped || !pass) return;
    if (d > EFFORT) {
      snapped = true;
      send(1 - from, (from ? -1 : 1) * 1.2);
      near();
      return;
    }
    /* a finger tells its place more often than the screen can show it */
    const o = (Math.max(0, d) * GIVE) / pass.H;
    at = from ? 1 - o : o;
    turn ||= requestAnimationFrame(() => {
      turn = 0;
      if (!pass?.hand) return;
      pose(at);
      near();
    });
  };
  const stop = e => {
    if (!own) return;
    own = null;
    if (snapped) {
      if (!from) lure.focus({ preventScroll: true });
      return;
    }
    if (!pass) return;
    const d = (from ? 1 : -1) * (e.changedTouches[0].clientY - y0),
      quick = e.type === 'touchend' && d > 45 && d / (e.timeStamp - t0) > 0.6;
    if (quick) {
      send(1 - from);
      if (!from) lure.focus({ preventScroll: true });
    } else send(from);
    near();
  };
  for (const x of [cover, spot]) {
    x.addEventListener('touchstart', start, { passive: true });
    x.addEventListener('touchmove', go1, { passive: false });
    x.addEventListener('touchend', stop);
    x.addEventListener('touchcancel', stop);
  }
}
/* three seconds after the home page has opened it moves up a little and comes back, so it is seen that something lies below. Only until the reader has opened search once, and never under a finger */
let nudging = 0;
const used = () => {
    try {
      localStorage.pulled = 1;
    } catch {}
  },
  nudge = () => {
    let was;
    try {
      was = localStorage.pulled;
    } catch {}
    clearTimeout(nudging);
    if (was || cur || !touchy.matches || calm.matches) return;
    nudging = setTimeout(() => {
      if (
        cur ||
        !touchy.matches ||
        move ||
        pass ||
        document.hidden ||
        !view.hidden ||
        page.contains('seeking') ||
        document.querySelector('.pressed')
      )
        return;
      build(0);
      pass.hint = true;
      const high = 34 / pass.H;
      ride(t => high * Math.sin(Math.PI * Math.min(1, t / 1150)) ** 2, 1150);
    }, 3000);
  };
