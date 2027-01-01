/* the window of a link, written where it will be read: it flies out of the words as it does for the reader, and everything in it is typed in place */
import { toggleMark } from 'prosemirror-commands';
import { el, main } from '../engine/core.js';
import { aimAt, BACK } from '../engine/flight.js';
import { ARTICLES } from '../engine/library.js';
import { noteFor, siteName } from '../engine/links.js';
import { growOpen } from '../engine/refs.js';
import { article } from '../engine/state.js';
import { centerViewer, closeViewer, closing, fillViewer, whenShut } from '../engine/viewer.js';
import { blocksOf, schema } from './doc.js';
import { cleanUrl, freshName } from './links.js';
import { openMenu } from './menus.js';
import { touch } from './session.js';
import { toolsFor, viewOf } from './tools.js';
import { desks, makeDesk } from './writing.js';
export { addLink, linkTo };

const M = schema.marks;
/* what an old source says about these words, as blocks. Its lines: a text, or "> quote | the same in the original language" */
const blocksFrom = (s, words) => {
  if (s.blocks) return { blocks: s.blocks };
  const n = noteFor(s, words);
  if (!n) return { blocks: [] };
  const safe = t => t.trim().replace(/([*[\]])/g, '\\$1'),
    blocks = (n.text || '')
      .split('\n')
      .filter(Boolean)
      .map(p => {
        if (p[0] !== '>') return safe(p);
        const [text, by] = p.slice(1).split(' | ');
        return { kind: 'quote', text: safe(text), ...(by && { by: safe(by) }) };
      });
  if (n.photo) blocks.push({ kind: 'photo', photo: n.photo });
  return { blocks, page: n.page, find: n.find };
};
/* the words of a link in the text: every piece that carries its mark around a place */
const spanOf = (doc, pos, mark) => {
  const $p = doc.resolve(pos),
    start = $p.start();
  let from = -1,
    to = -1,
    done = false;
  $p.parent.forEach((n, off) => {
    const on = mark.type.isInSet(n.marks)?.eq(mark);
    if (on && !done) {
      if (from < 0) from = start + off;
      to = start + off + n.nodeSize;
    } else if (to >= pos) done = true;
    else from = to = -1;
  });
  return from < 0 ? null : { from, to };
};
/* how many links lead to this source */
const usesOf = (k, data) => JSON.stringify([data.chapters, data.sources]).split(`](^${k})`).length - 1;

