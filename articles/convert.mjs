/* node articles/convert.mjs: writes the test articles into site/articles in the form of the site. What the site can't show yet (quote, list, sound, card, a window with more than text) becomes plain text. It waits for the editor */
import fs from 'node:fs';
import { asText } from '../scripts/article.js';
const L = (await Promise.all(['one', 'two', 'three'].map(f => import(`./${f}.mjs`)))).flatMap(m => m.default),
  OUT = new URL('../site/articles/', import.meta.url),
  ORDER = ['bridges', 'pole', 'tea', 'alphabet', 'lighthouse', 'films', 'shapes', 'numbers', 'title', 'experiments', 'links'],
  ratio = r => (typeof r === 'number' ? r : r.split('/').reduce((a, b) => a / b)),
  source = b => (b.s ? { source: b.s } : {});
const block = b => {
  if (typeof b === 'string') return b;
  if (b.card) return [b.h, b.by, b.text].filter(Boolean).join('. ') + '.';
  if (b.quote) return `“${b.quote}” ${b.by}.`;
  if (b.list) return b.list.join(', ') + '.';
  if (b.audio) return b.cap;
  if (b.img) return { kind: 'photo', photo: b.img, caption: b.cap, ...source(b) };
  if (b.video) return { kind: 'video', video: b.video, ...(b.from && { from: b.from }), caption: b.cap, ...source(b) };
  if (b.yt) return { kind: 'youtube', id: b.yt, from: b.from, to: b.to, ...(/4:3|1967/.test(b.cap) && { shape: '4:3' }), caption: b.cap, ...source(b) };
  if (b.cmp) return { kind: 'compare', photos: b.cmp, labels: b.lab, ratio: +ratio(b.ar).toFixed(6), caption: b.cap, ...source(b) };
  if (b.sim) return { kind: 'experiment', experiment: b.sim, caption: b.cap };
  if (b.bars) return { kind: 'bars', title: b.bars, rows: b.rows, ...source(b) };
  if (b.table) return { kind: 'table', rows: b.table };
  if (b.h) return { kind: 'heading', text: b.h };
  throw Error('unknown block ' + JSON.stringify(b));
};
/* photos that stand side by side are one set */
const blocks = B => {
  const out = [];
  for (const b of B) {
    const x = block(b),
      last = out.at(-1);
    if (b.side && x.kind === 'photo') {
      const { kind, ...one } = x;
      last?.kind === 'photos' ? last.photos.push(one) : out.push({ kind: 'photos', photos: [one] });
    } else out.push(x);
  }
  return out;
};
const plain = n => (typeof n === 'string' ? n : n.map(b => (typeof b === 'string' ? b : b.cap || [block(b)].map(x => x.title || x.rows?.flat().join(', ') || x)[0])).join(' '));
for (const a of L) {
  const chapters = a.chapters.map(c => ({
      id: c.id,
      title: c.h,
      /* a link to a chapter: #article-chapter was the address of the old form */
      blocks: blocks(c.b.map(b => (typeof b === 'string' ? b.replace(new RegExp(`\\]\\(#${a.slug}-`, 'g'), '](#') : b))),
    })),
    sources = Object.fromEntries(
      Object.entries(a.src).map(([k, [title, url, note]]) => [k, { title, url: url || 'https://en.wikipedia.org/wiki/Window', notes: [{ text: plain(note) }] }]),
    ),
    dir = new URL(a.slug + '/', OUT);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    new URL('v1.json', dir),
    asText({ language: 'en', title: a.h, words: a.h.toLowerCase(), date: a.date, cover: { photo: a.cover.img, at: a.cover.at + '%' }, chapters, sources, photos: {} }),
  );
}
const list = [{ id: 'moon', version: 1, first: true }, ...ORDER.map(id => ({ id, version: 1 }))];
fs.writeFileSync(new URL('list.json', OUT), '[\n' + list.map(x => ' ' + JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(L.map(a => a.slug).join(' '));
