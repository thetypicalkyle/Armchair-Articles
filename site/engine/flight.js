/* the way of everything that opens: out of the thing that was pressed and back into it. Only movement and size change, a phone draws that without the help of the page, so it doesn't stumble. Changing a clip on every frame, as before, made an iPhone redraw a large photo each time.
   box = the window that is seen, core = the picture inside it. The article often shows a part of a photo and the viewer all of it, so both have their own way: r is where the window is, i is where the whole picture is */
import { el, view } from './core.js';
import { calm, SOFT } from './motion.js';
import { stopZoom, unzoom, zoomNow } from './zoom.js';
export { BACK, COVERED, easeSoftly, rectOf, aimAt, flyOpen };

const bezier = (x1, y1, x2, y2) => t => {
  let u = t;
  for (let n = 0; n < 8; n++) {
    const x = 3 * u * (1 - u) ** 2 * x1 + 3 * u * u * (1 - u) * x2 + u ** 3 - t,
      d = 3 * (1 - u) ** 2 * x1 + 6 * u * (1 - u) * (x2 - x1) + 3 * u * u * (1 - x2);
    if (Math.abs(d) < 1e-6) break;
    u -= x / d;
  }
  return 3 * u * (1 - u) ** 2 * y1 + 3 * u * u * (1 - u) * y2 + u ** 3;
};
/* the way home of a window and of a photo, in milliseconds */
const BACK = 320,
  /* parts of that way: first the ground of the link has covered all words of the window, and the words of the link come back under it. Then the window is so near to its link that it can melt away, and they are seen at once. Before, the window landed first and the words came after that: words went, an empty gray plate stood there, and words came again (bug 148) */
  COVERED = 0.32,
  NEAR = 0.45,
  MELTED = 0.8;
const easeSoftly = bezier(0.32, 0.72, 0, 1),
  rectOf = x => {
    const r = x.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height];
  },
  mix = (a, b, p) => a.map((v, k) => v + (b[k] - v) * p);
const poseFlight = ([x, y, w, h], [X, Y, W, H]) =>
  `translate(${(x - X).toFixed(3)}px,${(y - Y).toFixed(3)}px) scale(${(w / W).toFixed(5)},${(h / H).toFixed(5)})`;
