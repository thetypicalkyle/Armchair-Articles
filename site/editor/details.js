/* what an article has besides its text: title, address, date, language, cover */
import { el, photoUrl, PLACE, ROOT } from '../engine/core.js';
import { addFlap, flow, PICS } from '../engine/home.js';
import { ARTICLES } from '../engine/library.js';
import { chapter } from '../engine/state.js';
import { transition } from '../engine/motion.js';
import { visit } from '../engine/route.js';
import { makeCover, showAgain } from './covers.js';
import { coverOf, refreshEntry } from './shelfdata.js';
import { dateOf } from '../../scripts/article.js';
import { icon } from './icons.js';
import { sayWrong } from './kinds.js';
import { addPhoto, photoByLink, pickFiles, PHOTOS } from './media.js';
import { tell } from './menus.js';
import { LIMITS } from './limits.js';
import { slug } from './names.js';
import { wordsOf } from './parts.js';
import { openPanel, askSure } from './window.js';
import { draftFor, stateOf, touch } from './session.js';
import { addMoment, loseMoments } from './moments.js';
import { dropDraft, keepDraft } from './store.js';
export { newArticle, openCover, removeDraft };

const LANGUAGES = [
  ['en', 'English'],
  ['ru', 'Russian'],
  ['uk', 'Ukrainian'],
  ['de', 'German'],
  ['fr', 'French'],
  ['es', 'Spanish'],
  ['it', 'Italian'],
  ['pl', 'Polish'],
  ['pt', 'Portuguese'],
];
const longWord = t => {
  const w = (t || '').split(/[\s-]+/).find(x => x.length > LIMITS.word);
  return w ? `"${w}" is long and can break on a phone` : '';
};
/* today where the author is */
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
/* the cover as it stands on the home page, with its title and the line under it, and every part of it can be changed where it is: a press on the picture takes another one, a pull chooses which part is seen, the words are typed in place */
const coverPart = (data, id, fixed) => {
  const v = {
      title: data.title,
      id,
      date: data.date || today(),
      language: data.language,
      photo: data.cover.photo,
      at: data.cover.at || '50%',
    },
    taken = () => [...ARTICLES.map(a => a.id).filter(x => x !== id), ...LIMITS.taken],
    node = el(
      'div',
      'cover-sheet',
      `<div class="face" role="button" tabindex="0"><img alt="" hidden draggable="false"><span>${icon('add')}Choose a photo</span><button type="button" class="off-face" title="Without a photo" aria-label="Without a photo">${icon('bin')}</button></div>
      <textarea class="name" rows="1" placeholder="Title" aria-label="Title" data-first spellcheck="true"></textarea>
      <p class="facts"><span class="day"><button type="button" title="Date"></button><input type="date" tabindex="-1" aria-label="Date"></span><span class="tongue"></span></p>
      <p class="way-to"></p><p class="advice"></p>`,
    ),
    face = node.firstElementChild,
    [img, , off] = face.children,
    name = node.querySelector('.name'),
    [dayWord, day] = node.querySelector('.day').children,
    way = node.querySelector('.way-to'),
    advice = node.querySelector('.advice');
  let ownWay = false,
    ownTongue = fixed || !!data.title;
  const showFace = () => {
      img.hidden = off.hidden = !v.photo;
      face.classList.toggle('bare', !v.photo);
      face.title = v.photo ? 'Press for another photo, pull to choose the part that is seen' : '';
      if (!v.photo) return;
      const src = photoUrl(v.photo);
      if (img.getAttribute('src') !== src) img.src = src;
      img.style.objectPosition = `${v.at} ${data.photos[v.photo]?.[2] ?? 50}%`;
    },
    showDay = () => (dayWord.textContent = dateOf(v.date)[1]),
    fit = () => {
      name.style.height = 0;
      name.style.height = name.scrollHeight + 'px';
    },
    tongue = wordsOf(LANGUAGES, v.language, x => {
      v.language = x;
      ownTongue = true;
    }),
    takeFile = async blob => {
      const { name: n, size } = await addPhoto(blob);
      data.photos[n] = size;
      if (size[0] < LIMITS.photoWide) tell(`This photo is ${size[0]} pixels wide. From ${LIMITS.photoWide} on it is sharp.`);
      v.photo = n;
      v.at = '50%';
      showFace();
    },
    advise = () =>
      (advice.textContent =
        v.title.length > LIMITS.title
          ? `${v.title.length} letters. Up to ${LIMITS.title} look good on a phone`
          : longWord(v.title));
  node.querySelector('.tongue').append(tongue);
  if (fixed) way.textContent = `/${id}/`;
  else {
    const line = el('input');
    line.ariaLabel = 'Address';
    line.title = 'The end of the link';
    line.spellcheck = false;
    line.value = id || '';
    line.placeholder = 'address';
    line.oninput = () => {
      ownWay = true;
      v.id = line.value;
    };
    way.append('/', line, '/');
    way.set = t => (v.id = line.value = t);
    way.set(id || '');
  }
  name.value = v.title || '';
  name.oninput = () => {
    if (/\n/.test(name.value)) name.value = name.value.replace(/\s*\n\s*/g, ' ');
    v.title = name.value;
    fit();
    advise();
    if (!fixed && !ownWay) way.set(v.title.trim() ? slug(v.title, taken(), 'article') : '');
    /* a Russian title says what the language is */
    if (!ownTongue && v.title) {
      v.language = /[іїєґ]/i.test(v.title) ? 'uk' : /[а-яё]/i.test(v.title) ? 'ru' : data.language;
      tongue.show(v.language);
    }
  };
  name.onkeydown = e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    name.form.requestSubmit();
  };
  day.value = v.date;
  day.onchange = () => {
    if (!day.value) return;
    v.date = day.value;
    showDay();
  };
  dayWord.onclick = () => day.showPicker();
  /* a press or a pull */
  let pull = null;
  const choose = async () => {
    const [x] = await pickFiles(PHOTOS);
    if (x) takeFile(x).catch(sayWrong);
  };
  face.onpointerdown = e => {
    if (e.button || e.target.closest('.off-face')) return;
    pull = { x: e.clientX, at: parseFloat(v.at), far: false };
    face.setPointerCapture(e.pointerId);
  };
  face.onpointermove = e => {
    if (!pull || !v.photo) return;
    const d = e.clientX - pull.x,
      room = (img.naturalWidth / img.naturalHeight) * face.offsetHeight - face.offsetWidth;
    if (Math.abs(d) > 4) pull.far = true;
    if (!pull.far || room < 2) return;
    v.at = Math.round(Math.max(0, Math.min(100, pull.at - (d / room) * 100)) * 10) / 10 + '%';
    showFace();
  };
  face.onpointerup = () => {
    if (pull && !pull.far) choose();
    pull = null;
  };
  face.onpointercancel = () => (pull = null);
  face.onkeydown = e => {
    if (e.target !== face || !/^( |Enter)$/.test(e.key)) return;
    e.preventDefault();
    choose();
  };
  off.onclick = () => {
    v.photo = '';
    showFace();
  };
  node.ondragover = e => e.preventDefault();
  node.ondrop = e => {
    e.preventDefault();
    const x = e.dataTransfer.files[0];
    if (x) takeFile(x).catch(sayWrong);
  };
  node.onpaste = e => {
    const x = [...e.clipboardData.files].find(f => f.type.startsWith('image/')),
      u = e.clipboardData.getData('text/plain').trim();
    if (x) takeFile(x).catch(sayWrong);
    else if (/^https?:\/\/\S+$/.test(u)) photoByLink(u).then(takeFile).catch(sayWrong);
    else return;
    e.preventDefault();
  };
  showFace();
  showDay();
  advise();
  requestAnimationFrame(fit);
  return { node, values: () => v, taken };
};
/* the values go into the article. The answer: its address, in order */
const take = (v, data, taken, fixed, id) => {
  data.title = (v.title || '').trim();
  data.date = v.date || today();
  data.language = v.language;
  data.cover = { photo: v.photo || '', at: v.photo ? v.at || '50%' : '50%' };
  return fixed ? id : slug(v.id || data.title, taken(), 'article');
};

