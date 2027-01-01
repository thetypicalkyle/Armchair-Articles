/* the home page gets ready: the chip, the pictures of the covers, the letters. And the first moment on the site */
import { byId, cover, whenDecoded } from './core.js';
import { loadCovers, showPlain } from './covers.js';
import { fitShelf, flow, middle, moveShelf, nearest, PICS } from './home.js';
import { isNew, readLabels, writeLabels } from './labels.js';
import { ARTICLES } from './library.js';
import { SOFT } from './motion.js';
import { painter } from './painter.js';
import { lastRead, progressOf } from './place.js';
export { prepareHome, turnIn, fill };

/* how many covers go past before the wheel stops for the first time. The first ones pass while the page is still coming, so they are more than are really seen */
const SPIN = Math.min(5, PICS.length / 2);
/* which article stands in front when the site opens: the one that is being read. If there is none, the newest one that was not opened yet. If nothing is new, any other, best one that was not opened yet */
const suggested = () => {
  const fresh = ARTICLES.filter(isNew).sort((a, b) => b.date[0].localeCompare(a.date[0])),
    unread = ARTICLES.filter(a => !progressOf(a).opened),
    any = unread.length ? unread : ARTICLES;
  return lastRead() || fresh[0] || any[Math.floor(Math.random() * any.length)];
};
flow.at = flow.to = ARTICLES.indexOf(suggested());
/* the chip is there, or it is there again, or it is gone. The answer: the front cover and the ones beside it can be drawn. One that comes later appears softly in its place */
const fill = async works => {
  const row = byId('row'),
    images = PICS.map(p => p.a.firstChild),
    files = PICS.map(p => p.d.cover);
  row.classList.toggle('drawn', works);
  if (works) row.prepend(painter.canvas);
  for (const p of PICS) p.came = !works;
  readLabels();
  fitShelf();
  moveShelf();
  if (works)
    return loadCovers(
      files,
      i => Math.abs(nearest(i - flow.to)),
      /* the covers that pass while the wheel turns in */
      i => nearest(i - flow.to) < 0 && nearest(i - flow.to) >= -SPIN,
      i => {
        PICS[i].came = true;
        moveShelf();
      },
    );
  showPlain(files, images);
  return whenDecoded([images[middle()]], 1500);
};
/* once: on the home page at once, on the page of an article when it has all it needs itself */
let ready = null;
const prepareHome = () => (ready ??= new Promise(done => painter.start(works => fill(works).then(done))));
/* the letters of the title and of the labels are measured anew with their own font */
document.fonts?.ready.then(() => {
  writeLabels();
  fitShelf(true);
});
/* the title comes from above, the caption from below, the wheel turns in and stops at the article that is being read, or at the newest one (suggested) */
function turnIn() {
  for (const p of PICS) p.here = +p.came;
  flow.arriving = true;
  flow.seen = flow.at = flow.to - SPIN;
  const come = (x, y) =>
    x.animate(
      [
        { translate: `0 ${y}px`, opacity: 0 },
        { translate: 'none', opacity: 1 },
      ],
      { duration: 860, easing: SOFT, fill: 'backwards' },
    );
  come(cover.querySelector('h1'), -60);
  come(byId('about'), 60);
  moveShelf();
}
