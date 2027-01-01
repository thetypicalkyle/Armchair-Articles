/* the place where a text is written: a chapter or the window of a link. Typing, undo and the clipboard are the work of ProseMirror, which knows the keyboards of all languages. Here is what the keys do and which quiet words stand in an empty place */
import { baseKeymap, chainCommands, setBlockType, splitBlock, toggleMark } from 'prosemirror-commands';
import { gapCursor } from 'prosemirror-gapcursor';
import { history as undoing, redo, undo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { EditorState, Plugin, Selection } from 'prosemirror-state';
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view';
import { pageName } from '../engine/core.js';
import { nodeViews, markViews } from './blockviews.js';
import { docOf, schema } from './doc.js';
import { makePhotos, sayWrong } from './kinds.js';
import { videoOf } from './links.js';
import { typing } from './typing.js';
export { makeDesk, insertBlock, lineFor, topNode, moveNode, moveTo, removeNode, desks };

const N = schema.nodes,
  M = schema.marks;
/* the block of the text where the cursor is: its node, its place and its number */
const topNode = (state, pos = state.selection.from) => {
  const $p = state.doc.resolve(pos);
  if (!$p.depth) return $p.nodeAfter && { node: $p.nodeAfter, pos, no: $p.index(0) };
  return { node: $p.node(1), pos: $p.before(1), no: $p.index(0) };
};
const cursorAt = (tr, pos, dir = 1) => tr.setSelection(Selection.near(tr.doc.resolve(pos), dir)).scrollIntoView();
/* an empty line after the block, or the one that is there already */
const lineAfter = (state, dispatch) => {
  const t = topNode(state),
    end = t.pos + t.node.nodeSize,
    next = state.doc.nodeAt(end),
    tr = state.tr;
  if (!next || next.type !== N.paragraph || next.content.size) tr.insert(end, N.paragraph.create());
  dispatch?.(cursorAt(tr, end + 1));
  return true;
};
const lineFor = (view, pos, after) => {
  const at = after ? pos + view.state.doc.nodeAt(pos).nodeSize : pos;
  view.dispatch(cursorAt(view.state.tr.insert(at, N.paragraph.create()), at + 1));
  view.focus();
};
const inside = ($p, type) => {
  for (let d = $p.depth; d > 0; d--) if ($p.node(d).type === type) return d;
  return 0;
};
const enter = (state, dispatch) => {
  const { $from, empty } = state.selection,
    p = $from.parent;
  if (!$from.depth) return false;
  if (p.type === N.figure || p.type === N.quote_by) return lineAfter(state, dispatch);
  if (p.type === N.quote_text) {
    dispatch?.(cursorAt(state.tr, $from.after()));
    return true;
  }
  if (p.type === N.item && !p.content.size && empty) {
    /* an empty point ends the list */
    const list = $from.node(-1),
      tr = state.tr;
    if (list.childCount === 1) {
      const at = $from.before(-1);
      dispatch?.(cursorAt(tr.replaceWith(at, at + list.nodeSize, N.paragraph.create()), at + 1));
      return true;
    }
    if ($from.index(-1) !== list.childCount - 1) return false;
    const end = $from.after(-1),
      next = state.doc.nodeAt(end);
    /* the empty line that stands there already is enough */
    if (next?.type !== N.paragraph || next.content.size) tr.insert(end, N.paragraph.create());
    tr.delete($from.before(), $from.after());
    dispatch?.(cursorAt(tr, tr.mapping.map(end, -1)));
    return true;
  }
  if (p.type === N.item) return splitBlock(state, dispatch);
  if (p.type === N.cell) return nextCell(1, true)(state, dispatch);
  return false;
};
/* to the next cell of a table. down = to the one under it. After the last one a new row comes */
const nextCell = (d, down) => (state, dispatch) => {
  const { $from } = state.selection,
    at = inside($from, N.cell);
  if (!at) return false;
  const table = $from.node(at - 2),
    start = $from.start(at - 2),
    rows = [];
  table.forEach((r, off) => {
    const L = [];
    r.forEach((c, o) => L.push(start + off + 1 + o));
    rows.push(L);
  });
  const y = $from.index(at - 2),
    x = $from.index(at - 1);
  let goal = down ? rows[y + d]?.[x] : rows.flat()[rows.flat().indexOf(rows[y][x]) + d];
  const tr = state.tr;
  if (goal === undefined) {
    if (d < 0) return true;
    goal = start + table.content.size;
    tr.insert(
      goal,
      N.row.create(
        null,
        Array.from({ length: table.child(0).childCount }, () => N.cell.create()),
      ),
    );
    goal++;
  }
  dispatch?.(cursorAt(tr, goal + 1));
  return true;
};
/* backspace at the very beginning: a subheading and a list become plain text, an empty quote goes away */
const backspace = (state, dispatch) => {
  const { $from, empty } = state.selection;
  if (!empty || $from.parentOffset || !$from.depth) return false;
  const p = $from.parent,
    top = topNode(state);
  if (p.type === N.heading) return setBlockType(N.paragraph)(state, dispatch);
  if (p.type === N.item && !$from.index(-1)) {
    const [first, ...rest] = Array.from({ length: top.node.childCount }, (_, i) => top.node.child(i)),
      L = [N.paragraph.create(null, first.content)];
    if (rest.length) L.push(N.list.create(top.node.attrs, rest));
    dispatch?.(cursorAt(state.tr.replaceWith(top.pos, top.pos + top.node.nodeSize, L), top.pos + 1));
    return true;
  }
  if (p.type === N.quote_text) {
    const L = [N.paragraph.create(null, p.content)],
      by = top.node.child(1);
    if (by.content.size) L.push(N.paragraph.create(null, by.content));
    dispatch?.(cursorAt(state.tr.replaceWith(top.pos, top.pos + top.node.nodeSize, L), top.pos + 1));
    return true;
  }
  if (p.type === N.quote_by) {
    dispatch?.(cursorAt(state.tr, $from.before() - 1, -1));
    return true;
  }
  return [N.cell, N.figure].includes(p.type);
};
/* where a block goes: the empty line where the cursor is becomes it, otherwise it stands after the block */
const insertBlock = (view, node) => {
  const { state } = view,
    top = topNode(state),
    tr = state.tr,
    free = top?.node.type === N.paragraph && !top.node.content.size,
    at = free ? top.pos : top ? top.pos + top.node.nodeSize : state.doc.content.size;
  free ? tr.replaceWith(at, at + top.node.nodeSize, node) : tr.insert(at, node);
  const end = at + node.nodeSize;
  if (end >= tr.doc.content.size) tr.insert(end, N.paragraph.create());
  /* into the block when it has a place to write, otherwise to the line after it */
  cursorAt(tr, node.isAtom ? end : at + 1);
  view.dispatch(tr);
  view.focus();
  /* a block has its height only in the next frame, and the line under it has to be seen */
  requestAnimationFrame(() => view.isDestroyed || view.dispatch(view.state.tr.scrollIntoView()));
};
/* the block goes before the one with this number */
const moveTo = (view, pos, no) => {
  const { doc, tr } = view.state,
    node = doc.nodeAt(pos),
    was = doc.resolve(pos).index(0);
  if (no === was || no === was + 1 || no < 0 || no > doc.childCount) return;
  let goal = 0;
  for (let i = 0; i < no; i++) goal += doc.child(i).nodeSize;
  tr.delete(pos, pos + node.nodeSize);
  goal = tr.mapping.map(goal);
  view.dispatch(tr.insert(goal, node));
  view.nodeDOM(goal)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
};
const moveNode = (view, pos, d) => moveTo(view, pos, view.state.doc.resolve(pos).index(0) + (d < 0 ? -1 : 2));
const removeNode = (view, pos) => {
  const { doc, tr } = view.state;
  tr.delete(pos, pos + doc.nodeAt(pos).nodeSize);
  if (!tr.doc.childCount || tr.doc.lastChild.type !== N.paragraph) tr.insert(tr.doc.content.size, N.paragraph.create());
  view.dispatch(cursorAt(tr, Math.min(pos, tr.doc.content.size - 1)));
  view.focus();
};

/* quiet words in an empty place, the large first letter, the names of the subheadings */
const HINTS = { heading: 'Subheading', quote_text: 'Quote', quote_by: 'Who said it', item: 'Point', cell: '' };
const dressed = (state, { first, start }) => {
  const L = [],
    { doc, selection } = state,
    only = doc.childCount === 1 && !doc.firstChild.content.size;
  let heads = 0,
    lead = !first;
  doc.descendants((n, pos, parent) => {
    const hint = (cls, t) => L.push(Decoration.node(pos, pos + n.nodeSize, { 'class': cls, 'data-hint': t }));
    if (n.type === N.paragraph) {
      const here = selection.empty && selection.$from.parent === n;
      if (!n.content.size && (only || here))
        hint('empty', only && start ? start : 'Write, or press / to insert something');
      /* the same rule as for the reader (article.js) */
      if (!lead && n.content.size) {
        lead = true;
        const t = n.firstChild;
        if (!t.marks.length && /^\S/.test(t.text) && !/^[\ud800-\udbff]/.test(t.text))
          L.push(Decoration.inline(pos + 1, pos + 2, { class: 'drop' }));
      }
    } else if (n.type.name in HINTS && !n.content.size) hint('empty', HINTS[n.type.name]);
    else if (n.type === N.figure && !n.content.size) hint('bare', '');
    if (n.type === N.heading && first)
      L.push(Decoration.node(pos, pos + n.nodeSize, { id: pageName(`${first}-${++heads}`) }));
    if (n.type === N.row && parent.firstChild === n) L.push(Decoration.node(pos, pos + n.nodeSize, { class: 'first' }));
    return n.type !== N.paragraph;
  });
  return DecorationSet.create(doc, L);
};
/* a picture from the clipboard or dropped here becomes a photo, the link of a video on an empty line becomes the video, a link over chosen words becomes their link */
const pasting = ({ data, linkTo }) =>
  new Plugin({
    props: {
      handlePaste(view, e) {
        const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/')),
          t = e.clipboardData?.getData('text/plain').trim() || '';
        if (files.length && !e.clipboardData.getData('text/html').includes('<p')) {
          makePhotos(files, data)
            .then(b => insertBlock(view, docOf([b]).firstChild))
            .catch(sayWrong);
          return true;
        }
        if (!/^https?:\/\/\S+$/.test(t)) return false;
        const { empty, $from } = view.state.selection,
          b = videoOf(t);
        if (!empty) return linkTo(view, t);
        if (!b || $from.parent.type !== N.paragraph || $from.parent.content.size) return false;
        insertBlock(view, docOf([b]).firstChild);
        return true;
      },
      handleDrop(view, e) {
        const files = [...(e.dataTransfer?.files || [])].filter(f => f.type.startsWith('image/'));
        if (!files.length) return false;
        e.preventDefault();
        const at = view.posAtCoords({ left: e.clientX, top: e.clientY });
        if (at) view.dispatch(cursorAt(view.state.tr, at.pos));
        makePhotos(files, data)
          .then(b => insertBlock(view, docOf([b]).firstChild))
          .catch(sayWrong);
        return true;
      },
      /* only the text of other pages comes in, without their breaks and looks */
      transformPastedHTML: h => h.replace(/<(br|hr)[^>]*>/gi, ' '),
    },
  });
/* there is always an empty line at the end to go on from, also after a table that was pasted */
const lastLine = new Plugin({
  appendTransaction: (_, __, state) =>
    state.doc.lastChild?.type === N.paragraph
      ? null
      : state.tr.insert(state.doc.content.size, N.paragraph.create()).setMeta('addToHistory', false),
});
const ownKeys = ({ link }) => ({
  'Enter': enter,
  'Backspace': backspace,
  'Tab': nextCell(1),
  'Shift-Tab': nextCell(-1),
  'Mod-z': undo,
  'Shift-Mod-z': redo,
  'Mod-y': redo,
  'Mod-i': toggleMark(M.slant),
  'Mod-k': (state, dispatch, view) => {
    if (state.selection.empty || !dispatch) return false;
    link(view);
    return true;
  },
});
/* all places of writing that are open now */
const desks = new Set();
/* mount = the node it stands in, blocks = from the file, state = from before, set = { data, first, start, changed, moved, link, linkTo }. first = the name of the chapter, only a chapter has a large first letter */
const makeDesk = (mount, blocks, set, state) => {
  const plugins = [
    keymap(ownKeys(set)),
    keymap({ ...baseKeymap, Enter: chainCommands(baseKeymap.Enter) }),
    undoing(),
    gapCursor(),
    pasting(set),
    typing(set),
    lastLine,
    new Plugin({ props: { decorations: s => dressed(s, set) } }),
  ];
  const view = new EditorView(
    { mount },
    {
      /* a chapter that was here before keeps its undo */
      state: state ? state.reconfigure({ plugins }) : EditorState.create({ doc: docOf(blocks), plugins }),
      nodeViews: nodeViews(set.data),
      markViews,
      /* under the header and above the lower edge there is air */
      scrollMargin: { top: 90, bottom: 110, left: 0, right: 0 },
      scrollThreshold: { top: 80, bottom: 70, left: 0, right: 0 },
      editable: () => !document.body.classList.contains('preview'),
      attributes: { 'class': 'desk', 'spellcheck': 'true', 'role': 'textbox', 'aria-multiline': 'true' },
      dispatchTransaction(tr) {
        view.updateState(view.state.apply(tr));
        if (tr.docChanged) set.changed?.(view);
        set.moved?.(view);
      },
      handleDOMEvents: {
        /* Escape closes the window the text stands in, as everywhere on the site (keyboard.js) */
        keydown: (_, e) => e.key === 'Escape',
        focus: v => void set.moved?.(v),
        blur: v => void set.moved?.(v),
      },
    },
  );
  const end = view.destroy;
  view.destroy = () => {
    desks.delete(view);
    set.gone?.(view);
    end.call(view);
  };
  desks.add(view);
  return view;
};
