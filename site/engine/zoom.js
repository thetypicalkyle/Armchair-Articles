/* zoom of an opened photo. A computer: the wheel zooms to the point under the pointer, a drag moves the photo, a click shows all of it again. A Mac: a pinch zooms, two fingers move it, like in Photos. A phone and an iPad, also like in Photos: two fingers zoom and move it, and turn it once they have clearly turned (TURN), on release it stands straight again, a throw runs out, two quick taps zoom in and out, a pinch inward closes it.
   The cross and the caption belong to the photo in its own size. As soon as it is larger they are gone, and it covers the place where they were (zoom.css).
   The place of the photo is four numbers: x, y = how far its middle is from where it opened, s = how many times larger, a = how far it is turned. Every hand and every motion changes only them, so one goes on from where the other stopped */
import { mac, view } from './core.js';
import { calm } from './motion.js';
import { easeSoftly, rectOf } from './flight.js';
import { closeViewer, closing, stage, stageTop } from './viewer.js';
export { stopZoom, unzoom, zoomNow, wasDragged, tapPhoto, moveZoomAlong };

const MOST = 8,
  /* two fingers never move quite straight, so the photo turns only after this angle, about 14 degrees, and then goes on from zero without a jump. Before, every pinch turned it a little (bug 122) */
  TURN = 0.25,
  coarsePointer = window.matchMedia('(pointer:coarse)');
const within = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));
let zoom = null,
  zoomFrame = 0;
/* only a photo that has arrived can be zoomed. b = its own place on the screen */
const zoomable = () => {
  if (closing) return null;
  if (zoom) return zoom;
  const o = stage.firstElementChild;
  if (view.hidden || closing || !o?.matches('.pic') || !stage.matches('.flown,.up')) return null;
  if (o.getAnimations({ subtree: true }).some(a => a.playState === 'running')) return null;
  return (zoom = { o, core: o.firstChild, b: rectOf(o), top: stageTop(), x: 0, y: 0, s: 1, a: 0 });
};
const stopZoom = () => {
  cancelAnimationFrame(zoomFrame);
  zoomFrame = 0;
};
const zoomed = () => !!zoom && (zoom.s > 1.01 || zoom.a !== 0);
const drawZoom = () => {
  const { core, b, x, y, s, a } = zoom,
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
  if (!zoom) return;
  Object.assign(zoom, { x: 0, y: 0, s: 1, a: 0 });
  drawZoom();
  zoom = null;
};
/* where the photo is seen now, for its way home (flyOpen) */
const zoomNow = () => {
  if (!zoom || (zoom.s === 1 && !zoom.x && !zoom.y && !zoom.a)) return null;
  const { b, x, y, s, a } = zoom,
    [w, h] = [b[2] * s, b[3] * s];
  return { r: [b[0] + b[2] / 2 + x - w / 2, b[1] + b[3] / 2 + y - h / 2, w, h], a };
};
/* how far the middle may go. A finger: no empty place beside a photo that is larger than the screen, a smaller one stays in the middle. A mouse: the photo always covers the place where it opened, then the point under the pointer never slips */
const panLimit = (k, s = zoom.s) => {
  const at = zoom.b[k],
    size = zoom.b[k + 2],
    more = (size * (s - 1)) / 2;
  if (!coarsePointer.matches) return [-more, more];
  const room = k ? innerHeight : innerWidth,
    lo = room - at - size - more,
    hi = more - at;
  return lo > hi ? [0, 0] : [lo, hi];
};
/* a new size around a point of the screen: what is under it stays under it */
const zoomAround = (wx, wy, s) => {
  const cx = zoom.b[0] + zoom.b[2] / 2,
    cy = zoom.b[1] + zoom.b[3] / 2,
    k = s / zoom.s;
  zoom.x = wx - cx - (wx - cx - zoom.x) * k;
  zoom.y = wy - cy - (wy - cy - zoom.y) * k;
  zoom.s = s;
};
/* one clock for all: a new motion that takes over goes on in the same time. When every turn of the wheel started its own clock, a millisecond passed instead of sixteen, and the photo hung behind the wheel until it stopped (bug 118) */
let zoomStep = null,
  zoomT = 0;
