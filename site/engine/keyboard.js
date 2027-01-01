'use strict';
/* keyboard. keys = the reader moves with it now, only then the focus gets its frame */
addEventListener(
  'keydown',
  e => {
    if (/^(Tab|Arrow)/.test(e.key)) root.classList.add('keys');
  },
  true,
);
addEventListener('pointerdown', () => root.classList.remove('keys'), true);
const flip = d => {
  const at = move ? move.goal : cur;
  if (!at) {
    if (move) return;
    turnTo(Math.round(flow.to) + d);
    return PICS[mid()][fanned() ? 'slat' : 'a'].focus({ preventScroll: true });
  }
  const n = chapters[chapters.indexOf(at) + d];
  if (n) visit(n.id);
};
addEventListener('keydown', e => {
  if (!view.hidden && !gone) {
    if (e.key === 'Escape') {
      e.preventDefault();
      shut();
    }
    const n = stage.querySelector('.read'),
      d = { ArrowDown: 60, ArrowUp: -60, PageDown: 400, PageUp: -400 }[e.key];
    if (n && d) {
      e.preventDefault();
      n.scrollBy({ top: d, behavior: 'smooth' });
    }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
    e.preventDefault();
    return spot.hidden ? seek() : unseek();
  }
  if (!spot.hidden) {
    if (e.key === 'Escape') unseek();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      pick(e.key === 'ArrowDown' ? row + 1 : row < 0 ? -1 : row - 1);
    } else if (e.key === 'Enter' && document.activeElement === find) {
      e.preventDefault();
      rows()[Math.max(0, row)]?.click();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const L = [find, by('theme'), deck];
      L[(L.indexOf(document.activeElement) + (e.shiftKey ? 2 : 1)) % 3].focus();
    }
    return;
  }
  if (page.contains('fanned')) {
    const d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (e.key === 'Escape') {
      fold();
      deck.focus();
    } else if (d) {
      e.preventDefault();
      const L = [...leaves.children];
      const i = (L.indexOf(document.activeElement) + d + L.length) % L.length;
      L[i].focus({ preventScroll: true });
      const u = L.length - i - 0.5,
        to = clamp(clamp(rowNow(), u - geo.Z + 2.2, u - 2.2), 0, geo.range);
      pan.scrollTo({ top: (geo.range - to) * geo.step, behavior: calm.matches ? 'auto' : 'smooth' });
      aim(poseAt(i, to).y);
    }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.target.closest?.('input,video,.cmp,.duo')) return;
  if (e.key === '/' || e.code === 'Slash') {
    e.preventDefault();
    seek();
  } else if (e.key === 'ArrowRight') flip(1);
  else if (e.key === 'ArrowLeft') flip(-1);
  else if (!cur && !move && fanned() && /^Arrow(Up|Down)$/.test(e.key)) {
    e.preventDefault();
    flip(e.key === 'ArrowDown' ? 1 : -1);
  }
});
