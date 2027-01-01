/* what stands beside the text while it is written: the plus on an empty line, the three dots of the block under the mouse, and the words over chosen text. There is one of each for the whole page, they go where they are needed */
import { setBlockType, toggleMark } from 'prosemirror-commands';
import { bodyClass, el } from '../engine/core.js';
import { article } from '../engine/state.js';
import { docOf, schema } from './doc.js';
import { icon } from './icons.js';
import { KINDS, sayWrong } from './kinds.js';
import { addLink, linkTo } from './linkwindow.js';
import { pullable } from './dragging.js';
import { closeMenu, openMenu } from './menus.js';
import { desks, insertBlock, lineFor, moveNode, removeNode, topNode } from './writing.js';
export { toolsFor, viewOf, hideTools };

const N = schema.nodes,
  M = schema.marks,
  button = (cls, says, html) => {
    const b = el('button', cls, html);
    b.type = 'button';
    b.title = says;
    b.setAttribute('aria-label', says);
    b.onmousedown = e => e.preventDefault();
    document.body.append(b);
    return b;
  },
  plus = button('rail plus', 'Insert', icon('add')),
  dots = button('rail dots', 'Press to change this block, pull to move it', icon('pull')),
  bar = el('div', 'choices');
bar.onmousedown = e => e.preventDefault();
document.body.append(bar);

const viewOf = node => [...desks].find(v => v.dom.contains(node)),
  /* in a window the tools stand over it */
  over = (x, view) => x.classList.toggle('above', !!view.dom.closest('#view'));
/* beside the first line of a block, outside of the column. On the page it lies in the page and goes along with it. In the window of a link it stands over the window, and only as long as its line is seen there */
const putBeside = (x, view, node) => {
  const r = node.getBoundingClientRect(),
    column = view.dom.getBoundingClientRect(),
    box = view.dom.closest('.read')?.getBoundingClientRect(),
    high = node.matches('p,h2') ? parseFloat(getComputedStyle(node).lineHeight) : 40,
    y = r.top + high / 2 - 20;
  /* at another block it is another one: it comes anew and never flies over the page */
  if (x.node !== node && x.matches('.on'))
    x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  x.node = node;
  over(x, view);
  x.classList.toggle('on', !box || (y > box.top - 10 && y < box.bottom - 30));
  x.style.left = Math.max(box ? box.left + 6 : 6, column.left - (box ? 44 : 54)) + 'px';
  x.style.top = (box ? y : y + scrollY) + 'px';
};
const leaves = x => x.classList.contains('using') || x.classList.remove('on');
let now = null /* the view that is written in */,
  hovered = null; /* { view, node }: the block under the mouse */
const place = () => {
  const v = now,
    top = v && v.hasFocus() && v.editable && v.state.selection.empty && topNode(v.state),
    line = top && top.node.type === N.paragraph && !top.node.content.size && v.nodeDOM(top.pos);
  if (line) putBeside(plus, v, line);
  else leaves(plus);
  if (hovered && !hovered.view.dom.contains(hovered.node)) hovered = null;
  if (hovered && hovered.view.editable && hovered.node !== line) putBeside(dots, hovered.view, hovered.node);
  else leaves(dots);
};
const hideTools = () => {
  closeMenu();
  hovered = null;
  for (const x of [plus, dots, bar]) x.classList.remove('on');
};

