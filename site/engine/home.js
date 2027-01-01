/* shelf on the home page */
import { chapterCount } from './content.js';
import { bodyClass, byId, el, root, ROOT, setPhoto } from './core.js';
import { ARTICLES } from './library.js';
import { chapter } from './state.js';
import { calm, transition } from './motion.js';
import { visit } from './route.js';
export { PICS, flow, middle, turnTo, moveShelf, fitShelf, touchFlap, resetShelf };

const shelf = byId('shelf'),
  rowEl = byId('row'),
  about = byId('about'),
  PICS = ARTICLES.map((d, i) => {
    const a = el('a', 'flap', '<img alt="" draggable="false">');
    setPhoto(a.firstChild, d.cover.photo, d.cover.size[0], '700px');
    a.href = ROOT + d.id + '/';
    a.style.setProperty('--at', d.cover.at);
    a.setAttribute('aria-label', d.title);
    a.draggable = false;
    rowEl.append(a);
    /* clicking a side picture moves it to the center, clicking the center one opens the article */
    a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (flow.slid || i !== middle() || (e.detail && underPointer >= 0 && underPointer !== i)) e.preventDefault();
    });
    a.addEventListener('focus', () => {
      if (a.matches(':focus-visible') && i !== middle()) turnTo(slotOf(i));
    });
    return { d, a, i, x: 0, h: 0, vh: 0, rx: 0, vrx: 0, ry: 0, vry: 0, s: 0, vs: 0, touched: false, tx: 0, ty: 0 };
  });
/* at = the picture in the center now (a fraction while scrolling), to = where it scrolls, mx and my = mouse from the left edge and from the bottom of the pictures. Each picture has its own h (how far it is raised), rx and ry (tilt) */
const flow = {
  at: 0,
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
};
/* with many articles the row is a loop with no edge: at and to grow without limit, wrap returns the picture number, slotOf the picture's place nearest to the center */
const endNo = PICS.length - 1,
  endless = PICS.length > 8,
  wrapNo = v => ((v % PICS.length) + PICS.length) % PICS.length,
  keepInRow = (v, more = 0) => (endless ? v : Math.max(-more, Math.min(endNo + more, v))),
  middle = () => wrapNo(keepInRow(Math.round(flow.to))),
  slotOf = i => (endless ? flow.to + wrapNo(i - flow.to + PICS.length / 2) - PICS.length / 2 : i);
let underPointer = -1,
  captionNo = -1,
  ticking = 0,
  lastFrame = 0,
  PW = 0,
  PH = 0,
  GAP = 0,
  STEP = 1;
