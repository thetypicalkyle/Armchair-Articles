/* an article as the editor writes it, and as its file holds it. The file knows blocks with a little markup (text.js), the editor a tree of nodes (ProseMirror). Both ways lie here and nowhere else, and only known kinds get through, so nothing that is pasted can become a part of the page's code.
   figure = a block with a caption under it, thing = a block without one. Both keep the block as it is in the file, without its caption */
import { Schema } from 'prosemirror-model';
import { HIDDEN, kindOf, shown } from '../engine/content.js';
export { schema, docOf, blocksOf };

const CAPTIONED = ['photo', 'video', 'youtube', 'vimeo', 'compare', 'experiment', 'sound', 'pdf'];
const block = content => ({ content, group: 'block', isolating: true, defining: true });
const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: {
      content: 'inline*',
      group: 'block',
      toDOM: () => ['p', 0],
      parseDOM: [{ tag: 'p' }, { tag: 'div', priority: 10 }, { tag: 'pre' }],
    },
    heading: {
      content: 'text*',
      marks: '',
      group: 'block',
      defining: true,
      toDOM: () => ['h2', 0],
      parseDOM: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(tag => ({ tag })),
    },
    quote: {
      ...block('quote_text quote_by'),
      toDOM: () => ['blockquote', { class: 'quote' }, 0],
      parseDOM: [{ tag: 'blockquote' }],
    },
    quote_text: {
      content: 'inline*',
      isolating: true,
      toDOM: () => ['p', 0],
      parseDOM: [{ tag: 'p', context: 'quote/' }],
    },
    quote_by: {
      content: 'inline*',
      isolating: true,
      toDOM: () => ['p', { class: 'by' }, 0],
      parseDOM: [
        { tag: 'p.by', context: 'quote/', priority: 60 },
        { tag: 'footer' },
        { tag: 'cite', context: 'quote/' },
      ],
    },
    list: {
      ...block('item+'),
      attrs: { numbered: { default: false } },
      toDOM: n => [n.attrs.numbered ? 'ol' : 'ul', { class: 'points' }, 0],
      parseDOM: [
        { tag: 'ul', attrs: { numbered: false } },
        { tag: 'ol', attrs: { numbered: true } },
      ],
    },
    item: { content: 'inline*', defining: true, toDOM: () => ['li', 0], parseDOM: [{ tag: 'li' }] },
    table: {
      ...block('row+'),
      toDOM: () => ['div', { class: 'tab' }, ['table', ['tbody', 0]]],
      parseDOM: [{ tag: 'table' }],
    },
    row: { content: 'cell+', toDOM: () => ['tr', 0], parseDOM: [{ tag: 'tr' }] },
    cell: {
      content: 'inline*',
      isolating: true,
      toDOM: () => ['td', 0],
      parseDOM: [{ tag: 'td' }, { tag: 'th' }],
    },
    figure: { ...block('inline*'), attrs: { b: {} }, selectable: true, draggable: false },
    thing: { group: 'block', atom: true, attrs: { b: {} }, selectable: true, draggable: false },
    text: { group: 'inline' },
  },
  marks: {
    /* a window of a source */
    ref: {
      attrs: { k: {} },
      inclusive: false,
      excludes: 'ref in',
      toDOM: m => ['a', { 'class': 'ref', 'data-k': m.attrs.k }, 0],
      parseDOM: [{ tag: 'a.ref[data-k]', getAttrs: a => ({ k: a.dataset.k }) }],
    },
    /* to = #chapter or /article/#chapter */
    in: {
      attrs: { to: {} },
      inclusive: false,
      excludes: 'ref in',
      toDOM: m => ['a', { 'class': 'in', 'data-to': m.attrs.to }, 0],
      parseDOM: [{ tag: 'a.in[data-to]', getAttrs: a => ({ to: a.dataset.to }) }],
    },
    slant: {
      toDOM: () => ['i', 0],
      parseDOM: [{ tag: 'i' }, { tag: 'em' }, { style: 'font-style=italic' }],
    },
  },
});

