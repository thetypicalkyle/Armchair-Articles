/* writing without the mouse: signs at the beginning of a line make it what they mean, stars make words slanted, and "/" on an empty line opens everything that can be inserted. Undo brings the signs back */
import { closeHistory } from 'prosemirror-history';
import { Plugin, Selection } from 'prosemirror-state';
import { schema } from './doc.js';
export { typing };

const N = schema.nodes,
  M = schema.marks;
/* what the signs before the first space say. The answer: the block the line becomes */
const START = [
  [/^#{1,6}$/, words => N.heading.create(null, words)],
  [/^[-*•]$/, words => N.list.create({ numbered: false }, N.item.create(null, words))],
  [/^1[.)]$/, words => N.list.create({ numbered: true }, N.item.create(null, words))],
  [/^>$/, words => N.quote.create(null, [N.quote_text.create(null, words), N.quote_by.create()])],
];
const lineStart = (view, from) => {
  const { state } = view,
    $p = state.doc.resolve(from),
    p = $p.parent,
    signs = p.textBetween(0, $p.parentOffset, null, '\ufffc'),
    make = START.find(([r]) => r.test(signs))?.[1];
  if ($p.depth !== 1 || p.type !== N.paragraph || !make) return false;
  const at = $p.before(),
    words = p.content.cut($p.parentOffset);
  let block;
  try {
    block = make(words);
    block.check();
  } catch {
    return false;
  }
  /* the space comes first, as a step of its own: undo leaves the signs as they were typed */
  view.dispatch(state.tr.insertText(' ', from));
  const now = view.state.doc.nodeAt(at),
    tr = closeHistory(view.state.tr).replaceWith(at, at + now.nodeSize, block);
  view.dispatch(tr.setSelection(Selection.near(tr.doc.resolve(at + 1))).scrollIntoView());
  return true;
};
/* *words* become slanted when the second star is typed */
const stars = (view, from) => {
  const { state } = view,
    $p = state.doc.resolve(from),
    p = $p.parent,
    m = /(?:^|[\s(«"„“])\*([^\s*](?:[^*]*[^\s*])?)$/.exec(p.textBetween(0, $p.parentOffset, null, '\ufffc'));
  if (!m || !p.type.allowsMarkType(M.slant)) return false;
  const start = from - m[1].length - 1,
    tr = state.tr.delete(start, start + 1);
  tr.addMark(start, from - 1, M.slant.create()).removeStoredMark(M.slant);
  view.dispatch(tr);
  return true;
};
const typing = ({ slash }) =>
  new Plugin({
    props: {
      handleTextInput(view, from, to, text) {
        if (from !== to || view.composing) return false;
        if (text === ' ') return lineStart(view, from);
        if (text === '*') return stars(view, from);
        if (text !== '/' || !slash) return false;
        const { $from } = view.state.selection;
        if ($from.depth !== 1 || $from.parent.type !== N.paragraph || $from.parent.content.size) return false;
        return slash(view);
      },
    },
  });
