/* the home page: the wheel of articles. One number turns it, flow.at. Every cover is a link that stands where the law of the wheel says (wheel.js), and the painter draws it there (painter.js). Here is everything that moves and how it looks now. What the mouse, a finger and the keys do with it: turning.js */
import { drawCaption } from './caption.js';
import { infoLine } from './content.js';
import { loadNear } from './covers.js';
import { byId, cover, el, handheld, root, ROOT } from './core.js';
import { forgetTold, noMouse, readLabels, tellLater, tells, toneOf, wordsOf } from './labels.js';
import { ARTICLES } from './library.js';
import { calm, dissolve, transition } from './motion.js';
import { painter } from './painter.js';
import { prepareNext } from './ready.js';
import { article } from './state.js';
import { lens, near01, pointUnder, seenAt, wheelOf } from './wheel.js';
export {
  addFlap,
  shelf,
  PICS,
  flow,
  underPointer,
  coverHeight,
  oneStep,
  inFront,
  nearest,
  middle,
  wrapNo,
  slotOf,
  keepInRow,
  turnTo,
  moveShelf,
  fitShelf,
  touchFlap,
  resetShelf,
  partCovers,
  isStill,
  fromShelf,
};

const shelf = byId('shelf'),
  rowEl = byId('row'),
  /* d = the article, a = its link, place = how far from the front it stands, q = its place on the wheel, label = what its label says. Each has its own h (how far it is raised), rx and ry (tilt), s (how deep it is pressed), here (its picture has come) and told (its label says how much is read), all moved by springs, v = their speeds. tx and ty = where it wants to tilt. rate = how fast it leaves with the page */
  flapOf = (d, i) => {
    const a = el('a', 'flap', '<img alt="" draggable="false">');
    a.href = ROOT + d.id + '/';
    a.setAttribute('aria-label', infoLine(d).join(', '));
    a.draggable = false;
    rowEl.append(a);
    return {
      ...{ d, a, i, place: 0, q: null, label: null, came: false, rate: 1, touched: false, tx: 0, ty: 0 },
      ...{ h: 0, vh: 0, rx: 0, vrx: 0, ry: 0, vry: 0, s: 0, vs: 0, here: 0, vhere: 0, told: 0, vtold: 0 },
    };
  },
  PICS = ARTICLES.map(flapOf);
/* one more cover at the place no: an article has been added (the editor) */
const addFlap = (d, no) => {
  PICS.splice(no, 0, flapOf(d, no));
  PICS.forEach((p, i) => (p.i = i));
};
/* at = the article in front now (a fraction while it turns), to = where it turns, mx and my = mouse from the left edge and from the bottom of the covers, on = the mouse counts, still = it has not moved since then, rush = how fast the wheel turns, 0 to 1, dark = 0 to 1, the colors between the two themes */
const flow = {
  at: 0,
  vat: 0,
  to: 0,
  mx: 0,
  my: 0,
  on: false,
  still: null,
  drag: null,
  finger: false,
  kept: -1,
  seen: 0,
  rush: 0,
  arriving: false,
  dark: +!!root.dataset.theme,
  vdark: 0,
};
/* with many articles the wheel has no end: at and to grow without limit, wrapNo returns the number of the article, slotOf its place nearest to the front */
const endNo = () => PICS.length - 1,
  endless = () => PICS.length > 8,
  wrapNo = v => ((v % PICS.length) + PICS.length) % PICS.length,
  nearest = v => (endless() ? wrapNo(v + PICS.length / 2) - PICS.length / 2 : v),
  keepInRow = (v, more = 0) => (endless() ? v : Math.max(-more, Math.min(endNo() + more, v))),
  middle = () => wrapNo(keepInRow(Math.round(flow.to))),
  slotOf = i => (endless() ? flow.to + nearest(i - flow.to) : i);
let underPointer = -1,
  ticking = 0,
  lastFrame = 0,
  wheel = null,
  coverWidth = 0,
  coverHeight = 0,
  /* the way of a finger for one article */
  oneStep = 1;
