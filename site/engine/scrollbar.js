/* scrollbar: the normal one takes space and shifts the whole page during transitions. This one lies on top and shows while scrolling and near the right edge */
import { el, root } from './core.js';
import { transition } from './motion.js';

{
  const probe = el('div');
  probe.style.cssText = 'position:absolute;width:99px;height:99px;overflow:scroll;visibility:hidden';
  document.body.append(probe);
  const wide = probe.offsetWidth - probe.clientWidth;
  probe.remove();
  if (wide) {
    root.classList.add('own');
    const bar = el('div');
    bar.id = 'bar';
    document.body.append(bar);
    let off = 0,
      hold = null;
    const dims = () => {
      const all = root.scrollHeight,
        see = innerHeight,
        H = Math.max(44, (see * see) / all);
      return [all - see, see - H - 8, H];
    };
    const fit = () => {
        const [far, way, H] = dims();
        if (bar.high !== H) bar.style.height = (bar.high = H) + 'px';
        bar.style.transform = `translateY(${4 + (far > 0 ? (scrollY / far) * way : 0)}px)`;
        bar.classList.toggle('none', far < 2);
      },
      wake = () => {
        fit();
        bar.classList.add('on');
        clearTimeout(off);
        off = setTimeout(() => hold || bar.classList.remove('on'), 900);
      };
    addEventListener('scroll', () => transition || wake(), { passive: true });
    addEventListener('pointermove', e => {
      if (hold) {
        const [far, way] = dims();
        return scrollTo(0, hold[1] + ((e.clientY - hold[0]) / way) * far);
      }
      if (e.pointerType === 'mouse' && innerWidth - e.clientX < 22) wake();
    });
    bar.addEventListener('pointerdown', e => {
      hold = [e.clientY, scrollY];
      bar.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    for (const k of ['pointerup', 'pointercancel'])
      bar.addEventListener(k, () => {
        hold = null;
        wake();
      });
  }
}
