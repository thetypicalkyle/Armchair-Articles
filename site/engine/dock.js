/* the corner buttons and the keyboard of a phone */
import { bodyClass, byId, find, root } from './core.js';
import { lure } from './pull.js';
export { seatDock, sinkDock, raiseDock };

/* on a phone the keyboard covers the end of the results, so the list gets longer by its height (--kb), and the theme button stands right over it. Safari doesn't tell where its keyboard is on the way, no site can know that. It tells two things: the height the keyboard will have, when it begins to rise, and that the field has lost the focus, when it begins to fall. Only these two move the button, along the curve of the keyboard itself (--keys in base.css, measured in a recording of a real iPhone). What the site wishes or expects never moves it: started at the wish, the button ran ahead of the keyboard (bug 144), and a focus without a keyboard sent it to the middle of the screen (bug 145).
   Safari since version 26 puts a pill with its address over the keyboard and counts that row as covered. The row belongs to Safari: a tap there closes the keyboard and never reaches the page, so the button stands over it (bug 145) */
let keyboardHeight = 0,
  lowT = 0;
const dock = byId('dock'),
  typingNow = () => bodyClass.contains('seeking') && [find, lure].includes(document.activeElement),
  /* the whole row goes up or down */
  seatDock = h => {
    if (h === keyboardHeight) return;
    keyboardHeight = h;
    root.style.setProperty('--kb', h + 'px');
  },
  /* low = under the lower edge and not seen. The home page of a phone has no buttons, so there the theme button comes from below together with the keyboard, and leaves with it. If no keyboard comes, it rises without it */
  sinkDock = still => {
    clearTimeout(lowT);
    /* search is opened again while the button is still on its way down: it turns around where it is */
    if (still && dock.classList.contains('low') && byId('theme').getBoundingClientRect().top < innerHeight)
      return raiseDock();
    dock.classList.toggle('still', still);
    dock.classList.add('low');
    if (!still) return;
    void dock.offsetWidth;
    dock.classList.remove('still');
    lowT = setTimeout(raiseDock, 700);
  },
  raiseDock = () => {
    clearTimeout(lowT);
    dock.classList.remove('low');
  };
const followKeyboard = () => {
  const v = window.visualViewport,
    h = typingNow() && Math.abs(v.scale - 1) < 0.01 ? Math.round(innerHeight - v.height - v.offsetTop) : 0;
  seatDock(h > 60 ? h : 0);
  if (h > 60) raiseDock();
};
find.addEventListener('blur', () => seatDock(0));
for (const k of ['resize', 'scroll']) window.visualViewport?.addEventListener(k, followKeyboard);
