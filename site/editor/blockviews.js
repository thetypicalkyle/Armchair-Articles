/* how the blocks look while an article is written: exactly as for the reader, they are built by the same code (blocks.js). Only the caption under a block is a place to write */
import { buildBlock } from '../engine/blocks.js';
import { el } from '../engine/core.js';
import { players } from '../engine/video.js';
export { nodeViews, markViews };

const shape = b => JSON.stringify(b);
/* data = the article the block stands in */
const made = (b, data) => {
  const was = players.length;
  try {
    return { dom: buildBlock(b, data), mine: players.slice(was) };
  } catch (e) {
    console.error(e);
    return { dom: el('figure', 'broken', '<p>This block can not be shown.</p>'), mine: [] };
  }
};
const letGo = L => {
  for (const p of L) {
    p.pause();
    players.splice(players.indexOf(p), 1);
    p.drop?.();
  }
};
const viewOf = (node, data, captioned) => {
  const dom = el('div', 'holder'),
    words = captioned ? el('span', 'caption-words') : null;
  let b = null,
    mine = [];
  const build = n => {
    letGo(mine);
    b = n.attrs.b;
    const x = made(b, data);
    mine = x.mine;
    dom.replaceChildren(x.dom);
    if (!words) return;
    const own = x.dom.querySelector('figcaption') || x.dom.appendChild(el('figcaption'));
    own.prepend(words);
    for (const other of [...x.dom.children, ...own.children])
      if (other !== own && other !== words) other.contentEditable = false;
  };
  build(node);
  return {
    dom,
    contentDOM: words,
    update(n) {
      if (n.type !== node.type) return false;
      if (n.attrs.b !== b && shape(n.attrs.b) !== shape(b)) build(n);
      words?.classList.toggle('empty', !n.content.size);
      return true;
    },
    selectNode: () => dom.classList.add('chosen'),
    deselectNode: () => dom.classList.remove('chosen'),
    stopEvent: e => !words?.contains(e.target) && !/^(drag|drop)/.test(e.type),
    ignoreMutation: m => m.type !== 'selection' && !words?.contains(m.target),
    destroy: () => letGo(mine),
  };
};
const nodeViews = data => ({
  figure: n => viewOf(n, data, true),
  thing: n => viewOf(n, data, false),
});
/* a link changes its look all the time (pressed, lent to its window), and that is not writing */
const markOf = (tag, cls, set) => m => {
  const dom = el(tag, cls);
  set(dom, m.attrs);
  return { dom, contentDOM: dom, ignoreMutation: x => x.type === 'attributes' };
};
const markViews = {
  ref: markOf('a', 'ref', (a, { k }) => (a.dataset.k = k)),
  in: markOf('a', 'in', (a, { to }) => (a.dataset.to = to)),
};