function turnTo(i) {
  flow.to = keepInRow(i);
  flow.still = [flow.mx, flow.my];
  flow.on = false;
  const move = () => {
    flow.at = flow.to;
    moveShelf();
    drawShelf();
  };
  /* less motion: the covers melt into each other. A wheel that a finger has moved goes on from there, for everyone */
  calm.matches && Number.isInteger(flow.at) ? dissolve(move) : moveShelf();
}
function moveShelf() {
  if (!ticking) {
    lastFrame = 0;
    ticking = requestAnimationFrame(shelfFrame);
  }
}
/* the way between the home page and an article: the covers part, each goes with a speed of its own, a new one every time. They have no clock of their own: where they are follows from how far the page has gone, so a busy moment can't tear them apart, and when the page turns around, they turn with it.
   page = the motion of the home page, comes = it comes back. The slowest cover stays a little behind the page, the fastest one is almost twice as fast. The steps of 0.618 (the golden ratio) spread the speeds evenly, and neighbors never get nearly the same one */
let journey = null,
  restedAt = 0;
const partCovers = (page, comes) => {
  journey = page && { page, comes };
  if (page) {
    const from = Math.random(),
      step = Math.random() < 0.5 ? 0.618 : 0.382;
    for (const p of PICS) p.rate = 0.92 + 1.03 * ((from + p.i * step) % 1);
  }
  moveShelf();
};
const gone = () => {
  const p = journey?.page.effect.getComputedTiming().progress ?? 0;
  return journey?.comes ? 1 - p : p;
};
/* how firmly the picture follows a finger: it is there in about 0.14 seconds */
const FIRM = 900;
function shelfFrame(now) {
  const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
  lastFrame = now;
  let rest = +!!journey;
  const steps = Math.ceil(dt / 0.003),
    q = dt / steps;
  /* soft < 1: the spring goes a little past its place and comes back, this is how a thing let go feels alive */
  const spring = (o, k, to, K, fine = 0.0006, soft = 1) => {
    const v = 'v' + k;
    if (o[k] === to && !o[v]) return;
    const damp = 2 * soft * Math.sqrt(K);
    for (let i = 0; i < steps; i++) {
      o[v] += ((to - o[k]) * K - o[v] * damp) * q;
      o[k] += o[v] * q;
    }
    if (Math.abs(to - o[k]) < fine && Math.abs(o[v]) < fine * 8) {
      o[k] = to;
      o[v] = 0;
    } else rest++;
  };
  if (!flow.drag?.moved) spring(flow, 'at', flow.to, flow.arriving ? 24 : 190);
  if (Math.abs(flow.at - flow.to) < 0.02) flow.arriving = false;
  /* the far covers get softer with the speed, and sharp again a moment after the wheel stops */
  const rush = calm.matches ? 0 : Math.min(1, Math.abs(flow.at - flow.seen) / dt / 5);
  flow.seen = flow.at;
  flow.rush += (rush - flow.rush) * Math.min(1, dt * 11);
  if (flow.rush > 0.01) rest++;
  else flow.rush = 0;
  spring(flow, 'dark', +!!root.dataset.theme, 420, 0.002);
  for (const p of PICS) {
    const on = +(p.i === underPointer && !calm.matches),
      /* a finger: outline, growth and tilt are one movement with one spring. Before, the outline came first and the tilt a moment later, and that felt like two animations (user's decision, 31.12.2026). When the article opens, the picture springs back while it is already leaving */
      down = +p.a.matches('.pressed,.held');
    if (flow.finger && down) p.touched = true;
    const K = p.touched ? (down ? FIRM : 230) : 420,
      soft = p.touched && !down ? 0.5 : 1;
    spring(p, 'h', flow.kept === p.i ? 0.34 : flow.finger ? 0 : on, flow.kept === p.i ? FIRM : 520);
    spring(p, 's', down, down ? FIRM : K, 0.0006, soft);
    const lean = flow.finger ? +(down && !calm.matches) : on;
    spring(p, 'rx', lean * p.tx, K, 0.01, soft);
    spring(p, 'ry', lean * p.ty, K, 0.01, soft);
    spring(p, 'here', +p.came, 160);
    spring(p, 'told', noMouse.matches ? +tells(p) : on, noMouse.matches ? 110 : 520);
    if (!down && !p.s && !p.rx && !p.ry) p.touched = false;
  }
  const was = underPointer;
  drawShelf();
  if (was !== underPointer) rest++;
  ticking = rest ? requestAnimationFrame(shelfFrame) : 0;
  /* while a page turns or comes, other work makes the frames long */
  if (!journey && !flow.arriving && painter.feel(dt * 1000, !rest)) fitShelf();
  if (!rest) tellLater(PICS[middle()]);
  if (!rest && restedAt !== middle()) {
    /* another article came to the front and the wheel stands: now there is time to get it ready, so a click on it finds everything there */
    restedAt = middle();
    loadNear();
    prepareNext(150);
  }
}
/* nothing moves on the home page and no page turns: heavy work can't be seen */
const isStill = () => !ticking && !transition;
/* how much a cover grows under the mouse, the front one and the ones beside it, how much of its turn a side cover gives up then, and how far the front one tilts, up and down and to the sides */
const GROW = [0.07, 0.05],
  FACE = 0.06,
  TILT = [8.7, 11.6];
