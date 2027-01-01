'use strict';
/* one law for every motion of the site. The usual reason why the same motion was smooth three times and stumbled on the fourth was heavy work in its first frames: that work takes a little longer at one time and shorter at another (bug 106).
   1. First everything is made ready and drawn, the motion stands still on its first frame meanwhile (poised), and only then it moves.
   2. A motion is never thrown away halfway. It turns around where it is (turnBack), goes on from what is seen, or quickly runs to its end before another one begins (hurry).
   3. What only comes and goes is a transition in the styles: it turns around by itself. */
const tickle = () => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
const nap = ms => new Promise(f => setTimeout(f, ms));
const poised = async L => {
  L.forEach(a => a.pause());
  await tickle();
  L.forEach(a => a.playState === 'paused' && a.play());
};
/* a motion that has only just begun stands at zero, and from there the browser would jump to the end before it goes back */
const turnBack = L =>
  L.forEach(a => {
    const end = a.effect.getComputedTiming().endTime;
    a.currentTime = Math.min(end - 1, Math.max(1, a.currentTime || 0));
    a.reverse();
  });
const hurry = (L, k = 2.5) => L.forEach(a => a.updatePlaybackRate(k * Math.sign(a.playbackRate || 1)));
/* a page that is about to be opened is laid out in advance, unseen: while the finger is still down, or while the page before it leaves. Then nothing heavy is left for the moment when it comes */
let soonT = 0;
const unready = () => {
    clearTimeout(soonT);
    for (const x of document.querySelectorAll('.soon')) {
      x.classList.remove('soon');
      x.hidden = true;
      if (x === main) chapters.forEach(c => (c.a.hidden = c !== cur));
    }
  },
  makeReady = c => {
    if (!c || c === cur || !c.a.hidden) return;
    unready();
    c.a.hidden = false;
    const x = main.hidden ? main : c.a;
    x.classList.add('soon');
    x.hidden = false;
    soonT = setTimeout(unready, 900);
  };
/* a long chapter takes its longest time when it is laid out for the very first time. So the ones beside the open chapter, and on the home page the one that opens from there, are laid out once in advance, one at a time, while nothing moves and nobody touches the page */
let foreT = 0;
const foresee = () => {
  clearTimeout(foreT);
  foreT = setTimeout(() => {
    const i = chapters.indexOf(cur),
      c = (cur ? [chapters[i + 1], chapters[i - 1]] : [whose(PICS[mid()].d.to)]).find(c => c && !c.known);
    if (!c) return;
    if (
      !move &&
      view.hidden &&
      spot.hidden &&
      !page.contains('fanned') &&
      performance.now() - Math.max(moved, touched) > 600
    ) {
      c.known = true;
      makeReady(c);
      void c.a.offsetHeight;
      unready();
      /* and its first two photos are loaded and decoded: a finger, unlike a mouse, gives no time for that (bug 121) */
      warmUp(c.id);
    }
    foresee();
  }, 700);
};
let touched = 0;
for (const k of ['pointerdown', 'wheel', 'keydown'])
  addEventListener(k, () => (touched = performance.now()), { passive: true });
/* nothing under an open thing can be scrolled (base.css). A class, because the browser had to search the whole page for it with :has at every change */
const lock = () =>
  root.classList.toggle('locked', page.contains('fanned') || page.contains('seeking') || !view.hidden || !!pass);
