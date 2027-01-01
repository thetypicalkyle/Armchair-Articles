/* the title and the line under it are typed anew when another article comes to the front */
import { el } from './core.js';
import { calm, transition } from './motion.js';
import { easeSoftly } from './flight.js';
import { near01 } from './wheel.js';
export { setText, retype };

/* a text that can be typed anew. Every letter stands in a box of its own, as wide as in the plain text, so the text has one size, one weight and one place, at rest and in motion, and nothing is replaced at the end */
/* in milliseconds: glide = the letters go to their new places, wave = from the first letter to the last one, run = one letter through the others. Everything ends together, in the time the wheel needs for one article */
const TYPE = { glide: 380, wave: 250, run: 130 };
function setText(box, text) {
  box.textContent = text;
  box.says = text;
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
  middleOf = b => {
    const q = b.getBoundingClientRect();
    return q.left + q.width / 2;
  };
/* the old letters turn into the new ones, from left to right, each through a few others, and on the way they move to their new places. What is too much is deleted from the end, what is missing is typed */
function retype(box, text) {
  if (box.says === text) return;
  box.stop?.();
  const old = (box.letters || []).filter(b => b.style.opacity !== '0').map(b => ({ c: b.textContent, x: middleOf(b) }));
  setText(box, text);
  const L = box.letters;
  if (calm.matches || document.hidden || transition || !old.length || !L.length) return;
  const home = box.getBoundingClientRect(),
    beat = TYPE.wave / Math.max(L.length, old.length),
    /* what has no pair goes along with the last letter that has one, so letters never run over each other */
    last = Math.min(L.length, old.length) - 1,
    shift = old[last].x - middleOf(L[last]),
    all = L.map((b, i) => ({
      b,
      c: b.c,
      old: old[i]?.c,
      dx: old[i] ? old[i].x - middleOf(b) : shift,
      from: i * beat,
      no: -1,
    })),
    more = old.slice(L.length).map(({ c, x }, i, A) => {
      const b = el('i', 'extra');
      b.textContent = c;
      b.style.left = x - home.left + 'px';
      box.append(b);
      return { b, till: ((A.length - i) * TYPE.glide * 0.5) / A.length };
    }),
    t0 = performance.now();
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
      else q.b.style.translate = `${(shift * (way - 1)).toFixed(2)}px`;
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
