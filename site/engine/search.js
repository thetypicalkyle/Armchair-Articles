'use strict';
/* search */
const spot = by('spot'),
  find = by('find'),
  res = by('res');
let row = -1,
  before = null;
const rows = () => [...res.querySelectorAll('button')],
  lit = i => {
    if (i !== row) {
      row = i;
      rows().forEach((x, j) => x.classList.toggle('on', j === i));
    }
  },
  pick = i => {
    const L = rows();
    if (!L.length) return;
    lit((i + L.length) % L.length);
    const x = L[row];
    x.scrollIntoView({ block: 'nearest' });
    magnify(null);
    x.querySelector('img')?.style.setProperty('transform', 'scale(1.1)');
    grown = x;
  };
/* magnifier in search: only the block under the pointer reacts, but all of it: photo, title, date or text. The others stay still */
let grown = null,
  amp = 0,
  aimed = [0, 0];
const falling = new Map();
/* measure everything first, then move everything: otherwise the browser recalculates the page on every word */
const bend = (b, [x, y], k) => {
  const long = !b.classList.contains('title'),
    T = [...b.querySelectorAll('.t>span,.t>small')].map(t => [t, t.getBoundingClientRect()]);
  for (const [t, r] of T) loupe(t, k ? x - r.left : null, y - r.top, (long ? 0.09 : 0.17) * k, 130, long ? 60 : 400);
};
const magnify = (x, y) => {
  const b = x != null && row >= 0 ? rows()[row] : null;
  if (!b && !grown && !falling.size) return;
  /* the block the pointer has left settles over a few frames. Every letter with its own transition would be ten times as heavy */
  if (grown && grown !== b) {
    const i = grown.querySelector('img');
    if (i) i.style.transform = '';
    falling.set(grown, [aimed, amp]);
  }
  falling.delete(b);
  for (const [f, [p, k]] of falling) {
    const z = k * 0.68;
    bend(f, p, z < 0.05 ? 0 : z);
    z < 0.05 ? falling.delete(f) : falling.set(f, [p, z]);
  }
  if (grown !== b) amp = 0;
  grown = b;
  if (b) {
    aimed = [x, y];
    amp += (1 - amp) * 0.3;
    const i = b.querySelector('img');
    if (i && !calm.matches) i.style.transform = 'scale(1.07)';
    bend(b, aimed, amp);
  }
  if (falling.size || (b && amp < 0.98)) trail();
};
let mouseY = null,
  mouseX = 0,
  trailing = 0;
const trail = () =>
  (trailing ||= requestAnimationFrame(() => {
    trailing = 0;
    mouseY != null ? magnify(mouseX, mouseY) : magnify(null);
  }));
/* the state of the page while search is open. arrive and depart are the only two places where it changes. The buttons: dock.js */
const arrive = () => {
    if (!cur && touchy.matches) sinkDock(true);
    page.add('seeking');
    lock();
    label();
  },
  depart = () => {
    seatDock(0);
    if (!cur && touchy.matches) sinkDock(false);
    page.remove('seeking');
    lock();
    label();
  };
/* search lies in the page at the place it is scrolled to (search.css) */
const pit = by('pit'),
  digPit = () => pit.style.setProperty('--at', scrollY + 'px');
for (const k of ['resize', 'scroll'])
  addEventListener(k, () => page.contains('seeking') && digPit(), { passive: true });