const newLink = (view, source) => {
  const { data } = article,
    { from, to } = view.state.selection,
    k = freshName(data.sources, 'n');
  data.sources[k] = source;
  toggleMark(M.ref, { k })(view.state, view.dispatch);
  return { k, from, to };
};
/* words are chosen: they become a link, and its window opens at once */
const addLink = view => {
  const { from } = newLink(view, {
    title: view.state.doc.textBetween(view.state.selection.from, view.state.selection.to, ' '),
    url: '',
    blocks: [''],
  });
  requestAnimationFrame(() => {
    const a = view.domAtPos(from + 1).node.parentElement?.closest('.ref');
    if (a) openLink(view, a, true);
  });
};
/* an address pasted over words */
const linkTo = (view, url) => {
  const { from, to, $from, $to } = view.state.selection,
    clean = cleanUrl(url);
  if (!clean || !$from.sameParent($to) || !$from.parent.type.allowsMarkType(M.ref)) return false;
  newLink(view, { title: view.state.doc.textBetween(from, to, ' '), url: clean });
  return true;
};
/* a list of every chapter of this article and of every other article */
const places = () => [
  ...article.data.chapters.map((c, i) => ({ to: '#' + c.id, says: `Chapter ${i + 1}`, hint: c.title })),
  ...ARTICLES.filter(a => a !== article).map(a => ({ to: `/${a.id}/`, says: 'Article', hint: a.title })),
];
/* was = where the words stood. The chapter can have been made anew since then, for example when another one has been added */
const setMark = (was, pos, old, next) => {
  const view = was.isDestroyed
    ? [...desks].find(v => pos <= v.state.doc.content.size && spanOf(v.state.doc, pos, old))
    : was;
  if (!view) return;
  const at = spanOf(view.state.doc, pos, old),
    tr = view.state.tr;
  if (!at) return;
  tr.removeMark(at.from, at.to, old);
  if (next) tr.addMark(at.from, at.to, next);
  view.dispatch(tr);
};
const openLink = (view, a, fresh) => {
  if (closing) return whenShut(() => openLink(view, a, fresh));
  const { data } = article,
    k = a.dataset.k,
    s = data.sources[k] || { title: '', url: '' },
    mark = M.ref.create({ k }),
    pos = view.posAtDOM(a, 0),
    was = blocksFrom(s, a.textContent),
    n = el(
      'article',
      'note built linking',
      `<div class="read" tabindex="-1"><h3 contenteditable="plaintext-only" data-hint="Title" spellcheck="true"></h3><div></div></div>
      <div class="lower"><input type="text" placeholder="Source link, can stay empty" aria-label="Source link" spellcheck="false"><button type="button">Lead to…</button><button type="button">Remove link</button></div>`,
    ),
    title = n.querySelector('h3'),
    [url, lead, away] = n.querySelector('.lower').children;
  n.lang = article.language;
  title.textContent = s.title || '';
  url.value = s.url || '';
  /* what comes of it when the window has closed: null = nothing has changed */
  let result = null,
    touched = !!fresh;
  const desk = makeDesk(n.querySelector('.read > div'), was.blocks, {
    data,
    start: 'What opens here: a text, or press the plus for a photo, a video, a table, a PDF',
    changed: () => (touched = true),
    ...toolsFor(),
  });
  title.oninput = url.oninput = () => (touched = true);
  title.onkeydown = e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    desk.focus();
  };
  url.onkeydown = e => e.key === 'Enter' && closeViewer();
  away.onclick = () => {
    result = { mark: null };
    closeViewer();
  };
  lead.onclick = () =>
    openMenu(lead, [
      ...places().map(x => ({
        says: x.says,
        hint: x.hint,
        run: () => {
          result = { mark: M.in.create({ to: x.to }) };
          closeViewer();
        },
      })),
    ]);
  const end = () => {
    /* a word of what is typed can still be on its way */
    desk.domObserver?.flush();
    const { blocks } = blocksOf(desk.state.doc),
      clean = cleanUrl(url.value),
      next = { title: title.textContent.trim() || (clean && siteName(clean)) || a.textContent, url: clean };
    if (blocks.length) next.blocks = blocks;
    if (was.page && clean === s.url) next.page = was.page;
    if (was.find && clean === s.url) next.find = was.find;
    if (s.shape && clean === s.url) next.shape = s.shape;
    if (!result && touched) result = !blocks.length && !clean ? { mark: null } : { source: next };
    /* the window flies home into its words, so they change only after it has landed */
    setTimeout(() => {
      desk.destroy();
      if (!result) return;
      if ('mark' in result) return setMark(view, pos, mark, result.mark);
      const shared = s.notes || usesOf(k, data) > 1,
        name = shared ? freshName(data.sources, 'n') : k;
      data.sources[name] = result.source;
      if (name !== k) setMark(view, pos, mark, M.ref.create({ k: name }));
      touch();
    }, BACK + 140);
  };
  fillViewer(n, '', a, end);
  centerViewer();
  growOpen(n, a);
  setTimeout(() => n.isConnected && (fresh ? title : desk.dom).focus({ preventScroll: true }), 420);
  if (fresh) getSelection().selectAllChildren(title);
};
/* a press on a link in the text. Words that are being chosen with the mouse are no press */
main.addEventListener(
  'click',
  e => {
    const a = e.target.closest('.desk .ref,.desk .in');
    if (!a || document.body.classList.contains('preview')) return;
    e.preventDefault();
    e.stopPropagation();
    if (!getSelection().isCollapsed) return;
    const view = viewOf(a);
    if (!view) return;
    if (a.matches('.ref')) {
      aimAt(a, e);
      return openLink(view, a);
    }
    const mark = M.in.create({ to: a.dataset.to }),
      pos = view.posAtDOM(a, 0);
    openMenu(a, [
      ...places().map(x => ({
        says: x.says,
        hint: x.hint + (x.to === a.dataset.to ? ' (now)' : ''),
        run: () => setMark(view, pos, mark, M.in.create({ to: x.to })),
      })),
      { says: 'Remove link', line: true, run: () => setMark(view, pos, mark, null) },
    ]);
  },
  true,
);
