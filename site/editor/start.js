/* the editor: the same site with its own code around it. The order matters: who it is, what is kept on this device, at which address we are, and only then the site itself starts, with the drafts in it */
import { askLogin } from './login.js';
import { goToPlaceAsked } from './where.js';
import { loadStore } from './store.js';

askLogin().then(async () => {
  goToPlaceAsked();
  await loadStore();
  await import('./desk.js');
});