const zoomTick = t => {
  zoomFrame = 0;
  if (!zoom) return;
  const dt = zoomT ? Math.min(40, Math.max(1, t - zoomT)) : 16;
  zoomT = t;
  const on = zoomStep(dt);
  drawZoom();
  if (on) zoomFrame = requestAnimationFrame(zoomTick);
  else if (zoom.s === 1 && !zoom.x && !zoom.y) unzoom();
};
const zoomRun = step => {
  zoomStep = step;
  if (zoomFrame) return;
  zoomT = 0;
  zoomFrame = requestAnimationFrame(zoomTick);
};
/* a smooth way to a size around a point, for two taps and for a click that shows the whole photo again */
const glideTo = (wx, wy, s, ms = 340) => {
  const from = { ...zoom };
  zoomAround(wx, wy, s);
  const to = { s, a: 0, x: within(zoom.x, panLimit(0)), y: within(zoom.y, panLimit(1)) };
  Object.assign(zoom, { x: from.x, y: from.y, s: from.s });
  let t = 0;
  zoomRun(dt => {
    t = calm.matches ? 1 : Math.min(1, t + dt / ms);
    const p = t === 1 ? 1 : easeSoftly(t);
    for (const k of ['x', 'y', 's', 'a']) zoom[k] = p === 1 ? to[k] : from[k] + (to[k] - from[k]) * p;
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
        size = within(zoom.s, [1, MOST]);
      if (zoom.s !== size) {
        const [s, u] = spring(zoom.s, vs, size, 17, h);
        vs = u;
        zoomAround(wx, wy, Math.abs(s - size) < 0.001 ? size : s);
      }
      if (zoom.a) {
        [zoom.a, va] = spring(zoom.a, va, 0, 17, h);
        if (Math.abs(zoom.a) < 0.0008) zoom.a = 0;
      }
      ['x', 'y'].forEach((k, i) => {
        const to = within(zoom[k], panLimit(i, size));
        if (Math.abs(zoom[k] - to) > 0.2) [zoom[k], v[i]] = spring(zoom[k], v[i], to, 15, h);
        else {
          zoom[k] = to;
          v[i] *= Math.exp(-h / 0.32);
          if (Math.abs(v[i]) < 12) v[i] = 0;
          zoom[k] += v[i] * h;
        }
      });
    }
    return !!(
      v[0] ||
      v[1] ||
      zoom.a ||
      zoom.s !== within(zoom.s, [1, MOST]) ||
      ['x', 'y'].some((k, i) => zoom[k] !== within(zoom[k], panLimit(i)))
    );
  });
};

/* the wheel and the trackpad. zoomGoal = the size the wheel asked for, the photo follows it softly */
let zoomGoal = 1,
  aimT = 0,
  wheelX = 0,
  wheelY = 0;