/* a window comes out of the very point of the link that was pressed and goes back into the line of the link where that point is. The gray ground of the link is the window in its smallest form: the window starts as a small patch of that ground around the point, and on its way home it gets the exact place, size and color of that line. Gray on gray, so its first and its last frame can't be seen. The words of the link are gone from the first frame and come back under the window (bugs 96, 102, 109, 123, 148). With the keyboard there is no point, then it is the longest line */
let lineUnder = null;
const aimAt = (from, e) => {
  const L = [...from.getClientRects()],
    line = e.detail ? L.findIndex(r => e.clientY >= r.top - 3 && e.clientY <= r.bottom + 3 && e.clientX >= r.left - 3 && e.clientX <= r.right + 3) : -1; // prettier-ignore
  lineUnder = { from, line, along: line < 0 ? 0.5 : (e.clientX - L[line].left) / L[line].width };
};
const lineOf = from => {
  const L = [...from.getClientRects()];
  return (lineUnder?.from === from && L[lineUnder.line]) || L.reduce((a, b) => (b.width > a.width ? b : a), L[0]);
};
/* small = the patch around the point, otherwise the whole line. Both keep half a pixel from the edge of the ground, so nothing of them is ever seen beside it */
const groundOf = (from, small) => {
  const b = lineOf(from);
  if (!b) return rectOf(from);
  const h = b.height - 1,
    w = small ? Math.min(b.width - 1, h * 1.6) : b.width - 1,
    x = b.left + b.width * (lineUnder?.from === from ? lineUnder.along : 0.5) - w / 2;
  return [Math.max(b.left + 0.5, Math.min(b.right - 0.5 - w, x)), b.top + 0.5, w, h];
};
/* where the pressed thing is now: the window and the whole picture behind it */
const startOf = (from, r, home) => {
  const pic = from.matches('img'),
    [x, y, w, h] = pic ? rectOf(from) : groundOf(from, !home);
  if (!w || y + h < 0 || y > innerHeight) return null;
  if (!pic) return { r: [x, y, w, h], i: [x, y, w, h] };
  const css = getComputedStyle(from),
    q = r[2] / r[3],
    W = (css.objectFit === 'contain' ? Math.min : Math.max)(w, h * q),
    H = W / q,
    [px, py] = css.objectPosition.split(' ').map(v => parseFloat(v) / 100),
    i = [x + (w - W) * px, y + (h - H) * py, W, H];
  return { r: css.objectFit === 'contain' ? i : [x, y, w, h], i };
};
/* the cross rides on the corner of the window all the way */
const flyOpen = (box, from, home, cross) => {
  if (calm.matches || !box || !from?.isConnected) return null;
  /* a window that turns back before its skin has dissolved goes on from what is seen */
  const old = view.querySelector('.skin'),
    worn = old ? +getComputedStyle(old).opacity : 0;
  view.querySelectorAll('.skin').forEach(x => x.remove());
  const core = box.querySelector('.core'),
    /* a zoomed photo goes home from the size it is seen in, and turns straight on the way */
    big = home && zoomNow(),
    now = big ? { r: big.r, i: big.r } : { r: rectOf(box), i: core ? rectOf(core) : rectOf(box) },
    bright = cross ? +getComputedStyle(cross).opacity : 1;
  /* the answer of the cross to its press is a transition and goes on */
  for (const x of [box, core, cross]) x?.getAnimations().forEach(a => a instanceof window.CSSTransition || a.cancel());
  const b = rectOf(box),
    end = startOf(from, b, home);
  /* its place is off the screen: a zoomed photo fades in the size it is seen in */
  if (home) stopZoom();
  if (!end || !b[2]) return null;
  if (big) unzoom();
  const A = home ? now : end,
    Z = home ? end : { r: b, i: b },
    text = !from.matches('img'),
    t = { duration: home ? BACK : 380, easing: SOFT, fill: home ? 'both' : 'backwards' },
    run = [],
    crop = big || (core && [A, Z].some(s => s.r.some((v, k) => Math.abs(v - s.i[k]) > 1.5)));
  if (crop) {
    const n = 24,
      P = Array.from({ length: n + 1 }, (_, k) => {
        const p = easeSoftly(k / n),
          r = mix(A.r, Z.r, p),
          i = mix(A.i, Z.i, p),
          sx = r[2] / b[2],
          sy = r[3] / b[3],
          [cx, cy] = [r[0] + r[2] / 2 - b[0], r[1] + r[3] / 2 - b[1]],
          turn = big?.a ? `translate(${cx}px,${cy}px) rotate(${big.a * (1 - p)}rad) translate(${-cx}px,${-cy}px) ` : '';
        return [
          turn + poseFlight(r, b),
          poseFlight([(i[0] - r[0]) / sx, (i[1] - r[1]) / sy, i[2] / sx, i[3] / sy], [0, 0, b[2], b[3]]),
        ];
      }),
      step = { ...t, easing: 'linear' };
    run.push(
      box.animate(
        P.map(x => ({ transform: x[0] })),
        step,
      ),
      core.animate(
        P.map(x => ({ transform: x[1] })),
        step,
      ),
    );
  } else run.push(box.animate([{ transform: poseFlight(A.r, b) }, { transform: poseFlight(Z.r, b) }], t));
  const ride = ([x, y, w]) => ({
    transform: `translate(${(x + w - b[0] - b[2]).toFixed(2)}px,${(y - b[1]).toFixed(2)}px)`,
  });
  if (cross) run.push(cross.animate([ride(A.r), ride(Z.r)], t));
  /* a photo is the same thing in both places, a note is not. So the window of a link wears a skin in the color of the link: it dissolves on the first part of the way, and going back it covers the window again (bug 80). The skin is a part of the window. As a second thing that flew beside it, it was some pixels ahead for a tenth of a second and stuck out as a gray edge (bug 123) */
  const dim = (x, a, z, ms, delay = 0) => {
    const f = x.animate([{ opacity: a }, { opacity: z }], { duration: ms, delay, easing: 'linear', fill: 'both' });
    run.push(f);
    return f;
  };
  if (text) {
    const skin = el('i', 'skin');
    skin.style.background = getComputedStyle(from).backgroundColor;
    box.append(skin);
    if (home) {
      /* on the way home the window takes the color of the link while it is still large, and melts away over it, gray over gray */
      dim(skin, worn, 1, BACK * COVERED);
      dim(box, 1, 0, BACK * (MELTED - NEAR), BACK * NEAR);
    } else
      dim(skin, 1, 0, 130, 30).finished.then(
        () => skin.remove(),
        () => {},
      );
  }
  /* the cross is the first thing to go: when it stayed until the end, it hung over the text alone (bug 109) */
  if (cross) home ? dim(cross, bright, 0, 60) : dim(cross, 0, 1, 110);
  return run;
};
