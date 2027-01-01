'use strict';
/* comparison slider, experiments, bars, tables */
function compare(b) {
  const f = el('figure'),
    c = el('div', 'cmp'),
    bar = el('div', 'bar'),
    a = el('img'),
    z = el('img');
  for (const [i, f] of [
    [a, b.cmp[1]],
    [z, b.cmp[0]],
  ]) {
    photo(i, f);
    i.loading = 'lazy';
    i.decoding = 'async';
    ahead.observe(i);
  }
  a.alt = b.lab[1];
  z.alt = b.lab[0];
  const [W, H = 1] = String(b.ar).split('/');
  c.style.aspectRatio = Math.max(TALL, W / H);
  c.append(a, z, bar, el('div', 'lab l', b.lab[0]), el('div', 'lab r', b.lab[1]));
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
  f.append(c);
  f.insertAdjacentHTML('beforeend', cap(b));
  return f;
}
function duo(L) {
  const f = el('figure', 'duo'),
    w = el('div', 'reel'),
    c = el('div', 'says'),
    n = el('div', 'lab l');
  let k = 0;
  const pics = L.map(img),
    says = L.map(x => el('div', '', cap(x)));
  const show = async (i, now) => {
    const to = (k = (i + L.length) % L.length);
    if (!now) {
      await Promise.race([pics[to].decode().catch(() => {}), new Promise(f => setTimeout(f, 600))]);
      if (to !== k) return;
    }
    pics.forEach((p, j) => p.classList.toggle('on', j === k));
    says.forEach((p, j) => p.classList.toggle('on', j === k));
    n.textContent = `${k + 1} of ${L.length}`;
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
    x.onclick = () => show(k + d);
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
  const R = L.map(x => {
      const [a, z] = DIM[x.img.replace(/-/g, '_')];
      return a / z;
    }),
    ar = Math.max(TALL, Math.min(...R));
  w.style.aspectRatio = ar;
  pics.forEach((p, i) => {
    if (R[i] <= ar) p.style.objectFit = 'cover';
  });
  w.append(...pics, n, arrow(-1, 'Previous photo'), arrow(1, 'Next photo'));
  c.append(...says);
  f.append(w, c);
  show(0, true);
  return f;
}
function trial(b) {
  const f = el('figure'),
    w = el('div', 'sim'),
    cv = el('canvas'),
    ctl = el('div', 'ctl');
  w.lang = 'en';
  w.append(cv, ctl);
  const sim = SIM[b.sim](ctl);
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
  f.append(w);
  f.insertAdjacentHTML('beforeend', cap(b));
  return f;
}
const bars = b => {
  const m = Math.max(...b.rows.map(r => r[1]));
  return el(
    'div',
    'bars',
    `<h3>${b.bars}</h3>` +
      b.rows.map(r => `<div>${r[0]}<i style="--w:${(r[1] / m) * 100}%">${r[2]}</i></div>`).join('') +
      (b.s ? `<p>${link(S[b.s]?.[0] || '', b.s)}</p>` : ''),
  );
};
const table = b =>
  el(
    'div',
    'tab',
    '<table><thead><tr>' +
      b.table[0].map(x => `<th>${x}</th>`).join('') +
      '</tr></thead><tbody>' +
      b.table
        .slice(1)
        .map(r => '<tr>' + r.map(x => `<td>${md(x)}</td>`).join('') + '</tr>')
        .join('') +
      '</tbody></table>',
  );
