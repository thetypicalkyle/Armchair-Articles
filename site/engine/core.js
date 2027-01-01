/* what many files use: the parts of the page, the kind of device, photos in the right size */
import { photoFile, START } from './content.js';
export {
  el,
  byId,
  pageName,
  root,
  bodyClass,
  cover,
  main,
  tip,
  view,
  spot,
  find,
  mac,
  apple,
  handheld,
  ROOT,
  PLACE,
  own,
  fileUrl,
  firstTime,
  markOpened,
  photoUrl,
  keepTrying,
  setPhoto,
  onNewWidth,
  pictureUrl,
  isDrawn,
  whenDecoded,
  twoFrames,
  nap,
  loaded,
};

const el = (t, c, h) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (h != null) e.innerHTML = h;
  return e;
};
const byId = x => document.getElementById(x);
/* the name a chapter or a subheading of an article has in the page. The parts of the site have short names of their own (down, ink, fan), and a chapter may be called the same: without the difference it took the look and the place of that part */
const pageName = name => 'text-' + name;
/* bodyClass = the classes of the body: what is going on now, for the styles */
const root = document.documentElement,
  bodyClass = document.body.classList;
/* the parts of index.html that several files work with. The others are found in the file they belong to */
const cover = byId('cover'),
  main = byId('main'),
  tip = byId('tip'),
  view = byId('view'),
  spot = byId('spot'),
  find = byId('find');
const mac = /Mac|iPhone|iPad/.test(navigator.platform),
  apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (mac && navigator.maxTouchPoints > 1);

/* an upright phone or iPad. Held sideways they are like a computer. On the home page search lies under the page there (pull.js) and the corner button is not needed */
const handheld = {
    get matches() {
      return root.classList.contains('handy');
    },
  },
  handy = () =>
    root.classList.toggle('handy', innerWidth < 1080 && innerHeight > innerWidth && navigator.maxTouchPoints > 0);
handy();

/* the root of the site. Every file is asked for from here: the page may lie in the folder of an article, and its address changes while the reader goes around */
const ROOT = new URL(root.dataset.root || './', location.href).pathname,
  /* the editor is the same site at other addresses: /moon/edit/ instead of /moon/. Empty for a reader */
  PLACE = root.dataset.place || '';
/* files that are not on the site yet, by their addresses: only the editor puts something here */
const own = new Map(),
  fileUrl = f => own.get(f.split('?')[0]) || ROOT + f;
/* START (content.js) was raised: the site begins anew once on this device.
   firstTime = the article has not been opened from the home page since then, so the first time it opens slowly, from its title. Until that no reading place is written: a tab left open on a chapter would write one at once, and the slow opening would never be seen (bug 82) */
let firstTime = false;
try {
  if (+localStorage.start !== START) {
    if (localStorage.start) localStorage.anew = 1;
    for (const k of ['place', 'places', 'finished', 'pulled']) localStorage.removeItem(k);
    localStorage.start = START;
  }
  firstTime = !!localStorage.anew;
} catch {}
const markOpened = () => {
  firstTime = false;
  try {
    localStorage.removeItem('anew');
  } catch {}
};
/* photos: the needed size in the article, small ones in lists. wide = the width of the photo itself */
const photoUrl = f => fileUrl(photoFile(f)),
  smallUrl = f => fileUrl(photoFile(f, 300));
/* a phone loses its connection for a moment all the time. A picture whose loading broke off tries again, each time after a longer pause. Before, it stayed an empty place until the page was opened anew (bug 134) */
const keepTrying = i => {
  let pause = 300;
  i.onerror = () => setTimeout(() => i.setAttribute('src', i.getAttribute('src')), (pause *= 2));
  return i;
};
const setPhoto = (i, f, wide, sizes = '(max-width:700px) 100vw, 820px') => {
  if (wide > 900) {
    i.sizes = sizes;
    i.srcset = `${fileUrl(photoFile(f, 900))} 900w, ${photoUrl(f)} ${wide}w`;
  }
  i.src = photoUrl(f);
  return keepTrying(i);
};

/* a phone browser changes the height of the window while a finger scrolls: its own bars hide and return. Only a new width means a new layout, so nothing is measured again because of the height */
const onNewWidth = f => {
  let x = innerWidth;
  addEventListener('resize', () => {
    if (x === innerWidth) return;
    x = innerWidth;
    f();
  });
};
onNewWidth(handy);
/* the small picture of something: a photo of ours or a video of YouTube */
const pictureUrl = p =>
  p?.photo ? smallUrl(p.photo) : p?.youtube ? `https://i.ytimg.com/vi/${p.youtube}/mqdefault.jpg` : '';
const isDrawn = i => i.complete && i.naturalWidth,
  whenDecoded = (L, ms) =>
    Promise.race([
      Promise.all(
        L.map(i => {
          i.loading = 'eager';
          return i.decode().catch(() => {});
        }),
      ),
      new Promise(f => setTimeout(f, ms)),
    ]);
/* two frames: what was changed has been drawn by then */
const twoFrames = () => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
const nap = ms => new Promise(f => setTimeout(f, ms));
const loaded = new Promise(f => (document.readyState === 'complete' ? f() : addEventListener('load', f)));
