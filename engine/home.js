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
    const a = el('a', 'flap', '<img alt="" draggable="false"><span class="tale"></span>');
    photo(a.firstChild, d.img, '700px');
    a.lastChild.textContent = d.h;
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
  over: -1,
  /* the glass of the fan (wheel.js) */
  glass: { d: 0, vd: 0, g: 0, vg: 0 },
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
/* the caption below always names the article in front. While a hand turns the wheel fast, or on a longer way, it waits until the wheel comes near its stop, so the title changes once and not at every cover that passes */
function say() {
  PICS.forEach(p => p.a.classList.toggle('hot', p.i === under || p.i === flow.kept));
  const i = flow.drag?.moved ? wrap(Math.round(flow.at)) : mid();
  if (i === said || (said >= 0 && (flow.drag?.moved ? flow.rush > 0.2 : Math.abs(flow.to - flow.at) > 1.3))) return;
  said = i;
  const { d } = PICS[i],
    line = about.children[1];
  if (!line.children.length) line.append(el('span'), el('span'), el('span'));
  retype(about.firstChild, d.h);
  lineOf1(d).forEach((t, k) => retype(line.children[k], t));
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
  if (fanned()) {
    const { glass } = flow,
      on = under >= 0 && under !== wrap(Math.round(flow.at)) && !flow.finger,
      to = on ? wheel.find((flow.mx - shelf.clientWidth / 2) / PW, (flow.my + PH / 2) / PW) : glass.d;
    /* it opens where the mouse is, and then follows it */
    if (!glass.g) glass.d = to;
    spring(glass, 'd', to, 420, 0.002);
    spring(glass, 'g', +on, 300, 0.002);
  }
  const was = under;
  place();
  if (was !== under) rest++;
  ticking = rest ? requestAnimationFrame(tick) : 0;
}
/* every cover gets its place on the wheel (wheel.js): one matrix, for its link on the page and for the painter. The one in front grows under the mouse, mostly upward to keep off the caption, and turns after the mouse. The ones at the sides grow a little and turn a little toward the reader */
const lens = far => {
  const m = new DOMMatrix();
  m.m34 = -1 / far;
  return m;
};
/* where a point of a cover is seen, x and y from its middle */
const spotOf = (M, x, y) => {
    const q = M.transformPoint({ x, y });
    return [q.x / q.w, q.y / q.w];
  },
  /* and the other way: which point of the cover is seen at X, Y */
  onCover = (M, X, Y) => {
    const a = M.m11 - X * M.m14,
      b = M.m21 - X * M.m24,
      c = X * M.m44 - M.m41,
      d = M.m12 - Y * M.m14,
      e = M.m22 - Y * M.m24,
      f = Y * M.m44 - M.m42,
      D = a * e - b * d;
    return [(c * e - b * f) / D, (a * f - c * d) / D];
  };
