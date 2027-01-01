/* every kind of block: what the menu says about it, how a new one is made and what can be changed in it. An answer of make and edit is the block for the file (blocks.js), or nothing when the author has changed their mind */
import { el, photoUrl } from '../engine/core.js';
import { plain } from '../engine/content.js';
import { ARTICLES } from '../engine/library.js';
import { siteName } from '../engine/links.js';
import { LIMITS } from './limits.js';
import { cleanUrl, clockOf, seconds, sourceFields, videoOf, withSource } from './links.js';
import { addPdf, addPhoto, addSound, addVideo, photoByLink, pickFiles, PHOTOS } from './media.js';
import { fieldsOf, openPanel, tell } from './parts.js';
export { KINDS, makePhotos, photoPart, sayWrong };

const sayWrong = e => tell(e.message || 'Something went wrong.');
/* a panel that answers with its values */
const askFields = (title, F, from, check, main = 'Done') =>
  new Promise(done => {
    const fields = fieldsOf(F, from);
    let out = null;
    openPanel({
      title,
      body: fields.node,
      wide: F.some(f => f.wide),
      buttons: [
        {
          says: main,
          main: true,
          run: async () => {
            out = (await check(fields.values())) || null;
            return !!out;
          },
        },
      ],
      closed: () => done(out),
    });
  });
const need = (v, t) => {
  if (!v) throw Error(t);
  return v;
};
/* the sizes of photos belong to the article */
const withSize = (data, { name, size }) => {
  data.photos[name] = size;
  if (size[0] < LIMITS.photoWide)
    tell(`This photo is ${size[0]} pixels wide. From ${LIMITS.photoWide} on it looks sharp.`);
  return name;
};
const makePhotos = async (files, data) => {
  const names = [];
  for (const f of files) names.push(withSize(data, await addPhoto(f)));
  return names.length > 1
    ? { kind: 'photos', photos: names.map(photo => ({ photo })) }
    : { kind: 'photo', photo: names[0] };
};
/* a field for one photo: what is there now, a file, a picture from the clipboard or a link */
const photoPart = data => (now, set, f) => {
  const w = el(
      'div',
      'photo-part',
      '<div class="seen"></div><div><button type="button" class="quiet">Choose a photo</button><button type="button" class="quiet drop">Remove</button><input type="text" placeholder="or paste a picture or its link here"></div>',
    ),
    [choose, drop] = w.querySelectorAll('button'),
    link = w.querySelector('input'),
    show = v => {
      w.firstChild.replaceChildren(...(v ? [Object.assign(el('img'), { src: photoUrl(v), alt: '' })] : []));
      drop.hidden = !v;
      choose.textContent = v ? 'Choose another' : 'Choose a photo';
    },
    take = async blob => {
      const name = withSize(data, await addPhoto(blob));
      set(name);
      show(name);
    };
  w.show = show;
  choose.onclick = async () => {
    const [x] = await pickFiles(PHOTOS);
    if (x) take(x).catch(sayWrong);
  };
  drop.onclick = () => {
    set('');
    show('');
  };
  link.onpaste = e => {
    const file = [...e.clipboardData.files].find(x => x.type.startsWith('image/'));
    if (!file) return;
    e.preventDefault();
    take(file).catch(sayWrong);
  };
  link.oninput = () => {
    const u = cleanUrl(link.value);
    if (u && /\.\w{3,}(\/|$)/.test(u))
      photoByLink(u)
        .then(take)
        .then(() => (link.value = ''))
        .catch(sayWrong);
  };
  w.ondragover = e => e.preventDefault();
  w.ondrop = e => {
    e.preventDefault();
    const x = e.dataTransfer.files[0];
    if (x) take(x).catch(sayWrong);
  };
  show(now[f.k]);
  return w;
};
const seenField = { k: 'alt', says: 'What is seen in it', hint: 'For those who can not see it. Can stay empty' },
  photoField = (data, k = 'photo', says = 'Photo') => ({ k, says, make: photoPart(data) }),
  textOf = t => plain(t || ''),
  /* typed words into markup: nothing in them is markup yet */
  safeText = t => (t || '').trim().replace(/([*[\]])/g, '\\$1'),
  sourceOf = (b, data) => ({ url: data.sources[b.source]?.url, named: data.sources[b.source]?.title }),
  put = (b, k, v) => {
    const { [k]: _, ...rest } = b;
    return v ? { ...rest, [k]: v } : rest;
  };

