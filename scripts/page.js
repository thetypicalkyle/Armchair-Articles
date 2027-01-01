/* The pages of the site, all made from one template, site/index.html: the home page and one page for every article. Only text goes in and out, so an editor in a browser can write the same pages.
   A page differs from another in its title, in the card a chat shows for its link, in what it loads first, and in how far it lies from the root */
import { chapterCount } from '../site/engine/content.js';
const safe = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/* the letters of the language of an article: the files of the fonts it needs at once */
const LETTERS = {
  ru: ['title-cyrillic', 'text-cyrillic', 'text-latin'],
};
/* list = the lines of all articles (entryOf in article.js), one = the line of the article this page is for, card = the picture for a chat, live = the address of the site, version = of the site, hidden = search engines are asked to stay away, editor = the page of the editor, one folder deeper too, also = the line of an article that is not in the list and has its page here */
export function makePage(
  template,
  { list, one = null, card = '', live = '', version = '', hidden = false, editor = false, also = null },
) {
  const up = editor ? '../' : one ? '../'.repeat(one.id.split('/').length) : '',
    front = one || list[0],
    title = one ? one.title : 'Armchair Articles',
    about = `${front.date[1]}, ${chapterCount(front)} (${front.language.toUpperCase()})`,
    font = f => `<link rel="preload" as="font" type="font/woff2" href="fonts/${f}.woff2" crossorigin>`,
    head = [
      hidden && '<meta name="robots" content="noindex">',
      version && `<meta name="version" content="${version}">`,
      `<title>${safe(one ? title + ' · Armchair Articles' : editor ? 'Editor · ' + title : title)}</title>`,
      `<meta name="description" content="${safe(one ? about : front.title)}">`,
      /* the card of the link in a chat. It wants full addresses */
      `<meta property="og:site_name" content="Armchair Articles">`,
      `<meta property="og:type" content="${one ? 'article' : 'website'}">`,
      `<meta property="og:title" content="${safe(title)}">`,
      `<meta property="og:description" content="${safe(one ? about : front.title)}">`,
      live && `<meta property="og:url" content="${live}${one ? one.id + '/' : ''}">`,
      ...(live && card
        ? [
            `<meta property="og:image" content="${live + card}">`,
            `<meta property="og:image:width" content="1200">`,
            `<meta property="og:image:height" content="630">`,
            `<meta name="twitter:card" content="summary_large_image">`,
          ]
        : []),
      /* what the first screen needs starts to load at once, before the code has arrived. The picture is asked for in the same way as in covers.js, otherwise it would load twice */
      ...(editor
        ? []
        : one
          ? [
              ...(LETTERS[one.language] || ['text-latin']).map(font),
              `<link rel="preload" as="fetch" href="${one.file}" crossorigin>`,
            ]
          : [`<link rel="preload" as="fetch" href="${front.cover.large}" crossorigin fetchpriority="high">`]),
    ].filter(Boolean);
  return (
    template
      .replace('<title>Armchair Articles</title>', () => head.join('\n'))
      .replace('data-root=""', `data-root="${up}"`)
      /* text that is not run: the page may hold it without a permission in the security rules */
      .replace(
        /(<script type="application\/json" id="list">)(<\/script>)/,
        (_, a, z) => a + JSON.stringify(also ? [...list, also] : list).replace(/</g, '\\u003c') + z,
      )
      /* a page of an article lies one folder deeper */
      .replace(/\b(href|src)="(?![#/"]|[a-z]+:|\.\.)([^"]+)"/g, (_, k, v) => `${k}="${up + v}"`)
  );
}

/* the page of the editor: the same site with its own code, and with a list of other addresses it may speak to. key = the place where it publishes */
const MORE = {
  'connect-src':
    'blob: https://api.github.com https://upload.wikimedia.org https://images-assets.nasa.gov https://i.ytimg.com https://covers.openlibrary.org https://raw.githubusercontent.com https://images.unsplash.com',
  'img-src': 'blob:',
  'media-src': 'blob:',
  'form-action': "'self'",
};
export const makeEditor = (template, what) => {
  let t = makePage(template, { ...what, editor: true, hidden: true });
  for (const [k, v] of Object.entries(MORE))
    t = t.replace(new RegExp(`${k} ([^;"]*)`), (_, now) => `${k} ${now === "'none'" ? '' : now + ' '}${v}`);
  return t
    .replace("base-uri 'none'", "worker-src 'self' blob:; base-uri 'none'")
    .replace('data-root="../"', 'data-root="../" data-place="edit/"')
    .replace(/<script src="\.\.\/app\.js(\?[^"]*)?"><\/script>/, '<script src="../edit/edit.js$1"></script>')
    .replace(
      '</head>',
      `<link rel="stylesheet" href="../edit/edit.css${what.version && '?v=' + what.version}">\n</head>`,
    );
};
/* an address that doesn't exist. With /edit at its end it leads to the editor, to the same place. base = the path of the site */
export const makeLost = base => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Armchair Articles</title><meta name="color-scheme" content="light dark"><link rel="icon" href="${base}icon.ico?9">
<script src="${base}edit/way.js"></script>
<style>body{min-height:90vh;margin:0;display:grid;place-content:center;font:20px/1.6 Georgia,serif;text-align:center}a{color:inherit}</style></head>
<body><p>There is nothing at this address.<br><a href="${base}">Armchair Articles</a></p></body></html>
`;
export const makeWay = base => `/* the page 404.html: /edit after any address is the editor at the same place */
{
  const base = '${base}',
    m = /^(?:(.*)\\/)?edit\\/?$/.exec(location.pathname.slice(base.length));
  if (m && location.pathname.startsWith(base)) {
    const at = (m[1] || '').replace(/index\\.html$/, '').replace(/\\/?$/, '/');
    location.replace(base + 'edit/?at=' + encodeURIComponent((at === '/' ? '' : at) + location.hash));
  }
}
`;

/* the pages that show articles and everything they are made of. aside = the articles that are not for everyone: one that is given by link (seen = link) has a page at its own address (way), and only this page knows of it. The editor writes the same ones in the browser (site/editor/publish.js) */
export const pagesOf = (template, { list, aside = [], cards, live, version }) => {
  const page = (one, card, also) =>
      makePage(template, { list, one, card, live, version, also, hidden: !!version || !!also }),
    out = { 'index.html': page(null, cards[list[0].id]) },
    write = (a, card, also) => {
      out[a.id + '/index.html'] = page(a, card, also);
      for (const v of a.versions || [])
        if (v.version !== a.version)
          out[`${a.id}/v${v.version}/index.html`] = page({ ...a, ...v, id: `${a.id}/v${v.version}` }, card, also);
    };
  for (const a of list) write(a, cards[a.id]);
  for (const { way, no, ...a } of aside) {
    const line = { ...a, id: way };
    if (a.seen === 'link') write(line, cards[a.id], line);
  }
  return out;
};