/* chosen words */
const isOn = (state, mark) => state.doc.rangeHasMark(state.selection.from, state.selection.to, mark);
const showBar = () => {
  const v = now,
    s = v?.state.selection;
  if (!v || !v.editable || !v.hasFocus() || s.empty || s.node || choosing) return bar.classList.remove('on');
  const { $from, $to } = s,
    one = $from.sameParent($to),
    p = $from.parent,
    plain = one && $from.depth === 1,
    L = [];
  if (one && p.type.allowsMarkType(M.ref))
    L.push(['Link', isOn(v.state, M.ref) || isOn(v.state, M.in), () => addLink(v), 'Ctrl K']);
  if (p.type.allowsMarkType(M.slant))
    L.push(['<i>Italic</i>', isOn(v.state, M.slant), () => toggleMark(M.slant)(v.state, v.dispatch), 'Ctrl I']);
  if (plain && p.type === N.paragraph) {
    L.push(['Subheading', false, () => setBlockType(N.heading)(v.state, v.dispatch)]);
    L.push([
      'Quote',
      false,
      () => turnInto(v, t => N.quote.create(null, [N.quote_text.create(null, t), N.quote_by.create()])),
    ]);
  }
  if (plain && p.type === N.heading)
    L.push(['Plain text', false, () => setBlockType(N.paragraph)(v.state, v.dispatch)]);
  if (!L.length) return bar.classList.remove('on');
  bar.replaceChildren(
    ...L.map(([t, on, run, keys]) => {
      const b = el('button', on ? 'now' : '', t);
      b.type = 'button';
      if (keys) b.title = keys;
      b.onclick = () => {
        run();
        if (v.dom.isConnected && !document.activeElement?.closest('.linking h3')) v.focus();
        showBar();
      };
      return b;
    }),
  );
  over(bar, v);
  bar.classList.add('on');
  const a = v.coordsAtPos(s.from),
    z = v.coordsAtPos(s.to),
    mid =
      a.top === z.top
        ? (a.left + z.right) / 2
        : (v.dom.getBoundingClientRect().left + v.dom.getBoundingClientRect().right) / 2,
    y = a.top - bar.offsetHeight - 10;
  bar.style.left = Math.max(12, Math.min(innerWidth - bar.offsetWidth - 12, mid - bar.offsetWidth / 2)) + 'px';
  bar.style.top = (y < 70 ? z.bottom + 10 : y) + 'px';
};
/* the whole paragraph becomes another block */
const turnInto = (view, make) => {
  const { node, pos } = topNode(view.state),
    tr = view.state.tr.replaceWith(pos, pos + node.nodeSize, make(node.content));
  view.dispatch(tr);
};
/* the bar comes when the mouse has let go, not while it still chooses */
let choosing = false;
addEventListener('pointerdown', e => {
  choosing = !!e.target.closest?.('.desk');
  if (choosing) bar.classList.remove('on');
});
addEventListener('pointerup', () => {
  choosing = false;
  setTimeout(showBar);
});

/* the menu of the plus. What is only typed comes at once, everything else is asked for first */
const typed = [
  { says: 'Quote', icon: 'quote', make: () => N.quote.createAndFill() },
  { says: 'List', icon: 'list', find: 'numbers points', make: () => N.list.createAndFill() },
  {
    says: 'Table',
    icon: 'table',
    make: () =>
      N.table.create(
        null,
        Array.from({ length: 3 }, () =>
          N.row.create(
            null,
            Array.from({ length: 3 }, () => N.cell.create()),
          ),
        ),
      ),
  },
  { says: 'Subheading', icon: 'heading', find: 'heading title', make: () => N.heading.create() },
];
const insert = async (view, kind) => {
  try {
    const b = await KINDS[kind].make(article.data);
    if (b && view.dom.isConnected) insertBlock(view, docOf([b]).firstChild);
  } catch (e) {
    sayWrong(e);
  }
};
const openInserts = (view, filter) =>
  openMenu(
    plus,
    [
      ...[...Object.keys(KINDS)].filter(k => KINDS[k].make).map(k => ({ ...KINDS[k], run: () => insert(view, k) })),
      ...typed.map(x => ({ ...x, run: () => insertBlock(view, x.make()) })),
    ],
    'two',
    filter,
  );
