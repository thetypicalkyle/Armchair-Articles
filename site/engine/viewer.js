/* viewer over the page: photos, videos and source windows.
   The order is always the same: show opens, shut closes, clean removes every trace. Until the photo is ready the window waits (class wait), so nothing flickers or jumps */
import { apple, byId, el, root, view } from './core.js';
import { calm, EASE, hurry, lockScroll, SOFT } from './motion.js';
import { dropWish, holdPressed } from './wait.js';
import { hideHint } from './text.js';
import { BACK, COVERED, flyOpen } from './flight.js';
import { moveZoomAlong, tapPhoto, unzoom, wasDragged } from './zoom.js';
import { pauseVideos } from './video.js';
import { restartHeader } from './header.js';
export { stage, closeButton, closing, lendPhoto, shadeTop, whenShut, fillViewer, centerViewer, stageTop, closeViewer };

const stage = byId('stage'),
  closeButton = byId('shut');
let last = null,
  endOpening = null,
  closing = 0;

/* Back closes the viewer. history.back fires with a delay, so the next opening waits for it, otherwise the late step would close the new window */
let stepBackPending = false,
  stepWaiting = false;
/* on an iPhone every such step makes Safari bring back its bars, and the page jumps in the middle of the motion. There is no Back button there either, so the step is skipped */
const addBackStep = () => {
  if (apple) return;
  if (stepBackPending) stepWaiting = true;
  else history.pushState({ view: 1 }, '');
};
const dropBackStep = () => {
  if (apple) return;
  if (stepWaiting) stepWaiting = false;
  else {
    stepBackPending = true;
    history.back();
  }
};
/* capture: before address.js looks where the step has led */
addEventListener(
  'popstate',
  () => {
    if (!stepBackPending) return closeViewer(false);
    stepBackPending = false;
    if (stepWaiting) {
      stepWaiting = false;
      history.pushState({ view: 1 }, '');
    }
  },
  true,
);

/* while a photo is open, its place on the page is empty (class lent). It returns at once, without a fade, and everything else about it goes on softly: when it is pressed in that very moment, it sinks as always (bug 149). A link lends its words, its gray ground stays and shows where they belong, and they come back softly under the window that returns */
const lendPhoto = i => i.classList.add('lent');
const giveBack = i => {
  if (!i?.classList.contains('lent')) return;
  if (!i.matches('img')) return i.classList.remove('lent');
  i.style.transition = 'transform var(--grow),scale var(--press1),outline-color var(--grow)';
  i.classList.remove('lent');
  void i.offsetWidth;
  i.style.transition = '';
};

/* Behind the clock and the address bar an iPhone goes by the ground of the page. Over the very top of a page it is all that is seen there, and further down Safari mixes its color into both edges. So while the dark is over a page, the ground is dark too, and it comes and goes together with the dark, at any place of the page (.dusky in viewer.css, bugs 124, 132). Further down it once changed in one step, to save the phone some drawing. Safari looks at the edges when the ground changes: the article was still dark then, so it kept its dark shade there for a second or two after the photo had closed (bug 158) */
const shadeTop = on => root.classList.toggle('dusky', !!on && apple);
/* something else is opened while a window still closes: the window gets home faster and only then the next one opens. Before, it vanished on its way (bug 107) */
let afterClosing = null,
  wordsT = 0;
const whenShut = f => {
  if (!closing) return f();
  afterClosing = f;
  hurry([...view.getAnimations({ subtree: true }), ...byId('dusk').getAnimations()]);
};
const cleanViewer = () => {
  clearTimeout(closing);
  clearTimeout(wordsT);
  closing = 0;
  unzoom();
  shadeTop();
  view.classList.remove('off');
  view.hidden = true;
  lockScroll();
  stage.getAnimations({ subtree: true }).forEach(x => x.cancel());
  stage.className = '';
  view.append(closeButton);
  /* a phone has little memory for copies, so it gets it back at once */
  for (const c of stage.querySelectorAll('canvas')) c.width = 0;
  stage.replaceChildren();
  view.querySelectorAll('.skin').forEach(x => x.remove());
  stage.style.left = stage.style.top = '';
  giveBack(last);
  restartHeader();
  const f = afterClosing;
  afterClosing = null;
  f?.();
};
const fillViewer = (node, text, from, end) => {
  if (closing) cleanViewer();
  unzoom();
  dropWish();
  holdPressed(from);
  pauseVideos();
  hideHint();
  last = from;
  endOpening = end;
  stage.replaceChildren(node);
  if (text) stage.append(el('p', '', text));
  stage.append(closeButton);
  sizeWatch.observe(node);
  view.hidden = false;
  lockScroll();
  view.scrollTop = 0;
  addBackStep();
  centerViewer();
  closeButton.focus({ preventScroll: true });
};
/* the close button stands over the right edge of what is open: the cross itself, not its invisible 44 pixel area, is in line with the edge. On a phone it keeps the margin of the text. Everything stands on whole pixels, otherwise the lines of the cross and the letters are blurred */
const centerViewer = () => {
  const o = stage.firstElementChild;
  if (!o || o === closeButton || closing) return;
  lastStageTop = stageTop();
  /* while it flies, its place in whole pixels stays as it is. Before, it was forgotten now and then, and the caption and the cross stood a pixel lower (bug 116). When it has arrived, it is looked at again */
  const fly = o.getAnimations().find(a => a.playState !== 'finished');
  if (fly) return void fly.finished.then(centerViewer, () => {});
  stage.style.left = stage.style.top = '';
  const r = o.getBoundingClientRect(),
    s = stage.getBoundingClientRect(),
    [x, y] = [Math.round(r.left), Math.round(r.top)];
  stage.style.left = x - r.left + 'px';
  stage.style.top = y - r.top + 'px';
  closeButton.style.left = Math.min(x + o.offsetWidth - 30, innerWidth - 50) - (s.left + x - r.left) + 'px';
  closeButton.style.top = y - 44 - (s.top + y - r.top) + 'px';
};
const sizeWatch = new ResizeObserver(centerViewer);
sizeWatch.observe(stage);
/* what is open always stands in the middle of the free area: between the bar with the clock and the address bar of an iPhone, or down to the edge when that bar is small. The browser itself lays it out by the height it has at this moment (100dvh in viewer.css), nothing is copied here. Some browsers tell the new height step by step while their bar moves, then the window goes with it. If it is told in one piece, the window goes the rest of the way softly */
let lastWidth = innerWidth,
  lastStageTop = 0,
  lineHeightWas = 0,
  stageShift = null;
