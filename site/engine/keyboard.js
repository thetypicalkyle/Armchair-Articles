/* keyboard. keys = the reader moves with it now, only then the focus gets its frame */
import { bodyClass, byId, find, root, spot, view } from './core.js';
import { chapter, chapters } from './state.js';
import { calm, transition } from './motion.js';
import { closeViewer, closing, stage } from './viewer.js';
import { flow, middle, PICS, turnTo } from './home.js';
import { visit } from './route.js';
import { clamp, closeList, deck, leaves, listSize, pan, poseAt, rowNow } from './chapters.js';
import { aimFan } from './fan.js';
import { closeSearch, openSearch, pickRow, rowNo, rows } from './search.js';

addEventListener(
  'keydown',
  e => {
    if (/^(Tab|Arrow)/.test(e.key)) root.classList.add('keys');
  },
  true,
);
addEventListener('pointerdown', () => root.classList.remove('keys'), true);
const stepChapter = d => {
  const at = transition ? transition.goal : chapter;
  if (!at) {
    if (transition) return;
    turnTo(Math.round(flow.to) + d);
    return PICS[middle()].a.focus({ preventScroll: true });
  }
  const n = chapters[chapters.indexOf(at) + d];
  if (n) visit(n.way);
};
/* somebody writes here (the editor): the keys belong to the text */
const writing = e => !!e.target.closest?.('[contenteditable=true],input:not([type=range]):not(#find),textarea');
addEventListener('keydown', e => {
  if (e.defaultPrevented) return;
  if (!view.hidden && !closing) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeViewer();
    }
    const n = stage.querySelector('.read'),
      d = { ArrowDown: 60, ArrowUp: -60, PageDown: 400, PageUp: -400 }[e.key];
    if (n && d && !writing(e)) {
      e.preventDefault();
      n.scrollBy({ top: d, behavior: 'smooth' });
    }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
    e.preventDefault();
    return spot.hidden ? openSearch() : closeSearch();
  }
  if (!spot.hidden) {
    if (e.key === 'Escape') closeSearch();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      pickRow(e.key === 'ArrowDown' ? rowNo + 1 : rowNo < 0 ? -1 : rowNo - 1);
    } else if (e.key === 'Enter' && document.activeElement === find) {
      e.preventDefault();
      rows()[Math.max(0, rowNo)]?.click();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const L = [find, byId('theme'), deck];
      L[(L.indexOf(document.activeElement) + (e.shiftKey ? 2 : 1)) % 3].focus();
    }
    return;
  }
  if (bodyClass.contains('fanned')) {
    const d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (e.key === 'Escape') {
      closeList();
      deck.focus();
    } else if (d) {
      e.preventDefault();
      const L = [...leaves.children];
      const i = (L.indexOf(document.activeElement) + d + L.length) % L.length;
      L[i].focus({ preventScroll: true });
      const u = L.length - i - 0.5,
        to = clamp(clamp(rowNow(), u - listSize.Z + 2.2, u - 2.2), 0, listSize.range);
      pan.scrollTo({ top: (listSize.range - to) * listSize.step, behavior: calm.matches ? 'auto' : 'smooth' });
      aimFan(poseAt(i, to).y);
    }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || writing(e) || e.target.closest?.('input,video,.cmp,.duo'))
    return;
  if (e.key === '/' || e.code === 'Slash') {
    e.preventDefault();
    openSearch();
  } else if (e.key === 'ArrowRight') stepChapter(1);
  else if (e.key === 'ArrowLeft') stepChapter(-1);
});
