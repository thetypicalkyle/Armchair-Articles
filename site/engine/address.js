/* the addresses of the site. In the code an address is written from the root: '' is home, 'moon/' an article where the reader stopped in it, 'moon/#race' a chapter or a subheading. A name alone, 'race', is in the open article. '#race' is an old address, from the time when the site had one article */
import { PLACE, ROOT } from './core.js';
import { ARTICLES, articleAt } from './library.js';
import { article, chaptersOf } from './state.js';
import { placeIn } from './place.js';
import { landAt, openAddress } from './route.js';
export { currentAddress, addressOfLink, splitAddress, chapterAt, fullAddress, writeAddress };

const addressOf = u => {
    const at = u.pathname
      .slice(ROOT.length)
      .replace(/index\.html$/, '')
      .replace(PLACE && new RegExp(PLACE + '$'), '');
    return at + (u.hash.length > 1 ? u.hash : '');
  },
  currentAddress = () => addressOf(location);
/* the address a link of the page leads to. null = it leads out of the site or opens a new tab */
const addressOfLink = a =>
  a?.href && !a.target && a.origin === location.origin && a.pathname.startsWith(ROOT) ? addressOf(a) : null;
/* the article and the name in it */
const splitAddress = h => {
  const [, id, name] = /^(?:([\w-]+(?:\/v\d+)?)\/)?#?(.*)$/.exec(h);
  return [id ? articleAt(id) : !h ? null : h[0] === '#' ? ARTICLES.find(a => a.first) : article, name, !!id];
};
/* some chapters had another name before. Their old addresses work */
const presentName = (a, name) => name.replace(/^[a-z]+/, x => chaptersOf(a).find(c => c.before === x)?.id || x);
/* the chapter an address leads to, null = home. The article has to be here */
const chapterAt = h => {
  const [a, name, whole] = splitAddress(h),
    L = a && chaptersOf(a);
  if (!L) return null;
  const now = presentName(a, name);
  return (
    L.find(c => c.id === now || c.heads.includes(now)) || (whole ? L.find(c => c.id === placeIn(a)?.id) || L[0] : null)
  );
};
/* the same address in full and in today's names */
const fullAddress = h => {
  const c = chapterAt(h);
  if (!c) return '';
  const now = presentName(c.article, splitAddress(h)[1]);
  return c.heads.includes(now) ? `${c.article.id}/#${now}` : c.way;
};
/* lastAddress = the address the page knows of. The browser tells every change of it, also those the page has made itself */
let lastAddress = currentAddress();
const writeAddress = (h, how = 'push') => {
  history[how + 'State'](how === 'push' ? null : history.state, '', ROOT + h.replace(/^[^#]*/, x => x + PLACE));
  lastAddress = currentAddress();
};
/* /edit after any address leads to the editor, to the same place. After a name of a chapter the browser doesn't ask for another page, so it is seen here */
const toEditor = () => {
  const name = /^#(.*)\/edit\/?$/.exec(location.hash);
  if (name && !PLACE)
    location.replace(
      `${ROOT}edit/?at=${encodeURIComponent(currentAddress().split('#')[0] + (name[1] && '#' + name[1]))}`,
    );
};
toEditor();
/* Back, forward, or an address written by hand */
for (const k of ['popstate', 'hashchange'])
  addEventListener(k, () => {
    toEditor();
    if (currentAddress() === lastAddress) return;
    lastAddress = currentAddress();
    landAt(null);
    openAddress(lastAddress);
  });