const holdIn = () => ['x', 'y'].forEach((k, i) => (zoom[k] = within(zoom[k], panLimit(i))));
view.addEventListener(
  'wheel',
  e => {
    if (!(e.target.closest('.pic') || zoomed()) || !zoomable()) return;
    e.preventDefault();
    const px1 = e.deltaMode ? 33 : 1,
      dy = e.deltaY * px1,
      /* the only way to know a mouse on a Mac: Chrome counts its wheel in another way than a trackpad */
      hand = mac && !(navigator.userAgentData && !e.deltaX && e.wheelDeltaY !== -3 * e.deltaY);
    [wheelX, wheelY] = [e.clientX, e.clientY];
    if (e.ctrlKey) {
      stopZoom();
      zoomAround(wheelX, wheelY, within(zoom.s * Math.exp(-dy * 0.012), [1, MOST]));
      holdIn();
      drawZoom();
      return;
    }
    if (hand) {
      if (!zoomed()) return;
      stopZoom();
      zoom.x -= e.deltaX * px1;
      zoom.y -= dy;
      holdIn();
      drawZoom();
      return;
    }
    const now = performance.now();
    if (now - aimT > 400) zoomGoal = zoom.s;
    aimT = now;
    zoomGoal = within(zoomGoal * Math.exp(-within(dy, [-240, 240]) * 0.0028), [1, MOST]);
    zoomRun(dt => {
      const s = zoom.s + (zoomGoal - zoom.s) * (1 - Math.exp(-dt / 55));
      zoomAround(wheelX, wheelY, Math.abs(s - zoomGoal) < 0.002 ? zoomGoal : s);
      holdIn();
      return zoom.s !== zoomGoal;
    });
  },
  { passive: false },
);
/* Safari on a Mac tells a pinch in its own way. On an iPhone the same events are only stopped, or the whole page would be zoomed */
let pinch0 = 1;
for (const k of ['gesturestart', 'gesturechange', 'gestureend'])
  view.addEventListener(k, e => {
    e.preventDefault();
    if (coarsePointer.matches || !zoomable()) return;
    if (k === 'gesturestart') pinch0 = zoom.s;
    stopZoom();
    zoomAround(e.clientX, e.clientY, within(pinch0 * e.scale, [1, MOST]));
    holdIn();
    drawZoom();
  });
/* the mouse takes the photo and moves it. dragged = this press was a drag, its click means nothing */
let dragged = false;
const wasDragged = () => {
  const was = dragged;
  dragged = false;
  return was;
};
view.addEventListener('pointerdown', e => {
  dragged = false;
  if (e.pointerType !== 'mouse' || e.button || !zoomed() || !e.target.closest('.pic')) return;
  e.preventDefault();
  stopZoom();
  const go = newTrace(),
    [x, y, X, Y] = [e.clientX, e.clientY, zoom.x, zoom.y];
  const move = q => {
      if (!zoom) return;
      if (!dragged && Math.hypot(q.clientX - x, q.clientY - y) < 4) return;
      /* taken for good, also outside of the window */
      if (!dragged) view.setPointerCapture(e.pointerId);
      dragged = true;
      zoom.x = within(X + q.clientX - x, panLimit(0));
      zoom.y = within(Y + q.clientY - y, panLimit(1));
      go.add(q.clientX, q.clientY);
      drawZoom();
    },
    end = () => {
      view.removeEventListener('pointermove', move);
      if (zoom && dragged) settleZoom(x, y, go.speed());
    };
  view.addEventListener('pointermove', move);
  for (const k of ['pointerup', 'pointercancel']) view.addEventListener(k, end, { once: true });
});
/* the speed of a hand in pixels a second, from its last tenth of a second */
const newTrace = () => {
  const P = [];
  return {
    add: (x, y) => P.push([performance.now(), x, y]),
    speed: () => {
      const now = performance.now(),
        L = P.filter(p => now - p[0] < 100),
        [a, b] = [L[0], L.at(-1)],
        t = b && b[0] - a[0];
      return t > 8 ? [1, 2].map(i => within(((b[i] - a[i]) / t) * 1000, [-4e3, 4e3])) : [0, 0];
    },
  };
};

/* fingers. heldAt = where they and the photo were when this set of fingers began. Whenever a finger comes or goes, it begins anew from what is seen */
let heldAt = null,
  fingerPath = newTrace(),
  pinched = false;