function turnTo(i) {
  flow.to = keepInRow(i);
  flow.still = [flow.mx, flow.my];
  flow.on = false;
  moveShelf();
}
/* the caption below stays in the center: the title of the picture under the mouse, or of the center one without a mouse */
function drawCaption() {
  const i = underPointer >= 0 ? underPointer : middle();
  PICS.forEach(p => p.a.classList.toggle('hot', p.i === underPointer || p.i === flow.kept));
  if (i === captionNo) return;
  const d = PICS[i].d;
  captionNo = i;
  about.firstChild.textContent = d.title;
  about.lastChild.innerHTML = `<time datetime="${d.date[0]}">${d.date[1]}</time><span>${chapterCount(d)}</span><span>(${d.language.toUpperCase()})</span>`;
}
function moveShelf() {
  if (!ticking) {
    lastFrame = 0;
    ticking = requestAnimationFrame(shelfFrame);
  }
}
/* how firmly the picture follows a finger: it is there in about 0.14 seconds */
const FIRM = 900;
function shelfFrame(now) {
  const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
  lastFrame = now;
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
  if (!flow.drag?.moved) spring(flow, 'at', flow.to, 230);
  for (const p of PICS) {
    const on = +(p.i === underPointer && !calm.matches),
      /* a finger: outline, growth and tilt are one movement with one spring. Before, the outline came first and the tilt a moment later, and that felt like two animations (user's decision, 31.12.2026). When the article opens, the picture springs back while it is already leaving */
      down = +p.a.matches('.pressed,.held');
    if (flow.finger && down) p.touched = true;
    const K = p.touched ? (down ? FIRM : 230) : 420,
      soft = p.touched && !down ? 0.5 : 1;
    spring(p, 'h', flow.kept === p.i ? 0.34 : flow.finger ? 0 : on, flow.kept === p.i ? FIRM : 520);
    spring(p, 's', down, down ? FIRM : K, 0.0006, soft);
    const lean = flow.finger ? +(down && !calm.matches) : on;
    spring(p, 'rx', lean * p.tx, K, 0.01, soft);
    spring(p, 'ry', lean * p.ty, K, 0.01, soft);
    if (!down && !p.s && !p.rx && !p.ry) p.touched = false;
  }
  const was = underPointer;
  drawShelf();
  if (was !== underPointer) rest++;
  ticking = rest ? requestAnimationFrame(shelfFrame) : 0;
}
/* all pictures stand on one line. The farther from the center, the smaller. The one under the mouse grows in place, mostly upward to keep off the caption, and turns after the mouse. The others don't move */
function drawShelf() {
  if (!shelf.clientWidth || !PW) return;
  const { at, mx, my } = flow,
    c = Math.round(shelf.clientWidth / 2),
    n = PICS.length,
    from = endless ? Math.round(at) - (n >> 1) : 0,
    B = [];
  let x = 0;
  for (let i = 0; i < n; i++) {
    const s = 0.4 + 0.6 * Math.exp(-(Math.abs(from + i - at) ** 1.15));
    B.push([x, PW * s, s]);
    x += PW * s + GAP;
  }
  const hub = i => B[i][0] + B[i][1] / 2,
    a = Math.max(0, Math.min(endNo, Math.floor(at) - from)),
    b = Math.min(endNo, a + 1),
    move = c - (hub(a) + (hub(b) - hub(a)) * (at - from - a)) - (at - from > endNo ? (at - from - endNo) * STEP : 0);
  let hit = -1;
  B.forEach(([l, w, s], t) => {
    const i = wrapNo(from + t),
      p = PICS[i],
      u = (mx - l - move - w / 2) / (w / 2),
      v = (my + (PH * s) / 2) / ((PH * s) / 2),
      k = s * (1 + (0.32 - (0.25 * (s - 0.4)) / 0.6) * p.h);
    p.x = l + move + w / 2;
    if (Math.abs(u) <= 1 + GAP / w && Math.abs(v) <= 1.05) {
      hit = i;
      const cap = q => Math.max(-1, Math.min(1, q));
      const soft = 1.28 - 0.7 * s,
        /* a finger is seldom at the very edge, so its tilt grows faster from the middle */
        far = q => (flow.finger ? 1.6 * Math.sign(cap(q)) * Math.sqrt(Math.abs(cap(q))) : cap(q));
      p.tx = -15 * soft * far(v);
      p.ty = 20 * soft * far(u);
    }
    p.a.style.transform = `translate3d(${(p.x - PW / 2).toFixed(2)}px,${((PH / 2) * (1 - s) - PH * (k - s) * 0.36).toFixed(2)}px,0) scale(${k.toFixed(4)}) perspective(${Math.round(PW * 1.9)}px) rotateX(${p.rx.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg) scale(${(1 - 0.05 * p.s).toFixed(4)})`;
    const full = (s * (1.32 - (0.25 * (s - 0.4)) / 0.6)).toFixed(2),
      z = p.h > 0.01 ? 1 + Math.round(p.h * 9) : '';
    if (p.full !== full) p.a.style.setProperty('--k', (p.full = full));
    if (p.z !== z) p.a.style.zIndex = p.z = z;
  });
  underPointer = flow.on && !flow.drag?.moved ? hit : -1;
  shelf.style.cursor = underPointer >= 0 ? 'pointer' : '';
  drawCaption();
  about.style.transform = `translateX(${Math.round(c - about.offsetWidth / 2)}px)`;
}
/* the caption is a part of the layout: without its text the title stands lower. After a direct opening of an article the page was measured before that, and at the end of the way home the title jumped up (bug 74) */
const fitShelf = () => {
  drawCaption();
  const r = rowEl.offsetHeight;
  if (!shelf.clientWidth || !r) return;
  PH = r;
  PW = Math.round(r * 0.4) * 2;
  GAP = Math.max(12, Math.round(PW * 0.045));
  STEP = PW * 0.81 + GAP;
  rowEl.style.setProperty('--W', PW + 'px');
  drawShelf();
};
new ResizeObserver(fitShelf).observe(shelf);
/* the caption width changes when the font arrives: without this it ends up off center */
new ResizeObserver(drawShelf).observe(about);
const fromShelf = e => {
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
      const at = keepInRow(D.at - dx / STEP, 0.35),
        dt = Math.max(1, e.timeStamp - D.t);
      D.v = D.v * 0.6 + ((at - flow.at) / dt) * 1000 * 0.4;
      D.t = e.timeStamp;
      flow.at = at;
      flow.vat = 0;
      moveShelf();
    }
    return;
  }
  if (chapter || transition || e.pointerType !== 'mouse') return;
  const [x, y] = fromShelf(e),
    s = flow.still;
  if (s && Math.hypot(x - s[0], y - s[1]) < 5) return;
  flow.still = null;
  flow.on = !bodyClass.contains('seeking');
  flow.mx = x;
  flow.my = y;
  if (underPointer >= 0 || (y > -PH * 1.1 && y < 12)) moveShelf();
});
root.addEventListener('pointerleave', e => {
  /* a finger also leaves when it is lifted, and that is not the end of the press */
  if (e.pointerType !== 'mouse') return;
  flow.on = false;
  moveShelf();
});
/* a finger: the picture under it gets its outline, grows a little, sinks and tilts toward the finger (press.js). kept = the outline and the larger size stay until the article covers the page. If no article comes, they leave with the finger */
const touchFlap = (at, opens = false) => {
  if (at) {
    flow.finger = flow.on = true;
    [flow.mx, flow.my] = fromShelf({ clientX: at[0], clientY: at[1] });
    drawShelf();
    flow.kept = underPointer;
  } else if (flow.finger) {
    flow.finger = flow.on = false;
    if (!opens) flow.kept = -1;
  } else return;
  moveShelf();
};
/* the article covers the page: the next time the pictures stand as if nobody had touched them */
const resetShelf = () => {
  flow.kept = underPointer = -1;
  for (const p of PICS) p.h = p.vh = p.rx = p.vrx = p.ry = p.vry = p.s = p.vs = 0;
  drawCaption();
};
/* scrolling by hand: a finger, a held mouse button or two fingers sideways on a trackpad */
shelf.addEventListener('pointerdown', e => {
  if (e.button || PICS.length < 2) return;
  flow.slid = false;
  flow.drag = { id: e.pointerId, x: e.clientX, at: flow.at, t: e.timeStamp, v: 0, moved: false };
});
const dropShelf = e => {
  const D = flow.drag;
  if (!D || D.id !== e.pointerId) return;
  flow.drag = null;
  if (!D.moved) return;
  flow.slid = true;
  setTimeout(() => (flow.slid = false), 60);
  const go = flow.at + (e.timeStamp - D.t < 80 ? Math.max(-1.2, Math.min(1.2, D.v * 0.16)) : 0),
    way = flow.at - D.at;
  flow.vat = 0;
  turnTo(
    Math.abs(way) > 0.12 && Math.round(go) === Math.round(D.at) ? Math.round(D.at) + Math.sign(way) : Math.round(go),
  );
};
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, dropShelf);
shelf.addEventListener('dragstart', e => e.preventDefault());
shelf.addEventListener(
  'wheel',
  e => {
    if (PICS.length < 2 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    flow.to = keepInRow(flow.to + (e.deltaX * (e.deltaMode ? 30 : 1)) / STEP);
    flow.on = false;
    flow.still = [flow.mx, flow.my];
    clearTimeout(flow.free);
    flow.free = setTimeout(() => turnTo(Math.round(flow.to)), 120);
    moveShelf();
  },
  { passive: false },
);
about.addEventListener('click', () => visit(PICS[middle()].d.id + '/'));
/* the mouse clicks the raised picture, even if its corner has tilted away and nothing is under the pointer */
shelf.addEventListener('click', e => {
  if (flow.slid || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const own = PICS.findIndex(p => p.a === e.target.closest('.flap')),
    i = e.detail && underPointer >= 0 ? underPointer : own;
  if (i < 0) return;
  if (i !== middle()) turnTo(slotOf(i));
  else if (own !== i) {
    e.preventDefault();
    visit(PICS[i].d.id + '/');
  }
});
