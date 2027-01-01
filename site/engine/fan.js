/* the list of chapters under a mouse */
import { bodyClass } from './core.js';
import { chapters } from './state.js';
import { leaves, listSize, poseAt, rowNow } from './chapters.js';
export { fan, litNo, lightUp, wakeFan, aimFan, followPointer };

/* like the Dock: the chapter under the mouse grows, its neighbors grow less and move apart, the total height stays the same.
   The pointer only sets the goal (aimFan), and the fan catches up frame by frame. So a trackpad, which sends uneven movement more often than a mouse, doesn't shake the list.
   y = height of the pointer over the lower edge of the list in rows, a = growth from 0 to 1 */
const fan = { y: 0, a: 0, to: 0, on: 0, frame: 0, then: 0, open: 0 };
/* for each chapter: how much it grows, how far it moves, where its middle and half of its height are */
const fanPoses = (y, a, rb) => {
  const P = chapters.map((c, i) => poseAt(i, rb)).reverse(),
    big = P.map(p => p.s * (1 + 0.42 * a * Math.exp(-(((p.y - y) / 1.5) ** 2)))),
    q = P.reduce((x, p) => x + p.s, 0) / big.reduce((x, s) => x + s, 0);
  let h = 0,
    H = 0;
  return P.map((p, j) => {
    const s = big[j] * q,
      m = H + s / 2 - h - p.s / 2;
    h += p.s;
    H += s;
    return { k: p.s > 0.05 ? s / p.s : 1, d: p.s > 0.05 ? m / p.s : 0, y: p.y + m, half: s / 2 };
  }).reverse();
};
/* the chapter that is lit, -1 = none */
let litNo = -1;
const lightUp = i => {
  if (i === litNo) return;
  chapters[litNo]?.leaf.classList.remove('hot');
  chapters[i]?.leaf.classList.add('hot');
  litNo = i;
};
const rowUnder = G => {
  let best = -1,
    far = 1.25;
  G.forEach((g, i) => {
    const d = Math.abs(g.y - fan.to) / g.half;
    if (g.half > 0.04 && d < far) {
      far = d;
      best = i;
    }
  });
  return best;
};
const fanFrame = now => {
  const dt = Math.min(50, now - (fan.then || now - 16)),
    q = 1 - Math.exp(-dt / 60),
    rb = rowNow(),
    early = now - fan.open < 420;
  fan.then = now;
  if (!early) {
    fan.y += (fan.to - fan.y) * q;
    fan.a += (fan.on - fan.a) * q;
  }
  const moved = rb !== fan.rb,
    rest = !early && !moved && Math.abs(fan.to - fan.y) < 0.002 && Math.abs(fan.on - fan.a) < 0.002;
  fan.rb = rb;
  if (rest) {
    fan.y = fan.to;
    fan.a = fan.on;
  }
  if (!early) {
    leaves.classList.toggle('live', !rest || fan.a > 0);
    fanPoses(fan.y, fan.a, rb).forEach((g, i) => {
      const t =
          Math.abs(g.k - 1) < 0.001 && Math.abs(g.d) < 0.001
            ? ''
            : `translateY(${(-g.d * listSize.step).toFixed(2)}px) scale(${g.k.toFixed(4)})`,
        c = chapters[i];
      if (c.big !== t) c.in.style.transform = c.big = t;
    });
  }
  if (fan.on) lightUp(rowUnder(fanPoses(fan.to, 1, rb)));
  if (rest) sharpT = setTimeout(() => leaves.classList.remove('busy'), 200);
  fan.frame = rest || !bodyClass.contains('fanned') ? 0 : requestAnimationFrame(fanFrame);
};
/* while chapters grow and shrink, their drawing is only stretched. It is drawn anew once, when they have stood still for a moment */
let sharpT = 0;
const wakeFan = () => {
  leaves.classList.add('busy');
  clearTimeout(sharpT);
  if (!fan.frame) {
    fan.then = 0;
    fan.frame = requestAnimationFrame(fanFrame);
  }
};
const aimFan = y => {
  if (y != null) {
    if (fan.a < 0.01) fan.y = y;
    fan.to = y;
  }
  fan.on = +(y != null);
  lightUp(y == null ? -1 : rowUnder(fanPoses(y, 1, rowNow())));
  wakeFan();
};
const followPointer = e => {
  if (e.pointerType !== 'mouse' || !bodyClass.contains('fanned')) return;
  const y = (listSize.base - e.clientY) / listSize.step,
    on = y >= 0 && y < listSize.Z && e.clientX > innerWidth - Math.min(innerWidth, listSize.step * 8);
  if (on || litNo >= 0) aimFan(on ? y : null);
};
addEventListener('pointermove', followPointer, { passive: true });
