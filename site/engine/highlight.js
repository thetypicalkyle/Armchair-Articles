/* the found words: in the results and on the page */
import { bodyClass, el } from './core.js';
import { searchForm } from './library.js';
import { afterTransition } from './motion.js';
export { endHighlight, highlight, excerpt };

const LETTER = /[\p{L}\p{N}]/u; /* the whole word is highlighted */
/* the found place. The page arrives with everything around it already pale. Then the orange is drawn over the word from left to right, stays a moment and goes away to the right too: it never moves back. The page returns together with it. If the reader moves the page in any way, this happens at once.
   The orange with its dark letters is a separate layer over the text. The text itself is never touched, so its lines can't move. In a link the orange covers exactly the gray rectangle, and next to a link it has the same height */
let endHighlight = () => {};
const wordsIn = (n, w) => {
  const O = [],
    T = [],
    walk = document.createTreeWalker(n, 4);
  while (walk.nextNode()) T.push(walk.currentNode);
  for (const t of T) {
    const k = searchForm(t.data),
      L = [];
    for (const x of w)
      for (let i = k.indexOf(x); i >= 0; i = k.indexOf(x, i + 1)) {
        let a = i,
          z = i + x.length;
        while (a && LETTER.test(k[a - 1])) a--;
        while (z < k.length && LETTER.test(k[z])) z++;
        L.push([a, z]);
      }
    let end = 0;
    for (const [a, z] of L.sort((p, q) => p[0] - q[0])) {
      if (a < end) continue;
      const r = document.createRange();
      r.setStart(t, a);
      r.setEnd(t, z);
      O.push(r);
      end = z;
    }
  }
  return O;
};
const paintOver = (r, a) => {
  const from = r.startContainer.parentNode,
    s = getComputedStyle(from),
    em = parseFloat(s.fontSize),
    o = a.getBoundingClientRect(),
    a1 = from.closest('.ref,.in');
  return [...r.getClientRects()]
    .filter(q => q.width > 1)
    .map((q, n, all) => {
      const g =
          a1 &&
          [...a1.getClientRects()].find(
            g => q.left > g.left - 2 && q.right < g.right + 2 && Math.abs(g.top + g.bottom - q.top - q.bottom) < em,
          ),
        x = el('span', 'hit'),
        t = el('span', '', '');
      t.textContent = all.length > 1 ? '' : r.toString();
      let [L, T, R, B] = [q.left - 0.07 * em, q.top - 0.08 * em, q.right + 0.07 * em, q.bottom + 0.12 * em];
      if (g) {
        T = g.top;
        B = g.bottom;
        if (q.left - g.left < 0.3 * em) L = g.left;
        if (g.right - q.right < 0.3 * em) R = g.right;
      }
      x.style.cssText = `left:${L - o.left}px;top:${T - o.top}px;width:${R - L}px;height:${B - T}px`;
      for (const k of [
        'fontFamily',
        'fontSize',
        'fontWeight',
        'fontStyle',
        'letterSpacing',
        'fontVariantNumeric',
        'fontOpticalSizing',
        'webkitTextStroke',
      ])
        t.style[k] = s[k];
      x.append(t);
      a.append(x);
      /* the copy of the word is put exactly over the word */ const c = document.createRange();
      c.selectNodeContents(t);
      const p = c.getBoundingClientRect();
      t.style.left = (t.offsetLeft + q.left - p.left).toFixed(3) + 'px';
      t.style.top = (t.offsetTop + q.top - p.top).toFixed(3) + 'px';
      return x;
    });
};
const highlight = (n, a, w) => {
  endHighlight();
  const words = wordsIn(n, w);
  let M = [];
  /* everything on the screen except the found block gets pale: its neighbors, then the neighbors of what holds it, up to the chapter */
  const near = x => {
      const r = x.getBoundingClientRect();
      return r.height && r.bottom > -innerHeight && r.top < innerHeight * 2;
    },
    all = [];
  for (let x = n; x !== a; x = x.parentNode)
    for (const s of x.parentNode.children)
      if (s !== x && near(s)) {
        s.classList.add('pale');
        all.push(s);
      }
  /* the whole screen gets pale and not only the article: the search that slides away and the corner buttons too. Only the logo stays (bug 133) */
  bodyClass.add('glowing');
  let T1 = 0,
    T2 = 0,
    y0 = 0;
  /* a press only brings the page back, the next one counts again. The end of a touch is taken away from the browser, or it would look for something to press in the page that has just come back */
  const KEYS = ['wheel', 'keydown', 'mouseup', 'touchend'],
    moves = () => Math.abs(scrollY - y0) > 3 && off(),
    deaf = () => {
      for (const k of KEYS) removeEventListener(k, off);
      removeEventListener('scroll', moves);
    },
    off = e => {
      if (e?.type === 'touchend' && e.cancelable) e.preventDefault();
      clearTimeout(T1);
      deaf();
      bodyClass.remove('glowing');
      M.forEach(x => x.classList.add('gone'));
      all.forEach(x => {
        x.classList.add('clear');
        x.classList.remove('pale');
      });
      T2 = setTimeout(() => endHighlight(), 480);
    };
  endHighlight = () => {
    endHighlight = () => {};
    bodyClass.remove('glowing');
    clearTimeout(T1);
    clearTimeout(T2);
    deaf();
    all.forEach(x => x.classList.remove('pale', 'clear'));
    M.forEach(x => x.remove());
  };
  /* showPage puts the page in place first, then the transition starts, so the end of it is known one step later */
  const mine = endHighlight;
  for (const k of KEYS) addEventListener(k, off, { passive: k !== 'touchend' });
  queueMicrotask(() =>
    afterTransition(() => {
      if (endHighlight !== mine || !n.isConnected || all.some(x => x.classList.contains('clear'))) return;
      M = words.flatMap(r => paintOver(r, a));
      void a.offsetWidth;
      M.forEach(x => x.classList.add('lit'));
      y0 = scrollY;
      addEventListener('scroll', moves, { passive: true });
      T1 = setTimeout(off, 1350);
    }),
  );
};
/* a piece of the text t around the words, short = the whole text. k = the same text as it is searched (searchForm) */
const excerpt = (t, k, w, short) => {
  const s = el('span'),
    at = Math.max(0, k.indexOf(w[0]));
  let from = short || at < 60 ? 0 : t.indexOf(' ', at - 50) + 1,
    end = short || at + 120 > t.length ? t.length : t.lastIndexOf(' ', at + 120);
  if (from > at) from = at;
  if (end < at + w[0].length) end = t.length;
  let p = from;
  if (from) s.append('…');
  const spots = w
    .flatMap(x => {
      const L = [];
      for (let i = k.indexOf(x, from); i >= 0 && i < end; i = k.indexOf(x, i + 1)) {
        let a = i,
          z = i + x.length;
        if (x.length > 2) {
          while (a > from && LETTER.test(t[a - 1])) a--;
          while (z < t.length && LETTER.test(t[z])) z++;
        }
        L.push([a, z]);
      }
      return L;
    })
    .sort((a, z) => a[0] - z[0]);
  for (const [i, j] of spots) {
    if (i < p) continue;
    const m = el('mark');
    m.textContent = t.slice(i, j);
    s.append(t.slice(p, i), m);
    p = j;
  }
  s.append(t.slice(p, Math.max(p, end)), end < t.length ? '…' : '');
  return s;
};