const fingersAt = T => {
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
const takeHold = T => {
  heldAt = T.length && zoomable() ? { n: T.length > 1 ? 2 : 1, ...fingersAt(T), z: { ...zoom } } : null;
  fingerPath = newTrace();
};
/* past an edge it goes only half as far as the finger */
const rubberBand = (v, r) => {
  const w = within(v, r);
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
    if (zoom) stopZoom();
    if (e.touches.length > 1 || zoomed()) takeHold(e.touches);
  },
  { passive: false },
);
view.addEventListener(
  'touchmove',
  e => {
    const n = Math.min(2, e.touches.length);
    if (!heldAt && n > 1) takeHold(e.touches);
    if (!heldAt || !zoom) return;
    e.preventDefault();
    if (heldAt.n !== n) takeHold(e.touches);
    const f = (heldAt.now = fingersAt(e.touches)),
      cx = zoom.b[0] + zoom.b[2] / 2,
      cy = zoom.b[1] + zoom.b[3] / 2;
    fingerPath.add(f.x, f.y);
    if (n > 1) {
      const raw = (heldAt.z.s * f.d) / Math.max(1, heldAt.d),
        s = raw > MOST ? MOST * (raw / MOST) ** 0.35 : raw < 1 ? raw ** 0.8 : raw,
        angle = Math.atan2(Math.sin(f.a - heldAt.a), Math.cos(f.a - heldAt.a));
      if (!heldAt.turns && (heldAt.z.a || Math.abs(angle) > TURN))
        [heldAt.turns, heldAt.a] = [true, heldAt.z.a ? heldAt.a : heldAt.a + TURN * Math.sign(angle)];
      const a = heldAt.turns ? Math.atan2(Math.sin(f.a - heldAt.a), Math.cos(f.a - heldAt.a)) : 0,
        k = s / heldAt.z.s,
        [vx, vy] = [heldAt.z.x + cx - heldAt.x, heldAt.z.y + cy - heldAt.y];
      zoom.s = s;
      zoom.a = heldAt.z.a + a;
      zoom.x = f.x - cx + (vx * Math.cos(a) - vy * Math.sin(a)) * k;
      zoom.y = f.y - cy + (vx * Math.sin(a) + vy * Math.cos(a)) * k;
    } else {
      zoom.x = rubberBand(heldAt.z.x + f.x - heldAt.x, panLimit(0));
      zoom.y = rubberBand(heldAt.z.y + f.y - heldAt.y, panLimit(1));
    }
    drawZoom();
  },
  { passive: false },
);
const fingersUp = e => {
  if (!heldAt || !zoom) return;
  if (e.touches.length) return takeHold(e.touches);
  const v = fingerPath.speed(),
    { x, y } = heldAt.now || heldAt;
  heldAt = null;
  if (pinched && zoom.s < 0.8) return closeViewer();
  settleZoom(x, y, v);
};
for (const k of ['touchend', 'touchcancel']) view.addEventListener(k, fingersUp);

/* a click on the photo. A mouse: a zoomed one is seen whole again, a whole one closes. A finger: two taps zoom to that point or back, one tap closes a whole photo as soon as it is clear that no second one comes */
let tapT = 0,
  tapAt = null;
const tapPhoto = e => {
  if (!coarsePointer.matches || !e.detail) return zoomed() ? glideTo(e.clientX, e.clientY, 1) : closeViewer();
  if (!zoomable()) return closeViewer();
  const twice = tapAt && Math.hypot(e.clientX - tapAt[0], e.clientY - tapAt[1]) < 40;
  clearTimeout(tapT);
  if (twice) {
    tapAt = null;
    const { b } = zoom;
    return glideTo(e.clientX, e.clientY, zoomed() ? 1 : within(innerHeight / b[3], [2.5, 4]));
  }
  tapAt = [e.clientX, e.clientY];
  tapT = setTimeout(() => {
    tapAt = null;
    if (!zoomed() && !heldAt) closeViewer();
  }, 240);
};
/* the phone is turned, or its bars come and go */
const moveZoomAlong = () => {
  if (!zoom) return;
  if (Math.abs(zoom.o.offsetWidth - zoom.b[2]) > 1) return unzoom();
  const top = stageTop();
  zoom.b[1] += top - zoom.top;
  zoom.top = top;
  if (!heldAt && zoomed()) settleZoom(innerWidth / 2, innerHeight / 2, [0, 0]);
};
