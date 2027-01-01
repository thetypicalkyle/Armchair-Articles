// Light copies of the photos. Originals are in site/media, copies for the site in site/media/web:
//   name.webp      full size, for the viewer and sharp screens
//   name-900.webp  for the article on a normal screen and on a phone
//   name-300.webp  for the chapter list and search
//   <article>-card.jpg  the cover of an article, for the card a chat shows for its link
//   <article>-cover.webp, <article>-cover-400.webp  the same cover for the wheel on the home page, already cut to its form
// Runs by itself with preview, check and publish, and makes only what is missing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ROOT, need } from './tools.mjs';
import { photosIn, asText } from './article.js';
/* images.json remembers which original each copy was made from. File times can't be trusted: after a download from GitHub they are random */
const DONE = path.join(ROOT, 'scripts/images.json'),
  sum = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 16),
  FROM = path.join(ROOT, 'site/media'),
  TO = path.join(FROM, 'web'),
  /* the pictures made for an article out of its cover. y = the part that stays in the middle, up and down: on the wheel always the middle one */
  CUTS = [
    { end: '-card.jpg', size: [1200, 630] },
    { end: '-cover.webp', size: [800, 1000], y: 50, quality: 80 },
    { end: '-cover-400.webp', size: [400, 500], y: 50, quality: 68 },
  ],
  ARTICLES = path.join(ROOT, 'site/articles');

export async function prepare() {
  const names = fs
      .readdirSync(FROM)
      .filter(f => f.endsWith('.jpg'))
      .map(f => f.slice(0, -4))
      .sort(),
    todo = [],
    done = fs.existsSync(DONE) ? JSON.parse(fs.readFileSync(DONE, 'utf8')) : {},
    now = {};
  fs.mkdirSync(TO, { recursive: true });
  for (const n of names) {
    const src = path.join(FROM, n + '.jpg'),
      same = done[n] === (now[n] = sum(src));
    for (const [end, width] of [
      ['', 0],
      ['-900', 900],
      ['-300', 300],
    ]) {
      const out = path.join(TO, n + end + '.webp');
      if (!same || !fs.existsSync(out)) todo.push([src, out, width]);
    }
  }
  /* an article knows the sizes of its photos, so the page keeps room for them before they load. The sizes of new ones are added here */
  const articles = JSON.parse(fs.readFileSync(path.join(ARTICLES, 'list.json'), 'utf8')).map(
      ({ id, version, versions = [] }) => {
        const read = v => JSON.parse(fs.readFileSync(path.join(ARTICLES, id, `v${v}.json`), 'utf8'));
        return {
          id,
          file: path.join(ARTICLES, id, `v${version}.json`),
          article: read(version),
          older: versions.filter(v => v.version !== version).map(v => read(v.version)),
        };
      },
    ),
    fresh = articles.filter(a => photosIn(a.article).some(n => !a.article.photos[n] && names.includes(n))),
    /* an article written in the editor comes with its copies and covers, its originals are not here */
    cards = articles.filter(({ id, article: { cover } }) => {
      if (!names.includes(cover.photo)) return false;
      const key = id + '-card';
      now[key] = `${now[cover.photo]} ${cover.at}`;
      return done[key] !== now[key] || CUTS.some(c => !fs.existsSync(path.join(TO, id + c.end)));
    });
  /* copies of deleted photos are removed too */
  const wanted = new Set([
    ...[...names, ...articles.flatMap(a => [a.article, ...a.older].flatMap(photosIn))].flatMap(n =>
      ['', '-900', '-300'].map(end => n + end + '.webp'),
    ),
    ...articles.flatMap(a => CUTS.map(c => a.id + c.end)),
  ]);
  for (const f of fs.readdirSync(TO)) if (!wanted.has(f)) fs.rmSync(path.join(TO, f));
  const keep = () => {
    const t = JSON.stringify(now, null, 1) + '\n';
    if (!fs.existsSync(DONE) || fs.readFileSync(DONE, 'utf8') !== t) fs.writeFileSync(DONE, t);
  };
  if (!todo.length && !fresh.length && !cards.length) {
    keep();
    return 0;
  }
  const sharp = need('sharp');
  for (const { file, article } of fresh) {
    for (const n of photosIn(article))
      if (!article.photos[n] && names.includes(n)) {
        const m = await sharp(path.join(FROM, n + '.jpg')).metadata();
        article.photos[n] = [m.width, m.height];
      }
    fs.writeFileSync(file, asText(article));
  }
  /* the same part of the cover stays in the middle as on the home page */
  for (const { id, article } of cards) {
    const { photo, at } = article.cover,
      [w, h, middle = 50] = article.photos[photo];
    for (const { end, size, y = middle, quality } of CUTS) {
      /* a card has the size a chat wants, a picture of the wheel is never larger than its photo */
      const small = end === '-card.jpg' ? 1 : Math.min(1, w / size[0], h / size[1]),
        [W, H] = size.map(v => Math.round(v * small)),
        k = Math.max(W / w, H / h),
        [a, b] = [Math.max(W, Math.round(w * k)), Math.max(H, Math.round(h * k))],
        cut = sharp(path.join(FROM, photo + '.jpg'))
          .resize(a, b, { fit: 'fill' })
          .extract({
            left: Math.round(((a - W) * parseFloat(at)) / 100),
            top: Math.round(((b - H) * y) / 100),
            width: W,
            height: H,
          });
      await (end.endsWith('.jpg') ? cut.jpeg({ quality: 82, mozjpeg: true }) : cut.webp({ quality, effort: 6 })).toFile(
        path.join(TO, id + end),
      );
    }
  }
  const work = async () => {
    for (let t; (t = todo.pop());) {
      const [src, out, width] = t,
        s = sharp(src);
      await (width ? s.resize({ width, withoutEnlargement: true }) : s)
        .webp({ quality: width === 300 ? 78 : 82, effort: 5 })
        .toFile(out);
    }
  };
  const n = todo.length;
  await Promise.all(Array.from({ length: 6 }, work));
  keep();
  return n;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  console.log('Copies made: ' + (await prepare()));