/* every cover gets its place: one matrix, for its link on the page and for the painter. Only the front cover comes forward under the mouse and turns after it. A side cover keeps its place, grows a little and turns a little toward the reader */
function drawShelf() {
  if (!shelf.clientWidth || !wheel) return;
  const PW = coverWidth,
    PH = coverHeight,
    c = shelf.clientWidth / 2,
    X = flow.mx - c,
    Y = flow.my + PH / 2,
    E = wheel.eye * PW,
    away = gone(),
    front = wrapNo(Math.round(keepInRow(flow.at))),
    L = [];
  let hit = -1;
  for (const p of PICS) {
    p.place = nearest(p.i - flow.at);
    p.q = wheel.at(p.place);
  }
  /* what lies nearer covers what is behind it. The cover under the mouse comes over its neighbors, but never over the front one */
  const over = p => (p.h && p.i !== front ? 0.9 - 0.3 * near01(p.h) : Math.abs(p.place));
  for (const p of [...PICS].sort((a, b) => over(a) - over(b))) {
    const { q, a } = p,
      own = p.i === front,
      side = Math.min(1, Math.abs(p.place)),
      base = lens(E).translateSelf(q.x * PW, 0, q.z * PW),
      /* the cover as it stands without an answer to the mouse */
      B = base.rotate(0, (q.turn * 180) / Math.PI, 0),
      [l] = seenAt(B, -PW / 2, 0),
      [r] = seenAt(B, PW / 2, 0),
      /* a bent cover reaches a little farther than a flat one */
      more = Math.abs(q.bend) * PW,
      seen = q.solid > 0.02 && l < c + more && r > -c - more && r > l && E - q.z * PW > PW * 0.3;
    if (p.seen !== seen) a.style.visibility = (p.seen = seen) ? '' : 'hidden';
    a.classList.toggle('main', own);
    a.classList.toggle('hot', p.i === underPointer || p.i === flow.kept);
    if (!seen) continue;
    /* where on the cover the mouse is: -1 to 1 from edge to edge */
    const [x, y] = pointUnder(B, X, Y),
      [u, v] = [(x / PW) * 2, (y / PH) * 2];
    if (hit < 0 && Math.abs(u) <= 1 + 12 / PW && Math.abs(v) <= 1 + 12 / PH) {
      hit = p.i;
      const cap = q => Math.max(-1, Math.min(1, q)),
        /* a finger is seldom at the very edge, so its tilt grows faster from the middle */
        far = q => (flow.finger ? 1.6 * Math.sign(cap(q)) * Math.sqrt(Math.abs(cap(q))) : cap(q));
      p.tx = own ? -TILT[0] * far(v) : 0;
      p.ty = own ? TILT[1] * far(u) : 0;
    }
    /* the tilt has a stronger perspective of its own. It is for the tilt only: the bend of a cover must not get it, or every cover bends more than the ring */
    const tilt = lens(PW * 1.9)
      .rotateSelf(p.rx, 0, 0)
      .rotateSelf(0, p.ry, 0);
    tilt.m34 = 0;
    const k = 1 + (GROW[0] + (GROW[1] - GROW[0]) * side) * p.h,
      sunk = 1 - 0.05 * p.s,
      M = new DOMMatrix()
        /* the page itself goes up too, this comes on top of it */
        .translateSelf(0, -away * (p.rate - 1) * innerHeight)
        .multiplySelf(base)
        /* it grows mostly upward, to keep off the caption */
        .translateSelf(0, -PH * (k - 1) * 0.36)
        .rotateSelf(0, (q.turn * (1 - FACE * side * p.h) * 180) / Math.PI, 0)
        .scaleSelf(k, k)
        .multiplySelf(tilt)
        .scaleSelf(sunk, sunk);
    a.style.transform = `translate3d(${(c - PW / 2).toFixed(2)}px,0,0) ${M}`;
    const z = 100 - Math.round(over(p) * 10),
      clear = 1 - 0.26 * side * (1 - near01(p.h)),
      solid = q.solid * near01(p.here),
      /* soft toward the ends, more while the wheel turns. Under the mouse the whole cover gets sharp */
      far = near01(((Math.abs(q.x) * E) / (E - q.z * PW) - wheel.soft[0]) / (wheel.soft[1] - wheel.soft[0]));
    if (p.z !== z) a.style.zIndex = p.z = z;
    if (!painter.works) a.style.opacity = solid * clear;
    L.push({
      ...{ i: p.i, M, bend: q.bend, clear, solid, hot: p.h },
      soft: PW * far ** 1.5 * (0.011 + 0.021 * flow.rush) * (1 - near01(p.h)) ** 2,
      label: p.label && {
        ...p.label,
        ...toneOf(p.label, flow.dark),
        /* on a light page a darker label looked dirty */
        clear: 1 - (1 - clear) * flow.dark,
        wide: wordsOf(p.label.says).wide,
        now: p.label.more ? near01(p.told) : 0,
        part: p.label.part || 0,
        side: 0.27 * Math.max(-1, Math.min(1, p.place)),
        lift: 0.06 * (1 - side),
        /* smaller on a small cover, but it can always be read */
        big: Math.max(0.74, Math.min(1.2, 0.5 + PW / 900)),
      },
    });
  }
  if (painter.works) {
    const mixed = (day, night) => (day + (night - day) * flow.dark) / 255;
    painter.draw(PW, L.reverse(), { paper: mixed(255, 18), ink: mixed(18, 236) });
  }
  underPointer = flow.on && !flow.drag?.moved ? hit : -1;
  shelf.style.cursor = underPointer >= 0 ? 'pointer' : '';
  drawCaption();
}
/* the caption is a part of the layout: without its text the title stands lower. After a direct opening of an article the page was measured before that, and at the end of the way home the title jumped up (bug 74) */
const fitShelf = anew => {
  const wide = shelf.clientWidth;
  if (!wide) return;
  drawCaption(anew === true);
  coverHeight = rowEl.offsetHeight;
  coverWidth = Math.round(coverHeight * 0.4) * 2;
  wheel = wheelOf(wide / 2 / coverWidth);
  oneStep = coverWidth * 0.55;
  rowEl.style.setProperty('--W', coverWidth + 'px');
  if (painter.works) {
    /* the canvas covers the whole page, so nothing is cut when the covers part. up, low = from the middle of the front cover to the edges of the page */
    const { canvas } = painter,
      up = rowEl.getBoundingClientRect().top - cover.getBoundingClientRect().top + coverHeight / 2,
      low = cover.clientHeight - up,
      high = Math.max(up, low) * 2,
      dots = Math.max(
        Math.min(1, devicePixelRatio),
        Math.min(devicePixelRatio, handheld.matches ? 3 : 2) * painter.detail,
      );
    Object.assign(canvas.style, { width: wide + 'px', height: up + low + 'px', top: coverHeight / 2 - up + 'px' });
    painter.setSize(wide, up + low, dots, [low - high / 2, high]);
  }
  drawShelf();
};
new ResizeObserver(fitShelf).observe(shelf);
const fromShelf = e => {
  const r = rowEl.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.bottom];
};
/* the place in front belongs to the article that is named under it, also while the wheel still turns and another cover is passing there. Before, a quick press brought the old cover back, as if the button had not worked */
const inFront = (x, y) => Math.abs(x - shelf.clientWidth / 2) < coverWidth / 2 && y < 0 && y > -coverHeight;
/* a finger: the picture under it gets its outline, grows a little, sinks and tilts toward the finger (press.js). kept = the outline and the larger size stay until the article covers the page. If no article comes, they leave with the finger */
const touchFlap = (at, opens = false) => {
  if (at) {
    flow.finger = flow.on = true;
    [flow.mx, flow.my] = fromShelf({ clientX: at[0], clientY: at[1] });
    drawShelf();
    flow.kept = inFront(flow.mx, flow.my) ? middle() : underPointer;
  } else if (flow.finger) {
    flow.finger = flow.on = false;
    if (!opens) flow.kept = -1;
  } else return;
  moveShelf();
};
/* an article covers the page: the next time the covers stand as if nobody had touched them, and the one that was read is in front, also when it was opened from the search or by its own address */
const resetShelf = () => {
  flow.kept = underPointer = -1;
  flow.at = flow.to = slotOf(PICS.findIndex(p => p.d === (article.newest || article)));
  flow.vat = 0;
  forgetTold();
  for (const p of PICS) p.told = p.vtold = p.h = p.vh = p.rx = p.vrx = p.ry = p.vry = p.s = p.vs = 0;
  readLabels();
};
