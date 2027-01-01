/* the title and the line under it are typed anew when another article comes to the front */
import { el } from './core.js';
import { calm, transition } from './motion.js';
import { easeSoftly } from './flight.js';
import { near01 } from './wheel.js';
export { setText, retype };

/* a text that can be typed anew. Every letter stands in a box of its own, as wide as in the plain text, so the text has one size, one weight and one place, at rest and in motion, and nothing is replaced at the end */
/* every title has the same room under the covers: one line, on an upright phone two. One that needs more gets smaller letters, step by step, until it fits there. On a phone two thirds of the usual size are three lines in the room of two. So no title ever touches a cover or moves the line under it. A title has up to 80 letters (check 4.5), and so many always fit */
const fitTitle = box => {
  const room = parseFloat(getComputedStyle(box.parentNode).gridTemplateRows),
    wide = box.parentNode.clientWidth;
  for (let k = 1; k > 0.5; k -= 0.02) {
    box.style.setProperty('--fit', k);
    if (box.offsetHeight <= room + 1 && box.offsetWidth <= wide + 1) return;
  }
};
/* in milliseconds: glide = the letters go to their new places, wave = from the first letter to the last one, run = one letter through the others, fade = a letter that is deleted, the last one begins at once and the first one a tenth of a second later. Everything ends together, in the time the wheel needs for one article */
const TYPE = { glide: 380, wave: 250, run: 130, fade: 50 };
function setText(box, text) {
  box.textContent = text;
  box.says = text;
  if (box.matches('b')) fitTitle(box);
  const size = parseFloat(getComputedStyle(box).fontSize),
    n = box.firstChild,
    r = document.createRange(),
    edge = [...text].map((c, i) => {
      r.setStart(n, i);
      r.setEnd(n, i + 1);
      return r.getBoundingClientRect();
    });
  box.letters = [];
  /* the page is not shown yet: it is written again when it is */
  if (!edge[0]?.width) return (box.says = null);
  box.textContent = '';
  let word = null;
  [...text].forEach((c, i) => {
    if (/\s/.test(c)) {
      box.append(c);
      word = null;
      return;
    }
    if (!word) box.append((word = el('span', 'syl')));
    const next = /\S/.test(text[i + 1] || ' ') ? edge[i + 1].left : edge[i].right,
      b = el('i');
    b.textContent = b.c = c;
    b.style.width = (next - edge[i].left) / size + 'em';
    word.append(b);
    box.letters.push(b);
  });
}
/* while it runs, a letter is replaced by others of about the same width */
const LIKE = ['0123456789', 'ijltfr', 'mw', 'ABCDEGHKNORSTUVX', 'aceghknopsuvxyz'],
  other = c => {
    if (!/[\p{L}\d]/u.test(c)) return c;
    const L = LIKE.find(x => x.includes(c)) || (c === c.toLowerCase() ? LIKE[4] : LIKE[3]);
    return L[Math.floor(Math.random() * L.length)];
  },
  /* the letters as they are seen now, line by line, from the lowest line up. x, y = the middle of a letter, h = its height */
  linesOf = box => {
    const L = [];
    for (const b of box.querySelectorAll('i')) {
      if (b.style.opacity && +b.style.opacity < 0.5) continue;
      const q = b.getBoundingClientRect(),
        letter = { b, c: b.textContent, x: q.left + q.width / 2, y: q.top + q.height / 2, h: q.height },
        line = L.find(l => Math.abs(l[0].y - letter.y) < q.height / 2);
      line ? line.push(letter) : L.push([letter]);
    }
    for (const l of L) l.sort((p, q) => p.x - q.x);
    return L.sort((p, q) => q[0].y - p[0].y);
  };
/* the old letters turn into the new ones, from left to right, each through a few others, and on the way they move to their new places and get their new size. What is too much is deleted from the end, what is missing is typed. Every line has its own letters, counted from the lowest one, where a short title stands: so they never run over each other.
   Two titles can have letters of two sizes (fitTitle). The old text and the new one are then one text that grows or shrinks: every letter, also one without a pair, has a place in both. Before, the old letters got the size of the new title in one frame, and a long title jumped up and was gone */
function retype(box, text) {
  if (box.says === text) return;
  box.stop?.();
  const old = linesOf(box);
  setText(box, text);
  const fresh = linesOf(box);
  if (calm.matches || document.hidden || transition || !old.length || !fresh.length) return;
  const home = box.getBoundingClientRect(),
    grown = old[0][0].h / fresh[0][0].h,
    count = Math.max(box.letters.length, old.flat().length),
    top = Math.min(old.length, fresh.length) - 1,
    all = [],
    more = [];
  for (let n = 0; n < Math.max(old.length, fresh.length); n++) {
    const A = old[n] || [],
      B = fresh[n] || [],
      last = Math.min(A.length, B.length) - 1,
      /* one point of the line in the old text and in the new one: the last letter that has a pair. A line without a pair holds on to its first letter, so its beginning never leaves the screen */
      { x } = A[0] || B[0],
      a = A[last] || { x, y: old[top][0].y },
      z = B[last] || { x, y: fresh[top][0].y };
    B.forEach(({ b, x, y }, i) => {
      const was = A[i] || { x: a.x + (x - z.x) * grown, y: a.y + (y - z.y) * grown };
      all.push({
        ...{ b, c: b.c, old: A[i]?.c, no: -1 },
        ...{ dx: was.x - x, dy: was.y - y },
        from: (box.letters.indexOf(b) * TYPE.wave) / count,
      });
    });
    /* a long line stays on the screen while it gets larger: its letters stand closer then */
    const near = A.length ? Math.min(1 / grown, (innerWidth - 12 - z.x) / Math.max(1, A.at(-1).x - a.x)) : 1;
    A.slice(B.length).forEach(({ c, x, y }, i, rest) => {
      const b = el('i', 'extra'),
        to = { x: z.x + (x - a.x) * near, y: z.y + (y - a.y) / grown };
      b.textContent = c;
      b.style.left = to.x - home.left + 'px';
      b.style.top = to.y - home.top + 'px';
      box.append(b);
      more.push({ b, dx: x - to.x, dy: y - to.y, till: TYPE.fade + ((rest.length - i) * 110) / rest.length });
    });
  }
  const put = (q, way) =>
    (q.b.style.transform = way
      ? `translate(${(q.dx * way).toFixed(2)}px,${(q.dy * way).toFixed(2)}px) scale(${(1 + (grown - 1) * way).toFixed(4)})`
      : '');
  const t0 = performance.now();
  let id = 0;
  const step = t => {
    t = Math.max(0, t - t0);
    const way = 1 - easeSoftly(near01(t / TYPE.glide));
    for (const q of all) {
      const no = Math.floor(((t - q.from) / TYPE.run) * 3),
        now = no < 0 ? -1 : Math.min(3, no);
      if (now !== q.no) {
        q.no = now;
        q.b.textContent = now === 3 ? q.c : other(q.c);
        q.b.style.opacity = '';
      }
      if (q.no < 0) q.old ? (q.b.textContent = q.old) : (q.b.style.opacity = 0);
      put(q, way);
    }
    for (const q of more) {
      if (t > q.till) q.b.remove();
      else {
        put(q, way);
        q.b.style.opacity = near01((q.till - t) / TYPE.fade);
      }
    }
    if (t < Math.max(TYPE.glide, TYPE.wave + TYPE.run)) id = requestAnimationFrame(step);
    else box.stop = null;
  };
  box.stop = () => {
    cancelAnimationFrame(id);
    box.stop = null;
  };
  step(t0);
}
