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
/* in milliseconds: glide = the letters go to their new places, wave = from the first letter to the last one, run = one letter through the others. Everything ends together, in the time the wheel needs for one article */
const TYPE = { glide: 380, wave: 250, run: 130 };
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
  /* the letters line by line, from the lowest line up. x = their middle */
  linesOf = letters => {
    const L = [];
    for (const b of letters) {
      const q = b.getBoundingClientRect();
      if (Math.abs(q.top - L[0]?.top) > 2 || !L.length) L.unshift({ top: q.top, all: [] });
      L[0].all.push({ b, c: b.textContent, x: q.left + q.width / 2 });
    }
    return L;
  };
/* the old letters turn into the new ones, from left to right, each through a few others, and on the way they move to their new places. What is too much is deleted from the end, what is missing is typed. Every line has its own letters, counted from the lowest one, where a short title stands: so they never run over each other */
function retype(box, text) {
  if (box.says === text) return;
  box.stop?.();
  const old = linesOf((box.letters || []).filter(b => b.style.opacity !== '0'));
  setText(box, text);
  const fresh = linesOf(box.letters);
  if (calm.matches || document.hidden || transition || !old.length || !fresh.length) return;
  const home = box.getBoundingClientRect(),
    count = Math.max(box.letters.length, old.flatMap(l => l.all).length),
    all = [],
    more = [];
  for (let n = 0; n < Math.max(old.length, fresh.length); n++) {
    const A = old[n]?.all || [],
      B = fresh[n]?.all || [],
      /* what has no pair goes along with the last letter of its line that has one */
      last = Math.min(A.length, B.length) - 1,
      shift = last < 0 ? 0 : A[last].x - B[last].x;
    B.forEach(({ b, x }, i) =>
      all.push({
        ...{ b, c: b.c, old: A[i]?.c, no: -1 },
        dx: A[i] ? A[i].x - x : shift,
        from: (box.letters.indexOf(b) * TYPE.wave) / count,
      }),
    );
    A.slice(B.length).forEach(({ c, x }, i, rest) => {
      const b = el('i', 'extra');
      b.textContent = c;
      b.style.left = x - home.left + 'px';
      b.style.top = old[n].top - home.top + 'px';
      box.append(b);
      more.push({ b, shift, till: ((rest.length - i) * TYPE.glide * 0.5) / rest.length });
    });
  }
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
      q.b.style.transform = way && q.dx ? `translateX(${(q.dx * way).toFixed(2)}px)` : '';
    }
    for (const q of more) {
      if (t > q.till) q.b.remove();
      else q.b.style.translate = `${(q.shift * (way - 1)).toFixed(2)}px`;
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
