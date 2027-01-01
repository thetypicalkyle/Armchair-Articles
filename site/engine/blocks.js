/* every kind of block an article can have. b = the block as it is written in the article, data = its article. A new kind gets one line in BLOCKS and one in content.js, so that search knows what it says */
import { SIM } from './simulations.js';
import { kindOf } from './content.js';
import { el, setPhoto, whenDecoded } from './core.js';
import { caption, captionOf, escapeHtml, figure, markup, sourceLink, typography } from './text.js';
import { loadAhead, photoElement, TALL } from './photos.js';
import { videoFile, vimeoPlayer, youtubePlayer } from './video.js';
import { articleCard, card, list, pdf, quote, sound } from './inserts.js';
export { buildBlock };

/* comparison slider */
function comparison(b, data) {
  const c = el('div', 'cmp'),
    bar = el('div', 'bar'),
    a = el('img'),
    z = el('img');
  for (const [i, f] of [
    [a, b.photos[1]],
    [z, b.photos[0]],
  ]) {
    setPhoto(i, f, data.photos[f][0]);
    i.loading = 'lazy';
    i.decoding = 'async';
    loadAhead.observe(i);
  }
  a.alt = b.labels[1];
  z.alt = b.labels[0];
  c.style.aspectRatio = Math.max(TALL, b.ratio);
  c.append(a, z, bar, el('div', 'lab l', escapeHtml(b.labels[0])), el('div', 'lab r', escapeHtml(b.labels[1])));
  let q = 0.5;
  const move = x => {
      q = Math.max(0, Math.min(1, x));
      bar.style.left = q * 100 + '%';
      z.style.clipPath = `inset(0 ${(1 - q) * 100}% 0 0)`;
    },
    ev = e => {
      const r = c.getBoundingClientRect();
      move((e.clientX - r.left) / r.width);
    };
  c.onpointerdown = e => {
    c.setPointerCapture(e.pointerId);
    ev(e);
    c.onpointermove = ev;
  };
  c.onpointerup = c.onpointercancel = () => (c.onpointermove = null);
  c.tabIndex = 0;
  c.onkeydown = e => {
    const d = { ArrowLeft: -0.04, ArrowRight: 0.04 }[e.key];
    if (d) {
      e.preventDefault();
      move(q + d);
    }
  };
  move(0.5);
  return figure(c, b, data);
}
/* several photos in one place, one at a time */
function photoReel(b, data) {
  const L = b.photos,
    f = el('figure', 'duo'),
    w = el('div', 'reel'),
    c = el('div', 'says'),
    n = el('div', 'lab l');
  let k = 0;
  const pics = L.map(x => photoElement(x, data)),
    says = L.map(x => {
      const d = el('div');
      if (x.caption) d.append(caption(x, data));
      return d;
    });
  const put = () => {
    pics.forEach((p, j) => p.classList.toggle('on', j === k));
    says.forEach((p, j) => p.classList.toggle('on', j === k));
    n.textContent = `${k + 1} of ${L.length}`;
  };
  /* the photo that is seen stays until the next one can be drawn. The arrow stays pressed as long as it waits */
  const show = async (i, by) => {
    const to = (k = (i + L.length) % L.length);
    by?.classList.add('held');
    await whenDecoded([pics[to]], 8000);
    by?.classList.remove('held');
    if (to === k) put();
  };
  const arrow = (d, t) => {
    const x = el(
      'button',
      'turn ' + (d < 0 ? 'l' : 'r'),
      d < 0
        ? '<svg class="i" viewBox="0 0 32 32" aria-hidden="true"><path d="m14 26l1.41-1.41L7.83 17H28v-2H7.83l7.58-7.59L14 6L4 16z"/></svg>'
        : '<svg class="i" viewBox="0 0 32 32" aria-hidden="true"><path d="m18 6l-1.43 1.393L24.15 15H4v2h20.15l-7.58 7.573L18 26l10-10z"/></svg>',
    );
    x.type = 'button';
    x.title = t;
    x.setAttribute('aria-label', t);
    x.onclick = () => show(k + d, x);
    return x;
  };
  let x0 = null;
  w.addEventListener('touchstart', e => (x0 = e.touches[0].clientX), { passive: true });
  w.addEventListener(
    'touchend',
    e => {
      if (x0 == null) return;
      const d = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(d) > 40) show(k + (d < 0 ? 1 : -1));
    },
    { passive: true },
  );
  f.addEventListener('keydown', e => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) {
      e.preventDefault();
      show(k + d);
    }
  });
  /* the first photo gives the form, the others are cut to it, so there are never strips around one. Pressed, each of them opens whole */
  const [wide, high] = data.photos[L[0].photo];
  w.style.aspectRatio = Math.max(TALL, wide / high);
  w.append(...pics, n, arrow(-1, 'Previous photo'), arrow(1, 'Next photo'));
  c.append(...says);
  f.append(w, c);
  put();
  return f;
}
function experiment(b, data) {
  const w = el('div', 'sim'),
    cv = el('canvas'),
    ctl = el('div', 'ctl');
  w.lang = 'en';
  w.append(cv, ctl);
  const sim = SIM[b.experiment](ctl);
  let raf = 0,
    t0 = 0,
    seen = false;
  const loop = t => {
    raf = 0;
    const r = cv.getBoundingClientRect(),
      d = Math.min(2, devicePixelRatio || 1),
      X = Math.round(r.width * d),
      Y = Math.round(r.height * d);
    if (X && Y) {
      if (cv.width !== X || cv.height !== Y) {
        cv.width = X;
        cv.height = Y;
      }
      const g = cv.getContext('2d');
      g.clearRect(0, 0, X, Y);
      raf = sim.draw(g, X, Y, (t - t0) / 1000) ? requestAnimationFrame(loop) : 0;
    }
  };
  /* one frame, and the next ones as long as the experiment asks for them */
  const wake = () => {
    if (!raf && seen) raf = requestAnimationFrame(loop);
  };
  for (const k of ['input', 'click']) ctl.addEventListener(k, wake);
  new ResizeObserver(wake).observe(cv);
  document.fonts?.addEventListener?.('loadingdone', wake);
  new IntersectionObserver(
    ([e]) => {
      cancelAnimationFrame(raf);
      raf = 0;
      seen = e.isIntersecting;
      if (seen) {
        t0 = performance.now();
        sim.start?.();
        wake();
      }
    },
    { threshold: 0.15 },
  ).observe(w);
  return figure(w, b, data);
}
const bars = (b, data) => {
  const m = Math.max(...b.rows.map(r => r[1]));
  return el(
    'div',
    'bars',
    `<h3>${escapeHtml(b.title)}</h3>` +
      b.rows
        .map(r => `<div>${escapeHtml(r[0])}<i style="--w:${(r[1] / m) * 100}%">${escapeHtml(r[2])}</i></div>`)
        .join('') +
      (data.sources[b.source] ? `<p>${sourceLink(escapeHtml(data.sources[b.source].title), b.source, data)}</p>` : ''),
  );
};
const table = (b, data) =>
  el(
    'div',
    'tab',
    '<table><thead><tr>' +
      b.rows[0].map(x => `<th>${escapeHtml(x)}</th>`).join('') +
      '</tr></thead><tbody>' +
      b.rows
        .slice(1)
        .map(r => '<tr>' + r.map(x => `<td>${markup(x, data)}</td>`).join('') + '</tr>')
        .join('') +
      '</tbody></table>',
  );
/* a subheading breaks after a short word only when it has to */
const heading = b => el('h2', '', typography(b.text).replace(/\u00a0(\S+)\u00a0/g, '\u00a0$1 '));
const BLOCKS = {
  text: (b, data) => el('p', '', markup(b, data)),
  heading,
  photo: (b, data) => figure(photoElement(b, data), b, data),
  photos: photoReel,
  video: videoFile,
  youtube: (b, data) => youtubePlayer(b, captionOf(b, data)),
  vimeo: vimeoPlayer,
  compare: comparison,
  experiment: experiment,
  bars,
  table,
  quote,
  list,
  sound,
  card,
  article: articleCard,
  pdf,
};
const buildBlock = (b, data) => BLOCKS[kindOf(b)](b, data);