/* the page has landed: the cursor stands in the name of the chapter. Until then there is nothing to write in */
const nameIt = (a, turns) => {
  if (chapter?.article === a && !transition) chapter.a.querySelector('h1').focus({ preventScroll: true });
  else if (turns) setTimeout(nameIt, 100, a, turns - 1);
};
/* from = the plus of the wheel. From the icon in the corner it comes out of that */
const newArticle = from => {
  const data = {
      language: 'en',
      title: '',
      words: '',
      date: today(),
      cover: { photo: '', at: '50%' },
      chapters: [{ id: 'chapter-1', title: '', blocks: [] }],
      sources: {},
      photos: {},
    },
    last = [...ARTICLES].reverse().find(a => a.data);
  if (last) data.language = last.language;
  const c = coverPart(data, '', false);
  openPanel({
    body: c.node,
    wide: 'of-cover',
    from,
    buttons: [
      {
        says: 'Start writing',
        main: true,
        run: async me => {
          const id = take(c.values(), data, c.taken, false);
          await makeCover(id, data);
          const entry = { id, version: 1, data };
          refreshEntry(entry, data);
          ARTICLES.push(entry);
          const draft = {
            key: crypto.randomUUID(),
            id,
            article: data,
            base: 0,
            changed: Date.now(),
            published: 0,
            auto: ['chapter-1'],
            kept: Date.now(),
          };
          keepDraft(draft);
          addMoment(draft, 'start');
          addFlap(entry, PICS.length - 1);
          /* the wheel stands at the new cover, where the plus was */
          flow.at = flow.to = PICS.length - 2;
          await showAgain();
          /* the window goes home into the new cover, and the cover opens like every other one */
          me.from = PICS[PICS.length - 2].a;
          setTimeout(() => visit(id + '/'), 400);
          nameIt(entry, 60);
        },
      },
    ],
  });
};
const openCover = a => {
  const fixed = stateOf(a).is !== 'new',
    data = a.data,
    c = coverPart(data, a.id, fixed),
    first = JSON.stringify(c.values());
  openPanel({
    body: c.node,
    wide: 'of-cover',
    live: async () => {
      const v = c.values();
      if (JSON.stringify(v) === first) return;
      const d = draftFor(a),
        was = JSON.stringify([data.cover, !data.cover.photo && data.title]),
        id = take(v, data, c.taken, fixed, a.id),
        moved = id !== a.id;
      if (moved) {
        d.id = a.id = id;
        for (const c of a.built || []) c.way = `${id}/#${c.id}`;
        const p = PICS.find(x => x.d === a);
        p.a.href = `${ROOT}${id}/`;
      }
      if (moved || !coverOf(a.id, data) || was !== JSON.stringify([data.cover, !data.cover.photo && data.title]))
        await makeCover(a.id, data);
      refreshEntry(a, data);
      showAgain();
      touch();
      if (moved && chapter?.article === a)
        history.replaceState(history.state, '', `${ROOT}${id}/${PLACE}#${chapter.id}`);
    },
  });
};
/* an article that is not on the site goes away for good, with its history */
const removeDraft = a =>
  askSure('Delete this article?', 'It is not on the site, so nothing of it will be left.', 'Delete', () =>
    removeDraft.now(a),
  );
removeDraft.now = async a => {
  const { draft } = stateOf(a);
  if (draft) {
    removeDraft.gone?.(draft);
    await dropDraft(draft);
    await loseMoments(draft);
  }
  location.assign(ROOT + PLACE);
};
