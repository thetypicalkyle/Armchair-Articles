/* the words and the icon at the top of the editor, on the line of the logo. On the left Cancel, on the right Save, Publish and the menu. Save and Cancel are there only when something was written since the last Save. The one word Publish says by itself where the article is, and always opens the same window */
import { bodyClass, byId, el, ROOT } from '../engine/core.js';
import { guest } from '../engine/guest.js';
import { readLabels } from '../engine/labels.js';
import { moveShelf } from '../engine/home.js';
import { article } from '../engine/state.js';
import { newArticle, openCover, removeDraft } from './details.js';
import { forgetDraft, sendDrafts, sending } from './drafts.js';
import { closeFan, openFan } from './fanmenu.js';
import { askKey } from './github.js';
import { icon } from './icons.js';
import { tell } from './menus.js';
import { signOut } from './login.js';
import { addChapterAtEnd } from './chapterdesk.js';
import { openPublish, published } from './publish.js';
import { backToSite, cancel, openHistory, saveNow } from './savedesk.js';
import { deleteForGood } from './seen.js';
import { stateOf, whenChanged } from './session.js';
import { storeFails, theKey } from './store.js';
import { hideTools } from './tools.js';
import { desks } from './writing.js';
import { openVersionsDesk } from './versionsdesk.js';
export { startBar };

const bar = el('div', 'editor-bar'),
  button = (cls, run, html = '') => {
    const b = el('button', cls, html);
    b.type = 'button';
    b.onclick = () => run(b);
    bar.append(b);
    return b;
  };
/* a word that changes: the new one comes while the old one goes, in one place */
const word = (b, t) => {
  if (b.dataset.says === t) return;
  b.dataset.says = t;
  const old = [...b.children],
    now = el('span', 'coming', t);
  b.append(now);
  void now.offsetWidth;
  now.classList.remove('coming');
  for (const x of old) {
    x.classList.add('going');
    setTimeout(() => x.remove(), 240);
  }
};
const preview = on => {
  bodyClass.toggle('preview', on);
  hideTools();
  for (const v of desks) v.setProps({});
  for (const h of document.querySelectorAll('.top h1[data-hint]')) h.contentEditable = on ? 'false' : 'plaintext-only';
  show();
};
const undo = button('undo', () => cancel()),
  keep = button('keep', () => saveNow()),
  out = button('out', () => (bodyClass.contains('preview') ? preview(false) : openPublish(article))),
  more = button('more', b => openFan(b, items()), icon('dots', 'rest') + icon('x', 'x'));
undo.title = 'Back to the last Save';
keep.title = 'Save (Ctrl S)';
more.title = more.ariaLabel = 'Menu';
more.setAttribute('aria-expanded', 'false');
word(undo, 'Cancel');
word(keep, 'Save');
const items = () => {
  const a = bodyClass.contains('front') ? null : article,
    now = a && stateOf(a);
  return [
    a && { says: 'Cover and title', icon: 'cover', run: () => openCover(a) },
    a && { says: 'Preview', icon: 'see', run: () => preview(true) },
    a && { says: 'History', icon: 'history', run: () => openHistory(a) },
    a && now.is !== 'new' && { says: 'Versions', icon: 'versions', run: () => openVersionsDesk(a) },
    a &&
      now.is !== 'new' &&
      a.seen !== 'private' && {
        says: 'Open on the site',
        icon: 'open',
        run: () => window.open(`${ROOT}${a.seen === 'link' ? a.way : a.id}/`, '_blank'),
      },
    a && now.is === 'changed' && { says: 'Back to the published text', icon: 'undo', run: () => backToSite(a) },
    !a && { says: 'New article', icon: 'add', run: () => newArticle(more) },
    !theKey() && {
      says: 'Connect to GitHub',
      icon: 'link',
      run: () => askKey().then(ok => ok && sendDrafts()),
    },
    a && now.is === 'new' && { says: 'Delete', icon: 'bin', run: () => removeDraft(a) },
    a &&
      now.is !== 'new' &&
      a.seen === 'private' && { says: 'Delete', icon: 'bin', run: () => deleteForGood(a, () => removeDraft.now(a)) },
    { says: 'Sign out', icon: 'out', run: signOut },
  ];
};
/* the same plus in the corner of the home page and in the list of chapters, beside the icons of the site */
const plus = el('button', 'list-more', icon('add'));
plus.type = 'button';
plus.onclick = e => {
  e.stopPropagation();
  bodyClass.contains('front') ? newArticle(plus) : addChapterAtEnd();
};
byId('dock').append(plus);

/* in one word where the article is */
const wordOf = (a, is) =>
  is === 'new' || is === 'changed' ? 'Publish' : { link: 'By link', private: 'Private' }[a.seen] || 'Published';
let savedT = 0;
const show = () => {
  const home = bodyClass.contains('front'),
    looks = bodyClass.contains('preview');
  plus.title = plus.ariaLabel = home ? 'New article' : 'New chapter';
  if (home || !article) {
    for (const b of [undo, keep, out]) b.classList.remove('on');
    return;
  }
  const { is, open } = stateOf(article),
    was = keep.classList.contains('on') && keep.dataset.says === 'Save';
  out.classList.add('on');
  out.classList.toggle('busy', !!published.busy);
  word(out, looks ? 'Write' : published.busy ? 'Publishing' : wordOf(article, is));
  out.title = looks
    ? 'Back to writing'
    : published.busy
      ? 'It takes about a minute'
      : sending.state === 'fail'
        ? sending.says
        : 'Who can see it, and publishing';
  undo.classList.toggle('on', open && !looks);
  if (open && !looks) {
    clearTimeout(savedT);
    savedT = 0;
    word(keep, 'Save');
    keep.classList.add('on');
  } else if (was && !looks && keep.pressed) {
    /* it says that it has done it, and leaves */
    word(keep, 'Saved');
    savedT = setTimeout(() => keep.classList.remove('on'), 1100);
  } else if (!savedT) keep.classList.remove('on');
  keep.pressed = false;
};
guest.label = a => {
  if (a.plus) return null;
  const { is } = stateOf(a),
    says =
      is === 'new' ? 'Draft' : is === 'changed' ? 'Changed' : { link: 'By link', private: 'Private' }[a.seen] || '';
  return says ? { says, like: is === 'changed' ? 'Finished' : 'New' } : null;
};
const startBar = () => {
  document.body.append(bar);
  saveNow.done = () => (keep.pressed = true);
  show();
  whenChanged(() => {
    show();
    readLabels();
    moveShelf();
  });
  /* the page tells by its classes where the reader is */
  let front = bodyClass.contains('front');
  new window.MutationObserver(() => {
    const now = bodyClass.contains('front');
    if (now === front) return;
    front = now;
    closeFan();
    if (bodyClass.contains('preview')) preview(false);
    show();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.defaultPrevented && bodyClass.contains('preview')) preview(false);
  });
  published.done = show;
  removeDraft.gone = forgetDraft;
  if (storeFails) tell('This browser window keeps nothing. Is it a private one?');
};
