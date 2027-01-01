/* a block goes where it is pulled by its three dots. A line shows where it will land. A press without a pull still opens the menu of the block */
import { el } from '../engine/core.js';
import { closeMenu } from './parts.js';
import { moveTo } from './writing.js';
export { pullable };

const line = el('div', 'goes-here');
line.hidden = true;
document.body.append(line);
/* what = gives { view, node, pos } for the handle at the moment of the press */
const pullable = (handle, what) => {
  let from = null,
    goal = -1,
    pulled = false,
    y = 0,
    frame = 0;
  const rows = () => [...from.view.dom.children].filter(x => x.offsetHeight),
    show = () => {
      const L = rows(),
        over = L.findIndex(x => {
          const r = x.getBoundingClientRect();
          return y < (r.top + r.bottom) / 2;
        }),
        i = over < 0 ? L.length : over,
        col = from.view.dom.getBoundingClientRect(),
        top = i ? L[i - 1].getBoundingClientRect().bottom : L[0].getBoundingClientRect().top - 12,
        next = L[i]?.getBoundingClientRect().top ?? top + 24;
      goal = i;
      line.style.cssText = `left:${col.left}px;width:${col.width}px;top:${(top + next) / 2 - 1}px`;
      line.hidden = false;
    },
    /* near an edge of the window the page goes along */
    roll = () => {
      const d = y < 110 ? y - 110 : y > innerHeight - 90 ? y - innerHeight + 90 : 0;
      if (d) scrollBy(0, d / 7);
      show();
      frame = requestAnimationFrame(roll);
    },
    end = () => {
      cancelAnimationFrame(frame);
      from?.node.classList.remove('pulled');
      line.hidden = true;
      document.body.classList.remove('pulling');
      from = null;
    };
  handle.addEventListener('pointerdown', e => {
    if (e.button) return;
    from = what();
    pulled = false;
    if (!from) return;
    from.y = e.clientY;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointermove', e => {
    if (!from) return;
    y = e.clientY;
    if (pulled || Math.abs(y - from.y) < 6) return;
    pulled = true;
    closeMenu();
    from.node.classList.add('pulled');
    document.body.classList.add('pulling');
    roll();
  });
  handle.addEventListener('pointerup', () => {
    if (pulled && from) moveTo(from.view, from.pos, goal);
    end();
  });
  handle.addEventListener('pointercancel', end);
  addEventListener(
    'keydown',
    e => {
      if (!from || !pulled || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      end();
    },
    true,
  );
  /* the click after a pull is not a press */
  handle.addEventListener(
    'click',
    e => {
      if (!pulled) return;
      pulled = false;
      e.stopImmediatePropagation();
    },
    true,
  );
};
