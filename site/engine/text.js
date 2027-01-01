'use strict';
/* text markup: [phrase](^source), [word](#chapter) */
const typo = t => {
  for (let i = 0; i < 2; i++)
    t = t.replace(/(^|[\s(«„])([А-Яа-яЁёA-Za-z]{1,2}|без|для|под|над|при|про|нет|из-за) (?=\S)/g, '$1$2\u00a0');
  return t
    .replace(/-(?=(то|либо|нибудь|за|под|\d+)(?![А-Яа-яё\d]))/g, '-\u2060')
    .replace(/(\d|№|Дж\.) (?=\S)/g, '$1\u00a0')
    .replace(/([A-Za-z]{2,}) (?=\d)/g, '$1\u00a0')
    .replace(/ (?=[—–])/g, '\u00a0')
    .replace(/ (?=(бы|же|ли)(?![А-Яа-яё]))/g, '\u00a0');
};
const link = (w, k) => {
  const s = S[k];
  if (!s) {
    console.error('no source', k);
    return w;
  }
  return `<a class="ref" data-k="${k}" href="${deep(k, note(k, w))}" target="_blank" rel="noopener">${w}</a>`;
};
const md = t =>
  typo(t).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, w, u) =>
    u[0] === '^' ? link(w, u.slice(1)) : `<a class="in" href="${u.replace(/\u2060/g, '')}">${w}</a>`,
  );
/* the source of a photo is shown in the open viewer. On the page it is needed only when there is nothing to open */
const cap = b =>
  b.raw
    ? `<figcaption>${b.raw}</figcaption>`
    : b.cap
      ? `<figcaption>${md(b.cap)}${b.s && !b.img && !b.yt && !here(b.s) ? '<span class="credit">' + link(typo(S[b.s]?.[0] || ''), b.s) + '</span>' : ''}</figcaption>`
      : '';
const plain = t => t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

/* hint on hover: what the source is and where it is. It belongs to one link (hinted) and changes only when the pointer goes to another link or away from it. A short delay covers the gap between two lines of one link, so the hint doesn't blink. It waits a quarter of a second after the pointer stops on the link, so a quick click or a pointer passing by never makes it flash. From one open hint to the next link there is no wait. Its place is counted from the window: a hidden hint far down in the page made every shorter page as long as that (bug 69) */
let hinted = null,
  hintT = 0;
const card = a => {
  hinted = a;
  const s = S[a.dataset.k],
    R = a.getClientRects(),
    r = R[0],
    z = R[R.length - 1];
  tip.firstChild.textContent = s[0];
  tip.lastChild.textContent = host(s[1]);
  const w = tip.offsetWidth,
    h = tip.offsetHeight;
  tip.style.left = Math.max(12, Math.min(innerWidth - w - 28, r.left)) + 'px';
  tip.style.top = (r.top > h + 80 ? r.top - h - 10 : z.bottom + 10) + 'px';
  tip.classList.add('on');
};
const uncard = () => {
  clearTimeout(hintT);
  hinted = null;
  tip.classList.remove('on');
};
const hint = a => {
  clearTimeout(hintT);
  if (a !== hinted)
    hintT = setTimeout(() => (a?.isConnected ? card(a) : uncard()), !a ? 140 : tip.classList.contains('on') ? 60 : 240);
};
main.addEventListener('pointerover', e => {
  if (e.pointerType === 'mouse') hint(e.target.closest('.ref[data-k]'));
});
main.addEventListener(
  'pointermove',
  e => {
    if (e.pointerType === 'mouse' && !hinted && e.movementX ** 2 + e.movementY ** 2 > 9) {
      const a = e.target.closest('.ref[data-k]');
      if (a) hint(a);
    }
  },
  { passive: true },
);
main.addEventListener('pointerdown', uncard, { passive: true });
main.addEventListener('pointerleave', () => hint(null));
/* from the keyboard the hint shows only while moving with Tab. A closing window also returns the focus to its link, and that must not bring the hint back */
let tabbed = false;
addEventListener('keydown', e => (tabbed = e.key === 'Tab'), true);
addEventListener('pointerdown', () => (tabbed = false), true);
main.addEventListener('focusin', e => {
  const a = e.target.closest('.ref[data-k]');
  if (a && tabbed) hint(a);
});
main.addEventListener('focusout', () => hinted && uncard());

/* selected text goes over the edges of links without a gap: every piece of a link's ground between its edge and a selected letter gets the color of the selection, line by line. On a phone the selection belongs to the device and has no gaps */
const ink = el('div');
ink.id = 'ink';
ink.ariaHidden = true;
main.after(ink);
const inked = () => {
  const g = getSelection(),
    on = cur && !apple && !g.isCollapsed && g.rangeCount ? g.getRangeAt(0) : null,
    P = [];
  if (on)
    for (const a of cur.a.querySelectorAll('.ref,.in')) {
      if (!on.intersectsNode(a)) continue;
      const own = document.createRange();
      own.selectNodeContents(a);
      if (own.compareBoundaryPoints(Range.START_TO_START, on) < 0) own.setStart(on.startContainer, on.startOffset);
      const past = own.compareBoundaryPoints(Range.END_TO_END, on) <= 0;
      if (!past) own.setEnd(on.endContainer, on.endOffset);
      const s = getComputedStyle(a),
        em = parseFloat(s.fontSize),
        high = parseFloat(s.lineHeight),
        T = [...own.getClientRects()].filter(t => t.width > 0.5),
        L = [...a.getClientRects()],
        /* the lines stand one under another from the top of their paragraph */
        top = a.parentNode.closest('p,li,td,figcaption,blockquote')?.getBoundingClientRect().top;
      L.forEach((f, k) => {
        const t = T.filter(t => t.top < f.bottom - 4 && t.bottom > f.top + 4);
        if (!t.length) return;
        const [l, r] = [Math.min(...t.map(t => t.left)), Math.max(...t.map(t => t.right))],
          mid = (t[0].top + t[0].bottom - high) / 2,
          line = top + Math.round((mid - top) / high) * high,
          y = Math.abs(line - mid) < 3 ? line : mid,
          /* the empty place after a link belongs to it too */
          end = f.right + (past && k === L.length - 1 ? parseFloat(s.marginRight) : 0);
        if (l - f.left < 0.3 * em) P.push([f.left, y, l - f.left, high]);
        if (f.right - r < 0.3 * em) P.push([r, y, end - r, high]);
      });
    }
  if (!P.length && !ink.firstChild) return;
  const o = document.body.getBoundingClientRect();
  ink.replaceChildren(
    ...P.map(([x, y, w, h]) => {
      const i = el('i'),
        /* on whole pixels, like the browser does it */
        [a, b, c, d] = [x - o.left, y - o.top, x + w - o.left, y + h - o.top].map(Math.round);
      i.style.cssText = `left:${a}px;top:${b}px;width:${c - a}px;height:${d - b}px`;
      return i;
    }),
  );
};
let inkT = 0;
const inkSoon = () => {
  inkT ||= requestAnimationFrame(() => {
    inkT = 0;
    inked();
  });
};
document.addEventListener('selectionchange', inkSoon);
addEventListener('resize', inkSoon);
