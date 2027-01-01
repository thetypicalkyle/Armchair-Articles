// What the site is made of: the pages, the code in one file, the styles in one file, the articles. The preview (server.mjs) makes them anew for every request, publish.mjs writes them to a folder, so both are the same thing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, host, need } from './tools.mjs';
import { searchText } from '../site/engine/content.js';
import { dateOf, entryOf } from './article.js';
import { pagesOf, makeEditor, makeLost, makeWay } from './page.js';
const SITE = path.join(ROOT, 'site'),
  read = f => fs.readFileSync(path.join(SITE, f), 'utf8');
/* the oldest browsers: rules/engineering.md */
const TARGET = ['safari15.4', 'chrome105', 'firefox121'],
  small = (text, loader) =>
    need('esbuild').transformSync(text, {
      loader,
      minify: true,
      charset: 'utf8',
      target: TARGET,
      legalComments: 'none',
    }).code;
/* the files of site/engine in one. What starts the site is start.js, and every file names the others it needs. The names at the top level stay as they are also in the small version: the check speaks to the page through them */
const code = start =>
  "'use strict';\n" +
  need('esbuild').buildSync({
    entryPoints: [path.join(SITE, start)],
    bundle: true,
    write: false,
    format: 'esm',
    charset: 'utf8',
    logLevel: 'error',
  }).outputFiles[0].text;
const STYLE = /<link rel="stylesheet" href="(style\/[^"]+)">\n?/g;

/* an address that changes with the content of its file, so a reader never gets an old one and never loads the same one twice */
const dated = (f, content) => f + '?' + crypto.createHash('sha256').update(content).digest('hex').slice(0, 8);
/* every article with its data and its files. It can have several versions: version = the one readers get */
export const articles = () =>
  JSON.parse(read('articles/list.json')).map(item => {
    const out = {},
      files = version => {
        const name = `articles/${item.id}/v${version}`,
          article = JSON.parse(read(name + '.json')),
          mine = {
            [name + '.json']: JSON.stringify(article),
            [name + '.search.json']: JSON.stringify(searchText(article)),
          },
          [file, search] = Object.entries(mine).map(x => dated(...x));
        Object.assign(out, mine);
        return [article, { file, search }];
      },
      [article, now] = files(item.version),
      picture = end => {
        const f = `media/web/${item.id}-${end}`;
        return fs.existsSync(path.join(SITE, f)) ? dated(f, fs.readFileSync(path.join(SITE, f))) : '';
      },
      covers = { large: picture('cover.webp'), small: picture('cover-400.webp') },
      entry = entryOf(item, article, now, covers);
    if (item.versions)
      entry.versions = item.versions.map(v => {
        const [a, f] = files(v.version);
        return { ...v, date: dateOf(v.date), title: a.title, chapters: a.chapters.length, ...f };
      });
    /* not for everyone (site/editor/places.js) */
    for (const k of ['way', 'seen', 'no']) if (item[k] !== undefined) entry[k] = item[k];
    return { article, out, card: picture('card.jpg'), entry };
  });
/* the programs of the editor that come from others. They don't change, so they are made once */
const LIBRARIES = {
  'edit/pdf.js': 'pdfjs-dist/build/pdf.mjs',
  'edit/pdf.worker.js': 'pdfjs-dist/build/pdf.worker.mjs',
  'edit/film.js': 'mediabunny',
};
let libraries = null;
const editorFiles = version => {
  const js = code('editor/start.js'),
    css = read('editor/edit.css');
  if (!libraries) {
    libraries = {};
    for (const [f, from] of Object.entries(LIBRARIES))
      libraries[f] = need('esbuild').buildSync({
        stdin: { contents: `export * from '${from}'`, resolveDir: ROOT },
        ...{
          bundle: true,
          write: false,
          minify: true,
          format: 'esm',
          charset: 'utf8',
          target: TARGET,
          logLevel: 'error',
        },
      }).outputFiles[0].text;
  }
  return {
    ...libraries,
    'edit/edit.js': version ? small(js, 'js') : js,
    'edit/edit.css': version ? small(css, 'css') : css,
  };
};
/* all files that are made and not copied: { path: text }. version = for publishing: smaller, and with the version in the addresses */
export const build = (version = '') => {
  const all = articles(),
    list = all.map(a => a.entry).filter(a => !a.seen),
    aside = all.map(a => a.entry).filter(a => a.seen),
    cards = Object.fromEntries(all.map(a => [a.entry.id, a.card])),
    { live = '' } = host(),
    base = version && live ? new URL(live).pathname : '/',
    app = code('engine/start.js'),
    plain = read('index.html'),
    /* in the build the styles are one file */
    template = version
      ? plain
          .replace(STYLE, '')
          .replace('</head>', `<link rel="stylesheet" href="style.css?v=${version}">\n</head>`)
          .replace('app.js"', `app.js?v=${version}"`)
      : plain,
    what = { list, aside, cards, live, version },
    out = {
      ...pagesOf(template, what),
      'app.js': version ? small(app, 'js') : app,
      ...editorFiles(version),
      'edit/index.html': makeEditor(template, what),
      'edit/way.js': makeWay(base),
      '404.html': makeLost(base),
      /* what the editor needs to write the pages: the template and the list */
      'edit/template.html': template,
      'edit/site.json': JSON.stringify({ live, list, aside, cards }),
    };
  for (const a of all) Object.assign(out, a.out);
  /* in the build the styles lie one folder higher, so the way to the fonts is shorter */
  if (version)
    out['style.css'] = small([...plain.matchAll(STYLE)].map(m => read(m[1])).join('\n'), 'css').replaceAll(
      'url(../',
      'url(',
    );
  return out;
};
