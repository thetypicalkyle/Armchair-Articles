'use strict';
/* shelf on the home page */
const ARTICLES = [
  {
    h: 'Have Americans Been to the Moon?',
    k: 'have americans humans people usa been to the moon? apollo nasa kubrick были ли люди на луне? аполлон наса кубрик',
    img: 'visor',
    css: '--at:60%',
    date: ['2026-12-27', '27 December 2026'],
    more: chapters.length + ' chapters',
    lang: '(RU)',
    to: chapters[0].id,
  },
];
const MORE = TESTS.map(([h, img, at, day, says, more, mark]) => ({
  ...ARTICLES[0],
  h,
  img,
  css: '--at:' + at,
  date: [day, says],
  more,
  lang: '(EN)',
  mark,
}));
const shelf = by('shelf'),
  rowEl = by('row'),
  about = by('about'),
  PICS = [...ARTICLES, ...MORE].map((d, i) => {
    const a = el('a', 'flap', '<img alt="" draggable="false">');
    photo(a.firstChild, d.img, '700px');
    a.href = '#' + d.to;
    a.style.cssText = d.css;
    a.setAttribute('aria-label', d.h);
    a.draggable = false;
    rowEl.append(a);
    /* clicking a side picture moves it to the center, clicking the center one opens the article */
    a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (flow.slid || i !== mid() || (e.detail && under >= 0 && under !== i)) e.preventDefault();
    });
    a.addEventListener('focus', () => {
      if (a.matches(':focus-visible') && i !== mid()) turnTo(slotOf(i));
    });
    return { d, a, i, x: 0, h: 0, vh: 0, rx: 0, vrx: 0, ry: 0, vry: 0, s: 0, vs: 0, touched: false, tx: 0, ty: 0 };
  });
/* at = the picture in the center now (a fraction while scrolling), to = where it scrolls, mx and my = mouse from the left edge and from the bottom of the pictures. Each picture has its own h (how far it is raised), rx and ry (tilt) */
const flow = {
  at: 0,
  seen: 0,
  rush: 0,
  vat: 0,
  to: 0,
  mx: 0,
  my: 0,
  on: false,
  still: null,
  drag: null,
  slid: false,
  free: 0,
  finger: false,
  kept: -1,
  slow: false,
  sum: 0,
  last: 0,
};
flow.at = flow.to = Math.max(
  0,
  PICS.findIndex(p => p.d === ARTICLES[0]),
);
/* with many articles the row is a loop with no edge: at and to grow without limit, wrap returns the picture number, slotOf the picture's place nearest to the center */
const endNo = PICS.length - 1,
  ring = PICS.length > 8,
  wrap = v => ((v % PICS.length) + PICS.length) % PICS.length,
  inside = (v, more = 0) => (ring ? v : Math.max(-more, Math.min(endNo + more, v))),
  mid = () => wrap(inside(Math.round(flow.to))),
  slotOf = i => (ring ? flow.to + wrap(i - flow.to + PICS.length / 2) - PICS.length / 2 : i);
let under = -1,
  said = -1,
  ticking = 0,
  then = 0,
  PW = 0,
  PH = 0,
  STEP = 1;
