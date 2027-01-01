/* photos: in the article and opened from it */
import { plain } from './content.js';
import { el, isDrawn, main, nap, photoUrl, root, setPhoto, twoFrames } from './core.js';
import { article, source } from './state.js';
import { holdPressed } from './wait.js';
import { noteFor, sourceKind } from './links.js';
import { typography } from './text.js';
import { aimAt, flyOpen } from './flight.js';
import { centerViewer, closeButton, closing, fillViewer, lendPhoto, shadeTop, stage, whenShut } from './viewer.js';
import { openSource, photoAddress, sourceLine } from './refs.js';
import { seenPress } from './press.js';
export { TALL, loadAhead, photoElement, setPhotoSize, whenLoaded, revealPhoto, photoFrame, sayPhotoFailed };

const TALL = 5 / 4; /* a photo in the article is never taller than this, the rest is cropped */
/* a photo and the first picture of a video start loading two and a half screens ahead: Safari starts too late on its own, and a video takes its picture right away, even in a chapter that is not open */
const loadAhead = new IntersectionObserver(
  L =>
    L.forEach(e => {
      if (e.isIntersecting) {
        loadAhead.unobserve(e.target);
        if (e.target.dataset.poster) e.target.poster = e.target.dataset.poster;
        else e.target.loading = 'eager';
      }
    }),
  { rootMargin: '250% 0px' },
);
const photoElement = (b, data) => {
  const i = el('img'),
    c = plain(b.caption || ''),
    [w, h, y = 50] = data.photos[b.photo];
  setPhoto(i, b.photo, w);
  i.alt = b.alt || c;
  i.loading = 'lazy';
  i.decoding = 'async';
  i.style.setProperty('--ar', w / h);
  i.style.setProperty('--cut', Math.max(TALL, w / h));
  i.style.objectPosition = `50% ${y}%`;
  i.dataset.img = b.photo;
  i.dataset.cap = c;
  if (b.source) i.dataset.s = b.source;
  i.tabIndex = 0;
  i.onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      i.click();
    }
  };
  loadAhead.observe(i);
  return i;
};
const setPhotoSize = (o, w, h) => {
  o.style.setProperty('--w', w + 'px');
  o.style.setProperty('--r', w / h);
};
/* waits until a picture is there. false = it can't be loaded at all */
const whenLoaded = async i => {
  i.loading = 'eager';
  for (const s = performance.now(); !isDrawn(i); await nap(40))
    if (i.complete && performance.now() - s > 12e3) return false;
  return true;
};
/* the window moves only when its picture can be drawn. The first frames of a large photo are the heavy ones, so it stands still in its place for two frames while the browser prepares it */
const revealPhoto = async (o, from) => {
  await seenPress();
  if (!o.isConnected || closing) return false;
  centerViewer();
  /* over the haze of a long loading the photo appears softly */
  const hazy = root.classList.contains('loading');
  const L = flyOpen(o, from, false, closeButton);
  if (L && !from.matches('img')) lendPhoto(from);
  stage.className = L ? 'set' : 'up';
  if (!L) {
    shadeTop(true);
    holdPressed(null);
    return true;
  }
  L.forEach(x => x.pause());
  if (hazy) o.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], 160);
  await (hazy ? nap(170) : twoFrames());
  await twoFrames();
  if (!o.isConnected || closing) return false;
  /* the photo of the article disappears only now, when the one over it is surely drawn. The words of a link are gone from the first frame */
  lendPhoto(from);
  holdPressed(null);
  stage.className = 'flown';
  shadeTop(true);
  L.forEach(x => x.play());
  return L[0].finished.catch(() => {});
};
const photoFrame = (c, from, more, pic) => {
  const o = el('div', 'pic'),
    core = el('div', 'core');
  core.append(pic);
  o.append(core);
  fillViewer(o, typography(c) + more, from);
  stage.className = 'wait';
  return o;
};
const sayPhotoFailed = o => {
  holdPressed(null);
  o.remove();
  stage.className = 'up';
  stage.prepend(el('p', '', 'The photo did not load. It can be opened on the source website.'));
  centerViewer();
};
/* What flies out is a copy of the very picture that stands in the article, so there is nothing to load and nothing to wait for. Before, the window asked the browser for the same file once more. Ten minutes after the page was opened Safari doesn't trust its copy any longer and asks the internet again: the photo stayed pressed for a second, and when the answer took longer than a quarter of a second, nothing opened at all (bug 134). The copy has as many pixels as the screen shows and no more: as large as the file, it cost a phone several frames of the flight (bug 141). The full size is put over it when it has come: changing the address of a picture makes it blink on a phone */
const copyPhoto = (p, c) => {
  const [w, h] = article.data.photos[p.dataset.img],
    k = Math.min(/-900\.webp/.test(p.currentSrc) ? 900 : w, c.offsetWidth * devicePixelRatio) / w;
  [c.width, c.height] = [Math.round(w * k), Math.round(h * k)];
  c.getContext('2d').drawImage(p, 0, 0, c.width, c.height);
};
const openPhoto = async p => {
  if (closing) return whenShut(() => openPhoto(p));
  const k = p.dataset.img,
    s = p.dataset.s,
    c = el('canvas'),
    o = photoFrame(p.dataset.cap, p, s ? sourceLine(source(s)) : '', c);
  c.role = 'img';
  c.ariaLabel = p.alt;
  setPhotoSize(o, ...article.data.photos[k]);
  const ok = await whenLoaded(p);
  if (!o.isConnected || closing) return;
  if (!ok) return sayPhotoFailed(o);
  copyPhoto(p, c);
  await revealPhoto(o, p);
  const f = new Image();
  f.src = photoUrl(k);
  f.alt = '';
  await f.decode().catch(() => {});
  await twoFrames();
  if (f.naturalWidth && o.isConnected && !closing) c.after(f);
};

/* everything is prepared in advance: on a computer while the pointer is on a link, on a phone at the moment of touch */
const loadedPhotos = new Map(),
  loadPhoto = u => {
    let i = loadedPhotos.get(u);
    if (!i) {
      i = new Image();
      i.src = u;
      loadedPhotos.set(u, i);
      i.onerror = () => loadedPhotos.delete(u);
      if (loadedPhotos.size > 12) loadedPhotos.delete(loadedPhotos.keys().next().value);
    }
    return i;
  };
const prepareLink = (e, hand) => {
  const p = e.closest('[data-img]'),
    a = e.closest('.ref[data-k]');
  if (p && hand) loadPhoto(photoUrl(p.dataset.img));
  if (!a) return;
  const s = source(a.dataset.k),
    kind = sourceKind(s),
    n = kind === 'page' && noteFor(s, a.textContent);
  if (n?.photo) loadPhoto(photoUrl(n.photo));
  else if (kind === 'photo')
    photoAddress(s.url)
      .then(loadPhoto)
      .catch(() => {});
};
let hovering = 0;
main.addEventListener(
  'pointerover',
  e => {
    clearTimeout(hovering);
    hovering = setTimeout(prepareLink, 70, e.target, true);
  },
  { passive: true },
);
main.addEventListener('pointerdown', e => prepareLink(e.target, e.pointerType === 'mouse'), {
  passive: true,
}); /* on a phone the large photo starts to load only when the window has opened, so it doesn't get in the way of the motion */

main.addEventListener('click', e => {
  const p = e.target.closest('[data-img]');
  if (p) return openPhoto(p);
  const a = e.target.closest('.ref[data-k]');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    aimAt(a, e);
    openSource(a.dataset.k, a);
  }
});
