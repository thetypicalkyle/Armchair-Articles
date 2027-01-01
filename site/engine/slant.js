'use strict';
/* the fan of articles: the chapter list as a whole page (chapters.js). Covers with their titles lie on an arc from one upper corner to the lower one on the other side. The article in the middle is the main one: the largest, bold and bright. To the ends they get smaller and smaller. Under the mouse a glass makes them larger, as in the Dock. home.js turns the fan with the same number as the wheel, without an end.
   fan = from the upper left to the lower right, the title stands to the left of its cover, as in the chapter list. fan2 = the mirror of it */
const slats = el('div'),
  SIDE = 150,
  /* the glass: y = where it is, g = how strong, R = how many rows it reaches, more = how much it adds in its middle */
  lens2 = { y: 0, vy: 0, to: 0, g: 0, vg: 0, R: 2.4, more: 0.9 },
  lie = { top: 0, high: 0, wide: 0, hot: 0 },
  fanned = () => shape.startsWith('fan');
slats.id = 'slats';
by('cover').append(slats);
/* f = the height in the fan, 0 to 1. The side of the cover that looks outward lies on this arc, and the rows lean less and less */
const arcOf = f => {
    const x = 0.93 - 0.75 * Math.max(0, 1 - f) ** 1.5;
    return (shape === 'fan' ? x : 1 - x) * lie.wide;
  },
  leanOf = f => (shape === 'fan' ? -7 : 7) * (1 - f);
/* which height of the arc the mouse points at: along the leaning row, so the far end of a long title belongs to its own cover. Beside the fan the glass goes away */
function aimFan(x, y) {
  const f = near01((y - lie.top) / lie.high),
    X = arcOf(f),
    from = (shape === 'fan' ? X - x : x - X) / lie.wide;
  flow.on = flow.on && y > lie.top && from > -0.03 && from < 0.5;
  lens2.to = y + (x - X) * Math.tan((-leanOf(f) * Math.PI) / 180);
}
const turnFan = i => {
  flow.to = i;
  stir();
};
/* what is bright is what a click opens, also in the gap next to a short title */
slats.addEventListener('click', e => e.target === slats && flow.on && !flow.slid && PICS[lie.hot].slat.click());
function slatOf(p) {
  const { d } = p,
    m = markOf(d),
    a = el(
      'a',
      'slat',
      `<span class="what"><span class="name"></span><span class="line"></span></span><span class="tile"><img alt="" draggable="false">${m < 0 ? '' : `<b class="m${m}">${MARKS[m]}</b>`}</span>`,
    );
  a.href = '#' + d.to;
  a.draggable = false;
  a.querySelector('.name').textContent = d.h;
  a.querySelector('.line').append(...lineOf1(d).map(t => Object.assign(el('span'), { textContent: t })));
  const img = a.querySelector('img');
  photo(img, d.img, '300px');
  img.style.cssText = d.css;
  a.addEventListener('click', e => flow.slid && e.preventDefault());
  return a;
}
function fitFan() {
  /* written anew every time: a mark or a reading place may have changed */
  slats.replaceChildren(...PICS.map(p => (p.slat = slatOf(p))));
  slats.className = shape;
  const h1 = big.getBoundingClientRect(),
    home = cover.getBoundingClientRect();
  lie.wide = cover.clientWidth;
  lie.top = h1.bottom - home.top + 14;
  lie.high = innerHeight - lie.top - 18;
  STEP = lie.high / 8;
  place();
}
/* the glass comes and goes where the mouse is, and then follows it */
function moveLens(spring) {
  if (!lens2.g && !lens2.vg) {
    lens2.y = lens2.to;
    lens2.vy = 0;
  }
  spring(lens2, 'y', lens2.to, 420, 0.05);
  spring(lens2, 'g', +(flow.on && !flow.drag?.moved), 260);
}
function placeFan() {
  if (!lie.high) return;
  const n = PICS.length,
    { R } = lens2,
    L = PICS.map(p => ({ p, d: wrap(p.i - flow.at + n / 2) - n / 2 })).sort((a, b) => a.d - b.d),
    /* the heights without the glass */
    size = d => Math.max(0, 1 - (d / 5.7) ** 2) ** 0.8 * (1 + 1.15 * Math.exp(-((d * 0.72) ** 2))),
    sum = L.reduce((s, q) => s + (q.s = size(q.d)), 0),
    y = clamp(lens2.y - lie.top, 1, lie.high - 1);
  /* the glass stands over a point of a row. This point stays under the mouse, the rows above share the height above it and the rows below the height below it. So the article a reader points at never slips away */
  let own = 0,
    top = 0;
  while (own < n - 1 && top + (L[own].s / sum) * lie.high < y) top += (L[own++].s / sum) * lie.high;
  const spot = own + (y - top) / ((L[own].s / sum) * lie.high),
    grown = t => ((t = clamp(t, -R, R)), 0.5 * (t + (R / Math.PI) * Math.sin((Math.PI * t) / R))),
    part = (s, a, b) => (b > a ? s * (b - a + lens2.more * lens2.g * (grown(b - spot) - grown(a - spot))) : 0);
  let up = 0,
    low = 0;
  L.forEach((q, i) => {
    up += q.up = part(q.s, i, Math.min(i + 1, spot));
    low += q.low = part(q.s, Math.max(i, spot), i + 1);
  });
  top = 0;
  L.forEach(({ p, d, up: u, low: l }, i) => {
    const h = (u / up) * y + (l / low) * (lie.high - y),
      f = (top + h / 2) / lie.high,
      k = (h * 0.9) / SIDE,
      S = p.slat.style;
    top += h;
    S.visibility = k > 0.03 ? '' : 'hidden';
    S.transform = `translate(${arcOf(f).toFixed(2)}px,${(lie.top + top - h / 2).toFixed(2)}px) rotate(${leanOf(f).toFixed(3)}deg) scale(${Math.max(0.01, k).toFixed(4)})`;
    S.opacity = near01(k * 6 - 0.4);
    S.setProperty('--k', Math.max(0.1, k).toFixed(3));
    p.slat.classList.toggle('cur', Math.abs(d) <= 0.5);
    p.slat.classList.toggle('hot', flow.on && i === own);
  });
  lie.hot = L[own].p.i;
  under = -1;
  slats.style.cursor = flow.drag?.moved ? 'grabbing' : flow.on ? 'pointer' : '';
}
