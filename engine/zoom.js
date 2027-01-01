'use strict';
/* zoom of an opened photo. A computer: the wheel zooms to the point under the pointer, a drag moves the photo, a click shows all of it again. A Mac: a pinch zooms, two fingers move it, like in Photos. A phone and an iPad, also like in Photos: two fingers zoom and move it, and turn it once they have clearly turned (TURN), on release it stands straight again, a throw runs out, two quick taps zoom in and out, a pinch inward closes it.
   The cross and the caption belong to the photo in its own size. As soon as it is larger they are gone, and it covers the place where they were (zoom.css).
   The place of the photo is four numbers: x, y = how far its middle is from where it opened, s = how many times larger, a = how far it is turned. Every hand and every motion changes only them, so one goes on from where the other stopped */
const MOST = 8,
  /* two fingers never move quite straight, so the photo turns only after this angle, about 14 degrees, and then goes on from zero without a jump. Before, every pinch turned it a little (bug 122) */
  TURN = 0.25,
  apart = window.matchMedia('(pointer:coarse)');
const into = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));
let Z = null,
  zf = 0;
/* only a photo that has arrived can be zoomed. b = its own place on the screen */
const zoomable = () => {
  if (gone) return null;
  if (Z) return Z;
  const o = stage.firstElementChild;
  if (view.hidden || gone || !o?.matches('.pic') || !stage.matches('.flown,.up')) return null;
  if (o.getAnimations({ subtree: true }).some(a => a.playState === 'running')) return null;
  return (Z = { o, core: o.firstChild, b: rectOf(o), top: stands(), x: 0, y: 0, s: 1, a: 0 });
};
const stopZoom = () => {
  cancelAnimationFrame(zf);
  zf = 0;
};
const zoomed = () => !!Z && (Z.s > 1.01 || Z.a !== 0);
const drawZoom = () => {
  const { core, b, x, y, s, a } = Z,
    [w, h] = [b[2] / 2, b[3] / 2],
    out = s !== 1 || x || y || a;
  core.style.transform = out
    ? `translate(${(w + x).toFixed(2)}px,${(h + y).toFixed(2)}px) rotate(${a.toFixed(4)}rad) scale(${s.toFixed(5)}) translate(${-w}px,${-h}px)`
    : '';
  view.classList.toggle('near', !!out);
  view.classList.toggle('zoomed', s > 1.01 || !!a);
};
/* forget the zoom at once: the window is closed or gets a new shape */
const unzoom = () => {
  stopZoom();
  if (!Z) return;
  Object.assign(Z, { x: 0, y: 0, s: 1, a: 0 });
  drawZoom();
  Z = null;
};
/* where the photo is seen now, for its way home (fly) */
const zoomNow = () => {
  if (!Z || (Z.s === 1 && !Z.x && !Z.y && !Z.a)) return null;
  const { b, x, y, s, a } = Z,
    [w, h] = [b[2] * s, b[3] * s];
  return { r: [b[0] + b[2] / 2 + x - w / 2, b[1] + b[3] / 2 + y - h / 2, w, h], a };
};
/* how far the middle may go. A finger: no empty place beside a photo that is larger than the screen, a smaller one stays in the middle. A mouse: the photo always covers the place where it opened, then the point under the pointer never slips */
const reach = (k, s = Z.s) => {
  const at = Z.b[k],
    size = Z.b[k + 2],
    more = (size * (s - 1)) / 2;
  if (!apart.matches) return [-more, more];
  const room = k ? innerHeight : innerWidth,
    lo = room - at - size - more,
    hi = more - at;
  return lo > hi ? [0, 0] : [lo, hi];
};
/* a new size around a point of the screen: what is under it stays under it */
const around = (wx, wy, s) => {
  const cx = Z.b[0] + Z.b[2] / 2,
    cy = Z.b[1] + Z.b[3] / 2,
    k = s / Z.s;
  Z.x = wx - cx - (wx - cx - Z.x) * k;
  Z.y = wy - cy - (wy - cy - Z.y) * k;
  Z.s = s;
};
/* one clock for all: a new motion that takes over goes on in the same time. When every turn of the wheel started its own clock, a millisecond passed instead of sixteen, and the photo hung behind the wheel until it stopped (bug 118) */
let zoomStep = null,
  zoomT = 0;
