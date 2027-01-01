/* one law for every motion of the site. The usual reason why the same motion was smooth three times and stumbled on the fourth was heavy work in its first frames: that work takes a little longer at one time and shorter at another (bug 106).
   1. First everything is made ready and drawn, the motion stands still on its first frame meanwhile (startWhenDrawn), and only then it moves.
   2. A motion is never thrown away halfway. It turns around where it is (turnBack), goes on from what is seen, or quickly runs to its end before another one begins (hurry).
   3. What only comes and goes is a transition in the styles: it turns around by itself. */
import { bodyClass, root, twoFrames, view } from './core.js';
import { checkEnd } from './header.js';
import { pulling } from './pull.js';
export {
  calm,
  dissolve,
  EASE,
  SOFT,
  SCROLL,
  PAGE,
  transition,
  setTransition,
  afterTransition,
  endTransition,
  startWhenDrawn,
  turnBack,
  hurry,
  springPath,
  lockScroll,
};

const calm = matchMedia('(prefers-reduced-motion:reduce)'),
  EASE = 'cubic-bezier(.4,0,.2,1)',
  /* the curve of iPhone windows: it answers at once and lands softly */
  SOFT = 'cubic-bezier(.32,.72,0,1)',
  /* a page pushed with a finger */
  SCROLL = 'cubic-bezier(.3,.5,.1,1)',
  /* the home page and an article: it starts softly, so the covers are seen while they part, and lands softly */
  PAGE = 'cubic-bezier(.5,.1,.3,1)';
/* for those who asked for less motion: one look of the page melts into the next, nothing moves. The browser does it itself, an older one changes the page at once */
const dissolve = change => {
  if (!document.startViewTransition) return change();
  document.startViewTransition(change).ready.catch(() => {});
};
/* transition = the one between pages that runs now. Only one runs at a time, a new wish turns it: transition.goal = the chapter it leads to (null = home), transition.turn = leads it elsewhere */
let transition = null;
const setTransition = m => (transition = m);
/* afterTransition: run now, or right after the transition if one is running. endTransition: it has ended */
const waiting = [],
  afterTransition = f => (transition ? waiting.push(f) : f()),
  endTransition = () => {
    transition = null;
    checkEnd();
    for (const f of waiting.splice(0)) f();
  };
const startWhenDrawn = async L => {
  L.forEach(a => a.pause());
  await twoFrames();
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
/* a spring from p to goal with the speed v per second. The answer tells where it is after t milliseconds. It is a formula, so a motion can be stopped or turned at any moment from exactly where it is, with the speed it has */
const SPRING = 14.5;
const springPath = (p, v, goal) => {
  const d = p - goal,
    c = v + SPRING * d;
  return t => goal + (d + (c * t) / 1000) * Math.exp((-SPRING * t) / 1000);
};
/* nothing under an open thing can be scrolled (base.css). A class, because the browser had to search the whole page for it with :has at every change */
const lockScroll = () =>
  root.classList.toggle(
    'locked',
    bodyClass.contains('fanned') || bodyClass.contains('seeking') || !view.hidden || !!pulling,
  );
