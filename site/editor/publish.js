/* publishing: the article, its photos, the list and all pages go to the site in one step. The pages are written by the same code as when the whole site is built (scripts/page.js) */
import { dateOf, entryOf, mediaIn, photosIn } from '../../scripts/article.js';
import { pagesOf } from '../../scripts/page.js';
import { photoFile, searchText } from '../engine/content.js';
import { el, own, ROOT } from '../engine/core.js';
import { ARTICLES } from '../engine/library.js';
import { escapeHtml } from '../engine/text.js';
import { problemsOf } from './check.js';
import { shownData } from './chapterdesk.js';
import { makeCover } from './covers.js';
import { coverOf, refreshEntry } from './shelfdata.js';
import { askKey, commit, readFile, treeOf } from './github.js';
import { LIMITS } from './limits.js';
import { fieldsOf, openPanel, tell, working } from './parts.js';
import { flush, stateOf } from './session.js';
import { fileOf, keepDraft, theKey } from './store.js';
export { openPublish, takeOff, chooseVersion, published };

/* what the rest of the editor does when an article has gone to the site */
const published = { done: () => {}, renamed: () => {} };
const dated = async (f, content) => {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : await content.arrayBuffer(),
    sum = await crypto.subtle.digest('SHA-256', bytes);
  return f + '?' + [...new Uint8Array(sum, 0, 4)].map(b => b.toString(16).padStart(2, '0')).join('');
};
const stampNow = () => new Date().toISOString().replace(/\D/g, '').slice(0, 14);
/* what the site is now, from GitHub itself: the page in the browser can be older */
const siteAt = async head => {
  const [site, template] = await Promise.all([readFile('edit/site.json', head), readFile('edit/template.html', head)]);
  return { ...JSON.parse(site), template };
};
/* the pages and the list for a changed site */
const pagesFor = ({ live, list, cards, template }) => {
  const version = stampNow();
  return {
    version,
    files: Object.entries({
      ...pagesOf(template, { live, list, cards, version }),
      'edit/site.json': JSON.stringify({ live, list, cards }),
      'version.txt': version,
    }).map(([path, text]) => ({ path, text })),
  };
};
/* the files of an article that are only on this device */
const ownFiles = (data, id) => {
  const names = [
    ...photosIn(data).flatMap(n => ['', 900, 300].map(w => photoFile(n, w).split('?')[0])),
    ...mediaIn(data),
    ...['cover.webp', 'cover-400.webp', 'card.jpg'].map(e => `media/web/${id}-${e}`),
  ];
  return [...new Set(names)].filter(n => own.has(n));
};
/* no = the version this becomes, says = what has changed in it, asked by the reader */
const send = async (d, { no, says, main }, word) => {
  const data = shownData(d);
  if (!coverOf(d.id, data)) await makeCover(d.id, data);
  const mine = ownFiles(data, d.id),
    name = `articles/${d.id}/v${no}`,
    text = JSON.stringify(data),
    search = JSON.stringify(searchText(data)),
    [file, found] = [await dated(name + '.json', text), await dated(name + '.search.json', search)],
    face = {};
  for (const e of ['cover.webp', 'cover-400.webp', 'card.jpg'])
    face[e] = await dated(`media/web/${d.id}-${e}`, await fileOf(`media/web/${d.id}-${e}`));
  let version,
    entry,
    count = 0;
  await commit(
    'main',
    `Editor: ${d.id}, version ${no}`,
    async head => {
      const site = await siteAt(head),
        there = await treeOf(head),
        was = site.list.find(a => a.id === d.id),
        /* a photo has its name from what is in it, so one that is there is the same one. Covers keep their names */
        needed = mine.filter(n => !there[n] || /-(cover(-400)?\.webp|card\.jpg)$/.test(n)),
        size = Object.values(there).reduce((a, x) => a + (x.size || 0), 0);
      if (!was && there[d.id + '/index.html'])
        throw Error('Something else is at this address already. Choose another one in "Title, date and cover".');
      if (size > LIMITS.site * 0.97)
        throw Error('The site is full: GitHub allows 1 GB. Long videos can move to YouTube.');
      const line = {
          version: no,
          date: dateOf(new Date().toISOString().slice(0, 10)),
          ...(says && { says }),
          title: data.title,
          chapters: data.chapters.length,
          file,
          search: found,
        },
        first = {
          version: was?.version,
          date: was?.date,
          title: was?.title,
          chapters: was?.chapters,
          file: was?.file,
          search: was?.search,
        },
        versions = [...(was?.versions || (was ? [first] : [])).filter(v => v.version !== no), line].sort(
          (a, b) => a.version - b.version,
        );
      /* readers get this version, or the one before stays the main one */
      const cover = { large: face['cover.webp'], small: face['cover-400.webp'] },
        fresh = entryOf({ id: d.id, version: no, first: was?.first }, data, { file, search: found }, cover);
      entry = main || !was ? fresh : { ...was };
      if (versions.length > 1) entry.versions = versions;
      site.list = was ? site.list.map(a => (a.id === d.id ? entry : a)) : [...site.list, entry];
      if (main || !was) site.cards[d.id] = face['card.jpg'];
      const pages = pagesFor(site);
      version = pages.version;
      const blobs = [];
      for (const n of needed) blobs.push({ path: n, blob: await fileOf(n) });
      count = blobs.length;
      return [...pages.files, { path: name + '.json', text }, { path: name + '.search.json', text: search }, ...blobs];
    },
    n => word.say(`Sending photos and files, ${n} of ${count}`),
  );
  return { version, entry, data };
};
/* GitHub needs about a minute to show what it has got */
const watchSite = (version, word, done) => {
  const from = performance.now(),
    look = async () => {
      const t = await fetch(`${ROOT}version.txt?${Date.now()}`, { cache: 'no-store' })
        .then(r => r.text())
        .catch(() => '');
      if (t.trim() >= version) return done(true);
      if (performance.now() - from > 6e5) return done(false);
      word.say('GitHub is putting it on the site. This takes about a minute');
      setTimeout(look, 4000);
    };
  setTimeout(look, 8000);
};
const list = (L, cls) =>
  L.length ? `<ul class="${cls}">${L.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul>` : '';