const zoomTick = t => {
  zf = 0;
  if (!Z) return;
  const dt = zoomT ? Math.min(40, Math.max(1, t - zoomT)) : 16;
  zoomT = t;
  const on = zoomStep(dt);
  drawZoom();
  if (on) zf = requestAnimationFrame(zoomTick);
  else if (Z.s === 1 && !Z.x && !Z.y) unzoom();
};
const zoomRun = step => {
  zoomStep = step;
  if (zf) return;
  zoomT = 0;
  zf = requestAnimationFrame(zoomTick);
};
/* a smooth way to a size around a point, for two taps and for a click that shows the whole photo again */
const glideTo = (wx, wy, s, ms = 340) => {
  const from = { ...Z };
  around(wx, wy, s);
  const to = { s, a: 0, x: into(Z.x, reach(0)), y: into(Z.y, reach(1)) };
  Object.assign(Z, { x: from.x, y: from.y, s: from.s });
  let t = 0;
  zoomRun(dt => {
    t = calm.matches ? 1 : Math.min(1, t + dt / ms);
    const p = t === 1 ? 1 : softly(t);
    for (const k of ['x', 'y', 's', 'a']) Z[k] = p === 1 ? to[k] : from[k] + (to[k] - from[k]) * p;
    return t < 1;
  });
};
/* after the fingers: the throw runs out, and what is too far, too small, too large or turned comes back like on a spring */
const settleZoom = (wx, wy, v) => {
  const spring = (x, u, to, w, h) => {
    const f = u - (w * w * (x - to) + 2 * w * u) * h;
    return [x + f * h, f];
  };
  let vs = 0,
    va = 0;
  zoomRun(dt => {
    for (let left = dt; left > 0; left -= 4) {
      const h = Math.min(4, left) / 1000,
        size = into(Z.s, [1, MOST]);
      if (Z.s !== size) {
        const [s, u] = spring(Z.s, vs, size, 17, h);
        vs = u;
        around(wx, wy, Math.abs(s - size) < 0.001 ? size : s);
      }
      if (Z.a) {
        [Z.a, va] = spring(Z.a, va, 0, 17, h);
        if (Math.abs(Z.a) < 0.0008) Z.a = 0;
      }
      ['x', 'y'].forEach((k, i) => {
        const to = into(Z[k], reach(i, size));
        if (Math.abs(Z[k] - to) > 0.2) [Z[k], v[i]] = spring(Z[k], v[i], to, 15, h);
        else {
          Z[k] = to;
          v[i] *= Math.exp(-h / 0.32);
          if (Math.abs(v[i]) < 12) v[i] = 0;
          Z[k] += v[i] * h;
        }
      });
    }
    return !!(
      v[0] ||
      v[1] ||
      Z.a ||
      Z.s !== into(Z.s, [1, MOST]) ||
      ['x', 'y'].some((k, i) => Z[k] !== into(Z[k], reach(i)))
    );
  });
};

/* the wheel and the trackpad. want = the size the wheel asked for, the photo follows it softly */
let want = 1,
  aimT = 0,
  wx = 0,
  wy = 0;
