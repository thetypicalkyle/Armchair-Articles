/* what an article has besides its text: title, address, date, language, cover */
import { el, photoUrl, PLACE, ROOT } from '../engine/core.js';
import { addFlap, flow, PICS } from '../engine/home.js';
import { ARTICLES } from '../engine/library.js';
import { chapter } from '../engine/state.js';
import { transition } from '../engine/motion.js';
import { visit } from '../engine/route.js';
import { makeCover, showAgain } from './covers.js';
import { coverOf, refreshEntry } from './shelfdata.js';
import { photoPart } from './kinds.js';
import { LIMITS } from './limits.js';
import { slug } from './names.js';
import { fieldsOf, openPanel, tell, askSure } from './parts.js';
import { draftFor, stateOf, touch } from './session.js';
import { dropDraft, keepDraft } from './store.js';
export { newArticle, openDetails, removeDraft };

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
/* which part of the photo the cover shows, from left to right. The cover is upright, so a wide photo loses its sides */
const partOf = () => (now, set, f) => {
  const w = el(
      'div',
      'cut-part',
      '<div><img alt=""></div><input type="range" min="0" max="100" aria-label="Which part is seen">',
    ),
    i = w.querySelector('img'),
    r = w.querySelector('input'),
    show = () => {
      w.closest('.field')?.toggleAttribute('hidden', !now.photo);
      if (!now.photo) return;
      i.src = photoUrl(now.photo);
      i.style.objectPosition = `${r.value}% 50%`;
    };
  r.value = parseFloat(now[f.k] ?? 50);
  r.oninput = () => {
    set(r.value + '%');
    show();
  };
  w.show = show;
  requestAnimationFrame(show);
  return w;
};
const fieldsFor = (data, id, fixed) => {
  const taken = () => [...ARTICLES.map(a => a.id).filter(x => x !== id), ...LIMITS.taken];
  let own = false,
    chosen = false;
  return {
    taken,
    F: [
      {
        k: 'title',
        says: 'Title',
        most: LIMITS.title,
        warn: longWord,
        hint: 'Can stay empty for now',
        changed: (v, api) => {
          if (fixed) return;
          if (!own) api.set('id', slug(v, taken(), 'article'));
          /* a Russian title says what the language is */
          if (!chosen && v) api.set('language', /[іїєґ]/i.test(v) ? 'uk' : /[а-яё]/i.test(v) ? 'ru' : data.language);
        },
      },
      {
        k: 'id',
        says: 'Address',
        ...(fixed
          ? { make: now => el('output', '', `/${now.id}/`), hint: 'It is on the site already, so it stays' }
          : { hint: 'The end of the link, in Latin letters', changed: () => (own = true) }),
      },
      { k: 'date', says: 'Date', type: 'date' },
      {
        k: 'language',
        says: 'Language of the article',
        kind: 'pick',
        options: LANGUAGES,
        changed: () => (chosen = true),
      },
      {
        k: 'photo',
        says: 'Cover',
        hint: 'Without a photo the title stands on black',
        make: photoPart(data),
        changed: (_, api) => api.set('at', null),
      },
      { k: 'at', says: 'Which part is seen', make: partOf() },
    ],
  };
};
const valuesOf = (id, a) => ({
  title: a.title,
  id,
  date: a.date,
  language: a.language,
  photo: a.cover.photo,
  at: a.cover.at,
});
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
const newArticle = () => {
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
    { F, taken } = fieldsFor(data, null, false),
    last = [...ARTICLES].reverse().find(a => a.data);
  if (last) data.language = last.language;
  const fields = fieldsOf(F, valuesOf('', data));
  openPanel({
    title: 'New article',
    body: fields.node,
    buttons: [
      {
        says: 'Create',
        main: true,
        run: async () => {
          const id = take(fields.values(), data, taken, false);
          await makeCover(id, data);
          const entry = { id, version: 1, data };
          refreshEntry(entry, data);
          ARTICLES.push(entry);
          keepDraft({
            key: crypto.randomUUID(),
            id,
            article: data,
            base: 0,
            changed: Date.now(),
            published: 0,
            auto: ['chapter-1'],
          });
          addFlap(entry, PICS.length - 1);
          /* the wheel stands at the new cover, where the plus was */
          flow.at = flow.to = PICS.length - 2;
          showAgain();
          setTimeout(() => visit(id + '/'), 260);
          nameIt(entry, 60);
        },
      },
    ],
  });
};
const openDetails = a => {
  const fixed = stateOf(a).is !== 'new',
    data = a.data,
    { F, taken } = fieldsFor(data, a.id, fixed),
    fields = fieldsOf(F, valuesOf(a.id, data));
  /* an address that is there already doesn't follow the title any more */
  F[0].changed = null;
  openPanel({
    title: 'Title, date and cover',
    body: fields.node,
    buttons: [
      {
        says: 'Done',
        main: true,
        run: async () => {
          const d = draftFor(a),
            was = JSON.stringify([data.cover, !data.cover.photo && data.title]),
            id = take(fields.values(), data, taken, fixed, a.id),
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
      },
    ],
  });
};
/* a new article that was never on the site goes away for good, one from the site only loses what was changed in it */
const removeDraft = a => {
  const { draft, is } = stateOf(a),
    fresh = is === 'new';
  askSure(
    fresh ? 'Delete this article?' : 'Forget the changes?',
    fresh
      ? 'It is not on the site yet, so nothing of it will be left.'
      : 'The article becomes what it is on the site now. What was changed here will be lost.',
    fresh ? 'Delete' : 'Forget',
    async () => {
      removeDraft.gone?.(draft);
      await dropDraft(draft);
      location.assign(fresh ? ROOT + PLACE : location.href);
      if (!fresh) location.reload();
      tell('Done');
    },
  );
};