const openPublish = async a => {
  await flush();
  const { draft: d, is } = stateOf(a);
  if (!d || is === 'same') return tell('Nothing has changed since it was published.');
  const { stop, warn } = problemsOf(
      d.article,
      ARTICLES.some(x => x !== a && x.id === a.id),
    ),
    numbers = (a.versions || (d.base ? [{ version: a.version }] : [])).map(v => v.version),
    top = Math.max(0, ...numbers),
    body = el('div', 'plain');
  body.innerHTML =
    (stop.length ? `<p>This has to be put right first:</p>${list(stop, 'stop')}` : '') +
    (warn.length
      ? `<p>${stop.length ? 'And worth a look' : 'Worth a look, but not in the way'}:</p>${list(warn, 'warn')}`
      : '');
  const fields =
      d.base && !stop.length
        ? fieldsOf(
            [
              {
                k: 'no',
                says: 'Publish as',
                kind: 'pick',
                options: [
                  [String(a.version), `Version ${a.version}, with the changes`],
                  [String(top + 1), `New version ${top + 1}, the old one stays readable`],
                ],
                changed: (v, api) => show(v, api),
              },
              {
                k: 'says',
                says: 'What has changed',
                kind: 'text',
                hint: 'Readers see it in the list of versions. Can stay empty',
              },
              {
                k: 'main',
                says: 'Readers get',
                kind: 'pick',
                options: [
                  ['yes', 'this version'],
                  ['', 'the one before, this one is in the list of versions'],
                ],
              },
            ],
            { no: d.as ? String(d.as) : String(a.version), says: d.says },
          )
        : null,
    show = (v, api) => {
      const fresh = +v > top;
      api.row('says').hidden = !fresh && numbers.length < 2;
      api.row('main').hidden = !fresh && +v === a.version;
    };
  if (fields) {
    body.append(fields.node);
    show(fields.values().no, fields);
  }
  if (!stop.length && !d.base)
    body.append(el('p', '', `The article gets the address <b>${escapeHtml(ROOT + d.id)}/</b> and comes to the wheel.`));
  openPanel({
    title: stop.length ? 'Not ready yet' : 'Publish',
    body,
    buttons: stop.length
      ? []
      : [
          {
            says: 'Publish',
            main: true,
            run: () => {
              const v = fields?.values() || { no: '1', main: 'yes' };
              start(a, d, {
                no: +v.no,
                says: v.says?.trim(),
                main: +v.no === a.version || v.main === 'yes' || !d.base,
              });
            },
          },
        ],
  });
};
const start = async (a, d, how) => {
  if (!theKey() && !(await askKey())) return;
  const word = working('Getting it ready'),
    from = Date.now();
  try {
    const { version, entry } = await send(d, how, word);
    d.published = from;
    d.base = entry.version;
    delete d.as;
    delete d.says;
    /* the names of the chapters are fixed from now on */
    const fixed = shownData(d);
    d.auto = [];
    if (JSON.stringify(fixed) !== JSON.stringify(d.article)) {
      d.article.sources = fixed.sources;
      fixed.chapters.forEach((c, i) => Object.assign(d.article.chapters[i], c));
      published.renamed();
    }
    Object.assign(a, { version: entry.version, versions: entry.versions, file: entry.file, search: entry.search });
    refreshEntry(a, d.article);
    await keepDraft(d);
    published.done();
    watchSite(version, word, ok =>
      ok
        ? (word.end(),
          tell('It is on the site.', { says: 'Open', run: () => window.open(`${ROOT}${d.id}/`, '_blank') }))
        : word.end('GitHub needs longer than usual. The article is there, it will come by itself.'),
    );
  } catch (e) {
    word.end(e.message);
    if (e.status === 401 || e.status === 403) askKey();
  }
};
/* another version becomes the one readers get. Nothing else changes */
const chooseVersion = async (a, no) => {
  if (!theKey() && !(await askKey())) return;
  const word = working('Changing the version');
  let version, entry;
  try {
    await commit('main', `Editor: ${a.id}, readers get version ${no}`, async head => {
      const site = await siteAt(head),
        was = site.list.find(x => x.id === a.id),
        v = was?.versions?.find(x => x.version === no);
      if (!v) throw Error('This version is not on the site.');
      const data = JSON.parse(await readFile(v.file.split('?')[0], head));
      entry = {
        ...entryOf(
          { id: a.id, version: no, first: was.first },
          data,
          { file: v.file, search: v.search },
          { large: was.cover.large, small: was.cover.small },
        ),
        versions: was.versions,
      };
      site.list = site.list.map(x => (x.id === a.id ? entry : x));
      const pages = pagesFor(site);
      version = pages.version;
      return pages.files;
    });
    Object.assign(a, { version: entry.version });
    watchSite(version, word, () => word.end(`Readers get version ${no} now.`));
  } catch (e) {
    word.end(e.message);
  }
};
/* takes an article off the site. Its text stays here as a draft, and its files stay in the history of the repository */
const takeOff = a => {
  openPanel({
    title: 'Take it off the site?',
    body: el(
      'p',
      'plain',
      `"${escapeHtml(a.title)}" leaves the wheel, the search and its address. The text stays here in the editor and can be published again.`,
    ),
    buttons: [
      {
        says: 'Take it off',
        main: true,
        run: async () => {
          if (!theKey() && !(await askKey())) return false;
          const word = working('Taking it off the site');
          let version;
          try {
            await commit('main', `Editor: ${a.id} is off the site`, async h => {
              const site = await siteAt(h),
                there = await treeOf(h);
              if (site.list.length < 2) throw Error('The last article has to stay, a site without one shows nothing.');
              site.list = site.list.filter(x => x.id !== a.id);
              delete site.cards[a.id];
              const pages = pagesFor(site);
              version = pages.version;
              return [
                ...pages.files,
                ...Object.keys(there)
                  .filter(p => p.startsWith(a.id + '/'))
                  .map(path => ({ path, gone: true })),
              ];
            });
          } catch (e) {
            word.end();
            throw e;
          }
          const { draft } = stateOf(a),
            d = draft || { key: crypto.randomUUID(), id: a.id, article: a.data };
          Object.assign(d, { base: 0, published: 0, changed: Date.now() });
          await keepDraft(d);
          published.done();
          watchSite(version, word, () => word.end('It is off the site.'));
        },
      },
    ],
  });
};
