/* the small black plates of the editor, in the look of the hint over a link (#tip): a list of words beside what was pressed, and a short word at the lower edge */
import { el } from '../engine/core.js';
import { escapeHtml } from '../engine/text.js';
import { icon } from './icons.js';
import { cameFrom } from './window.js';
export { openMenu, closeMenu, tell, copyLink, working };

/* items = { says, hint, find, icon, run, line, on }, find = other words that lead to it, line = some air over it, on = it is so now. What can't be done now is left out: a word that does nothing when it is pressed is a riddle */
let menu = null;
const closeMenu = () => {
  if (!menu) return;
  const { box, from, out, back } = menu;
  menu = null;
  if (back && box.contains(document.activeElement)) back();
  removeEventListener('pointerdown', out, true);
  from.classList?.remove('using');
  box.classList.remove('in');
  setTimeout(() => box.remove(), 240);
};
/* filter = { says, left, back }: a line on top where a few letters find the thing. left() = Escape was pressed there, back() = the cursor returns to where it was */
const openMenu = (from, items, cls = '', filter) => {
  const again = menu?.from === from;
  closeMenu();
  if (again) return;
  const box = el('div', 'menu ' + cls);
  box.role = 'menu';
  for (const x of items.filter(Boolean)) {
    const b = el(
      'button',
      (x.line ? 'line ' : '') + (x.on ? 'on' : ''),
      `${x.icon ? icon(x.icon) : ''}<span>${escapeHtml(x.says)}</span>${x.hint ? `<small>${escapeHtml(x.hint)}</small>` : ''}`,
    );
    b.type = 'button';
    b.role = 'menuitem';
    b.dataset.find = `${x.says} ${x.hint || ''} ${x.find || ''}`.toLowerCase();
    b.onclick = () => {
      /* what opens next comes out of the thing the menu belongs to */
      cameFrom(from);
      closeMenu();
      x.run(from);
    };
    box.append(b);
  }
  const seen = () => [...box.querySelectorAll('button')].filter(b => !b.hidden),
    /* one word is bright: the one under the mouse, or the one the keys have chosen */
    lit = b => {
      for (const x of box.querySelectorAll('.lit')) if (x !== b) x.classList.remove('lit');
      b?.classList.add('lit');
      b?.scrollIntoView({ block: 'nearest' });
    };
  if (filter) {
    const line = el('input', 'find');
    line.placeholder = line.ariaLabel = filter.says;
    line.oninput = () => {
      const t = line.value.trim().toLowerCase();
      for (const b of box.querySelectorAll('button')) b.hidden = !b.dataset.find.includes(t);
      lit(seen()[0]);
    };
    box.prepend(line);
  }
  box.onpointermove = e => lit(e.target.closest('button'));
  /* the text keeps its selection */
  /* the plate still grows under a quick press: the word that was pressed counts, also when it has moved on before the release */
  let hit = null;
  box.onpointerdown = e => (hit = e.target.closest('button'));
  box.onclick = e => e.target.closest('button') || hit?.click();
  box.onmousedown = e => e.target.matches('.find') || e.preventDefault();
  box.onkeydown = e => {
    const B = seen(),
      wide = box.matches('.two') ? 2 : 1,
      d = { ArrowDown: wide, ArrowUp: -wide, ...(wide > 1 && { ArrowRight: 1, ArrowLeft: -1 }) }[e.key];
    if (d) {
      e.preventDefault();
      const i = B.findIndex(b => b.matches('.lit'));
      lit(B[i < 0 ? 0 : (i + d + B.length) % B.length]);
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      box.querySelector('.lit:not([hidden])')?.click();
    }
    if (e.key === 'Tab') e.preventDefault();
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
      filter ? filter.left() : from.focus?.({ preventScroll: true });
    }
  };
  box.tabIndex = -1;
  document.body.append(box);
  /* under what was pressed, or over it when there is no room. It grows out of that point and goes back there */
  const r = from.getBoundingClientRect(),
    w = box.offsetWidth,
    h = box.offsetHeight,
    under = innerHeight - r.bottom - 20,
    up = under < h && r.top > under,
    left = Math.max(12, Math.min(innerWidth - w - 12, r.left));
  box.style.left = left + 'px';
  box.style.maxHeight = Math.max(160, up ? r.top - 20 : under) + 'px';
  /* it keeps its edge beside what was pressed, also when it gets shorter */
  if (up) box.style.bottom = innerHeight - r.top + 8 + 'px';
  else box.style.top = r.bottom + 8 + 'px';
  box.style.transformOrigin = `${r.left + Math.min(r.width / 2, 24) - left}px ${up ? 'calc(100% + 8px)' : '-8px'}`;
  void box.offsetWidth;
  box.classList.add('in');
  const out = e => {
    if (!box.contains(e.target) && !from.contains?.(e.target)) closeMenu();
  };
  menu = { box, from, out, back: filter?.back, y: scrollY };
  from.classList?.add('using');
  addEventListener('pointerdown', out, true);
  (filter ? box.firstChild : box).focus({ preventScroll: true });
  if (filter) lit(box.querySelector('button'));
};
/* the page moves away under it. A scroll from before, that is only reported now, doesn't count */
addEventListener('scroll', () => menu && Math.abs(scrollY - menu.y) > 2 && closeMenu(), { passive: true });

/* a short word at the lower edge. more = { says, run }, such as Undo */
let toldT = 0;
const tell = (t, more) => {
  document.querySelector('.told')?.remove();
  clearTimeout(toldT);
  const w = el('div', 'told', `<span>${escapeHtml(t)}</span>`);
  w.role = 'status';
  if (more) {
    const b = el('button', '', escapeHtml(more.says));
    b.type = 'button';
    b.onclick = () => {
      w.remove();
      more.run();
    };
    w.append(b);
  }
  document.body.append(w);
  void w.offsetWidth;
  w.classList.add('in');
  toldT = setTimeout(
    () => {
      w.classList.remove('in');
      setTimeout(() => w.remove(), 250);
    },
    more ? 9000 : 4500,
  );
};
/* a browser can forbid it, then the link itself is shown */
const copyLink = link =>
  navigator.clipboard.writeText(link).then(
    () => tell('The link is copied.'),
    () => tell(link),
  );
/* something that takes time: a word that stays until it is done */
const working = t => {
  tell(t);
  clearTimeout(toldT);
  const w = document.querySelector('.told');
  return {
    say: x => w.isConnected && (w.firstChild.textContent = x),
    end: x => (x ? tell(x) : w.remove()),
  };
};