/* several rows of the same small fields, with a cross and a button for one more */
const rowsPart = (cols, says) => (now, set, f) => {
  const w = el('div', 'rows-part'),
    add = el('button', 'quiet', says);
  add.type = 'button';
  let L = (now[f.k] || []).map(r => [...r]);
  const keep = () => set(L),
    show = () => {
      w.replaceChildren(
        ...L.map((r, i) => {
          const row = el('div', 'one-row');
          cols.forEach((c, k) => {
            const x = el('input');
            x.placeholder = c;
            x.setAttribute('aria-label', c);
            x.value = r[k] ?? '';
            x.oninput = () => {
              r[k] = x.value;
              keep();
            };
            row.append(x);
          });
          const out = el('button', 'cross', '×');
          out.type = 'button';
          out.title = 'Remove this line';
          out.onclick = () => {
            L.splice(i, 1);
            keep();
            show();
          };
          row.append(out);
          return row;
        }),
        add,
      );
    };
  add.onclick = () => {
    L.push(cols.map(() => ''));
    keep();
    show();
    w.querySelectorAll('.one-row')[L.length - 1].querySelector('input').focus();
  };
  show();
  return w;
};
/* the photos of a set: their order, their captions */
const setPart = data => (now, set, f) => {
  const w = el('div', 'set-part'),
    L = now[f.k].map(x => ({ ...x })),
    add = el('button', 'quiet', 'Add photos');
  add.type = 'button';
  add.onclick = async () => {
    try {
      for (const x of await pickFiles(PHOTOS, true)) L.push({ photo: withSize(data, await addPhoto(x)) });
    } catch (e) {
      sayWrong(e);
    }
    show();
  };
  const small = (t, title, run, off) => {
    const b = el('button', 'cross', t);
    b.type = 'button';
    b.title = title;
    b.disabled = off;
    b.onclick = () => {
      run();
      show();
    };
    return b;
  };
  const show = () => {
    set(L);
    w.replaceChildren(
      ...L.map((x, i) => {
        const row = el('div', 'one-photo'),
          says = el('textarea');
        says.rows = 2;
        says.placeholder = 'Caption';
        says.value = textOf(x.caption);
        says.oninput = () => (x.caption = safeText(says.value));
        row.append(
          Object.assign(el('img'), { src: photoUrl(x.photo), alt: '' }),
          says,
          small('↑', 'Earlier', () => L.splice(i - 1, 0, ...L.splice(i, 1)), !i),
          small('↓', 'Later', () => L.splice(i + 1, 0, ...L.splice(i, 1)), i === L.length - 1),
          small('×', 'Remove', () => L.splice(i, 1)),
        );
        return row;
      }),
      add,
    );
  };
  show();
  return w;
};