const stageTop = () => stage.offsetTop + (stage.firstElementChild?.offsetTop || 0);
/* the loading line goes along in the same way: what counts is where it has really hung last. Before, its way was worked out from the height of the window. An iPhone had already moved it step by step, and then it dropped and rose once more (bug 137) */
new ResizeObserver(() => (lineHeightWas = byId('load').offsetHeight)).observe(byId('load'));
addEventListener('resize', () => {
  const go = (x, d) =>
    Math.abs(d) > 8 &&
    x.animate([{ translate: `0 ${d}px` }, { translate: '0 0' }], { duration: 300, easing: SOFT, composite: 'add' });
  if (innerWidth === lastWidth && !calm.matches) {
    const d = view.hidden ? 0 : lastStageTop - stageTop();
    go(byId('load'), lineHeightWas - byId('load').offsetHeight);
    /* a window on its way home doesn't go along: its link stands still too */
    if (closing) {
      stageShift?.cancel();
      const at = [{ translate: `0 ${d}px` }, { translate: `0 ${d}px` }];
      stageShift = stage.animate(at, { duration: 1e3, composite: 'add' });
    } else go(stage, d);
  }
  lastWidth = innerWidth;
  centerViewer();
  moveZoomAlong();
});
const closeViewer = back => {
  if (view.hidden || closing) return;
  const waiting = stage.classList.contains('wait');
  /* closed in the moment when the opened photo already lies over the one in the article: the one under it leaves the page now and gets its full size at once, and the window flies to that. Before, it grew back under the window, two photos were seen at once, and the end was a jump (bug 103) */
  if (!waiting && last?.matches?.('img')) lendPhoto(last);
  holdPressed(null);
  endOpening?.();
  endOpening = null;
  view.classList.add('off');
  shadeTop();
  const f = ((!waiting && flyOpen(stage.firstElementChild, last, true, closeButton)) ||
    [...stage.children].map(x =>
      x.animate([{}, { opacity: 0, ...(!calm.matches && { transform: 'translateY(14px)' }) }], {
        duration: waiting ? 1 : 220,
        easing: EASE,
        fill: 'forwards',
      }),
    ))[0];
  /* the same time as the motion, and a little more: some browsers forget to say that a motion has ended */
  closing = setTimeout(cleanViewer, f.effect.getComputedTiming().endTime + 80);
  if (last?.matches?.('.ref')) wordsT = setTimeout(giveBack, BACK * COVERED, last);
  const mine = closing;
  f.finished
    .then(() => {
      if (closing !== mine) return;
      cleanViewer();
    })
    .catch(() => {});
  last?.focus?.({ preventScroll: true });
  if (back !== false) dropBackStep();
};
/* a link to another place of the site in a window: first the window goes home, then the page goes there. The window leaves with a step back of the browser, so the new address is written after that step */
const goAfterClosing = a => {
  closeViewer();
  const go = () =>
    whenShut(() => {
      a.click();
      a.remove();
    });
  apple ? go() : addEventListener('popstate', () => setTimeout(go), { once: true });
};
view.addEventListener('click', e => {
  const inner = e.target.closest('a:not([target])');
  if (inner && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    return goAfterClosing(Object.assign(document.body.appendChild(el('a')), { href: inner.href, hidden: true }));
  }
  if (e.target.closest('#shut')) closeViewer();
  else if (wasDragged()) return;
  else if (e.target.closest('.pic')) tapPhoto(e);
  else if (e.target === view || e.target === stage) closeViewer();
});
/* the wheel and a finger move only the window, the page under it stays still */
const still = e => {
  const n = e.target.closest?.('.note .read') || view;
  if (n.scrollHeight <= n.clientHeight + 1) e.preventDefault();
};
for (const k of ['wheel', 'touchmove']) view.addEventListener(k, still, { passive: false });
