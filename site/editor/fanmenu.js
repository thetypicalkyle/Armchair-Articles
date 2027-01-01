/* the menu of the article: it comes out of the icon in the upper corner like the chapters come out of theirs (chapters.js), on the same pale sheet, and goes back into it */
import { bodyClass, el, root } from '../engine/core.js';
import { escapeHtml } from '../engine/text.js';
import { icon } from './icons.js';
import { cameFrom } from './window.js';
export { openFan, closeFan };

const veil = el('div', 'fan-veil'),
  list = el('nav', 'fan-menu');
list.ariaLabel = 'Menu';
document.body.append(veil, list);
let from = null;
const rows = () => [...list.children],
  lit = b => {
    for (const x of rows()) x.classList.toggle('hot', x === b);
  };
const closeFan = () => {
  if (!from) return;
  bodyClass.remove('menued');
  root.classList.remove('stopped');
  from.setAttribute('aria-expanded', 'false');
  from = null;
};
/* items = { says, hint, icon, run } */
const openFan = (button, items) => {
  if (from) return closeFan();
  list.replaceChildren(
    ...items.filter(Boolean).map((x, i, L) => {
      const b = el(
          'button',
          '',
          `<span class="in-fan"><span>${escapeHtml(x.says)}${x.hint ? `<small>${escapeHtml(x.hint)}</small>` : ''}</span>${icon(x.icon)}</span>`,
        ),
        /* the same slant as the chapters have, seen from the other corner */
        t = L.length > 1 ? i / (L.length - 1) : 0;
      b.type = 'button';
      b.style.setProperty('--i', i);
      b.style.setProperty('--x', -(t ** 2) * 46 + 'px');
      b.style.setProperty('--turn', t * 4.5 + 'deg');
      b.onclick = () => {
        cameFrom(button);
        closeFan();
        x.run(button);
      };
      return b;
    }),
  );
  from = button;
  button.setAttribute('aria-expanded', 'true');
  void list.offsetWidth;
  bodyClass.add('menued');
  root.classList.add('stopped');
};
/* there is no empty ground between two words, a press always hits one. Left of a word it is a press beside the menu */
const rowAt = e =>
  rows().find(b => {
    const r = b.getBoundingClientRect();
    return e.clientY < r.bottom && e.clientX > r.left - 16;
  });
list.onpointermove = e => lit(rowAt(e));
list.onclick = e => {
  if (e.target === list) (rowAt(e) || veil).click();
};
list.onpointerleave = () => lit(null);
/* the empty place beside the words closes it, also between them */
veil.onclick = closeFan;
addEventListener(
  'keydown',
  e => {
    if (!from) return;
    const L = rows(),
      i = L.findIndex(b => b.matches('.hot')),
      d = { ArrowDown: 1, ArrowUp: -1, Tab: e.shiftKey ? -1 : 1 }[e.key];
    if (d) lit(L[i < 0 ? (d > 0 ? 0 : L.length - 1) : (i + d + L.length) % L.length]);
    else if (e.key === 'Enter' && i >= 0) L[i].click();
    else if (e.key === 'Escape') closeFan();
    else if (e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
  },
  true,
);
