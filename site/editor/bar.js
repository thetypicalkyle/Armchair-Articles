/* the upper right corner of the editor: what state the article is in, a look at it as a reader, and publishing */
import { bodyClass, el, ROOT } from '../engine/core.js';
import { guest } from '../engine/guest.js';
import { readLabels } from '../engine/labels.js';
import { moveShelf } from '../engine/home.js';
import { article } from '../engine/state.js';
import { newArticle, openDetails, removeDraft } from './details.js';
import { forgetDraft, sendDrafts, sending } from './drafts.js';
import { askKey } from './github.js';
import { signOut } from './login.js';
import { openMenu } from './parts.js';
import { openPublish, published, takeOff } from './publish.js';
import { stateOf, whenChanged } from './session.js';
import { setKey, theKey } from './store.js';
import { hideTools } from './tools.js';
import { desks } from './writing.js';
import { openVersionsDesk } from './versionsdesk.js';
export { startBar };

const bar = el('div', 'editor-bar'),
  button = (cls, run) => {
    const b = el('button', cls);
    b.type = 'button';
    b.onclick = () => run(b);
    bar.append(b);
    return b;
  };
const preview = on => {
  bodyClass.toggle('preview', on);
  hideTools();
  for (const v of desks) v.setProps({});
  for (const h of document.querySelectorAll('.top h1[data-hint]')) h.contentEditable = on ? 'false' : 'plaintext-only';
  look.textContent = on ? 'Write' : 'Preview';
};
const keyItem = () =>
  theKey()
    ? { says: 'Forget the GitHub key', hint: 'on this computer', run: () => setKey(null).then(show) }
    : {
        says: 'Add the GitHub key',
        hint: 'for publishing and copies',
        run: () => askKey().then(ok => ok && (show(), sendDrafts())),
      };
/* the plus of the wheel can stand far away, so the same thing is always here */
const fresh = button('look', newArticle);
const state = button('state', from => {
    const a = bodyClass.contains('front') ? null : article,
      now = a && stateOf(a);
    openMenu(from, [
      a && { says: 'Title, date and cover', run: () => openDetails(a) },
      a && { says: 'Versions', off: now.is === 'new', run: () => openVersionsDesk(a) },
      a &&
        now.is !== 'new' && {
          says: 'Open as readers see it',
          hint: 'on the site now',
          run: () => window.open(`${ROOT}${a.id}/`, '_blank'),
        },
      a &&
        now.is !== 'same' && {
          says: now.is === 'new' ? 'Delete this article' : 'Forget the changes',
          line: true,
          run: () => removeDraft(a),
        },
      a && now.is !== 'new' && { says: 'Take it off the site', line: now.is === 'same', run: () => takeOff(a) },
      { ...keyItem(), line: !!a },
      { says: 'Sign out', run: signOut },
    ]);
  }),
  look = button('look', () => preview(!bodyClass.contains('preview'))),
  out = button('do', () => openPublish(article));
fresh.textContent = 'New article';
look.textContent = 'Preview';
out.textContent = 'Publish';
const show = () => {
  const home = bodyClass.contains('front');
  look.hidden = out.hidden = home;
  fresh.hidden = !home;
  if (home) return (state.textContent = 'Editor');
  const { is, saving, fails } = stateOf(article);
  state.textContent = fails
    ? 'Not saved'
    : saving
      ? 'Saving'
      : is === 'same'
        ? 'On the site'
        : { going: 'Saving a copy', done: 'Saved, also on GitHub', fail: 'Saved here only' }[sending.state] || 'Saved';
  state.title = fails
    ? 'The browser keeps nothing in this window. Is it a private one?'
    : sending.state === 'fail'
      ? sending.says
      : 'Menu of the article';
  out.disabled = is === 'same';
};
guest.label = a => {
  if (a.plus) return null;
  const { is } = stateOf(a);
  return is === 'new'
    ? { says: 'Draft', like: 'New' }
    : is === 'changed'
      ? { says: 'Changed', like: 'Finished' }
      : null;
};
const startBar = () => {
  document.body.append(bar);
  show();
  whenChanged(() => {
    show();
    readLabels();
    moveShelf();
  });
  /* the page tells by its classes where the reader is */
  new window.MutationObserver(show).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  setInterval(show, 1500);
  published.done = show;
  removeDraft.gone = forgetDraft;
};