const holdIn = () => ['x', 'y'].forEach((k, i) => (Z[k] = into(Z[k], reach(i))));
view.addEventListener(
  'wheel',
  e => {
    if (!(e.target.closest('.pic') || zoomed()) || !zoomable()) return;
    e.preventDefault();
    const px1 = e.deltaMode ? 33 : 1,
      dy = e.deltaY * px1,
      /* the only way to know a mouse on a Mac: Chrome counts its wheel in another way than a trackpad */
      hand = mac && !(navigator.userAgentData && !e.deltaX && e.wheelDeltaY !== -3 * e.deltaY);
    [wx, wy] = [e.clientX, e.clientY];
    if (e.ctrlKey) {
      stopZoom();
      around(wx, wy, into(Z.s * Math.exp(-dy * 0.012), [1, MOST]));
      holdIn();
      drawZoom();
      return;
    }
    if (hand) {
      if (!zoomed()) return;
      stopZoom();
      Z.x -= e.deltaX * px1;
      Z.y -= dy;
      holdIn();
      drawZoom();
      return;
    }
    const now = performance.now();
    if (now - aimT > 400) want = Z.s;
    aimT = now;
    want = into(want * Math.exp(-into(dy, [-240, 240]) * 0.0028), [1, MOST]);
    zoomRun(dt => {
      const s = Z.s + (want - Z.s) * (1 - Math.exp(-dt / 55));
      around(wx, wy, Math.abs(s - want) < 0.002 ? want : s);
      holdIn();
      return Z.s !== want;
    });
  },
  { passive: false },
);
/* Safari on a Mac tells a pinch in its own way. On an iPhone the same events are only stopped, or the whole page would be zoomed */
let pinch0 = 1;
for (const k of ['gesturestart', 'gesturechange', 'gestureend'])
  view.addEventListener(k, e => {
    e.preventDefault();
    if (apart.matches || !zoomable()) return;
    if (k === 'gesturestart') pinch0 = Z.s;
    stopZoom();
    around(e.clientX, e.clientY, into(pinch0 * e.scale, [1, MOST]));
    holdIn();
    drawZoom();
  });
/* the mouse takes the photo and moves it. dragged = this press was a drag, its click means nothing */
let dragged = false;
view.addEventListener('pointerdown', e => {
  dragged = false;
  if (e.pointerType !== 'mouse' || e.button || !zoomed() || !e.target.closest('.pic')) return;
  e.preventDefault();
  stopZoom();
  const go = trace(),
    [x, y, X, Y] = [e.clientX, e.clientY, Z.x, Z.y];
  const move = q => {
      if (!Z) return;
      if (!dragged && Math.hypot(q.clientX - x, q.clientY - y) < 4) return;
      /* taken for good, also outside of the window */
      if (!dragged) view.setPointerCapture(e.pointerId);
      dragged = true;
      Z.x = into(X + q.clientX - x, reach(0));
      Z.y = into(Y + q.clientY - y, reach(1));
      go.add(q.clientX, q.clientY);
      drawZoom();
    },
    end = () => {
      view.removeEventListener('pointermove', move);
      if (Z && dragged) settleZoom(x, y, go.speed());
    };
  view.addEventListener('pointermove', move);
  for (const k of ['pointerup', 'pointercancel']) view.addEventListener(k, end, { once: true });
});
/* the speed of a hand in pixels a second, from its last tenth of a second */
const trace = () => {
  const P = [];
  return {
    add: (x, y) => P.push([performance.now(), x, y]),
    speed: () => {
      const now = performance.now(),
        L = P.filter(p => now - p[0] < 100),
        [a, b] = [L[0], L.at(-1)],
        t = b && b[0] - a[0];
      return t > 8 ? [1, 2].map(i => into(((b[i] - a[i]) / t) * 1000, [-4e3, 4e3])) : [0, 0];
    },
  };
};

/* fingers. at = where they and the photo were when this set of fingers began. Whenever a finger comes or goes, it begins anew from what is seen */
let at = null,
  path = trace(),
  pinched = false;