/* markup to nodes */
const inline = text => {
  const out = [],
    N = schema.marks,
    words = (t, marks) => {
      t.split(/\*([^*]+)\*/).forEach((x, i) => {
        if (x) out.push(schema.text(shown(x), i % 2 ? [...marks, N.slant.create()] : marks));
      });
    };
  let at = 0;
  text = (text || '').replace(/\\([*[\]])/g, (_, c) => HIDDEN[c]);
  for (const m of text.matchAll(/\[([^\]]+)\]\(([\^#/])([^)]+)\)/g)) {
    words(text.slice(at, m.index), []);
    words(m[1], [m[2] === '^' ? N.ref.create({ k: m[3] }) : N.in.create({ to: m[2] + m[3] })]);
    at = m.index + m[0].length;
  }
  words(text.slice(at), []);
  return out;
};
const markupOf = node => {
  const runs = [];
  node.forEach(t => {
    const link = t.marks.find(m => m.type.name !== 'slant'),
      to = link && (link.attrs.k ? '^' + link.attrs.k : link.attrs.to),
      says = t.text.replace(/([*[\]])/g, '\\$1'),
      piece = t.marks.some(m => m.type.name === 'slant') ? `*${says}*` : says,
      last = runs.at(-1);
    last && last.to === to ? (last.says += piece) : runs.push({ to, says: piece });
  });
  return runs
    .map(r => (r.to ? `[${r.says}](${r.to})` : r.says))
    .join('')
    .trim();
};

const nodeOf = b => {
  const kind = kindOf(b),
    N = schema.nodes;
  if (kind === 'text') return N.paragraph.create(null, inline(b));
  if (kind === 'heading') return N.heading.create(null, b.text ? schema.text(b.text) : null);
  if (kind === 'quote')
    return N.quote.create(null, [N.quote_text.create(null, inline(b.text)), N.quote_by.create(null, inline(b.by))]);
  if (kind === 'list')
    return N.list.create(
      { numbered: !!b.numbered },
      b.items.map(x => N.item.create(null, inline(x))),
    );
  if (kind === 'table')
    return N.table.create(
      null,
      b.rows.map(r =>
        N.row.create(
          null,
          r.map(x => N.cell.create(null, inline(x))),
        ),
      ),
    );
  if (CAPTIONED.includes(kind)) {
    const { caption, ...rest } = b;
    return N.figure.create({ b: rest }, inline(caption));
  }
  return N.thing.create({ b });
};
/* there is always a line to write on at the end */
const docOf = blocks => {
  const L = blocks.map(nodeOf);
  if (L.at(-1)?.type.name !== 'paragraph') L.push(schema.nodes.paragraph.create());
  return schema.nodes.doc.create(null, L);
};
const kids = n => {
  const L = [];
  n.forEach(x => L.push(x));
  return L;
};
const blockOf = n => {
  const t = n.type.name;
  if (t === 'paragraph') return markupOf(n) || null;
  if (t === 'heading') return n.textContent.trim() ? { kind: 'heading', text: n.textContent.trim() } : null;
  if (t === 'quote') {
    const [text, by] = kids(n).map(markupOf);
    return text ? { kind: 'quote', text, ...(by && { by }) } : null;
  }
  if (t === 'list') {
    const items = kids(n).map(markupOf).filter(Boolean);
    return items.length ? { kind: 'list', ...(n.attrs.numbered && { numbered: true }), items } : null;
  }
  if (t === 'table') {
    const rows = kids(n).map(r => kids(r).map(markupOf));
    return rows.some(r => r.some(Boolean)) ? { kind: 'table', rows } : null;
  }
  if (t === 'figure') {
    const caption = markupOf(n);
    return { ...n.attrs.b, ...(caption && { caption }) };
  }
  return n.attrs.b;
};
/* the blocks for the file, and for each of them the number of its node. Empty lines are only for writing */
const blocksOf = doc => {
  const blocks = [],
    from = [];
  kids(doc).forEach((n, i) => {
    const b = blockOf(n);
    if (!b) return;
    blocks.push(b);
    from.push(i);
  });
  return { blocks, from };
};
