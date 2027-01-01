/* text magnifier: the letter under the pointer is the largest, the farther away the smaller */
import { el } from './core.js';
import { calm } from './motion.js';
export { magnifyText };

const splitLines = new WeakMap(),
  measureLetters = (e, u) => {
    u.w = e.offsetWidth;
    for (const q of u.L) {
      /* letters of a found word count from its own corner */ const m = q.n.offsetParent,
        own = m && m !== e && e.contains(m);
      q.h = q.n.offsetWidth / 2;
      q.x = q.n.offsetLeft + q.h + (own ? m.offsetLeft : 0);
      q.y = q.n.offsetTop + q.n.offsetHeight / 2 + (own ? m.offsetTop : 0);
    }
  };
/* a line is split once into letters, long text into words. The gaps between letters stay the same */
function splitLine(e) {
  let u = splitLines.get(e);
  if (u) {
    if (u.w !== e.offsetWidth) measureLetters(e, u);
    return u;
  }
  u = { L: [] };
  splitLines.set(e, u);
  const whole = e.textContent.length > 60,
    k = e.getBoundingClientRect().width / e.offsetWidth || 1,
    size = parseFloat(getComputedStyle(e).fontSize) * k,
    walk = document.createTreeWalker(e, 4),
    T = [],
    fix = [],
    r = document.createRange();
  while (walk.nextNode()) T.push(walk.currentNode);
  for (const t of T) {
    let at = 0;
    const f = document.createDocumentFragment();
    for (const s of t.data.split(/( +)/)) {
      if (!s) continue;
      if (s[0] === ' ') {
        f.append(s);
        at += s.length;
        continue;
      }
      const w = el('span', 'w');
      f.append(w);
      if (whole) {
        w.classList.add('q');
        w.textContent = s;
        u.L.push({ n: w });
        at += s.length;
        continue;
      }
      let prev = null;
      for (const ch of s.match(/[\s\S]\u2060*/g)) {
        r.setStart(t, at);
        r.setEnd(t, at + 1);
        const left = r.getBoundingClientRect().left,
          n = el('span', 'q');
        n.textContent = ch;
        w.append(n);
        u.L.push({ n });
        if (prev) fix.push([prev.n, n, left - prev.left]);
        prev = { n, left };
        at += ch.length;
      }
    }
    t.replaceWith(f);
  }
  fix
    .map(([a, b, d]) => [a, d - (b.getBoundingClientRect().left - a.getBoundingClientRect().left)])
    .forEach(([a, d]) => {
      if (Math.abs(d) > 0.02) a.style.marginRight = (d / size).toFixed(4) + 'em';
    });
  measureLetters(e, u);
  u.M = [...e.querySelectorAll('mark')].map(m => ({ m, L: u.L.filter(q => m.contains(q.n)) })).filter(x => x.L.length);
  return u;
}
/* the orange behind a found word goes from the left edge of its first letter to the right edge of the last one, wherever they are now */
const followMouse = u => {
  for (const x of u.M) {
    const { m, L } = x;
    const a = L[0],
      b = L.at(-1),
      x0 = a.x - a.h,
      x1 = b.x + b.h,
      l = (a.d || 0) - a.h * (a.k || 0),
      r = (b.d || 0) + b.h * (b.k || 0),
      k = Math.max(...L.map(q => q.k || 0)),
      s =
        l || r || k
          ? `translateX(${l.toFixed(2)}px) scale(${((x1 - x0 + r - l) / (x1 - x0)).toFixed(4)},${(1 + k).toFixed(4)})`
          : 'none';
    if (s !== x.s) m.style.setProperty('--with', (x.s = s));
  }
}; /* nothing is measured here, this runs on every frame */
/* x and y: pointer position inside the line. One edge of the line stays in place, the letters spread from it */
function magnifyText(e, x, y, A, R, Ry, right) {
  if (x == null || calm.matches) {
    const u = splitLines.get(e);
    if (u?.on) {
      u.on = false;
      for (const q of u.L)
        if (q.d || q.k) {
          q.d = q.k = 0;
          q.n.style.transform = '';
        }
      followMouse(u);
    }
    return;
  }
  const u = splitLine(e),
    a = right ? u.w : 0,
    T = v => Math.tanh((1.2 * v) / R);
  let line = null,
    G,
    B,
    m;
  u.on = true;
  for (const q of u.L) {
    if (line === null || Math.abs(q.y - line) > 4) {
      line = q.y;
      B = A * Math.exp(-(((q.y - y) / Ry) ** 2));
      G = B * R * 0.886;
      m = x;
      for (let i = 0; i < 6; i++) m = x + G * T(a - m);
    } /* a letter that moves less than the eye can see isn't drawn again */
    const d = B < 0.004 ? 0 : G * (T(q.x - m) - T(a - m)),
      k = B < 0.004 ? 0 : B * Math.exp(-(((q.x - m) / R) ** 2));
    if (Math.abs(d - (q.d || 0)) < 0.12 && Math.abs(k - (q.k || 0)) < 0.0015 && (d || !q.d)) continue;
    q.d = d;
    q.k = k;
    q.n.style.transform = d || k ? `translateX(${d.toFixed(2)}px) scale(${(1 + k).toFixed(4)})` : '';
  }
  followMouse(u);
}