const seek = tap => {
  if (page.contains('seeking') || lower(true, tap === true)) return;
  before = document.activeElement.closest('#fan') ? deck : document.activeElement;
  hush();
  uncard();
  clearTimeout(unspot);
  const over = page.contains('fanned');
  spot.classList.toggle('over', over);
  if (spot.hidden) spot.classList.add('off');
  digPit();
  spot.hidden = false;
  void spot.offsetWidth;
  spot.classList.remove('off');
  fold();
  page.remove('away');
  arrive();
  find.value = '';
  find.focus();
  look();
};
/* in an article search is left the same way as on the home page: pulled down, or with a tap on the logo. The page of search follows the finger, and after some effort it goes (--down in motion.css) */
const wayDown = y => {
  spot.classList.toggle('hand', y > 0);
  spot.style.setProperty('--down', y.toFixed(1) + 'px');
};
/* nothing under search moves: a finger or the wheel scrolls only the results, and only when there is something to scroll. The browser has to be told at the very first movement, later it doesn't listen. A pull down at the start of the results belongs to pull.js */
{
  let y0 = 0,
    mine = false;
  spot.addEventListener(
    'touchstart',
    e => {
      y0 = e.touches[0].clientY;
      mine = !!cur && touchy.matches && e.touches.length === 1 && !(res.contains(e.target) && res.scrollTop > 0);
    },
    { passive: true },
  );
  const still = e => {
    const inside = res.contains(e.target) && res.scrollHeight > res.clientHeight + 1,
      pulled = e.touches && res.scrollTop <= 0 && e.touches[0].clientY > y0;
    if ((!inside || pulled) && e.cancelable && !(e.touches?.length > 1)) e.preventDefault();
  };
  for (const k of ['wheel', 'touchmove']) spot.addEventListener(k, still, { passive: false });
  spot.addEventListener(
    'touchmove',
    e => {
      const d = e.touches[0].clientY - y0;
      if (!mine || spot.classList.contains('off') || (d < 7 && !spot.classList.contains('hand'))) return;
      find.blur();
      wayDown(Math.max(0.1, d * GIVE));
      if (d < EFFORT) return;
      mine = false;
      spot.classList.remove('hand');
      unseek();
    },
    { passive: true },
  );
  for (const k of ['touchend', 'touchcancel']) spot.addEventListener(k, () => mine && ((mine = false), wayDown(0)));
}
let unspot = 0;
const unseek = () => {
  if (spot.hidden || spot.classList.contains('off') || lower(false)) return;
  /* over = it came without a motion, from the chapters. It still leaves with one */ spot.classList.remove('over');
  void spot.offsetWidth;
  spot.classList.add('off');
  depart();
  clearTimeout(unspot);
  unspot = setTimeout(
    () => {
      spot.hidden = true;
      spot.classList.remove('off');
      wayDown(0);
    },
    calm.matches ? 0 : 260,
  );
  before?.focus?.({ preventScroll: true });
};
const thumb = u => {
  const i = el('img');
  i.src = u;
  i.alt = '';
  i.loading = 'lazy';
  return i;
};
/* a word from the chapter title is found at the start of the chapter, everything else stands in the middle of the screen */
const jumpTo = (b, w) => {
  near1 = b.n;
  visit(b.c.id, () => {
    if (b.n.tagName === 'HEADER') scrollTo(0, 0);
    else b.n.scrollIntoView({ block: 'center' });
    glow(b, w);
  });
  near1 = null;
};
const LETTER = /[\p{L}\p{N}]/u; /* the whole word is highlighted */
/* the found place. The page arrives with everything around it already pale. Then the orange is drawn over the word from left to right, stays a moment and goes away to the right too: it never moves back. The page returns together with it. If the reader moves the page in any way, this happens at once.
   The orange with its dark letters is a separate layer over the text. The text itself is never touched, so its lines can't move. In a link the orange covers exactly the gray rectangle, and next to a link it has the same height */
