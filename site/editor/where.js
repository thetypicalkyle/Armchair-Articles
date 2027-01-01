/* /edit after any address of the site comes here as /edit/?at=moon/#race (404.html), and gets the address /moon/edit/#race */
import { PLACE, ROOT } from '../engine/core.js';
export { goToPlaceAsked };

const goToPlaceAsked = () => {
  const at = new URLSearchParams(location.search).get('at');
  if (at === null) return;
  const clean = at.replace(/[?\\<>"]/g, '').replace(/^\/+/, '');
  history.replaceState(null, '', ROOT + clean.replace(/^[^#]*/, x => x + PLACE));
};
