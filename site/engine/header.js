/* while a page is read: the header, the corner buttons and the button down */
import { bodyClass, byId, root, view } from './core.js';
import { guest } from './guest.js';
import { chapter } from './state.js';
import { calm, dissolve, transition } from './motion.js';
import { hideHint } from './text.js';
import { easeSoftly } from './flight.js';
import { pressedAt, seenPress, SINK } from './press.js';
export { checkEnd, restartHeader };

/* arrow at the bottom left: the page is scrolled to the end of the chapter in front of the reader. Any move of the hand stops it */
let glideT = 0;
const scrollDown = (ms, goal) => {
  cancelAnimationFrame(glideT);
  const a = scrollY,
    t0 = performance.now(),
    step = now => {
      const p = Math.min(1, Math.max(0, now - t0) / ms);
      scrollTo(0, a + (goal() - a) * easeSoftly(p));
      glideT = p < 1 ? requestAnimationFrame(step) : 0;
    };
  glideT = requestAnimationFrame(step);
};
for (const k of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
  addEventListener(
    k,
    () => {
      cancelAnimationFrame(glideT);
      glideT = 0;
    },
    { passive: true, capture: true },
  );
const lowest = () => root.scrollHeight - innerHeight;
byId('down').onclick = () => {
  if (transition || !chapter) return;
  if (calm.matches) return dissolve(() => scrollTo(0, lowest()));
  /* the way begins when the button has sunk, otherwise it is gone before its press is seen */
  const a = chapter;
  seenPress().then(
    () =>
      !transition &&
      chapter === a &&
      view.hidden &&
      scrollDown(Math.min(1300, 600 + (lowest() - scrollY) / 20), lowest),
  );
};
/* ended = the end of the chapter is on the screen. A transition counts it once, right after the chapters have changed places (now), so the buttons are there from the first moment like the header (bug 98). After that the page is frozen and shorter than it will be, its end would seem to be on the screen and the button would blink, so it is counted again only when everything stands */
/* crowded = the arrows to the other chapters stand where the corner buttons of a phone are. On a long page that is so a little before its end, and the menu leaves in time. A chapter shorter than the screen is at its end all the time, but its arrows stand higher: there the menu stays, or there would be no way to the other chapters */
const checkEnd = now => {
  if (transition && now !== true) return;
  bodyClass.toggle('ended', scrollY + innerHeight > root.scrollHeight - 170);
  const r = chapter?.a.querySelector('.next').getBoundingClientRect(),
    early = lowest() > 300 ? 100 : 0;
  bodyClass.toggle('crowded', !!r && r.top < innerHeight + early && r.bottom > innerHeight - 72);
};
addEventListener('scroll', checkEnd, { passive: true });
addEventListener('resize', checkEnd);
/* the header and the corner buttons of a phone hide when reading down and return after a short move up. The scroll only decides, the motion itself is a CSS transition: it runs apart from the page, so it stays smooth while a phone is busy with scrolling.
   Photos that load and jumps made by the site itself don't count: they start the measuring again */
let wasY = 0,
  turnY = 0,
  pageHeight = 0;
const restartHeader = () => {
  wasY = turnY = scrollY;
  pageHeight = root.scrollHeight;
};
addEventListener(
  'scroll',
  () => {
    hideHint();
    if (transition) return restartHeader();
    const all = root.scrollHeight,
      y = Math.max(0, Math.min(scrollY, all - innerHeight));
    if (all !== pageHeight || root.classList.contains('locked')) return restartHeader();
    if ((y - wasY) * (wasY - turnY) < 0) turnY = wasY;
    wasY = y;
    if (!chapter || guest.stays?.() || y < 80 || turnY - y > 30) bodyClass.remove('away');
    else if (y - turnY > 30 && y > 160 && performance.now() - pressedAt > SINK + 160) bodyClass.add('away');
  },
  { passive: true },
);
