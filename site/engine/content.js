/* what can be said about an article without a page: only functions over its data, nothing of the browser. The site uses them, the build (scripts/build.mjs) uses them, and an editor can use them too */
export { START, photoFile, plain, kindOf, faceOf, searchText, chapterCount };

/* a new number starts the site anew once on every device: the photos load again, the reading place and the first hint are forgotten. The chosen theme stays (core.js) */
const START = 6;
/* the addresses of the light copies of a photo, counted from the root of the site. scripts/images.mjs makes them */
const photoFile = (name, wide = '') => `media/web/${name}${wide && '-' + wide}.webp?${START}`;
/* the text without its markup */
const plain = t => t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

/* what a block says and shows in search, by its kind */
const says = {
  text: b => b,
  heading: b => b.text,
  photos: b => b.photos.map(x => x.caption).join(' '),
  bars: b => b.title + ': ' + b.rows.map(r => r[0] + ' ' + r[2]).join(', '),
  table: b =>
    b.rows
      .slice(1)
      .map(r => r.join(', '))
      .join('; '),
};
const shows = {
  photo: b => ({ photo: b.photo }),
  photos: b => ({ photo: b.photos[0].photo }),
  video: b => ({ photo: 'p_' + b.video }),
  youtube: b => ({ youtube: b.id }),
  compare: b => ({ photo: b.photos[1] }),
};
const kindOf = b => (typeof b === 'string' ? 'text' : b.kind);
/* the picture of a chapter in the list: its first own photo. One from YouTube is taken only when there is no other, it is not always there */
const faceOf = c => {
  const L = c.blocks.map(b => shows[kindOf(b)]?.(b)).filter(Boolean);
  return L.find(p => p.photo) || L[0];
};
/* the text of an article for search: by chapters, at = the number of the block, -1 is the title of the chapter */
const searchText = article =>
  article.chapters.map(c => ({
    id: c.id,
    title: c.title,
    found: [
      { at: -1, kind: 'title', says: c.title },
      ...c.blocks.flatMap((b, at) => {
        const kind = kindOf(b),
          text = says[kind] ? says[kind](b) : b.caption;
        return text ? [{ at, kind, says: plain(text), ...shows[kind]?.(b) }] : [];
      }),
    ],
  }));

const chapterCount = a => a.chapters + (a.chapters === 1 ? ' chapter' : ' chapters');
