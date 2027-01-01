/* what turns the wheel on the home page and opens an article from it: the mouse, a finger, two fingers on a trackpad, the keyboard. The wheel itself is in home.js */
import { bodyClass, byId, cover, root } from './core.js';
import { transition } from './motion.js';
import { visit } from './route.js';
import { chapter } from './state.js';
import {
  coverHeight,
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
for (const { a, i } of PICS) {
  a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (slid || i !== middle() || (e.detail && underPointer >= 0 && underPointer !== i)) e.preventDefault();
  });
  a.addEventListener('focus', () => {
    if (a.matches(':focus-visible') && i !== middle()) turnTo(slotOf(i));
  });
}
addEventListener('pointermove', e => {
  const D = flow.drag;
  if (D && D.id === e.pointerId) {
    const dx = e.clientX - D.x;
    if (!D.moved && Math.abs(dx) > 6) {
      D.moved = true;
      D.x = e.clientX;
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
  flow.drag = { id: e.pointerId, x: e.clientX, at: flow.at, t: e.timeStamp, v: 0, moved: false };
});
const dropShelf = e => {
  const D = flow.drag;
  if (!D || D.id !== e.pointerId) return;
  flow.drag = null;
  if (!D.moved) return;
  slid = true;
  setTimeout(() => (slid = false), 60);
  /* a throw runs on for some articles */
  const go = flow.at + (e.timeStamp - D.t < 80 ? Math.max(-4, Math.min(4, D.v * 0.16)) : 0),
    way = flow.at - D.at;
  flow.vat = 0;
  turnTo(
    Math.abs(way) > 0.12 && Math.round(go) === Math.round(D.at) ? Math.round(D.at) + Math.sign(way) : Math.round(go),
  );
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
byId('about').addEventListener('click', () => visit(PICS[middle()].d.id + '/'));
/* the mouse clicks the raised picture, even if its corner has tilted away and nothing is under the pointer */
shelf.addEventListener('click', e => {
  if (slid || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const own = PICS.findIndex(p => p.a === e.target.closest('.flap')),
    i = e.detail && underPointer >= 0 ? underPointer : own;
  if (i < 0) return;
  if (i !== middle()) turnTo(slotOf(i));
  else if (own !== i) {
    e.preventDefault();
    visit(PICS[i].d.id + '/');
  }
});
