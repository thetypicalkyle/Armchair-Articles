/* names in addresses: always small Latin letters, also for a Russian title */
export { slug, renameChapters };

const LATIN = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  ґ: 'g',
  д: 'd',
  е: 'e',
  ё: 'e',
  є: 'ye',
  ж: 'zh',
  з: 'z',
  и: 'i',
  і: 'i',
  ї: 'yi',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'sch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  ß: 'ss',
  ł: 'l',
  ø: 'o',
  æ: 'ae',
};
/* taken = the names that are used already */
const slug = (t, taken = [], other = 'chapter') => {
  const words = [...(t || '').toLowerCase()]
      .map(c => LATIN[c] ?? c)
      .join('')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, ''),
    short =
      words.length > 32
        ? words
            .slice(0, 33)
            .replace(/-[^-]*$/, '')
            .slice(0, 32)
        : words,
    /* a version has an address like this: /moon/v2/, and a name of digits alone says nothing */
    name = !short || /^(v?\d+)$/.test(short) ? other + (short && '-' + short) : short;
  let out = name;
  for (let n = 2; taken.includes(out); n++) out = `${name}-${n}`;
  return out;
};
/* chapters that got a name from their number when they were made (auto) get one from their title before they are published for the first time. Links inside the article go along */
const renameChapters = (article, auto) => {
  let text = JSON.stringify(article);
  const names = article.chapters.map(c => c.id);
  for (const c of article.chapters) {
    if (!auto?.includes(c.id) || !c.title) continue;
    const next = slug(
      c.title,
      names.filter(n => n !== c.id),
    );
    names[names.indexOf(c.id)] = next;
    text = text
      .replaceAll(`](#${c.id})`, `](#${next})`)
      .replaceAll(`](#${c.id}-`, `](#${next}-`)
      .replace(`{"id":"${c.id}"`, `{"id":"${next}"`);
  }
  return JSON.parse(text);
};
