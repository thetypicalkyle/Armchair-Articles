'use strict';
/* while a page is read: the header, the corner buttons and the button down */
/* arrow at the bottom left: the page is scrolled to the end of the chapter in front of the reader. Any move of the hand stops it */
let glideT = 0;
const glide = (ms, goal) => {
  cancelAnimationFrame(glideT);
  const a = scrollY,
    t0 = performance.now(),
    step = now => {
      const p = Math.min(1, Math.max(0, now - t0) / ms);
      scrollTo(0, a + (goal() - a) * softly(p));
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
by('down').onclick = () => {
  if (move || !cur) return;
  if (calm.matches) return scrollTo(0, lowest());
  /* the way begins when the button has sunk, otherwise it is gone before its press is seen */
  const a = cur;
  seenPress().then(
    () => !move && cur === a && view.hidden && glide(Math.min(1300, 600 + (lowest() - scrollY) / 20), lowest),
  );
};
/* ended = the end of the chapter is on the screen. A transition counts it once, right after the chapters have changed places (now), so the buttons are there from the first moment like the header (bug 98). After that the page is frozen and shorter than it will be, its end would seem to be on the screen and the button would blink, so it is counted again only when everything stands */
const ends = now => (move && now !== true) || page.toggle('ended', scrollY + innerHeight > root.scrollHeight - 170);
addEventListener('scroll', ends, { passive: true });
addEventListener('resize', ends);
/* the header and the corner buttons of a phone hide when reading down and return after a short move up. The scroll only decides, the motion itself is a CSS transition: it runs apart from the page, so it stays smooth while a phone is busy with scrolling.
   Photos that load and jumps made by the site itself don't count: they start the measuring again */
let wasY = 0,
  turnY = 0,
  tall = 0;
const settle = () => {
  wasY = turnY = scrollY;
  tall = root.scrollHeight;
};
addEventListener(
  'scroll',
  () => {
    uncard();
    if (move) return settle();
    const all = root.scrollHeight,
      y = Math.max(0, Math.min(scrollY, all - innerHeight));
    if (all !== tall || !view.hidden) return settle();
    if ((y - wasY) * (wasY - turnY) < 0) turnY = wasY;
    wasY = y;
    if (!cur || y < 80 || turnY - y > 30) page.remove('away');
    else if (y - turnY > 30 && y > 160 && performance.now() - pressedAt > SINK + 160) page.add('away');
  },
  { passive: true },
);
