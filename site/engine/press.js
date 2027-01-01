/* nothing but selected text can be dragged away. A photo or a link that may be dragged is lifted by an iPhone after half a second under a finger: a second, larger copy of it hangs there, and on release it flies back and the photo jumps (bug 125). On a computer a text can now also be selected from the middle of a link */
import { nap } from './core.js';
import { transition } from './motion.js';
import { pending } from './wait.js';
import { moveShelf, touchFlap } from './home.js';
export { pressedAt, seenPress, SINK, SEEN };

addEventListener('dragstart', e => e.target.nodeType === 1 && e.preventDefault());
/* an answer to a press: what is touched shows it at once, everything of one kind in the same way (style/motion.css), with a finger and with a mouse. It always sinks to the end and only then comes back, also after the quickest tap, and a long press comes back at once when it is let go. If the finger starts to scroll, nothing is shown: the browser tells it in the first moments, so the answer waits for 40 ms, and a faster tap shows it on release.
   A photo opens when it has sunk (seenPress), from the size it has then. So the press and the opening are one motion. Before, the size had no transition: the photo got smaller in one frame and was replaced by the opened one (bug 95).
   Only the picture on the home page of a phone also tilts toward the finger (home.js). pressedAt tells the transition when that began: the article opens when the press has been seen */
let pressedAt = 0;
const seenPress = () => nap(Math.min(SINK, SINK - performance.now() + pressedAt));
const SINK = 150,
  /* the picture of the home page first grows, then sinks */
  DEEP = 200,
  /* the outline and the beginning of the tilt are on the screen */
  SEEN = 50;
{
  let what = null,
    wait = 0,
    end = 0,
    x = 0,
    y = 0,
    hand = false;
  const PRESS = '.flap,figure>img,.reel img,.ref,.in,.open,.card,.leaf,.next a,button';
  const on = () => {
    clearTimeout(wait);
    wait = 0;
    clearTimeout(end);
    if (hand && what.matches('.flap')) touchFlap([x, y]);
    what.classList.add('pressed');
    /* only the pictures of the home page are moved by the code (home.js) */
    if (what.matches('.flap')) moveShelf();
    pressedAt = performance.now();
  };
  const off = now => {
    clearTimeout(wait);
    wait = 0;
    const was = what;
    what = null;
    if (was)
      end = setTimeout(
        () => {
          was.classList.remove('pressed');
          /* the article is already on its way, or it waits only for its photos */
          touchFlap(null, !now && !!(transition || pending));
          if (was.matches('.flap')) moveShelf();
        },
        now ? 0 : Math.max(0, (was.matches('.flap') ? DEEP : SINK) - performance.now() + pressedAt),
      );
  };
  addEventListener(
    'pointerdown',
    e => {
      hand = e.pointerType !== 'mouse';
      if (!hand && e.button) return;
      document.querySelector('.pressed')?.classList.remove('pressed');
      touchFlap(null);
      clearTimeout(wait);
      what = e.target.closest?.(PRESS) || null;
      [x, y] = [e.clientX, e.clientY];
      if (what) hand ? (wait = setTimeout(on, 40)) : on();
    },
    { passive: true },
  );
  addEventListener(
    'pointermove',
    e => {
      if (what && Math.hypot(e.clientX - x, e.clientY - y) > 8) off(true);
    },
    { passive: true },
  );
  /* words of a link were selected with the mouse: its release there is not a click */
  addEventListener(
    'click',
    e => {
      if (hand || !e.detail || getSelection().isCollapsed || !e.target.closest?.('.ref,.in')) return;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
  addEventListener('pointercancel', () => off(true));
  addEventListener('pointerup', () => {
    if (!what) return;
    if (wait) on();
    off();
  });
}