plus.onclick = () => openInserts(now);
/* the sign / opens the same menu, and what is typed next finds the thing. Escape leaves the sign in the text */
const slash = view => {
  now = view;
  place();
  if (!plus.matches('.on')) return false;
  openInserts(view, {
    says: 'What to insert',
    back: () => view.focus(),
    left: () => {
      view.dispatch(view.state.tr.insertText('/'));
    },
  });
  return true;
};
const edit = async (view, pos) => {
  const node = view.state.doc.nodeAt(pos),
    { b } = node.attrs;
  try {
    const next = await KINDS[b.kind]?.edit(b, article.data);
    if (!next || !view.dom.isConnected) return;
    /* the block can have moved meanwhile */
    let at = null;
    view.state.doc.forEach((n, p) => n.attrs.b === b && (at = p));
    if (at === null) return;
    const fresh = docOf([next]).firstChild;
    view.dispatch(
      fresh.type === node.type
        ? view.state.tr.setNodeMarkup(at, null, { b: fresh.attrs.b })
        : view.state.tr.replaceWith(at, at + node.nodeSize, fresh),
    );
  } catch (e) {
    sayWrong(e);
  }
};
/* rows and columns. The cell where the cursor is, or the last one */
const cut = (view, pos, what) => {
  const table = view.state.doc.nodeAt(pos),
    { $from } = view.state.selection,
    here = $from.depth >= 3 && $from.before(1) === pos,
    y = here ? $from.index(1) : table.childCount - 1,
    x = here ? $from.index(2) : table.child(0).childCount - 1,
    rows = [];
  table.forEach(r => {
    const L = [];
    r.forEach(c => L.push(c));
    rows.push(L);
  });
  const cell = () => N.cell.create();
  if (what === '+row') rows.splice(y + 1, 0, rows[0].map(cell));
  if (what === '-row') rows.splice(y, 1);
  if (what === '+col') rows.forEach(r => r.splice(x + 1, 0, cell()));
  if (what === '-col') rows.forEach(r => r.splice(x, 1));
  if (!rows.length || !rows[0].length) return removeNode(view, pos);
  view.dispatch(
    view.state.tr.replaceWith(
      pos,
      pos + table.nodeSize,
      N.table.create(
        null,
        rows.map(r => N.row.create(null, r)),
      ),
    ),
  );
  view.focus();
};
dots.onclick = () => {
  const { view, node } = hovered || {};
  if (!view) return;
  const pos = posOf(view, node),
    n = view.state.doc.nodeAt(pos),
    no = view.state.doc.resolve(pos).index(0),
    own = n.attrs.b && KINDS[n.attrs.b.kind]?.edit;
  openMenu(dots, [
    own && { says: 'Change', icon: 'edit', run: () => edit(view, pos) },
    n.type === N.table && { says: 'Add a row', run: () => cut(view, pos, '+row') },
    n.type === N.table && { says: 'Add a column', run: () => cut(view, pos, '+col') },
    n.type === N.table && { says: 'Remove this row', run: () => cut(view, pos, '-row') },
    n.type === N.table && { says: 'Remove this column', run: () => cut(view, pos, '-col') },
    n.type === N.list && {
      says: n.attrs.numbered ? 'Dots instead of numbers' : 'Numbers instead of dots',
      run: () => view.dispatch(view.state.tr.setNodeMarkup(pos, null, { numbered: !n.attrs.numbered })),
    },
    { says: 'New line above', icon: 'add', run: () => lineFor(view, pos) },
    { says: 'New line below', icon: 'add', run: () => lineFor(view, pos, true) },
    no > 0 && { says: 'Move up', icon: 'up', run: () => moveNode(view, pos, -1) },
    no < view.state.doc.childCount - 1 && { says: 'Move down', icon: 'down', run: () => moveNode(view, pos, 1) },
    { says: 'Delete', icon: 'bin', run: () => removeNode(view, pos) },
  ]);
};
pullable(dots, () => {
  const { view, node } = hovered || {};
  return view && { view, node, pos: posOf(view, node) };
});
const posOf = (view, node) => {
  let at = 0;
  view.state.doc.forEach((_, p) => {
    if (view.nodeDOM(p) === node) at = p;
  });
  return at;
};

addEventListener(
  'pointermove',
  e => {
    if (e.target.closest?.('.rail,.menu') || e.buttons || bodyClass.contains('preview')) return;
    /* also in the empty margin beside a block */
    const view = [...desks].reverse().find(v => {
        const r = v.dom.getBoundingClientRect();
        return e.clientX > r.left - 90 && e.clientX < r.right + 20 && e.clientY > r.top - 4 && e.clientY < r.bottom + 4;
      }),
      node =
        view &&
        [...view.dom.children].find(x => {
          const r = x.getBoundingClientRect();
          return e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6 && r.height;
        });
    if (!node || e.target.closest('.panel-wrap')) {
      if (hovered && !dots.classList.contains('using')) {
        hovered = null;
        place();
      }
      return;
    }
    if (hovered?.node === node || dots.classList.contains('using')) return;
    hovered = { view, node };
    place();
  },
  { passive: true },
);
for (const k of ['scroll', 'resize'])
  addEventListener(k, () => (place(), bar.matches('.on') && showBar()), { passive: true, capture: true });
/* a press on a block that has something to change opens it */
document.addEventListener(
  'click',
  e => {
    const x = e.target.closest?.('.desk figure img,.desk .card,.desk .bars,.desk .holder .broken');
    if (!x || bodyClass.contains('preview') || e.target.closest('.pages')) return;
    const view = viewOf(x);
    if (!view) return;
    e.preventDefault();
    e.stopPropagation();
    edit(view, posOf(view, x.closest('.holder')));
  },
  true,
);
const toolsFor = () => ({
  slash,
  link: addLink,
  linkTo,
  /* the tools and their menus belong to a text that is there */
  gone: view => {
    if (now !== view && hovered?.view !== view) return;
    if (now === view) now = null;
    hideTools();
  },
  moved: view => {
    if (view.hasFocus()) now = view;
    place();
    if (!choosing) showBar();
  },
});
