/* the three places an article can have on the site, as plain data: what stands in its line, and where its line stands */
import { el, ROOT } from '../engine/core.js';
import { escapeHtml } from '../engine/text.js';
export { SEEN, find, lineFor, place, seenPart, takeOut, wordsFor };

const SEEN = {
  all: { says: 'Everyone', about: 'It is on the site, in the wheel and in the search.', note: 'for everyone' },
  link: {
    says: 'Only with the link',
    about: 'It has a page, but it stands nowhere on the site. You give the link to whom you like.',
    note: 'only with the link',
  },
  private: {
    says: 'Private',
    about: 'Only you see it, here in the editor. On the site there is nothing of it.',
    note: 'private',
  },
};
const wordsFor = seen =>
  seen === 'private' ? 'It is private now. Only the editor shows it.' : 'Everyone can see it now.';
const find = (site, id) => site.list.find(a => a.id === id) || site.aside.find(a => a.id === id);
/* out of the site, with the number of its place in the list */
const takeOut = (site, id) => {
  const entry = find(site, id);
  if (!entry) return null;
  const at = site.list.indexOf(entry),
    no = at < 0 ? (entry.no ?? site.list.length) : at;
  site.list = site.list.filter(a => a !== entry);
  site.aside = site.aside.filter(a => a !== entry);
  return { entry, no };
};
/* letters and digits that can't be mistaken for each other. 12 of them: nobody guesses this */
const secret = () =>
  [...crypto.getRandomValues(new Uint8Array(12))].map(n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
/* the same link comes back when an article was given by link before */
const lineFor = (entry, seen) => {
  const { seen: _, no: __, way, ...line } = entry;
  return {
    ...line,
    ...(seen !== 'all' && { seen }),
    ...((way || seen === 'link') && { way: way || `${entry.id}-${secret()}` }),
  };
};
/* no = where it stood before among the others */
const place = (site, entry, no) => {
  if (entry.seen) site.aside.push({ ...entry, no });
  else site.list.splice(Math.min(no, site.list.length), 0, entry);
};
/* the choice as the panels show it */
const seenPart = (now, a) => {
  const node = el('div', 'seen-by'),
    show = () => {
      for (const b of node.children) b.setAttribute('aria-checked', b.dataset.k === now);
    };
  node.role = 'radiogroup';
  node.setAttribute('aria-label', 'Who can see it');
  for (const [k, x] of Object.entries(SEEN)) {
    const b = el(
      'button',
      '',
      `<i></i><span><b>${x.says}</b><small>${x.about}${k === 'link' && a?.seen === 'link' ? `<br>${escapeHtml(location.host + ROOT + a.way)}/` : ''}</small></span>`,
    );
    b.type = 'button';
    b.role = 'radio';
    b.dataset.k = k;
    b.onclick = () => {
      now = k;
      show();
    };
    node.append(b);
  }
  node.onkeydown = e => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const L = [...node.children],
      b = L[(L.indexOf(document.activeElement) + d + L.length) % L.length];
    b.focus();
    b.click();
  };
  show();
  return { node, value: () => now };
};