const hands = T => {
  const [p, q] = T;
  return q
    ? {
        x: (p.clientX + q.clientX) / 2,
        y: (p.clientY + q.clientY) / 2,
        d: Math.hypot(q.clientX - p.clientX, q.clientY - p.clientY),
        a: Math.atan2(q.clientY - p.clientY, q.clientX - p.clientX),
      }
    : { x: p.clientX, y: p.clientY };
};
const grip = T => {
  at = T.length && zoomable() ? { n: T.length > 1 ? 2 : 1, ...hands(T), z: { ...Z } } : null;
  path = trace();
};
/* past an edge it goes only half as far as the finger */
const loose = (v, r) => {
  const w = into(v, r);
  return w + (v - w) * 0.45;
};
view.addEventListener(
  'touchstart',
  e => {
    /* the second finger often lands beside the photo */
    if (![...e.touches].some(t => t.target.closest?.('.pic')) && !zoomed()) return;
    if (e.touches.length > 1) {
      e.preventDefault();
      pinched = true;
    } else pinched = false;
    /* a photo that still runs is caught */
    if (Z) stopZoom();
    if (e.touches.length > 1 || zoomed()) grip(e.touches);
  },
  { passive: false },
);
view.addEventListener(
  'touchmove',
  e => {
    const n = Math.min(2, e.touches.length);
    if (!at && n > 1) grip(e.touches);
    if (!at || !Z) return;
    e.preventDefault();
    if (at.n !== n) grip(e.touches);
    const f = (at.now = hands(e.touches)),
      cx = Z.b[0] + Z.b[2] / 2,
      cy = Z.b[1] + Z.b[3] / 2;
    path.add(f.x, f.y);
    if (n > 1) {
      const raw = (at.z.s * f.d) / Math.max(1, at.d),
        s = raw > MOST ? MOST * (raw / MOST) ** 0.35 : raw < 1 ? raw ** 0.8 : raw,
        angle = Math.atan2(Math.sin(f.a - at.a), Math.cos(f.a - at.a));
      if (!at.turns && (at.z.a || Math.abs(angle) > TURN))
        [at.turns, at.a] = [true, at.z.a ? at.a : at.a + TURN * Math.sign(angle)];
      const a = at.turns ? Math.atan2(Math.sin(f.a - at.a), Math.cos(f.a - at.a)) : 0,
        k = s / at.z.s,
        [vx, vy] = [at.z.x + cx - at.x, at.z.y + cy - at.y];
      Z.s = s;
      Z.a = at.z.a + a;
      Z.x = f.x - cx + (vx * Math.cos(a) - vy * Math.sin(a)) * k;
      Z.y = f.y - cy + (vx * Math.sin(a) + vy * Math.cos(a)) * k;
    } else {
      Z.x = loose(at.z.x + f.x - at.x, reach(0));
      Z.y = loose(at.z.y + f.y - at.y, reach(1));
    }
    drawZoom();
  },
  { passive: false },
);
const letGo = e => {
  if (!at || !Z) return;
  if (e.touches.length) return grip(e.touches);
  const v = path.speed(),
    { x, y } = at.now || at;
  at = null;
  if (pinched && Z.s < 0.8) return shut();
  settleZoom(x, y, v);
};
for (const k of ['touchend', 'touchcancel']) view.addEventListener(k, letGo);

/* a click on the photo. A mouse: a zoomed one is seen whole again, a whole one closes. A finger: two taps zoom to that point or back, one tap closes a whole photo as soon as it is clear that no second one comes */
let tapT = 0,
  tapAt = null;
const tapPhoto = e => {
  if (!apart.matches || !e.detail) return zoomed() ? glideTo(e.clientX, e.clientY, 1) : shut();
  if (!zoomable()) return shut();
  const twice = tapAt && Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) < 40;
  clearTimeout(tapT);
  if (twice) {
    tapAt = null;
    const { b } = Z;
    return glideTo(e.clientX, e.clientY, zoomed() ? 1 : into(innerHeight / b[3], [2.5, 4]));
  }
  tapAt = [e.clientX, e.clientY];
  tapT = setTimeout(() => {
    tapAt = null;
    if (!zoomed() && !at) shut();
  }, 240);
};
/* the phone is turned, or its bars come and go */
addEventListener('resize', () => {
  if (!Z) return;
  if (Math.abs(Z.o.offsetWidth - Z.b[2]) > 1) return unzoom();
  const top = stands();
  Z.b[1] += top - Z.top;
  Z.top = top;
  if (!at && zoomed()) settleZoom(innerWidth / 2, innerHeight / 2, [0, 0]);
});
