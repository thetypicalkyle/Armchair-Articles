'use strict';
/* layout: one centered column, a subheading stays above its part, a caption under its photo */
const box = (c, ...L) => {
  const d = el('div', c);
  d.append(...L);
  return d;
};
function lay(a, L) {
  let h = null;
  for (let i = 0; i < L.length; i++) {
    const x = L[i],
      top = h ? [h] : [];
    if (x.kind === 'h') {
      h = x.n;
      continue;
    }
    h = null;
    if (x.kind === 'p') {
      const P = [x.n];
      while (L[i + 1]?.kind === 'p') P.push(L[++i].n);
      a.append(box('row', ...top, box('run', ...P)));
    } else if (x.n.tagName === 'FIGURE') {
      x.n.prepend(...top);
      x.n.classList.add('row');
      a.append(x.n);
    } else a.append(box('row', ...top, x.n));
  }
}

/* builds the chapters and the search index */
const chapters = [],
  idx = [],
  norm = s => s.toLowerCase().replace(/ё/g, 'е');
BOOK.forEach((c, no) => {
  no++;
  const a = el('article', 'ch'),
    top = el('header', 'top'),
    L = [];
  a.id = c.id;
  a.hidden = true;
  top.append(el('p', 'no', `Chapter ${no}`), el('h1', '', typo(c.h)));
  a.append(top);
  const me = { id: c.id, was: c.was, no, h: c.h, a };
  let subs = 0;
  const put = (n, t, th, kind = 'f', ar = 1.6) => {
    if (n !== top) L.push({ n, kind, ar, len: plain(t || '').length });
    if (t) idx.push({ c: me, n, t: plain(t), k: norm(plain(t)), th, head: n === top || kind === 'h' });
  };
  put(top, c.h);
  c.b.forEach((b, i) => {
    if (typeof b === 'string') return put(el('p', '', md(b)), b, '', 'p');
    if (b.h) {
      const h = el('h2', '', typo(b.h).replace(/\u00a0(\S+)\u00a0/g, '\u00a0$1 '));
      h.id = `${c.id}-${++subs}`;
      return put(h, b.h, '', 'h');
    }
    if (b.img) {
      const pv = c.b[i - 1],
        nx = c.b[i + 1],
        p = tiny(b.img);
      if (b.side && pv?.img && pv.side) return;
      if (b.side && nx?.img && nx.side)
        return put(duo([b, nx]), b.cap + ' ' + nx.cap, p, 'f', Math.max(0.9, Math.min(ratio(b.img), ratio(nx.img))));
      const f = el('figure');
      f.append(img(b));
      f.insertAdjacentHTML('beforeend', cap(b));
      return put(f, b.cap, p, 'f', ratio(b.img));
    }
    if (b.video) return put(local(b), b.cap, tiny('p_' + b.video));
    if (b.yt) return put(tube(b), b.cap, `https://i.ytimg.com/vi/${b.yt}/mqdefault.jpg`);
    if (b.cmp) return put(compare(b), b.cap, tiny(b.cmp[1]), 'f', b.ar);
    if (b.sim) return put(trial(b), b.cap);
    if (b.bars) return put(bars(b), b.bars + ': ' + b.rows.map(r => r[0] + ' ' + r[2]).join(', '));
    put(
      table(b),
      b.table
        .slice(1)
        .map(r => r.join(', '))
        .join('; '),
      '',
      'x',
    );
  });
  const lead = L.find(x => x.kind === 'p')?.n;
  if (lead)
    lead.innerHTML = lead.innerHTML.replace(
      /^([^<\s])(?:\s|&nbsp;)?/,
      (m, q) => `<span class="drop">${q}${m.length > 1 ? ' ' : ''}</span>`,
    );
  lay(a, L);
  chapters.push(me);
  main.append(a);
});
/* the way to the next and the previous chapter */
const arrow = (c, t, prev) =>
  `<a class="${prev ? 'was' : ''}" href="#${c.id}" aria-label="${t}: ${c.h}"><b>${typo(c.h)}</b><i><svg viewBox="0 0 13 22" aria-hidden="true"><path d="M2 2l9 9l-9 9"/></svg></i></a>`;
chapters.forEach((c, i) => {
  const p = chapters[i - 1],
    n = chapters[i + 1];
  c.a.append(el('nav', 'next', (p ? arrow(p, 'Previous', true) : '') + (n ? arrow(n, 'Next') : '')));
});

/* arrow length follows the longest line of the title */
const rule = () =>
  cur?.a.querySelectorAll('.next b').forEach(b => {
    b.style.setProperty('--w', '100vw');
    const r = document.createRange();
    r.selectNodeContents(b);
    b.style.setProperty('--w', Math.ceil(r.getBoundingClientRect().width) + 1 + 'px');
    b.parentNode.style.setProperty('--long', b.offsetWidth);
  });
resized(() => rule());
/* the font arrives after the text, so the width is measured again, otherwise the title wraps */ document.fonts?.ready.then(
  () => rule(),
);
document.fonts?.addEventListener?.('loadingdone', () => rule());
