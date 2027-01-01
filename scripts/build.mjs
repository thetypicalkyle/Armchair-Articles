// What the site is made of: the pages, the code in one file, the styles in one file, the articles. The preview (server.mjs) makes them anew for every request, publish.mjs writes them to a folder, so both are the same thing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, host, need } from './tools.mjs';
import { searchText } from '../site/engine/content.js';
import { entryOf } from './article.js';
import { makePage } from './page.js';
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
const code = () =>
  "'use strict';\n" +
  need('esbuild').buildSync({
    entryPoints: [path.join(SITE, 'engine/start.js')],
    bundle: true,
    write: false,
    format: 'esm',
    charset: 'utf8',
    logLevel: 'error',
  }).outputFiles[0].text;
const STYLE = /<link rel="stylesheet" href="(style\/[^"]+)">\n?/g;

/* an address that changes with the content of its file, so a reader never gets an old one and never loads the same one twice */
const dated = (f, content) => f + '?' + crypto.createHash('sha256').update(content).digest('hex').slice(0, 8);
/* every article with its data and its files */
export const articles = () =>
  JSON.parse(read('articles/list.json')).map(item => {
    const name = `articles/${item.id}/v${item.version}`,
      article = JSON.parse(read(name + '.json')),
      out = { [name + '.json']: JSON.stringify(article), [name + '.search.json']: JSON.stringify(searchText(article)) },
      [file, search] = Object.entries(out).map(x => dated(...x)),
      picture = end => {
        const f = `media/web/${item.id}-${end}`;
        return fs.existsSync(path.join(SITE, f)) ? dated(f, fs.readFileSync(path.join(SITE, f))) : '';
      },
      covers = { large: picture('cover.webp'), small: picture('cover-400.webp') };
    return { article, out, card: picture('card.jpg'), entry: entryOf(item, article, { file, search }, covers) };
  });

/* all files that are made and not copied: { path: text }. version = for publishing: smaller, and with the version in the addresses */
export const build = (version = '') => {
  const all = articles(),
    list = all.map(a => a.entry),
    app = code(),
    template = read('index.html'),
    page = one => {
      const { card } = all.find(a => a.entry === one) || all[0];
      let t = makePage(template, { list, one, card, live: host().live, version, hidden: !!version });
      if (version)
        t = t
          .replace(/<link rel="stylesheet" href="(\.\.\/)?style\/[^"]+">\n?/g, '')
          .replace('</head>', `<link rel="stylesheet" href="${one ? '../' : ''}style.css?v=${version}">\n</head>`)
          .replace('app.js"', `app.js?v=${version}"`);
      return t;
    },
    out = { 'index.html': page(null), 'app.js': version ? small(app, 'js') : app };
  for (const { entry, out: files } of all) Object.assign(out, files, { [entry.id + '/index.html']: page(entry) });
  /* in the build the styles lie one folder higher, so the way to the fonts is shorter */
  if (version)
    out['style.css'] = small([...template.matchAll(STYLE)].map(m => read(m[1])).join('\n'), 'css').replaceAll(
      'url(../',
      'url(',
    );
  return out;
};
