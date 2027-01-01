/* a chapter as a place to write: its name, its text, and what can be done with the chapter as a whole */
import { faceOf } from '../engine/content.js';
import { bodyClass, byId, el, ROOT, PLACE } from '../engine/core.js';
import { closeList, listChapters } from '../engine/chapters.js';
import { guest } from '../engine/guest.js';
import { fitArrows } from '../engine/article.js';
import { afterTransition } from '../engine/motion.js';
import { visit } from '../engine/route.js';
import { article, chapter, chapters, rebuild } from '../engine/state.js';
import { typography } from '../engine/text.js';
import { blocksOf } from './doc.js';
import { photoPart } from './kinds.js';
import { LIMITS } from './limits.js';
import { makeCover, showAgain } from './covers.js';
import { refreshEntry } from './shelfdata.js';
import { renameChapters, slug } from './names.js';
import { fieldsOf, openMenu, openPanel, tell } from './parts.js';
import { draftFor, flush, remember, touch, whenChanged } from './session.js';
import { hideTools, toolsFor } from './tools.js';
import { makeDesk } from './writing.js';
export { shownData, putText };

/* how a chapter stood before it was made anew: its text, its undo */
const states = new WeakMap();
const nameOf = c => c.title || 'No name yet';
const takeOver = c => {
  remember(c.article);
  if (c.desk) return;
  const top = c.a.querySelector('.top'),
    end = c.a.querySelector('.next'),
    h1 = top.querySelector('h1'),
    label = el('button', 'no', `Chapter ${c.no}`),
    mount = el('div');
  label.type = 'button';
  label.title = 'Move, delete and more';
  label.onclick = () => chapterMenu(c, label);
  top.querySelector('.no').replaceWith(label);
  h1.contentEditable = 'plaintext-only';
  h1.spellcheck = true;
  h1.dataset.hint = 'Chapter name';
  h1.textContent = c.data.title;
  h1.oninput = () => rename(c, h1);
  h1.onkeydown = e => {
    if (e.key !== 'Enter' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    c.desk.focus();
  };
  h1.onblur = () => {
    if (c.title.length > LIMITS.chapter)
      tell(`The name has ${c.title.length} letters. Up to ${LIMITS.chapter} it fits into the list on a phone.`);
  };
  while (top.nextSibling !== end) top.nextSibling.remove();
  top.after(mount);
  c.desk = makeDesk(
    mount,
    c.data.blocks,
    {
      data: c.article.data,
      first: c.id,
      start: 'Write here. The first letter grows by itself',
      changed: view => {
        touch(c.data, view);
        named(c);
      },
      ...toolsFor(),
    },
    states.get(c.data),
  );
  /* search and the links to subheadings ask for the blocks by their numbers in the file */
  Object.defineProperty(c, 'nodes', {
    get: () => {
      const L = [...c.desk.dom.children];
      return blocksOf(c.desk.state.doc).from.map(i => L[i].querySelector(':scope > figure,:scope > .tab') || L[i]);
    },
  });
  named(c);
  if (c.no === chapters.length) {
    const more = el(
      'button',
      'one-more',
      '<b>New chapter</b><i><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v14M3 10h14"/></svg></i>',
    );
    more.type = 'button';
    more.onclick = () => addChapter(chapters.length);
    end.append(more);
  }
};
guest.chapter = takeOver;
const named = c => {
  let n = 0;
  c.heads.length = 0;
  c.desk.state.doc.forEach(x => x.type.name === 'heading' && c.heads.push(`${c.id}-${++n}`));
};
/* the name of a chapter stands in several places: at its top, in the list, in the arrows of its neighbors */
const rename = (c, h1) => {
  const t = h1.textContent.replace(/\s+/g, ' ').trim();
  if (!h1.textContent.trim()) h1.textContent = '';
  c.title = c.data.title = t;
  document.title = (t || `Chapter ${c.no}`) + ' · Armchair Articles';
  for (const x of chapters)
    for (const a of x.a.querySelectorAll(`.next a[href="#${c.id}"] b`)) a.innerHTML = typography(nameOf(c));
  touch();
};
/* the list shows the name and the first photo of every chapter. It is made anew when one of them has changed */
let listed = '';
const freshList = () => {
  if (!article || bodyClass.contains('fanned')) return;
  const now = article.id + JSON.stringify(article.data.chapters.map(c => [c.id, c.title, faceOf(c)]));
  if (now === listed) return;
  const first = !listed.startsWith(article.id);
  listed = now;
  if (first) return;
  for (const c of chapters) c.leaf = null;
  listChapters();
  chapter?.leaf.classList.add('cur');
};
whenChanged(() => afterTransition(freshList));

/* the order of the chapters has changed: they are built anew with their new numbers, the open one stays where it is */
const again = () => {
  for (const c of chapters)
    if (c.desk) {
      states.set(c.data, c.desk.state);
      c.desk.destroy();
    }
  hideTools();
  rebuild(article);
  article.chapters = article.data.chapters.length;
  if (chapter && chapters.includes(chapter)) takeOver(chapter);
  listed = '';
  freshList();
  fitArrows();
  touch();
};
/* the open article gets another text as a whole: from its history, or the one the site has. The reader of it stays in the same chapter, if it is there */
const putText = async (a, text, auto) => {
  const d = draftFor(a),
    data = a.data,
    fresh = JSON.parse(text),
    faceOfIt = x => JSON.stringify([x.cover, !x.cover.photo && x.title]),
    was = faceOfIt(data),
    open = chapter?.article === a && chapter;
  closeList();
  for (const c of a.built || []) {
    c.desk?.destroy();
    c.desk = null;
  }
  for (const k of Object.keys(data)) delete data[k];
  Object.assign(data, fresh);
  d.auto = [...(auto || [])];
  if (open) {
    const i = data.chapters.findIndex(c => c.id === open.id);
    open.data = data.chapters[i < 0 ? Math.min(open.no, data.chapters.length) - 1 : i];
  }
  again();
  if (open) {
    history.replaceState(history.state, '', `${ROOT}${a.id}/${PLACE}#${chapter.id}`);
    document.title = nameOf(chapter) + ' · Armchair Articles';
  }
  if (was !== faceOfIt(data)) await makeCover(a.id, data);
  refreshEntry(a, data);
  showAgain();
};
const wayOf = no => `${article.id}/#${article.data.chapters[no].id}`;
const addChapter = async no => {
  await flush();
  closeList();
  const L = article.data.chapters,
    d = draftFor(article),
    id = slug(
      `chapter-${L.length + 1}`,
      L.map(c => c.id),
    );
  L.splice(no, 0, { id, title: '', blocks: [] });
  (d.auto ??= []).push(id);
  again();
  visit(wayOf(no));
  afterTransition(() =>
    setTimeout(() => chapter?.id === id && chapter.a.querySelector('h1').focus({ preventScroll: true }), 60),
  );
};
const moveChapter = async (c, d) => {
  await flush();
  const L = article.data.chapters,
    no = c.no - 1;
  L.splice(no + d, 0, ...L.splice(no, 1));
  again();
  tell(`It is chapter ${no + d + 1} now.`);
};
const deleteChapter = async c => {
  await flush();
  const L = article.data.chapters,
    no = c.no - 1,
    a = article;
  if (c.desk) states.set(c.data, c.desk.state);
  /* first the page goes to the neighbor, then the chapter is taken out of the article */
  visit(wayOf(no ? no - 1 : 1));
  afterTransition(() =>
    setTimeout(() => {
      L.splice(L.indexOf(c.data), 1);
      again();
      tell(`"${nameOf(c)}" is deleted.`, {
        says: 'Undo',
        run: () => {
          if (article !== a) return;
          L.splice(no, 0, c.data);
          again();
          visit(wayOf(no));
        },
      });
    }),
  );
};
/* a chapter without a photo can have a picture that is seen only in the list */
const choosePicture = c => {
  const fields = fieldsOf(
    [
      {
        k: 'picture',
        says: 'Picture',
        hint: 'Without one the list shows the first photo of the chapter',
        make: photoPart(article.data),
      },
    ],
    { picture: c.data.picture },
  );
  openPanel({
    title: 'Picture in the list of chapters',
    body: fields.node,
    buttons: [
      {
        says: 'Done',
        main: true,
        run: () => {
          const { picture } = fields.values();
          picture ? (c.data.picture = picture) : delete c.data.picture;
          touch();
        },
      },
    ],
  });
};
const chooseAddress = c => {
  const names = article.data.chapters.map(x => x.id).filter(x => x !== c.id),
    fields = fieldsOf([{ k: 'id', says: 'Address', hint: `The end of the link: /${article.id}/#…` }], { id: c.id });
  openPanel({
    title: 'Address of the chapter',
    body: fields.node,
    buttons: [
      {
        says: 'Done',
        main: true,
        run: async () => {
          const id = slug(fields.values().id, names),
            d = draftFor(article);
          if (id === c.id) return;
          await flush();
          /* the links inside the article go along with the new name */
          const text = JSON.stringify(article.data).replaceAll(`](#${c.id})`, `](#${id})`);
          const fresh = JSON.parse(text);
          article.data.sources = fresh.sources;
          article.data.chapters.forEach((x, i) => {
            if (JSON.stringify(x.blocks) !== JSON.stringify(fresh.chapters[i].blocks)) {
              x.blocks = fresh.chapters[i].blocks;
              article.built[i].desk?.destroy();
              article.built[i].desk = null;
              states.delete(x);
            }
          });
          d.auto = d.auto?.filter(x => x !== c.id);
          c.data.id = id;
          again();
          history.replaceState(history.state, '', `${ROOT}${article.id}/${PLACE}#${id}`);
        },
      },
    ],
  });
};
const chapterMenu = (c, from) => {
  const n = article.data.chapters.length;
  openMenu(from, [
    { says: 'New chapter after this one', run: () => addChapter(c.no) },
    { says: 'Move earlier', line: true, off: c.no === 1, run: () => moveChapter(c, -1) },
    { says: 'Move later', off: c.no === n, run: () => moveChapter(c, 1) },
    { says: 'Picture in the list', line: true, run: () => choosePicture(c) },
    { says: 'Address', hint: '#' + c.id, run: () => chooseAddress(c) },
    { says: 'Delete', line: true, off: n === 1, run: () => deleteChapter(c) },
  ]);
};
/* the plus in the list of chapters */
const more = el(
  'button',
  'list-more',
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v14M3 10h14"/></svg><span>New chapter</span>',
);
more.type = 'button';
more.onclick = e => {
  e.stopPropagation();
  addChapter(chapters.length);
};
byId('dock').append(more);

/* the data of an article as it goes to the site: every chapter with a proper name in its address */
const shownData = d => renameChapters(d.article, d.auto);
