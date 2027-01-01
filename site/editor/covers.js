/* the covers of articles that are only on this device: cut out of their photo, or, without a photo, the title on black */
import { nap, own, photoUrl } from '../engine/core.js';
import { addFlap, PICS, moveShelf } from '../engine/home.js';
import { fill } from '../engine/opening.js';
import { painter } from '../engine/painter.js';
import { cutCover } from './media.js';
import { keepFile } from './store.js';
export { showAgain, addPlus, makeCover };

const paper = (w, h) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  return [c, c.getContext('2d')];
};
const blobOfPaper = (c, type, q) => new Promise(ok => c.toBlob(ok, type, q));
/* the title as large as it fits, its lines of about the same length */
const written = async (title, w, h, type) => {
  const [c, g] = paper(w, h),
    words = (title || 'Untitled').split(/\s+/);
  g.fillStyle = '#121212';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  await document.fonts.load("400 60px 'Noto Serif Display'", 'Aa Жж').catch(() => {});
  let size = h * 0.16,
    lines;
  for (; size > h * 0.03; size *= 0.94) {
    g.font = `400 ${size}px 'Noto Serif Display', Georgia, serif`;
    lines = [''];
    for (const x of words) {
      const more = (lines.at(-1) + ' ' + x).trim();
      if (!lines.at(-1) || g.measureText(more).width <= w * 0.8) lines[lines.length - 1] = more;
      else lines.push(x);
    }
    if (lines.length * size * 1.16 < h * 0.72 && lines.every(t => g.measureText(t).width <= w * 0.82)) break;
  }
  lines.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.16));
  return blobOfPaper(c, type, 0.86);
};
/* the three pictures of a cover. They wait on this device under the address they will have on the site */
const makeCover = async (id, article) => {
  const { photo, at } = article.cover,
    middle = article.photos[photo]?.[2],
    made = photo
      ? await cutCover(await (await fetch(photoUrl(photo))).blob(), at, middle)
      : {
          '-cover.webp': await written(article.title, 800, 1000, 'image/webp'),
          '-cover-400.webp': await written(article.title, 400, 500, 'image/webp'),
          '-card.jpg': await written(article.title, 1200, 630, 'image/jpeg'),
        };
  for (const [end, blob] of Object.entries(made)) await keepFile(`media/web/${id}${end}`, blob, true);
};
/* the wheel gets its pictures and words anew. The answer comes when the front one is there */
const showAgain = () => {
  for (const p of PICS) p.a.setAttribute('aria-label', p.d.title || p.d.line?.[0] || '');
  const there = fill(painter.works);
  for (const p of PICS) {
    p.came = true;
    p.here = 1;
  }
  moveShelf();
  return Promise.race([there, nap(700)]);
};
/* the last cover of the wheel is a plus. It is no article, so neither search nor the list know it */
const plusData = {
  id: 'new',
  plus: true,
  line: ['New article', '', '', ''],
  title: '',
  date: ['', ''],
  chapters: 0,
  language: 'en',
  cover: { large: 'edit/plus.png', small: 'edit/plus.png' },
  data: { chapters: [] },
  texts: [],
};
const addPlus = async () => {
  const [c, g] = paper(400, 500);
  g.fillStyle = '#ececec';
  g.fillRect(0, 0, 400, 500);
  g.strokeStyle = '#121212';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(200, 192);
  g.lineTo(200, 308);
  g.moveTo(142, 250);
  g.lineTo(258, 250);
  g.stroke();
  own.set('edit/plus.png', URL.createObjectURL(await blobOfPaper(c, 'image/png')));
  addFlap(plusData, PICS.length);
};