const SHAPES = [
  ['', 'Wide, 16:9'],
  ['9:16', 'Upright, 9:16'],
  ['1:1', 'Square, 1:1'],
  ['4:3', '4:3'],
  ['21:9', '21:9'],
];
const videoFields = [
  {
    k: 'link',
    says: 'Link',
    hint: 'YouTube or Vimeo',
    place: 'https://',
    warn: t =>
      !t || videoOf(t)
        ? ''
        : 'Only YouTube and Vimeo let their videos play on other sites. Everything else can be a card',
  },
  { k: 'from', says: 'Starts at', hint: 'Such as 1:15. Empty means the beginning' },
  { k: 'to', says: 'Stops at', hint: 'Empty means the end' },
  { k: 'shape', says: 'Form', kind: 'pick', options: SHAPES },
];
const videoFrom = v => {
  const b = need(videoOf(v.link), 'This is not a link of a video on YouTube or Vimeo.'),
    from = v.from ? seconds(v.from) : b.from || 0,
    to = seconds(v.to);
  if (to && to <= from) throw Error('The video stops before it starts.');
  b.from = from;
  if (b.kind === 'youtube') b.to = to || 1e9;
  const shape = v.shape || b.shape;
  return shape ? { ...b, shape } : b;
};
const cardFields = data => [
  {
    k: 'form',
    says: 'What it is',
    kind: 'pick',
    options: [
      ['film', 'A film or a series'],
      ['book', 'A book'],
      ['page', 'A page on the internet'],
    ],
  },
  {
    k: 'url',
    says: 'Link',
    place: 'https://',
    hint: 'Netflix, a shop, any page',
    warn: t => (t && !cleanUrl(t) ? 'This is not an address yet' : ''),
  },
  { k: 'title', says: 'Title' },
  { k: 'by', says: 'Author, year', hint: 'A line under the title' },
  { k: 'text', says: 'A few words', kind: 'text' },
  photoField(data, 'photo', 'Picture or cover'),
];
const cardFrom = v => {
  const url = cleanUrl(v.url);
  if (v.url && !url) throw Error('The link is not an address.');
  const b = {
    kind: 'card',
    form: v.form,
    title: need(v.title?.trim() || (url && siteName(url)), 'A card needs a title or a link.'),
  };
  for (const [k, x] of Object.entries({ by: v.by?.trim(), text: v.text?.trim(), url, photo: v.photo })) if (x) b[k] = x;
  return b;
};
const whereFields = () => [
  {
    k: 'to',
    says: 'Article',
    kind: 'pick',
    options: ARTICLES.map(a => [a.id + '/', a.title || 'Untitled']),
  },
];
const barsFields = [
  { k: 'title', says: 'Title' },
  {
    k: 'rows',
    says: 'Bars',
    wide: true,
    hint: 'A number makes the length. The words stand beside the bar, such as 384 400 km',
    make: rowsPart(['Name', 'Number', 'Words'], 'Add a bar'),
  },
  ...sourceFields,
];
const numberOf = t =>
  parseFloat(
    String(t)
      .replace(/[\s\u00a0]/g, '')
      .replace(',', '.'),
  );
const barsFrom = (b, v, data) => {
  const rows = (v.rows || [])
    .filter(r => r.some(x => String(x ?? '').trim()))
    .map(([name, n, says]) => {
      const x = numberOf(n);
      if (!(x >= 0)) throw Error(`"${name || 'A bar'}" needs a number that is not below zero.`);
      return [String(name || '').trim(), x, String(says || '').trim() || String(n).trim()];
    });
  if (!rows.some(r => r[1] > 0)) throw Error('Bars need at least one number above zero.');
  return withSource({ ...b, kind: 'bars', title: (v.title || '').trim(), rows }, v, data);
};
const compareFields = data => [
  photoField(data, 'left', 'Left photo'),
  { k: 'leftSays', says: 'Its name', place: 'Before' },
  photoField(data, 'right', 'Right photo'),
  { k: 'rightSays', says: 'Its name', place: 'After' },
  ...sourceFields,
];
const compareFrom = (b, v, data) => {
  need(v.left && v.right, 'Both photos are needed.');
  const [w, h] = data.photos[v.left];
  return withSource(
    {
      ...b,
      kind: 'compare',
      photos: [v.left, v.right],
      labels: [v.leftSays?.trim() || 'Before', v.rightSays?.trim() || 'After'],
      ratio: +(w / h).toFixed(4),
    },
    v,
    data,
  );
};
/* what every block with a source and nothing else can change */
const onlySource = says => (b, data) => askFields(says, sourceFields, sourceOf(b, data), v => withSource(b, v, data));

