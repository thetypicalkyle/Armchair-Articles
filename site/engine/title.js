/* the big title shrinks into the logo, or grows out of it (home). Under it, on the way to search, a white strip shrinks into the header. Between the home page and an article there is no strip (strip = false): it would cut the covers that fly past the title.
   All three are the same shape (header.css). poseWord and thicken give it the place, the size and the thickness for the part of the way p, so the first frame is the title, the last one is the logo, and between them everything changes evenly */
import { bodyClass, byId, cover, el } from './core.js';
import { bigTitle, logo, logoWords, titleWords } from './route.js';
export { wordSpots, logoBack, titleFlight };

const onPixel = v => Math.round(v * devicePixelRatio) / devicePixelRatio,
  wordSpots = L =>
    L.map(x => {
      const r = x.getBoundingClientRect();
      return { left: onPixel(r.left), top: onPixel(r.top), bottom: r.bottom };
    });
/* when the moving title gives its place back to the logo, the logo is simply there. With its usual soft transition it faded in again after every way (bug 108) */
const logoBack = () => {
  logo.style.transition = 'none';
  bodyClass.remove('sliding');
  bodyClass.remove('steady');
  void getComputedStyle(logo).opacity;
  logo.style.transition = '';
};
function titleFlight(A, B, home, strip) {
  const top = byId('mast').offsetHeight,
    look = x => {
      const s = getComputedStyle(x);
      return [parseFloat(s.fontSize), +s.getPropertyValue('--bold')];
    },
    [F, D] = home ? [look(logo), look(bigTitle)] : [look(bigTitle), look(logo)],
    low = R => R.at(-1).bottom,
    box = el('div', 'words'),
    bar = strip && el('div', 'strip'),
    logoLow = home ? low(A) : low(B),
    foot = R => Math.max(top, low(R) + (low(R) > logoLow + 1 ? 20 : 0)),
    L0 = foot(A),
    L1 = foot(B),
    H = Math.max(L0, L1);
  const W = logoWords.map(x => {
    const w = el('span', 'word', x.innerHTML);
    w.style.fontSize = F[0] + 'px';
    box.append(w);
    return w;
  });
  if (strip) {
    bar.style.height = H + 'px';
    byId('hood').append(bar);
  }
  document.body.append(box);
  /* the title of the home page is measured again when the page changes while the title flies, without the way its page has gone. On a phone the keyboard goes and the bars come back. With a place measured only at the start the flight ended where the title no longer was, and it jumped (bugs 74 and 84). Measured in every frame it was the largest part of the work of the motion (bug 106) */
  const O = home ? B : A,
    shifted = () => {
      const m = getComputedStyle(cover).transform;
      return m === 'none' ? 0 : new DOMMatrix(m).f;
    },
    live = () => {
      const y = shifted();
      titleWords.forEach((x, i) => {
        const r = x.getBoundingClientRect();
        if (r.width) O[i] = { left: onPixel(r.left), top: onPixel(r.top - y) };
      });
    };
  let stale = true;
  const eye = new ResizeObserver(() => (stale = true)),
    changed = () => (stale = true);
  for (const x of [cover, ...cover.children]) eye.observe(x);
  for (const k of ['resize', 'scroll']) addEventListener(k, changed, { passive: true });
  const deaf = () => {
    eye.disconnect();
    for (const k of ['resize', 'scroll']) removeEventListener(k, changed);
  };
  /* true = the title stands elsewhere now, so its way has to be told again */
  const moved = () => {
      const was = stale;
      if (stale) live();
      stale = false;
      return was;
    },
    sizeAt = p => F[0] + (D[0] - F[0]) * p,
    poseWord = (i, p) => {
      const mix = k => (A[i][k] + (B[i][k] - A[i][k]) * p).toFixed(3);
      return { transform: `translate(${mix('left')}px,${mix('top')}px) scale(${(sizeAt(p) / F[0]).toFixed(5)})` };
    };
  /* the thickness goes evenly on the screen, not in the units of the shape. It changes in 24 steps, each less than a thirtieth of a pixel: the letters have to be painted anew for every one, and painting them in each frame took a phone half of its frames (bug 153) */
  let step = -1;
  const thicken = p => {
    const k = Math.round(p * 24);
    if (k === step) return;
    step = k;
    const q = k / 24,
      bold = (F[1] * F[0] * (1 - q) + D[1] * D[0] * q) / sizeAt(q);
    for (const w of W) w.style.setProperty('--bold', bold.toFixed(2));
  };
  const draw = p => {
    moved();
    thicken(p);
    W.forEach((w, i) => Object.assign(w.style, poseWord(i, p)));
  };
  draw(0);
  return {
    strip: bar,
    extra: [box, bar, { remove: deaf }].filter(Boolean),
    draw,
    words: W,
    poseWord,
    thicken,
    moved,
    lid: p => L0 + (L1 - L0) * p - H,
  };
}
