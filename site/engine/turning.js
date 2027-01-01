/* what turns the wheel on the home page and opens an article from it: the mouse, a finger, two fingers on a trackpad, the keyboard. The wheel itself is in home.js */
import { bodyClass, byId, cover, root } from './core.js';
import { transition } from './motion.js';
import { neverMind, visit } from './route.js';
import { chapter } from './state.js';
import { guest } from './guest.js';
import {
  coverHeight,
  inFront,
  flow,
  fromShelf,
  keepInRow,
  middle,
  moveShelf,
  oneStep,
  PICS,
  shelf,
  slotOf,
  turnTo,
  underPointer,
} from './home.js';

/* the wheel was just turned by hand, so the click that ends it opens nothing */
let slid = false;
/* the cover a click belongs to */
const pressedNo = (e, own) =>
  !e.detail ? own : inFront(...fromShelf(e)) ? middle() : underPointer >= 0 ? underPointer : own;
const ownNo = e => PICS.findIndex(p => p.a === e.target.closest('.flap'));
shelf.addEventListener('focusin', e => {
  const i = ownNo(e);
  if (i >= 0 && PICS[i].a.matches(':focus-visible') && i !== middle()) turnTo(slotOf(i));
});
/* opens the article in front, or does what the editor wants with it */
const openFront = e => {
  const { d } = PICS[middle()];
  if (guest.press?.(d)) return e.preventDefault();
  if (!e.target.closest('.flap') || ownNo(e) !== middle()) {
    e.preventDefault();
    visit(d.id + '/');
  }
};
addEventListener('pointermove', e => {
  const D = flow.drag;
  if (D && D.id === e.pointerId) {
    const dx = e.clientX - D.x;
    if (!D.moved && Math.abs(dx) > 6) {
      /* from here the cover follows the hand. It may still be on its way from the turn before: it goes on from where it is now and not from where it was when the hand came down, or it jumps */
      D.moved = true;
      D.x = e.clientX;
      D.at = flow.at;
      D.t = e.timeStamp;
      neverMind();
      return;
    }
    if (D.moved) {
      const at = keepInRow(D.at - dx / oneStep, 0.35),
        dt = Math.max(1, e.timeStamp - D.t);
      D.v = D.v * 0.6 + ((at - flow.at) / dt) * 1000 * 0.4;
      D.t = e.timeStamp;
      flow.at = at;
      flow.vat = 0;
      moveShelf();
    }
    return;
  }
  if (chapter || transition || e.pointerType !== 'mouse') return;
  const [x, y] = fromShelf(e),
    s = flow.still;
  if (s && Math.hypot(x - s[0], y - s[1]) < 5) return;
  flow.still = null;
  flow.on = !bodyClass.contains('seeking');
  flow.mx = x;
  flow.my = y;
  if (underPointer >= 0 || (y > -coverHeight * 1.1 && y < 12)) moveShelf();
});
root.addEventListener('pointerleave', e => {
  /* a finger also leaves when it is lifted, and that is not the end of the press */
  if (e.pointerType !== 'mouse') return;
  flow.on = false;
  moveShelf();
});
/* a finger or a held mouse button */
shelf.addEventListener('pointerdown', e => {
  if (e.button || PICS.length < 2) return;
  slid = false;
  flow.arriving = false;
  flow.drag = {
    id: e.pointerId,
    x: e.clientX,
    from: e.clientX,
    since: e.timeStamp,
    at: flow.at,
    t: e.timeStamp,
    v: 0,
    moved: false,
  };
});
const dropShelf = e => {
  const D = flow.drag;
  if (!D || D.id !== e.pointerId) return;
  flow.drag = null;
  if (!D.moved) return;
  /* a hand that slips a little in a quick click didn't mean to turn anything */
  if (e.timeStamp - D.since < 300 && Math.abs(e.clientX - D.from) < 14) return moveShelf();
  slid = true;
  setTimeout(() => (slid = false), 60);
  /* a throw runs on for some articles, and even the shortest one turns to the next. A cover that was led slowly goes on only when it has come a quarter of the way, otherwise it returns. It leaves the hand with the speed of the hand */
  const speed = e.timeStamp - D.t < 80 ? Math.max(-14, Math.min(14, D.v)) : 0,
    go = Math.round(flow.at + Math.max(-4, Math.min(4, speed * 0.16))),
    way = flow.at - D.at,
    far = Math.abs(speed) > 1.5 ? 0.05 : 0.25,
    start = Math.round(D.at);
  flow.vat = speed;
  turnTo(go === start && Math.abs(way) > far ? start + Math.sign(way) : go);
};
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, dropShelf);
shelf.addEventListener('dragstart', e => e.preventDefault());
/* the wheel of a mouse: one notch is one article. Two fingers sideways on a trackpad turn the covers like a hand does, and they come to rest when the fingers do */
const turned = { sum: 0, last: 0, timer: 0 };
cover.addEventListener(
  'wheel',
  e => {
    if (PICS.length < 2 || e.ctrlKey) return;
    e.preventDefault();
    flow.arriving = false;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) {
      if (e.timeStamp - turned.last > 200) turned.sum = 0;
      turned.last = e.timeStamp;
      turned.sum += e.deltaY * (e.deltaMode ? 33 : 1);
      if (Math.abs(turned.sum) < 60) return;
      turnTo(Math.round(flow.to) + Math.sign(turned.sum));
      turned.sum = 0;
    } else {
      flow.to = keepInRow(flow.to + (e.deltaX * (e.deltaMode ? 30 : 1)) / oneStep);
      flow.on = false;
      flow.still = [flow.mx, flow.my];
      clearTimeout(turned.timer);
      turned.timer = setTimeout(() => turnTo(Math.round(flow.to)), 120);
      moveShelf();
    }
  },
  { passive: false },
);
byId('about').addEventListener('click', openFront);
/* the mouse clicks the raised picture, even if its corner has tilted away and nothing is under the pointer. A cover at the side comes to the front first */
shelf.addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  const own = ownNo(e),
    i = pressedNo(e, own);
  if (slid || i !== middle()) e.preventDefault();
  if (slid || i < 0) return;
  i === middle() ? openFront(e) : turnTo(slotOf(i));
});