/* make(data) and edit(b, data). quick = what happens with the nodes of writing itself (writing.js) */
const KINDS = {
  photo: {
    says: 'Photo',
    hint: 'several make a set',
    make: async data => {
      const L = await pickFiles(PHOTOS, true);
      return L.length ? makePhotos(L, data) : null;
    },
    edit: (b, data) =>
      askFields('Photo', [photoField(data), seenField, ...sourceFields], { ...b, ...sourceOf(b, data) }, v =>
        withSource(
          put({ ...b, photo: need(v.photo, 'Choose a photo, or delete the block.') }, 'alt', v.alt?.trim()),
          v,
          data,
        ),
      ),
  },
  photos: {
    edit: (b, data) =>
      askFields(
        'Set of photos',
        [
          {
            k: 'photos',
            says: 'The first one gives the form, the others are cut to it',
            wide: true,
            make: setPart(data),
          },
        ],
        b,
        v => {
          if (!v.photos.length) throw Error('Add a photo, or delete the block.');
          if (v.photos.length === 1) return { kind: 'photo', ...v.photos[0] };
          return { ...b, photos: v.photos.map(x => put(x, 'caption', x.caption)) };
        },
      ),
  },
  video: {
    says: 'Video file',
    hint: 'up to 24 MB, made smaller if needed',
    make: async data => {
      const [f] = await pickFiles('video/*');
      if (!f) return null;
      const { video, face } = await addVideo(f);
      data.photos[face.name] = face.size;
      return { kind: 'video', video };
    },
    edit: (b, data) =>
      askFields(
        'Video',
        [{ k: 'start', says: 'Starts at', hint: 'Such as 0:15' }, ...sourceFields],
        { start: clockOf(b.from), ...sourceOf(b, data) },
        v => withSource(put(b, 'from', seconds(v.start)), v, data),
      ),
  },
  youtube: {
    says: 'Video by link',
    hint: 'YouTube, Vimeo',
    make: () => askFields('Video by link', videoFields, {}, videoFrom, 'Add'),
    edit: b =>
      askFields(
        'Video by link',
        videoFields,
        {
          link:
            b.kind === 'vimeo'
              ? `https://vimeo.com/${b.id}${b.key ? '/' + b.key : ''}`
              : `https://www.youtube.com/watch?v=${b.id}`,
          from: clockOf(b.from),
          to: b.to < 1e8 ? clockOf(b.to) : '',
          shape: b.shape,
        },
        v => {
          const { kind, id, from, to, shape, key, ...rest } = b;
          return { ...rest, ...videoFrom(v) };
        },
      ),
  },
  card: {
    says: 'Film, book or page',
    hint: 'Netflix, a shop, any link',
    make: data => askFields('Film, book or page', cardFields(data), {}, cardFrom, 'Add'),
    edit: (b, data) => askFields('Film, book or page', cardFields(data), b, cardFrom),
  },
  article: {
    says: 'Another article',
    hint: 'a card that opens it',
    make: () => askFields('Another article', whereFields(), {}, v => ({ kind: 'article', to: v.to }), 'Add'),
    edit: b =>
      askFields('Another article', whereFields(), { to: b.to.split('#')[0] }, v => ({ kind: 'article', to: v.to })),
  },
  pdf: {
    says: 'PDF',
    hint: 'pages to look through',
    make: async data => {
      const [f] = await pickFiles('application/pdf,.pdf');
      if (!f) return null;
      const { faces, ...rest } = await addPdf(f);
      for (const x of faces) data.photos[x.name] = x.size;
      return { kind: 'pdf', ...rest, title: f.name.replace(/\.pdf$/i, '') };
    },
    edit: onlySource('PDF'),
  },
  sound: {
    says: 'Sound',
    hint: 'MP3, M4A',
    make: async () => {
      const [f] = await pickFiles('audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a');
      return f ? { kind: 'sound', ...(await addSound(f)) } : null;
    },
    edit: onlySource('Sound'),
  },
  compare: {
    says: 'Before and after',
    hint: 'two photos under a slider',
    make: data => askFields('Before and after', compareFields(data), {}, v => compareFrom({}, v, data), 'Add'),
    edit: (b, data) =>
      askFields(
        'Before and after',
        compareFields(data),
        { left: b.photos[0], right: b.photos[1], leftSays: b.labels[0], rightSays: b.labels[1], ...sourceOf(b, data) },
        v => compareFrom(b, v, data),
      ),
  },
  bars: {
    says: 'Bars',
    hint: 'numbers to compare',
    make: data =>
      askFields(
        'Bars',
        barsFields,
        {
          rows: [
            ['', '', ''],
            ['', '', ''],
          ],
        },
        v => barsFrom({}, v, data),
        'Add',
      ),
    edit: (b, data) => askFields('Bars', barsFields, { ...b, ...sourceOf(b, data) }, v => barsFrom(b, v, data)),
  },
  experiment: { edit: onlySource('Experiment') },
};
KINDS.vimeo = { edit: KINDS.youtube.edit };