function turnTo(i) {
  flow.to = inside(i);
  flow.still = [flow.mx, flow.my];
  flow.on = false;
  stir();
}
/* the caption below stays in the center: the title of the picture under the mouse, or of the center one without a mouse */
function say() {
  const i = under >= 0 ? under : flow.drag?.moved ? wrap(Math.round(flow.at)) : mid();
  PICS.forEach(p => p.a.classList.toggle('hot', p.i === under || p.i === flow.kept));
  if (i === said) return;
  const d = PICS[i].d,
    first = said < 0,
    /* the caption is as wide as its text and stands in the middle */
    middle = () =>
      (about.style.transform = `translateX(${Math.round(shelf.clientWidth / 2 - about.offsetWidth / 2)}px)`),
    line = `<time datetime="${d.date[0]}">${d.date[1]}</time><span>${d.more}</span><span>${d.lang}</span>`;
  said = i;
  const long = () => about.classList.toggle('long', d.h.length > 38);
  if (first) {
    long();
    about.firstChild.textContent = d.h;
    about.lastChild.innerHTML = line;
    return;
  }
  /* both lines get their text first: the place of the letters depends on both */
  retypeAll(
    [
      [
        about.firstChild,
        () => {
          about.firstChild.textContent = d.h;
          long();
        },
      ],
      [about.lastChild, () => (about.lastChild.innerHTML = line)],
    ],
    middle,
  );
}
function stir() {
  if (!ticking) {
    then = 0;
    ticking = requestAnimationFrame(tick);
  }
}
/* how firmly the picture follows a finger: it is there in about 0.14 seconds */
const FIRM = 900;
function tick(now) {
  const dt = then ? Math.min(0.05, (now - then) / 1000) : 0.016;
  then = now;
  let rest = 0;
  const steps = Math.ceil(dt / 0.003),
    q = dt / steps;
  /* soft < 1: the spring goes a little past its place and comes back, this is how a thing let go feels alive */
  const spring = (o, k, to, K, fine = 0.0006, soft = 1) => {
    const v = 'v' + k;
    if (calm.matches) {
      o[k] = to;
      o[v] = 0;
      return;
    }
    if (o[k] === to && !o[v]) return;
    const damp = 2 * soft * Math.sqrt(K);
    for (let i = 0; i < steps; i++) {
      o[v] += ((to - o[k]) * K - o[v] * damp) * q;
      o[k] += o[v] * q;
    }
    if (Math.abs(to - o[k]) < fine && Math.abs(o[v]) < fine * 8) {
      o[k] = to;
      o[v] = 0;
    } else rest++;
  };
  if (!flow.drag?.moved) spring(flow, 'at', flow.to, flow.slow ? 24 : 190);
  /* how fast the wheel turns, 0 to 1: the far covers get softer with it, and sharp again a moment after it stops */
  const rush = calm.matches ? 0 : Math.min(1, Math.abs(flow.at - flow.seen) / dt / 5);
  flow.seen = flow.at;
  flow.rush += (rush - flow.rush) * Math.min(1, dt * 11);
  if (flow.rush > 0.01) rest++;
  else flow.rush = 0;
  if (flow.slow && Math.abs(flow.at - flow.to) < 0.05) flow.slow = false;
  for (const p of PICS) {
    const on = +(p.i === under && !calm.matches),
      /* a finger: outline, growth and tilt are one movement with one spring. Before, the outline came first and the tilt a moment later, and that felt like two animations (user's decision, 31.12.2026). When the article opens, the picture springs back while it is already leaving */
      down = +p.a.matches('.pressed,.held');
    if (flow.finger && down) p.touched = true;
    const K = p.touched ? (down ? FIRM : 230) : 420,
      soft = p.touched && !down ? 0.5 : 1;
    spring(p, 'h', flow.kept === p.i ? 0.34 : flow.finger ? 0 : on, flow.kept === p.i ? FIRM : 520);
    spring(p, 's', down, down ? FIRM : K, 0.0006, soft);
    const lean = flow.finger ? on * down : on;
    spring(p, 'rx', lean * p.tx, K, 0.01, soft);
    spring(p, 'ry', lean * p.ty, K, 0.01, soft);
    if (!down && !p.s && !p.rx && !p.ry) p.touched = false;
  }
  const was = under;
  place();
  if (was !== under) rest++;
  ticking = rest ? requestAnimationFrame(tick) : 0;
}
/* every cover gets its place on the wheel (wheel.js). The one under the mouse grows in place, mostly upward to keep off the caption, and turns after the mouse. On an arc the covers are drawn by band, and the page shows only the one in front and the one under the mouse: they lie exactly over the drawn ones */
function place() {
  if (!shelf.clientWidth || !PW || !wheel) return;
  const { at, mx, my } = flow,
    c = shelf.clientWidth / 2,
    n = PICS.length,
    arc = wheel.arc && band.draw,
    W = PW * wheel.size,
    H = PH * wheel.size,
    E = wheel.eye,
    front = wrap(Math.round(at)),
    still = Math.abs(at - Math.round(at)) < 0.002 && Math.abs(flow.vat) < 0.03,
    off = new Float32Array(16);
  let hit = -1,
    close = 99;
  for (const p of PICS) {
    const d = wrap(p.i - at + n / 2) - n / 2,
      far = Math.abs(d),
      q = wheel.at(d),
      deep = E / Math.max(0.01, E - q.z),
      cos = Math.cos(q.a * RAD) / 2,
      sin = Math.sin(q.a * RAD) / 2,
      l = ((q.x - cos) * E) / Math.max(0.05, E - q.z - sin),
      r = ((q.x + cos) * E) / Math.max(0.05, E - q.z + sin),
      seen = far <= wheel.most && q.o > 0 && l * W < c && r * W > -c && E - q.z > 0.3,
      S = p.a.style;
    if (p.seen !== seen) S.visibility = (p.seen = seen) ? '' : 'hidden';
    if (!seen) continue;
    const mid1 = ((l + r) / 2) * W,
      half1 = Math.abs(r - l) * W * 0.5,
      u = (mx - c - mid1) / Math.max(1, half1),
      v = (my + PH / 2) / ((H * deep) / 2);
    if (Math.abs(u) <= 1 + 6 / Math.max(6, half1) && Math.abs(v) <= 1.05 && far < close) {
      hit = p.i;
      close = far;
      const cap = q => Math.max(-1, Math.min(1, q)),
        soft = p.i === front ? 0.58 : 0.8,
        /* a finger is seldom at the very edge, so its tilt grows faster from the middle */
        far1 = q => (flow.finger ? 1.6 * Math.sign(cap(q)) * Math.sqrt(Math.abs(cap(q))) : cap(q)),
        flat = p.i === front ? 1 : wheel.arc ? 0.5 : 0;
      p.tx = -15 * soft * far1(v) * flat;
      p.ty = 20 * soft * far1(u) * flat;
    }
    const k = 1 + (p.i === front ? 0.07 : 0.1) * p.h,
      /* a side cover under the mouse shows more of its face */
      a = q.a * (1 - (wheel.arc ? 0.65 : 0.22) * p.h * Math.min(1, far)),
      lift = `translate3d(${(q.x * W).toFixed(2)}px,${(-H * (k - 1) * 0.36).toFixed(2)}px,${(q.z * W).toFixed(2)}px)`,
      lean = `perspective(${Math.round(W * 1.9)}px) rotateX(${p.rx.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg) scale(${(1 - 0.05 * p.s).toFixed(4)})`;
    S.transform = `translate3d(${(c - PW / 2).toFixed(2)}px,0,0) perspective(${(E * W).toFixed(1)}px) ${lift} rotateY(${a.toFixed(3)}deg) scale(${(wheel.size * k).toFixed(4)}) ${lean}`;
    /* the mark goes with its cover: the farther from the front, the smaller, and halfway the next cover brings its own */
    if (p.i === front) {
      tag.way = `translate3d(${(c - W / 2).toFixed(2)}px,0,0) perspective(${(E * W).toFixed(1)}px) ${lift} rotateY(${a.toFixed(3)}deg) scale(${k.toFixed(4)}) ${lean}`;
      tag.near = near01((0.42 - far) / 0.34);
    }
    const full = (wheel.size * (p.i === front ? 1.07 : 1.1)).toFixed(3),
      z = 100 - Math.round(far * 10) + (arc && p.i !== front && p.h > 0.01 ? 40 : 0);
    if (p.full !== full) S.setProperty('--k', (p.full = full));
    if (p.z !== z) S.zIndex = p.z = z;
    /* on an arc the page's own picture is seen at rest in front and while it is touched */
    const shown = arc ? (still && p.i === front ? 1 : near01(p.h * 5)) : q.o,
      dim = arc ? 1 : q.dim + (1 - q.dim) * p.h;
    if (arc) off[p.i] = near01(p.h * 6 - 1.5);
    if (p.shown !== shown) S.opacity = p.shown = shown;
    if (p.dim !== dim) p.a.firstChild.style.opacity = p.dim = dim;
    const b = arc && p.i === front ? near01(1 - 2.5 * p.h) : 0;
    if (p.b !== b || p.kind !== wheel) {
      const [t, cut] = b ? bowed(wheel, b) : ['', ''];
      p.a.firstChild.style.transform = t;
      p.a.firstChild.style.clipPath = cut;
      p.b = b;
      p.kind = wheel;
    }
  }
  if (arc) band.draw(wheel, W, at, off, flow.rush);
  under = flow.on && !flow.drag?.moved ? hit : -1;
  shelf.style.cursor = under >= 0 ? 'pointer' : '';
  say();
  about.style.transform = `translateX(${Math.round(c - about.offsetWidth / 2)}px)`;
  /* on a longer way the covers that only pass by show no mark */
  const f = PICS[front];
  tellMark(flow.drag?.moved || front === mid() ? f.d : null, under === f.i && !flow.finger);
  tag.el.style.transform = tag.way;
  /* it lies a little over the cover, so a tilt moves it more */
  tag.el.firstChild.style.transform = `translate(${(f.ry * 0.45).toFixed(2)}px,${(-f.rx * 0.45).toFixed(2)}px) scale(${tag.near.toFixed(3)})`;
}
/* the caption is a part of the layout: without its text the title stands lower. After a direct opening of an article the page was measured before that, and at the end of the way home the title jumped up (bug 74) */
const fit = () => {
  say();
  const r = rowEl.offsetHeight;
  if (!shelf.clientWidth || !r) return;
  PH = r;
  PW = Math.round(r * 0.4) * 2;
  const wide = shelf.clientWidth,
    c = band.el;
  wheel = WHEELS[shape](wide / 2 / PW, wide < innerHeight);
  STEP = PW * wheel.size * wheel.step;
  rowEl.dataset.wheel = shape;
  choice.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.w === shape));
  rowEl.style.setProperty('--W', PW + 'px');
  rowEl.style.setProperty('--w', PW * wheel.size + 'px');
  rowEl.style.setProperty('--h', PH * wheel.size + 'px');
  if (c) {
    if (!c.parentNode) rowEl.prepend(c);
    band.dpr = Math.min(devicePixelRatio, touchy.matches ? 3 : 2);
    const h = Math.round(PH * 1.7);
    c.style.cssText = `width:${wide}px;height:${h}px;top:${Math.round((PH - h) / 2)}px`;
    c.width = Math.round(wide * band.dpr);
    c.height = Math.round(h * band.dpr);
  }
  place();
};
new ResizeObserver(fit).observe(shelf);
/* the caption width changes when the font arrives: without this it ends up off center */
new ResizeObserver(place).observe(about);
const nose = e => {
  const r = rowEl.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.bottom];
};
addEventListener('pointermove', e => {
  const D = flow.drag;
  if (D && D.id === e.pointerId) {
    const dx = e.clientX - D.x;
    if (!D.moved && Math.abs(dx) > 6) {
      D.moved = true;
      D.x = e.clientX;
      return;
    }
    if (D.moved) {
      const at = inside(D.at - dx / STEP, 0.35),
        dt = Math.max(1, e.timeStamp - D.t);
      D.v = D.v * 0.6 + ((at - flow.at) / dt) * 1000 * 0.4;
      D.t = e.timeStamp;
      flow.at = at;
      flow.vat = 0;
      stir();
    }
    return;
  }
  if (cur || move || e.pointerType !== 'mouse') return;
  const [x, y] = nose(e),
    s = flow.still;
  if (s && Math.hypot(x - s[0], y - s[1]) < 5) return;
  flow.still = null;
  flow.on = !page.contains('seeking');
  flow.mx = x;
  flow.my = y;
  if (under >= 0 || (y > -PH * 1.1 && y < 12)) stir();
});
root.addEventListener('pointerleave', e => {
  /* a finger also leaves when it is lifted, and that is not the end of the press */
  if (e.pointerType !== 'mouse') return;
  flow.on = false;
  stir();
});
/* a finger: the picture under it gets its outline, grows a little, sinks and tilts toward the finger (press.js). kept = the outline and the larger size stay until the article covers the page. If no article comes, they leave with the finger */
const touchFlap = (at, opens = false) => {
  if (at) {
    flow.finger = flow.on = true;
    [flow.mx, flow.my] = nose({ clientX: at[0], clientY: at[1] });
    place();
    flow.kept = under;
  } else if (flow.finger) {
    flow.finger = flow.on = false;
    if (!opens) flow.kept = -1;
  } else return;
  stir();
};
/* the article covers the page: the next time the pictures stand as if nobody had touched them */
const calmed = () => {
  flow.kept = under = -1;
  for (const p of PICS) p.h = p.vh = p.rx = p.vrx = p.ry = p.vry = p.s = p.vs = 0;
  say();
};
/* scrolling by hand: a finger, a held mouse button or two fingers sideways on a trackpad */
shelf.addEventListener('pointerdown', e => {
  if (e.button || PICS.length < 2) return;
  flow.slid = false;
  flow.drag = { id: e.pointerId, x: e.clientX, at: flow.at, t: e.timeStamp, v: 0, moved: false };
});
const drop = e => {
  const D = flow.drag;
  if (!D || D.id !== e.pointerId) return;
  flow.drag = null;
  if (!D.moved) return;
  flow.slid = true;
  setTimeout(() => (flow.slid = false), 60);
  const go = flow.at + (e.timeStamp - D.t < 80 ? Math.max(-4, Math.min(4, D.v * 0.16)) : 0),
    way = flow.at - D.at;
  flow.vat = 0;
  turnTo(
    Math.abs(way) > 0.12 && Math.round(go) === Math.round(D.at) ? Math.round(D.at) + Math.sign(way) : Math.round(go),
  );
};
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, drop);
shelf.addEventListener('dragstart', e => e.preventDefault());
cover.addEventListener(
  'wheel',
  e => {
    if (PICS.length < 2 || e.ctrlKey) return;
    e.preventDefault();
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) {
      /* the wheel of a mouse: one notch is one article */
      if (e.timeStamp - flow.last > 200) flow.sum = 0;
      flow.last = e.timeStamp;
      flow.sum += e.deltaY * (e.deltaMode ? 33 : 1);
      if (Math.abs(flow.sum) < 60) return;
      turnTo(Math.round(flow.to) + Math.sign(flow.sum));
      flow.sum = 0;
      return;
    }
    flow.to = inside(flow.to + (e.deltaX * (e.deltaMode ? 30 : 1)) / STEP);
    flow.on = false;
    flow.still = [flow.mx, flow.my];
    clearTimeout(flow.free);
    flow.free = setTimeout(() => turnTo(Math.round(flow.to)), 120);
    stir();
  },
  { passive: false },
);
about.addEventListener('click', () => visit(PICS[mid()].d.to));
/* the mouse clicks the raised picture, even if its corner has tilted away and nothing is under the pointer */
shelf.addEventListener('click', e => {
  if (flow.slid || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const own = PICS.findIndex(p => p.a === e.target.closest('.flap')),
    i = e.detail && under >= 0 ? under : own;
  if (i < 0) return;
  if (i !== mid()) turnTo(slotOf(i));
  else if (own !== i) {
    e.preventDefault();
    visit(PICS[i].d.to);
  }
});
