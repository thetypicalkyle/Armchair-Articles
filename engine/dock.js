'use strict';
/* the corner buttons and the keyboard of a phone */
/* on a phone the keyboard covers the end of the results, so the list gets longer by its height (--kb), and the theme button stands in the row over it. The button is tied to the keyboard by the two things Safari tells about it. When the keyboard begins to rise, the visible part of the page (visualViewport) changes at once to the height it will have in the end. When it begins to fall, the field loses the focus. Both come in the first moment of the motion, and the button starts right then, along the same curve as the keyboard itself (--keys in base.css, measured in a recording of a real iPhone). Safari doesn't tell where the keyboard is in between, no site can know that.
   Before, the button fell under the edge and came back from there after a while, and it was seen apart from the keyboard (bugs 85, 111, 130).
   Safari since version 26 puts a small pill with the address over the keyboard and counts its row as covered. The button stands in that row, beside the pill */
const PILL = /iPhone/.test(navigator.userAgent) && +/Version\/(\d+)/.exec(navigator.userAgent)?.[1] >= 26 ? 50 : 0;
let kb = 0,
  lowT = 0;
const dock = by('dock'),
  typingNow = () => page.contains('seeking') && [find, lure].includes(document.activeElement),
  /* the whole row goes up or down */
  seatDock = h => {
    if (h === kb) return;
    kb = h;
    root.style.setProperty('--kb', (kb && PILL && innerHeight > innerWidth ? kb - PILL : kb) + 'px');
  },
  /* low = under the lower edge and not seen. The home page of a phone has no buttons, so there the theme button comes from below together with the keyboard, and leaves with it. If no keyboard comes, it rises without it */
  sinkDock = still => {
    clearTimeout(lowT);
    /* search is opened again while the button is still on its way down: it turns around where it is */
    if (still && dock.classList.contains('low') && by('theme').getBoundingClientRect().top < innerHeight)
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
const lift = () => {
  const v = window.visualViewport,
    h = typingNow() && Math.abs(v.scale - 1) < 0.01 ? innerHeight - v.height - v.offsetTop : 0;
  if (h > 60) {
    seatDock(Math.round(h));
    raiseDock();
  } else seatDock(0);
};
find.addEventListener('blur', () => seatDock(0));
for (const k of ['resize', 'scroll']) window.visualViewport?.addEventListener(k, lift);
