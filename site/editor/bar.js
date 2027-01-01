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
import { openPublish, published } from './publish.js';
import { backToSite, cancel, openHistory, saveNow } from './savedesk.js';
import { deleteForGood, openSeen } from './seen.js';
import { SEEN } from './places.js';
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
    ? { says: 'Disconnect GitHub', hint: 'on this computer', run: () => setKey(null).then(show) }
    : {
        says: 'Connect to GitHub',
        hint: 'one time, for publishing',
        run: () => askKey().then(ok => ok && (show(), sendDrafts())),
      };
/* Cancel and Save always stand there, and wake up when something was written since the last Save */
const undo = button('look', cancel),
  keep = button('look keep', saveNow);
/* the plus of the wheel can stand far away, so the same thing is always here */
const fresh = button('look', newArticle);
const state = button('state', from => {
    const a = bodyClass.contains('front') ? null : article,
      now = a && stateOf(a);
    openMenu(from, [
      a && { says: 'Title, date and cover', run: () => openDetails(a) },
      a && { says: 'History', hint: 'every moment of the text', run: () => openHistory(a) },
      a && { says: 'Versions', off: now.is === 'new', run: () => openVersionsDesk(a) },
      a &&
        now.is !== 'new' &&
        a.seen !== 'private' && {
          says: 'Open as readers see it',
          hint: 'on the site now',
          run: () => window.open(`${ROOT}${a.seen === 'link' ? a.way : a.id}/`, '_blank'),
        },
      a &&
        now.is !== 'new' && {
          says: 'Who can see it',
          hint: SEEN[a.seen || 'all'].says.toLowerCase(),
          line: true,
          run: () => openSeen(a),
        },
      a && now.is === 'changed' && { says: 'Back to the published text', run: () => backToSite(a) },
      a && now.is === 'new' && { says: 'Delete this article', line: true, run: () => removeDraft(a) },
      a &&
        now.is !== 'new' &&
        a.seen === 'private' && { says: 'Delete this article', run: () => deleteForGood(a, () => removeDraft.now(a)) },
      { ...keyItem(), line: !!a },
      { says: 'Sign out', run: signOut },
    ]);
  }),
  look = button('look', () => preview(!bodyClass.contains('preview'))),
  out = button('do', () => openPublish(article));
fresh.textContent = 'New article';
look.textContent = 'Preview';
out.textContent = 'Publish';
undo.textContent = 'Cancel';
undo.title = 'Back to the last Save';
keep.title = 'Ctrl S';
/* in one word where the article is */
const wordOf = (a, is) =>
  is === 'new'
    ? 'Draft'
    : is === 'changed'
      ? 'Changed'
      : { link: 'Only with the link', private: 'Private' }[a.seen] || 'On the site';
const show = () => {
  const home = bodyClass.contains('front');
  for (const b of [undo, keep, look, out]) b.hidden = home;
  fresh.hidden = !home;
  if (home) return (state.textContent = 'Editor');
  const { is, open, fails } = stateOf(article);
  state.textContent = fails ? 'Not kept' : wordOf(article, is);
  state.title = fails
    ? 'The browser keeps nothing in this window. Is it a private one?'
    : sending.state === 'fail'
      ? 'Everything is kept on this computer. ' + sending.says
      : 'Menu of the article. Everything is kept as you write';
  undo.disabled = keep.disabled = !open;
  keep.textContent = open ? 'Save' : 'Saved';
  out.disabled = is === 'same';
};
guest.label = a => {
  if (a.plus) return null;
  const { is } = stateOf(a),
    like = is === 'changed' ? 'Finished' : 'New',
    says = a.seen === 'private' && is !== 'new' ? 'Private' : a.seen && is === 'same' ? 'By link' : wordOf(a, is);
  return is === 'same' && !a.seen ? null : { says, like };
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