let unglow = () => {};
const wordsIn = (n, w) => {
  const O = [],
    T = [],
    walk = document.createTreeWalker(n, 4);
  while (walk.nextNode()) T.push(walk.currentNode);
  for (const t of T) {
    const k = norm(t.data),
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
const glow = (b, w) => {
  unglow();
  const words = wordsIn(b.n, w),
    a = b.c.a;
  let M = [];
  /* everything on the screen except the found block gets pale: its neighbors, then the neighbors of what holds it, up to the chapter */
  const near = x => {
      const r = x.getBoundingClientRect();
      return r.height && r.bottom > -innerHeight && r.top < innerHeight * 2;
    },
    all = [];
  for (let x = b.n; x !== a; x = x.parentNode)
    for (const s of x.parentNode.children)
      if (s !== x && near(s)) {
        s.classList.add('pale');
        all.push(s);
      }
  let T1 = 0,
    T2 = 0,
    y0 = 0;
  const KEYS = ['wheel', 'touchmove', 'keydown'],
    moves = () => Math.abs(scrollY - y0) > 3 && off(),
    deaf = () => {
      for (const k of KEYS) removeEventListener(k, off);
      removeEventListener('scroll', moves);
    },
    off = () => {
      clearTimeout(T1);
      deaf();
      M.forEach(x => x.classList.add('gone'));
      all.forEach(x => {
        x.classList.add('clear');
        x.classList.remove('pale');
      });
      T2 = setTimeout(() => unglow(), 480);
    };
  unglow = () => {
    unglow = () => {};
    clearTimeout(T1);
    clearTimeout(T2);
    deaf();
    all.forEach(x => x.classList.remove('pale', 'clear'));
    M.forEach(x => x.remove());
  };
  /* go puts the page in place first, then the transition starts, so the end of it is known one step later */
  const mine = unglow;
  for (const k of KEYS) addEventListener(k, off, { passive: true });
  queueMicrotask(() =>
    later(() => {
      if (unglow !== mine || !b.n.isConnected || all.some(x => x.classList.contains('clear'))) return;
      M = words.flatMap(r => paintOver(r, a));
      void a.offsetWidth;
      M.forEach(x => x.classList.add('lit'));
      y0 = scrollY;
      addEventListener('scroll', moves, { passive: true });
      T1 = setTimeout(off, 1350);
    }),
  );
};
const mark = (b, w) => {
  const s = el('span'),
    at = Math.max(0, b.k.indexOf(w[0]));
  let from = b.head || at < 60 ? 0 : b.t.indexOf(' ', at - 50) + 1,
    end = b.head || at + 120 > b.t.length ? b.t.length : b.t.lastIndexOf(' ', at + 120);
  if (from > at) from = at;
  if (end < at + w[0].length) end = b.t.length;
  let p = from;
  if (from) s.append('…');
  const spots = w
    .flatMap(x => {
      const L = [];
      for (let i = b.k.indexOf(x, from); i >= 0 && i < end; i = b.k.indexOf(x, i + 1)) {
        let a = i,
          z = i + x.length;
        if (x.length > 2) {
          while (a > from && LETTER.test(b.t[a - 1])) a--;
          while (z < b.t.length && LETTER.test(b.t[z])) z++;
        }
        L.push([a, z]);
      }
      return L;
    })
    .sort((a, z) => a[0] - z[0]);
  for (const [i, j] of spots) {
    if (i < p) continue;
    const m = el('mark');
    m.textContent = b.t.slice(i, j);
    s.append(b.t.slice(p, i), m);
    p = j;
  }
  s.append(b.t.slice(p, Math.max(p, end)), end < b.t.length ? '…' : '');
  return s;
};
function look() {
  const q = norm(find.value.trim()),
    stem = q.split(/\s+/).map(x => (x.length > 5 ? x.slice(0, -2) : x.length > 4 ? x.slice(0, -1) : x));
  res.innerHTML = '';
  res.scrollTop = 0;
  row = -1;
  const line = (b, n, title) => {
    const x = el('button', title ? 'title' : ''),
      t = el('span', 't');
    x.type = 'button';
    if (b.th) x.append(thumb(b.th));
    t.append(n);
    x.append(t);
    x.onclick = () => jumpTo(b, stem);
    return x;
  };
  /* search is empty until something is typed */
  if (!q) return;
  /* the home page searches articles: by title and by the text inside */
  if (!cur) {
    const L = q.split(/\s+/),
      A = ARTICLES.filter(a => L.every(x => a.k.includes(x)));
    A.forEach(a => {
      const x = line({ th: tiny(a.img) }, mark({ t: a.h, k: norm(a.h), head: true }, L), true);
      x.classList.add('art');
      x.lastChild.append(el('small', '', `${a.date[1]}&ensp;${a.more}&ensp;${a.lang}`));
      x.onclick = () => visit(a.to);
      res.append(x);
    });
  }
  if (q.length < 2) return;
  const w = stem,
    hits = idx.filter(b => w.every(x => b.k.includes(x)));
  if (!hits.length) {
    if (cur || !rows().length) res.append(el('p', '', 'Nothing found'));
    return;
  }
  /* the chapter and the place in it share one block: chapter title on top, text below. If the word is only in the title, the start of the chapter is shown */
  chapters.forEach(c => {
    const top = idx.find(b => b.c === c),
      L = hits
        .filter(b => b.c === c && b !== top)
        .sort((a, z) => z.head - a.head)
        .slice(0, 6);
    if (!L.length && hits.includes(top))
      L.push({ ...idx.find(b => b.c === c && b.n.tagName === 'P'), n: top.n, th: '' });
    L.forEach(b => {
      const x = line(b, mark(b, w), false),
        name = el('small');
      name.append(mark(top, w));
      x.querySelector('.t').prepend(name);
      res.append(x);
    });
  });
}
if (mac) by('ask').title = 'Search (⌘ K)';
find.oninput = look;
by('ask').onclick = seek;
res.onpointermove = e => {
  if (e.pointerType !== 'mouse') return;
  mouseY = e.clientY;
  mouseX = e.clientX;
  lit(rows().indexOf(e.target.closest('button')));
  trail();
};
res.onpointerleave = () => {
  mouseY = null;
  lit(-1);
  magnify(null);
};
res.onscroll = trail;
spot.addEventListener('mousedown', e => {
  if (e.target === spot) unseek();
});
