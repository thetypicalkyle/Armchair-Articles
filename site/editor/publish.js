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
import { fieldsOf } from './parts.js';
import { openPanel } from './window.js';
import { copyLink, tell, working } from './menus.js';
import { addMoment, forgetSame } from './moments.js';
import { gonePages, lineFor, place, seenPart, takeOut } from './places.js';
import { changeSeen } from './seen.js';
import { flush, save, stateOf } from './session.js';
import { fileOf, keepDraft, theKey } from './store.js';
export { openPublish, chooseVersion, published, connect, siteAt, pagesFor, watchSite };

/* what the rest of the editor does when an article has gone to the site */
const published = { busy: false, done: () => {}, renamed: () => {} };
const dated = async (f, content) => {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : await content.arrayBuffer(),
    sum = await crypto.subtle.digest('SHA-256', bytes);
  return f + '?' + [...new Uint8Array(sum, 0, 4)].map(b => b.toString(16).padStart(2, '0')).join('');
};
const stampNow = () => new Date().toISOString().replace(/\D/g, '').slice(0, 14);
/* what the site is now, from GitHub itself: the page in the browser can be older */
const siteAt = async head => {
  const [site, template] = await Promise.all([readFile('edit/site.json', head), readFile('edit/template.html', head)]);
  return { aside: [], ...JSON.parse(site), template };
};
/* the pages and the list for a changed site */
const pagesFor = ({ live, list, aside, cards, template }) => {
  const version = stampNow();
  return {
    version,
    files: Object.entries({
      ...pagesOf(template, { live, list, aside, cards, version }),
      'edit/site.json': JSON.stringify({ live, list, aside, cards }),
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
/* no = the version this becomes, says = what has changed in it, asked by the reader, main = readers get it, seen = who can see the article (places.js) */
const send = async (d, { no, says, main, seen }, word) => {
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
        old = takeOut(site, d.id),
        was = old?.entry,
        /* a photo has its name from what is in it, so one that is there is the same one. Covers keep their names */
        needed = mine.filter(n => !there[n] || /-(cover(-400)?\.webp|card\.jpg)$/.test(n)),
        size = Object.values(there).reduce((a, x) => a + (x.size || 0), 0);
      if (!was && (there[d.id + '/index.html'] || there[`${name}.json`]))
        throw Error('Something else is at this address already. Choose another one in "Cover and title".');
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
      entry = lineFor({ ...entry, way: was?.way }, seen);
      place(site, entry, old?.no ?? site.list.length);
      if (!site.list.length) throw Error('One article has to stay for everyone, a site without any shows nothing.');
      if (main || !was) site.cards[d.id] = face['card.jpg'];
      const pages = pagesFor(site);
      version = pages.version;
      const blobs = [];
      for (const n of needed) blobs.push({ path: n, blob: await fileOf(n) });
      count = blobs.length;
      return [
        ...pages.files,
        { path: name + '.json', text },
        { path: name + '.search.json', text: search },
        ...blobs,
        ...(was ? gonePages(there, was, pages.files) : []),
      ];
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
const list = L => `<ul>${L.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`;
const linkOf = a => `${location.origin}${ROOT}${a.way || a.id}/`;
/* one window for all of it: what is missing, who can see the article, and which version it becomes. It opens from the same word whatever state the article is in */
const openPublish = async a => {
  await flush();
  const { draft: d, is } = stateOf(a),
    changed = is === 'new' || is === 'changed',
    { stop, warn } = changed
      ? problemsOf(
          d.article,
          ARTICLES.some(x => x !== a && x.id === a.id),
        )
      : { stop: [], warn: [] },
    there = is !== 'new',
    was = (there && a.seen) || d?.seen || 'all',
    body = el('div', 'publish'),
    numbers = (a.versions || (there ? [{ version: a.version }] : [])).map(v => v.version),
    top = Math.max(0, ...numbers),
    send1 = changed && !stop.length,
    main = {
      says: send1 ? 'Publish' : 'Done',
      main: true,
      run: () => {
        if (!send1) return void (who.value() !== was && changeSeen(a, who.value()));
        const v = fields?.values() || { no: '1', main: 'yes' };
        start(a, d, {
          no: +v.no,
          says: v.says?.trim(),
          main: +v.no === a.version || v.main === 'yes' || !there,
          seen: who.value(),
        });
      },
    },
    /* the text is not ready to go out, but who sees the article can change at once */
    only = { says: 'Only change who can see it', run: () => void changeSeen(a, who.value()) },
    who = seenPart(was, now => {
      if (only.node) only.node.hidden = now === was;
    });
  if (stop.length) body.append(el('div', 'plain', list(stop)));
  if (there || !stop.length) body.append(who.node);
  const fields =
    there && send1
      ? fieldsOf(
          [
            {
              k: 'no',
              says: 'Publish as',
              kind: 'pick',
              options: [
                [String(a.version), `Version ${a.version}`],
                [String(top + 1), `New version ${top + 1}`],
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
                ['yes', 'This version'],
                ['', 'The one before'],
              ],
            },
          ],
          { no: String(d.as || a.version), says: d.says },
        )
      : null;
  const show = (v, api) => {
    const fresh = +v > top;
    api.row('says').hidden = !fresh && numbers.length < 2;
    api.row('main').hidden = !fresh && +v === a.version;
  };
  if (fields) {
    body.append(fields.node);
    show(fields.values().no, fields);
  }
  if (warn.length && !stop.length) body.append(el('div', 'worth', 'Worth a look:' + list(warn)));
  let under;
  if (there && was !== 'private') {
    under = el('p', '', '<button type="button">Copy the link</button>');
    under.firstChild.onclick = () => copyLink(linkOf(a));
  }
  openPanel({
    title: stop.length ? 'Not ready yet' : changed ? 'Publish' : 'Who can see it',
    body,
    under,
    buttons: stop.length && !there ? [] : [...(send1 && there ? [only] : []), main],
  });
  if (only.node) only.node.hidden = true;
};
/* GitHub has to know this browser. It is asked once and never again */
const connect = async () => !!theKey() || askKey();
const start = async (a, d, how) => {
  if (!(await connect())) return;
  await save('published');
  published.busy = true;
  published.done();
  const word = working('Getting it ready'),
    from = Date.now();
  try {
    const { version, entry } = await send(d, how, word);
    d.published = from;
    d.same = d.changed <= from;
    d.seen = how.seen;
    d.entry = entry;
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
    const { version: no, versions, file, search, seen, way } = entry;
    Object.assign(a, { version: no, versions, file, search, seen, way });
    refreshEntry(a, d.article);
    await forgetSame(d);
    await addMoment(d, 'published');
    await keepDraft(d);
    published.done();
    watchSite(version, word, ok => {
      published.busy = false;
      published.done();
      ok
        ? (word.end(),
          entry.seen === 'private'
            ? tell('It is published for you only. Just the editor shows it.')
            : tell('It is on the site.', { says: 'Open', run: () => window.open(linkOf(a), '_blank') }))
        : word.end('GitHub needs longer than usual. The article is there, it will come by itself.');
    });
  } catch (e) {
    published.busy = false;
    published.done();
    word.end(e.message);
    if (e.status === 401 || e.status === 403) askKey();
  }
};
/* another version becomes the one readers get. Nothing else changes */
const chooseVersion = async (a, no) => {
  if (!(await connect())) return;
  const word = working('Changing the version');
  let version, entry;
  try {
    await commit('main', `Editor: ${a.id}, readers get version ${no}`, async head => {
      const site = await siteAt(head),
        old = takeOut(site, a.id),
        was = old?.entry,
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
      entry = lineFor({ ...entry, way: was.way }, was.seen || 'all');
      place(site, entry, old.no);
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
