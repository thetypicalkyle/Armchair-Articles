/* one place that says what is wrong with an article, before it goes to the site. stop = a reader would see something broken, warn = it works, but could be better */
import { blocksIn, photosIn } from '../../scripts/article.js';
import { kindOf, plain } from '../engine/content.js';
import { LIMITS } from './limits.js';
export { problemsOf };

const problemsOf = (a, taken) => {
  const stop = [],
    warn = [],
    ids = a.chapters.map(c => c.id),
    nameOf = (c, i) => (c.title ? `"${c.title}"` : `Chapter ${i + 1}`);
  if (!a.title) stop.push('The article has no title.');
  if (a.title.length > LIMITS.title)
    warn.push(`The title has ${a.title.length} letters, up to ${LIMITS.title} look good on a phone.`);
  if (taken) stop.push('Another article has this address.');
  a.chapters.forEach((c, i) => {
    if (!c.title) stop.push(`Chapter ${i + 1} has no name.`);
    else if (c.title.length > LIMITS.chapter)
      warn.push(
        `The name of chapter ${i + 1} has ${c.title.length} letters, up to ${LIMITS.chapter} fit into the list on a phone.`,
      );
    if (!c.blocks.length) warn.push(`${nameOf(c, i)} is empty.`);
    if (ids.indexOf(c.id) !== i) stop.push(`Two chapters have the address "${c.id}".`);
  });
  const heads = new Set(ids);
  for (const c of a.chapters)
    c.blocks.filter(b => kindOf(b) === 'heading').forEach((_, i) => heads.add(`${c.id}-${i + 1}`));
  const text = JSON.stringify([a.chapters, a.sources]);
  for (const [, k] of text.matchAll(/\]\(\^([^)]+)\)/g))
    if (!a.sources[k]) stop.push('A link in the text has lost its window. Remove it and make it again.');
  for (const [, k] of text.matchAll(/\]\(#([^)]+)\)/g))
    if (!heads.has(k)) stop.push(`A link leads to the chapter "${k}", which is not there any more.`);
  for (const n of photosIn(a)) if (!a.photos[n]) stop.push(`The photo ${n} is not known to the article.`);
  for (const b of blocksIn(a)) {
    const t = plain(b.caption || '');
    if (t.length > LIMITS.caption)
      warn.push(`A caption has ${t.length} letters, up to ${LIMITS.caption} are easy to read: "${t.slice(0, 30)}…"`);
    const [w, h] = (b.photo && a.photos[b.photo]) || [];
    if (b.kind === 'photo' && w && (w / h < LIMITS.photoForm[0] || w / h > LIMITS.photoForm[1]))
      warn.push('A very long or very wide photo is shown cropped. It opens whole.');
  }
  return { stop: [...new Set(stop)], warn: [...new Set(warn)] };
};
