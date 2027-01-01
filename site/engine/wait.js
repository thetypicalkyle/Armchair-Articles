/* wishes: what the reader asked for and what can't be shown yet */
import { byId, isDrawn, root, whenDecoded } from './core.js';
import { chapter } from './state.js';
import { chapterAt, currentAddress, writeAddress } from './address.js';
import { moveShelf } from './home.js';
export { pending, newWish, loading, holdPressed, dropWish, whenArrived, whenDrawn };

/* a motion starts only when what it shows can be drawn: on a slow connection it starts later, but never from the middle. What was pressed shows its answer at once and keeps it (class held). After ms the page doesn't wait any longer. A newer wish cancels the one that waits */
let wishNo = 0,
  pressed = null,
  pending = false;
/* a new wish. waits = it can't be done at once. The answer says later if it is still the newest one */
const newWish = waits => {
  const mine = ++wishNo;
  pending = waits;
  return () => mine === wishNo;
};
/* loading that takes longer than a moment: the page goes behind a haze in its own color and a line runs in the middle of the screen (motion.css). Something quick shows nothing, or it would only blink */
let loadT = 0;
const loading = on => {
  clearTimeout(loadT);
  if (on) loadT = setTimeout(() => root.classList.add('loading'), 420);
  else root.classList.remove('loading');
};
const holdPressed = x => {
  pressed?.classList.remove('held');
  pressed = x;
  x?.classList.add('held');
  loading(x && x !== byId('deck'));
  if (x?.matches('.flap')) moveShelf();
};
/* something else is opened while a chapter still loads: the way there is dropped. If the browser has changed the address already (its Back button), the address goes back to what is open (bug 117) */
const dropWish = () => {
  if (pending && chapterAt(currentAddress()) !== chapter) writeAddress(chapter ? chapter.way : '', 'replace');
  newWish(false);
};
/* f runs when p has come, lost runs when it can't come */
const whenArrived = (p, what, f, lost) => {
  const newest = newWish(true),
    end = g => () => {
      if (!newest()) return;
      holdPressed(null);
      pending = false;
      g();
    };
  holdPressed(null);
  holdPressed(what);
  p.then(end(f), lost && end(lost));
};
const whenDrawn = (L, ms, what, f) => {
  const W = L.filter(i => !isDrawn(i));
  if (W.length) return whenArrived(whenDecoded(W, ms), what, f);
  newWish(false);
  holdPressed(null);
  f();
};
