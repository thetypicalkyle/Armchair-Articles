/* the text of an article is only text: nothing in it can become a part of the page's code */
import { HIDDEN, shown } from './content.js';
import { apple, el, main, ROOT, tip } from './core.js';
import { chapter, source } from './state.js';
import { deepLink, noteFor, siteName, sourceKind } from './links.js';
export { escapeHtml, typography, sourceLink, markup, captionOf, caption, figure, hideHint };

const escapeHtml = t =>
  String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/* line breaks: short words, numbers and dashes stay with their neighbors */
const typography = t => {
  t = escapeHtml(t);
  for (let i = 0; i < 2; i++)
    t = t.replace(/(^|[\s(«„])([А-Яа-яЁёA-Za-z]{1,2}|без|для|под|над|при|про|нет|из-за) (?=\S)/g, '$1$2\u00a0');
  return t
    .replace(/-(?=(то|либо|нибудь|за|под|\d+)(?![А-Яа-яё\d]))/g, '-\u2060')
    .replace(/(\d|№|Дж\.) (?=\S)/g, '$1\u00a0')
    .replace(/([A-Za-z]{2,}) (?=\d)/g, '$1\u00a0')
    .replace(/ (?=[—–])/g, '\u00a0')
    .replace(/ (?=(бы|же|ли)(?![А-Яа-яё]))/g, '\u00a0');
};
/* text markup: [phrase](^source), [word](#chapter), [word](/article/#chapter), *slanted*. A star or a bracket that means itself has \\ before it. data = the article it stands in */
const sourceLink = (w, k, data) => {
  const s = data.sources[k];
  if (!s || !(s.blocks || /^https?:/.test(s.url))) {
    console.error('no source', k);
    return w;
  }
  return `<a class="ref" data-k="${k}" ${s.url ? `href="${deepLink(s, noteFor(s, w))}"` : 'role="button" tabindex="0"'} target="_blank" rel="noopener">${w}</a>`;
};
const markup = (t, data) =>
  shown(
    typography(t.replace(/\\([*[\]])/g, (_, c) => HIDDEN[c]))
      .replace(/\*([^*]+)\*/g, '<i>$1</i>')
      .replace(/\[([^\]]+)\]\(([\^#/])([^)]+)\)/g, (_, w, sign, name) =>
        sign === '^'
          ? sourceLink(w, name, data)
          : `<a class="in" href="${sign === '/' ? ROOT : '#'}${name.replace(/\u2060/g, '')}">${w}</a>`,
      ),
  );
/* the source of a photo is shown in the open viewer. On the page it is needed only when there is nothing to open */
const captionOf = (b, data) => {
  if (!b.caption) return '';
  const s = data.sources[b.source],
    named = s && !b.photo && b.kind !== 'youtube' && sourceKind(s) === 'page';
  return (
    markup(b.caption, data) +
    (named ? `<span class="credit">${sourceLink(typography(s.title), b.source, data)}</span>` : '')
  );
};
const caption = (b, data) => el('figcaption', '', captionOf(b, data));
/* what stands in the column with its caption under it */
const figure = (n, b, data) => {
  const f = el('figure');
  f.append(n);
  if (b.caption) f.append(caption(b, data));
  return f;
};

/* hint on hover: what the source is and where it is. It belongs to one link (hintFor) and changes only when the pointer goes to another link or away from it. A short delay covers the gap between two lines of one link, so the hint doesn't blink. It waits a quarter of a second after the pointer stops on the link, so a quick click or a pointer passing by never makes it flash. From one open hint to the next link there is no wait. Its place is counted from the window: a hidden hint far down in the page made every shorter page as long as that (bug 69) */
let hintFor = null,
  hintT = 0;
const showHint = a => {
  hintFor = a;
  const s = source(a.dataset.k),
    R = a.getClientRects(),
    r = R[0],
    z = R[R.length - 1];
  tip.firstChild.textContent = s.title;
  tip.lastChild.textContent = siteName(s.url) || '';
  const w = tip.offsetWidth,
    h = tip.offsetHeight;
  tip.style.left = Math.max(12, Math.min(innerWidth - w - 28, r.left)) + 'px';
  tip.style.top = (r.top > h + 80 ? r.top - h - 10 : z.bottom + 10) + 'px';
  tip.classList.add('on');
};
const hideHint = () => {
  clearTimeout(hintT);
  hintFor = null;
  tip.classList.remove('on');
};
const hintSoon = a => {
  clearTimeout(hintT);
  if (a !== hintFor)
    hintT = setTimeout(
      () => (a?.isConnected ? showHint(a) : hideHint()),
      !a ? 140 : tip.classList.contains('on') ? 60 : 240,
    );
};
/* only a hand that moves brings a hint. When a window closes or the page scrolls, the browser itself says that the mouse is over what has come under it: the place is the same then, and the hint used to come up alone next to the closed window (bug 135) */
let mouseAt = '';
const spotOf = e => e.clientX + ' ' + e.clientY;
main.addEventListener('pointerover', e => {
  const a = e.target.closest('.ref[data-k]');
  if (e.pointerType === 'mouse' && (!a || spotOf(e) !== mouseAt)) hintSoon(a);
});
addEventListener('pointermove', e => (mouseAt = spotOf(e)), { passive: true });
main.addEventListener(
  'pointermove',
  e => {
    if (e.pointerType === 'mouse' && !hintFor && e.movementX ** 2 + e.movementY ** 2 > 9) {
      const a = e.target.closest('.ref[data-k]');
      if (a) hintSoon(a);
    }
  },
  { passive: true },
);
main.addEventListener('pointerdown', hideHint, { passive: true });
main.addEventListener('pointerleave', () => hintSoon(null));
/* from the keyboard the hint shows only while moving with Tab. A closing window also returns the focus to its link, and that must not bring the hint back */
let tabbed = false;
addEventListener('keydown', e => (tabbed = e.key === 'Tab'), true);
addEventListener('pointerdown', () => (tabbed = false), true);
main.addEventListener('focusin', e => {
  const a = e.target.closest('.ref[data-k]');
  if (a && tabbed) hintSoon(a);
});
main.addEventListener('focusout', () => hintFor && hideHint());

/* selected text goes over the edges of links without a gap: every piece of a link's ground between its edge and a selected letter gets the color of the selection, line by line. On a phone the selection belongs to the device and has no gaps */
const selectionLayer = el('div');
selectionLayer.id = 'ink';
selectionLayer.ariaHidden = true;
main.after(selectionLayer);
const drawSelection = () => {
  const g = getSelection(),
    on = chapter && !apple && !g.isCollapsed && g.rangeCount ? g.getRangeAt(0) : null,
    P = [];
  if (on)
    for (const a of chapter.a.querySelectorAll('.ref,.in')) {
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
  if (!P.length && !selectionLayer.firstChild) return;
  const o = document.body.getBoundingClientRect();
  selectionLayer.replaceChildren(
    ...P.map(([x, y, w, h]) => {
      const i = el('i'),
        /* on whole pixels, like the browser does it */
        [a, b, c, d] = [x - o.left, y - o.top, x + w - o.left, y + h - o.top].map(Math.round);
      i.style.cssText = `left:${a}px;top:${b}px;width:${c - a}px;height:${d - b}px`;
      return i;
    }),
  );
};
let selectionT = 0;
const drawSelectionSoon = () => {
  selectionT ||= requestAnimationFrame(() => {
    selectionT = 0;
    drawSelection();
  });
};
document.addEventListener('selectionchange', drawSelectionSoon);
addEventListener('resize', drawSelectionSoon);
