'use strict';
const el = (t, c, h) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (h != null) e.innerHTML = h;
  return e;
};
const by = x => document.getElementById(x),
  online = location.protocol.startsWith('http');
const main = by('main'),
  tip = by('tip'),
  root = document.documentElement,
  page = document.body.classList;
const mac = /Mac|iPhone|iPad/.test(navigator.platform);

/* an upright phone or iPad. Held sideways they are like a computer. On the home page search lies under the page there (pull.js) and the corner button is not needed */
const touchy = {
    get matches() {
      return root.classList.contains('handy');
    },
  },
  handy = () =>
    root.classList.toggle('handy', innerWidth < 1080 && innerHeight > innerWidth && navigator.maxTouchPoints > 0);
handy();

/* photos: the needed size in the article, small ones in lists. scripts/images.mjs makes the copies */
const dim = f => DIM[f.replace(/-/g, '_')],
  ratio = f => dim(f)[0] / dim(f)[1];
/* a new number starts the site anew once on every device: the photos load again, the reading place and the first hint are forgotten. The chosen theme stays.
   anew = the article has not been opened from the home page since then, so the first time it opens slowly, from its title. Until that no reading place is written: a tab left open on a chapter would write one at once, and the slow opening would never be seen (bug 82) */
const START = 6;
let anew = false;
try {
  if (+localStorage.start !== START) {
    if (localStorage.start) localStorage.anew = 1;
    for (const k of ['place', 'pulled']) localStorage.removeItem(k);
    localStorage.start = START;
  }
  anew = !!localStorage.anew;
} catch {}
const opened = () => {
  anew = false;
  try {
    localStorage.removeItem('anew');
  } catch {}
};
const full = f => `media/web/${f}.webp?${START}`,
  tiny = f => `media/web/${f}-300.webp?${START}`;
const photo = (i, f, sizes = '(max-width:700px) 100vw, 820px') => {
  const w = dim(f)[0];
  if (w > 900) {
    i.sizes = sizes;
    i.srcset = `media/web/${f}-900.webp?${START} 900w, ${full(f)} ${w}w`;
  }
  i.src = full(f);
  return i;
};

/* state: cur = open chapter (null on the home page, undefined before the first render), move = the transition running now. They come first because fonts and mouse movement can arrive before the rest of the code */
let cur,
  move = null;
/* later: run now, or right after the transition if one is running. done: the transition has ended */
const wait = [],
  later = f => (move ? wait.push(f) : f()),
  done = () => {
    move = null;
    ends();
    for (const f of wait.splice(0)) f();
  };
/* a phone browser changes the height of the window while a finger scrolls: its own bars hide and return. Only a new width means a new layout, so nothing is measured again because of the height */
const resized = f => {
  let x = innerWidth;
  addEventListener('resize', () => {
    if (x === innerWidth) return;
    x = innerWidth;
    f();
  });
};
resized(handy);
/* a motion starts only when what it shows can be drawn: on a slow connection it starts later, but never from the middle. What was pressed shows its answer at once and keeps it (class held). After ms the page doesn't wait any longer. A newer wish cancels the one that waits */
let wishNo = 0,
  holding = null,
  pending = false;
/* loading that takes longer than a moment: the page goes behind a haze in its own color and a line runs in the middle of the screen (motion.css). Something quick shows nothing, or it would only blink */
let loadT = 0;
const loading = on => {
  clearTimeout(loadT);
  if (on) loadT = setTimeout(() => root.classList.add('loading'), 420);
  else root.classList.remove('loading');
};
const hold = x => {
  holding?.classList.remove('held');
  holding = x;
  x?.classList.add('held');
  loading(x && x !== by('deck'));
  if (x?.matches('.flap')) stir();
};
const drawn = i => i.complete && i.naturalWidth,
  decoded = (L, ms) =>
    Promise.race([
      Promise.all(
        L.map(i => {
          i.loading = 'eager';
          return i.decode().catch(() => {});
        }),
      ),
      new Promise(f => setTimeout(f, ms)),
    ]);
/* something else is opened while a chapter still loads: the way there is dropped. If the browser has changed the address already (its Back button), the address goes back to what is open (bug 117) */
const dropWish = () => {
  wishNo++;
  if (pending && whose(location.hash.slice(1)) !== cur)
    history.replaceState(history.state, '', cur ? '#' + cur.id : location.pathname + location.search);
  pending = false;
};
const whenDrawn = (L, ms, what, f) => {
  const mine = ++wishNo,
    W = L.filter(i => !drawn(i));
  hold(null);
  pending = !!W.length;
  if (!pending) return f();
  hold(what);
  decoded(W, ms).then(() => {
    if (mine === wishNo) {
      hold(null);
      pending = false;
      f();
    }
  });
};
