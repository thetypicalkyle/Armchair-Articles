/* An article as a file, site/articles/<id>/v<version>.json. Only text goes in and out, so an editor in a browser can use the same functions */
/* the line of an article in the list: all the home page and a chat need to know. files = the addresses of its text and of its search text, covers = of the two pictures of its cover, large and small */
export const entryOf = ({ id, version, first }, article, files, covers) => ({
  id,
  version,
  ...(first && { first }),
  title: article.title,
  words: article.words,
  date: [
    article.date,
    new Date(article.date + 'T12:00Z').toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
  ],
  language: article.language,
  chapters: article.chapters.length,
  cover: { photo: article.cover.photo, ...covers },
  ...files,
});
/* the names of all photos an article shows, its cover first */
export const photosIn = article =>
  [
    ...new Set([
      article.cover.photo,
      ...article.chapters.flatMap(c =>
        c.blocks.flatMap(b => [b.photo, b.video && 'p_' + b.video, ...(b.photos || []).map(x => x.photo || x)]),
      ),
      ...Object.values(article.sources).flatMap(s => (s.notes || []).map(n => n.photo)),
    ]),
  ].filter(Boolean);
/* the file as it is written: one line for every paragraph, photo and source, so that a change is easy to see in the history */
export const asText = article => {
  const J = JSON.stringify,
    rows = (L, n) => L.map(x => ' '.repeat(n) + x).join(',\n'),
    table = (o, n) =>
      `{\n${rows(
        Object.entries(o).map(([k, v]) => J(k) + ': ' + J(v)),
        n,
      )}\n${' '.repeat(n - 1)}}`,
    chapter = ({ blocks, ...c }) =>
      `  {\n${rows(
        Object.entries(c).map(([k, v]) => J(k) + ': ' + J(v)),
        3,
      )},\n   "blocks": [\n${rows(blocks.map(J), 4)}\n   ]\n  }`,
    { chapters, sources, photos, ...rest } = article;
  return `{\n${rows(
    [
      ...Object.entries(rest).map(([k, v]) => J(k) + ': ' + J(v)),
      `"chapters": [\n${chapters.map(chapter).join(',\n')}\n ]`,
      `"sources": ${table(sources, 2)}`,
      `"photos": ${table(photos, 2)}`,
    ],
    1,
  )}\n}\n`;
};
