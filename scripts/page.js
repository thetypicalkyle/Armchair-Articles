/* The pages of the site, all made from one template, site/index.html: the home page and one page for every article. Only text goes in and out, so an editor in a browser can write the same pages.
   A page differs from another in its title, in the card a chat shows for its link, in what it loads first, and in how far it lies from the root */
import { photoFile, chapterCount } from '../site/engine/content.js';
const safe = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/* the letters of the language of an article: the files of the fonts it needs at once */
const LETTERS = {
  ru: ['title-cyrillic', 'text-cyrillic', 'text-latin'],
};
/* list = the lines of all articles (entryOf in article.js), one = the line of the article this page is for, card = the picture for a chat, live = the address of the site, version = of the site, hidden = search engines are asked to stay away */
export function makePage(template, { list, one = null, card = '', live = '', version = '', hidden = false }) {
  const up = one ? '../' : '',
    front = one || list[0],
    title = one ? one.title : 'Armchair Articles',
    about = `${front.date[1]}, ${chapterCount(front)} (${front.language.toUpperCase()})`,
    { photo, size } = front.cover,
    font = f => `<link rel="preload" as="font" type="font/woff2" href="fonts/${f}.woff2" crossorigin>`,
    head = [
      hidden && '<meta name="robots" content="noindex">',
      version && `<meta name="version" content="${version}">`,
      `<title>${safe(one ? title + ' · Armchair Articles' : title)}</title>`,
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
      /* what the first screen needs starts to load at once, before the code has arrived. The picture is asked for in the same way as in home.js, otherwise it would load twice */
      ...(one
        ? [
            ...(LETTERS[one.language] || ['text-latin']).map(font),
            `<link rel="preload" as="fetch" href="${one.file}" crossorigin>`,
          ]
        : [
            `<link rel="preload" as="image" imagesrcset="${photoFile(photo, 900)} 900w, ${photoFile(photo)} ${size[0]}w" imagesizes="700px" fetchpriority="high">`,
          ]),
    ].filter(Boolean);
  return (
    template
      .replace('<title>Armchair Articles</title>', () => head.join('\n'))
      .replace('data-root=""', `data-root="${up}"`)
      /* text that is not run: the page may hold it without a permission in the security rules */
      .replace(
        /(<script type="application\/json" id="list">)(<\/script>)/,
        (_, a, z) => a + JSON.stringify(list).replace(/</g, '\\u003c') + z,
      )
      /* a page of an article lies one folder deeper */
      .replace(
        /\b(href|src|imagesrcset)="(?![#/"]|[a-z]+:|\.\.)([^"]+)"/g,
        (_, k, v) => `${k}="${k === 'imagesrcset' ? v.replace(/(^|, )/g, '$1' + up) : up + v}"`,
      )
  );
}
