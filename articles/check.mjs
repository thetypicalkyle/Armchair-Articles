/* node check.mjs [folder with the photos of the site]: every link has a source, every address is there once, every photo and video is in the project or on the wish list */
import fs from 'node:fs';
import credits from './credits.mjs';
const M = (process.argv[2] || new URL('../site/media', import.meta.url).pathname) + '/',
  A = (await Promise.all(['one', 'two', 'three'].map(f => import(`./${f}.mjs`)))).flatMap(m => m.default),
  bad = [], want = [], ids = new Set(A.flatMap(a => a.chapters.map(c => `${a.slug}-${c.id}`)));
for (const a of A) {
  const t = JSON.stringify(a.chapters), used = new Set([...t.matchAll(/\]\(\^([^)]+)\)/g), ...t.matchAll(/"s":"(\w+)"/g)].map(m => m[1]));
  for (const k of used) if (!a.src[k]) bad.push(`${a.slug}: no source ${k}`);
  for (const k in a.src) if (!used.has(k)) bad.push(`${a.slug}: unused source ${k}`);
  for (const [, h] of t.matchAll(/\]\(#([^)]+)\)/g)) if (!ids.has(h)) bad.push(`${a.slug}: no chapter ${h}`);
  if (/[–—]/.test(t)) bad.push(a.slug + ': long dash');
  for (const b of [...Object.values(a.src).flatMap(s => (Array.isArray(s[2]) ? s[2] : [])), { ...(a.cover.img ? a.cover : { want: a.cover }) }, ...a.chapters.flatMap(c => c.b)]) {
    for (const f of [b.img, ...(b.cmp || [])]) if (f && !fs.existsSync(M + f + '.jpg') && !(credits[f] && fs.existsSync(new URL(`./media/${f}.jpg`, import.meta.url)))) bad.push(`${a.slug}: no photo ${f}`);
    if (b.video && !fs.existsSync(M + b.video + '.mp4')) bad.push(`${a.slug}: no video ${b.video}`);
    if (b.audio && !fs.existsSync(new URL(`./media/${b.audio}.m4a`, import.meta.url))) bad.push(`${a.slug}: no sound ${b.audio}`);
    if (b.want) want.push(`${a.slug}: ${b.want}`);
  }
  console.log(a.slug.padEnd(12), String(a.chapters.length).padStart(2), 'chapters', t.replace(/<[^>]+>/g, '').split(/\s+/).length, 'words');
}
const all = A.flatMap(a => [...a.chapters.flatMap(c => c.b), ...Object.values(a.src).flatMap(s => (Array.isArray(s[2]) ? s[2] : []))]);
const kinds = {};
for (const b of all) { const k = typeof b === 'string' ? 'text' : ['h', 'quote', 'list', 'img', 'want', 'video', 'yt', 'audio', 'cmp', 'sim', 'bars', 'table'].find(k => b[k] && !b.card) || 'card ' + b.card; kinds[k] = (kinds[k] || 0) + 1; }
console.log(kinds);
console.log(A.length, 'articles,', want.length, 'photos to find\n' + want.join('\n'));
console.log(bad.length ? 'WRONG\n' + bad.join('\n') : 'all fine');
