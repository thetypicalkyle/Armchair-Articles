'use strict';
/* the big title shrinks into the logo, or grows out of it (home). A strip behind it shrinks into the header. On the home page covers also stand behind the letters, so there the strip is clear, and it gets its color on the way.
   All three are the same shape (header.css). draw gives it the size and the thickness for the part of the way p, so the first frame is the title, the last one is the logo, and between them everything changes evenly */
const onPixel = v => Math.round(v * devicePixelRatio) / devicePixelRatio,
  spots = L =>
    L.map(x => {
      const r = x.getBoundingClientRect();
      return { left: onPixel(r.left), top: onPixel(r.top), bottom: r.bottom };
    });
/* when the moving title gives its place back to the logo, the logo is simply there. With its usual soft transition it faded in again after every way (bug 108) */
const logoBack = () => {
  logo.style.transition = 'none';
  page.remove('sliding');
  page.remove('steady');
  void getComputedStyle(logo).opacity;
  logo.style.transition = '';
};
function titleFlight(A, B, home, t) {
  const top = by('mast').offsetHeight,
    look = x => {
      const s = getComputedStyle(x);
      return [parseFloat(s.fontSize), +s.getPropertyValue('--bold')];
    },
    [F, D] = home ? [look(logo), look(big)] : [look(big), look(logo)],
    low = R => R.at(-1).bottom,
    bar = el('div', 'strip'),
    box = el('div', 'words'),
    logoLow = home ? low(A) : low(B),
    foot = R => Math.max(top, low(R) + (low(R) > logoLow + 1 ? 20 : 0)),
    L0 = foot(A),
    L1 = foot(B),
    H = Math.max(L0, L1),
    at = v => ({ transform: `translateY(${v - H}px)` });
  bar.style.height = H + 'px';
  const W = WL.map(x => {
    const w = el('span', 'word', x.innerHTML);
    w.style.fontSize = F[0] + 'px';
    box.append(w);
    return w;
  });
  document.body.append(bar, box);
  /* the title of the home page is measured again when the page changes while the title flies, without the way its page has gone. On a phone the keyboard goes and the bars come back. With a place measured only at the start the flight ended where the title no longer was, and it jumped (bugs 74 and 84). Measured in every frame it was the largest part of the work of the motion (bug 106) */
  const O = home ? B : A,
    shifted = () => {
      const m = getComputedStyle(cover).transform;
      return m === 'none' ? 0 : new DOMMatrix(m).f;
    },
    live = () => {
      const y = shifted();
      WB.forEach((x, i) => {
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
  const draw = p => {
    if (stale) live();
    stale = false;
    const f = F[0] + (D[0] - F[0]) * p,
      /* the thickness goes evenly on the screen, not in the units of the shape */
      bold = (F[1] * F[0] * (1 - p) + D[1] * D[0] * p) / f;
    W.forEach((w, i) => {
      const mix = k => A[i][k] + (B[i][k] - A[i][k]) * p;
      w.style.setProperty('--bold', bold.toFixed(2));
      w.style.transform = `translate(${mix('left').toFixed(3)}px,${mix('top').toFixed(3)}px) scale(${(f / F[0]).toFixed(5)})`;
    });
  };
  draw(0);
  return {
    run: t
      ? [
          bar.animate([at(L0), at(L1)], t),
          /* clear while the covers pass, and full before the title of the article does */
          bar.animate(
            { opacity: home ? [1, 1, 0, 0] : [0, 0, 1, 1], offset: home ? [0, 0.25, 0.55, 1] : [0, 0.45, 0.75, 1] },
            t,
          ),
        ]
      : [],
    extra: [bar, box, { remove: deaf }],
    draw,
    lid: p => L0 + (L1 - L0) * p - H,
  };
}