function place() {
  if (!shelf.clientWidth || !PW || !wheel) return;
  const { at, mx } = flow,
    c = shelf.clientWidth / 2,
    my = flow.my + PH / 2,
    n = PICS.length,
    E = wheel.eye * PW,
    front = wrap(Math.round(at)),
    L = [];
  let hit = -1,
    closest = 1.5;
  for (const p of PICS) {
    p.d1 = wrap(p.i - at + n / 2) - n / 2;
    p.q = wheel.at(p.d1, flow.glass);
  }
  const over = p => p.q.top ?? Math.abs(p.d1),
    near = [...PICS].sort((a, b) => over(a) - over(b));
  /* from the front one to the farthest: what lies nearer covers what is behind it */
  for (const p of near) {
    const { q, d1 } = p,
      far = Math.abs(d1),
      own = p.i === front,
      base = lens(E)
        .translateSelf(q.x * PW, q.y * PW, q.z * PW)
        .rotateSelf(0, 0, q.roll / RAD),
      /* the cover as it stands without an answer to the mouse */
      B = base.rotateAxisAngle(0, 1, 0, q.a / RAD),
      [l, lt] = spotOf(B, -PW / 2, -PH / 2),
      [r, rt] = spotOf(B, PW / 2, -PH / 2),
      /* a bent cover reaches a little farther than a flat one */
      more = Math.abs(q.bend) * PW,
      seen =
        q.o > 0.02 && l < c + more && r > -c - more && r > l && Math.min(lt, rt) < wheel.low && E - q.z * PW > PW * 0.3,
      S = p.a.style;
    if (p.seen !== seen) S.visibility = (p.seen = seen) ? '' : 'hidden';
    p.a.classList.toggle('main', own);
    if (!seen) continue;
    /* where on the cover the mouse is: -1 to 1 from edge to edge */
    const [u, v] = onCover(B, mx - c, my).map((t, k) => t / (k ? PH : PW) / 0.5);
    if (fanned() && !own) {
      /* the glass moves the covers apart, so a gap between two of them belongs to the nearer one. Otherwise the glass would close over the gap and open again. An open glass also holds its cover a little beyond the edge */
      const held = under === p.i,
        miss = flow.over === p.i ? 0 : Math.abs(v) <= (held ? 1.5 : 1.06) ? Math.abs(u) * (held ? 0.75 : 1) : 9;
      if (hit !== front && miss < closest) {
        closest = miss;
        hit = p.i;
      }
    } else if (
      (hit < 0 || fanned()) &&
      (flow.over === p.i || (Math.abs(u) <= 1 + 12 / PW && Math.abs(v) <= 1 + 12 / PH))
    ) {
      hit = p.i;
      const cap = q => Math.max(-1, Math.min(1, q)),
        /* a finger is seldom at the very edge, so its tilt grows faster from the middle */
        far1 = q => (flow.finger ? 1.6 * Math.sign(cap(q)) * Math.sqrt(Math.abs(cap(q))) : cap(q));
      p.tx = own ? -8.7 * far1(v) : 0;
      p.ty = own ? 11.6 * far1(u) : 0;
    }
    const side = Math.min(1, far),
      k = 1 + (0.07 + (wheel.grow - 0.07) * side) * p.h,
      M = base
        .translateSelf(0, -PH * (k - 1) * 0.36, 0)
        .rotateAxisAngleSelf(0, 1, 0, (q.a * (1 - wheel.turn * side * p.h)) / RAD)
        .scaleSelf(k, k)
        .multiplySelf(lens(PW * 1.9))
        .rotateAxisAngleSelf(1, 0, 0, p.rx)
        .rotateAxisAngleSelf(0, 1, 0, p.ry)
        .scaleSelf(1 - 0.05 * p.s, 1 - 0.05 * p.s);
    S.transform = `translate3d(${(c - PW / 2).toFixed(2)}px,0,0) ${M}`;
    const z = 100 - Math.round(over(p) * 10),
      dim = 1 - 0.26 * side * (1 - p.h);
    if (p.z !== z) S.zIndex = p.z = z;
    /* soft toward the ends, more while the wheel turns. Under the mouse the whole cover gets sharp */
    const k0 = E / (E - q.z * PW),
      t = near01((Math.hypot(q.x, q.y) * k0 - wheel.blur[0]) / (wheel.blur[1] - wheel.blur[0]));
    L.push({
      M,
      bend: q.bend,
      i: p.i,
      dim,
      hot: p.h,
      o: q.o,
      soft: PW * t ** 1.5 * (0.011 + 0.021 * flow.rush) * (1 - near01(p.h)) ** 2,
      mark: markOf(p.d),
      read: readOf(p.d),
      side: fanned() ? 0 : 0.27 * Math.max(-1, Math.min(1, d1)),
      lift: 0.06 * (1 - side),
    });
    /* without the chip the page shows the covers itself */
    const o = band.draw ? q.o : q.o * dim;
    if (p.dim !== o) S.opacity = p.dim = o;
    /* in the fan the covers at the sides have their own titles. The front one has its own below, and at the edge of the page there is no room */
    const told = fanned() ? near01((far - 0.55) * 4) * near01((3.5 - far) * 2.5) : 0;
    if (p.told !== told) p.a.lastChild.style.opacity = p.told = told;
    p.a.classList.toggle('low', d1 > 0);
  }
  band.draw?.(PW, L.reverse());
  under = flow.on && !flow.drag?.moved ? hit : -1;
  shelf.style.cursor = under >= 0 ? 'pointer' : '';
  say();
}
/* the caption is a part of the layout: without its text the title stands lower. After a direct opening of an article the page was measured before that, and at the end of the way home the title jumped up (bug 74) */
const fit = () => {
  /* after reading, the same article may say another chapter */
  said = -1;
  say();
  cover.classList.toggle('slanted', fanned());
  root.classList.toggle('leftdeck', fanned());
  const r = rowEl.offsetHeight;
  choice.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.w === shape));
  if (!shelf.clientWidth || !r) return;
  PH = r;
  PW = Math.round(r * 0.4) * 2;
  const wide = shelf.clientWidth,
    c = band.el,
    /* from the middle of the front cover to the upper and the lower edge of the page */
    up = rowEl.getBoundingClientRect().top - cover.getBoundingClientRect().top + PH / 2,
    low = cover.clientHeight - up;
  wheel = { ...WHEELS[shape](wide / 2 / PW, up / PW), low };
  STEP = PW * wheel.step;
  rowEl.style.setProperty('--W', PW + 'px');
  rowEl.classList.toggle('drawn', !!band.draw);
  if (c) {
    if (!c.parentNode) rowEl.prepend(c);
    band.dpr = Math.min(devicePixelRatio, touchy.matches ? 3 : 2);
    const h = Math.max(up, low) * 2;
    band.view = [low - h / 2, h];
    c.style.cssText = `width:${wide}px;height:${up + low}px;top:${PH / 2 - up}px`;
    c.width = Math.round(wide * band.dpr);
    c.height = Math.round((up + low) * band.dpr);
  }
  place();
};
new ResizeObserver(fit).observe(shelf);
/* the letters get their widths with their font */
document.fonts?.ready.then(() => {
  band.letters++;
  for (const x of [about.firstChild, ...about.children[1].children]) {
    const t = x.getAttribute('aria-label');
    x.stop?.();
    if (t) setText(x, t);
  }
  fit();
});
const nose = e => {
  const r = rowEl.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.bottom];
};
addEventListener('pointermove', e => {
  const D = flow.drag;
  if (D && D.id === e.pointerId) {
    const dx = along(e) - D.x;
    if (!D.moved && Math.abs(dx) > 6) {
      D.moved = true;
      D.x = along(e);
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
  flow.over = PICS.findIndex(p => p.a === e.target.closest?.('.tale')?.parentNode);
  if (flow.over >= 0 || under >= 0 || (y > -PH * 1.1 && y < 12)) stir();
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
/* in the fan the hand goes along the arc */
const along = e => (fanned() ? 0.9 * e.clientX + 0.43 * e.clientY : e.clientX),
  grab = e => {
    if (e.button || PICS.length < 2) return;
    flow.slid = false;
    flow.drag = { id: e.pointerId, x: along(e), at: flow.at, t: e.timeStamp, v: 0, moved: false };
  };
shelf.addEventListener('pointerdown', grab);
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
resume();
