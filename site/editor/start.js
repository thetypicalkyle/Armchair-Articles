/* the editor: the same site with its own code around it. The order matters: who it is, what is kept on this device, at which address we are, and only then the site itself starts, with the drafts in it */
import { byId, ROOT } from '../engine/core.js';
import { askLogin } from './login.js';
import { goToPlaceAsked } from './where.js';
import { loadStore } from './store.js';

/* the list of the articles as it is now, also those that are not for everyone. The one in the page can be older, then it still does */
const freshList = () =>
  fetch(ROOT + 'edit/site.json', { cache: 'no-cache' })
    .then(r => r.json())
    .then(({ list, aside = [] }) => (byId('list').textContent = JSON.stringify([...list, ...aside])))
    .catch(() => {});
askLogin().then(async () => {
  goToPlaceAsked();
  await Promise.all([loadStore(), freshList()]);
  await import('./desk.js');
});
