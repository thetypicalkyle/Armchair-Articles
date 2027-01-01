/* builds an article from its data */
import { kindOf } from './content.js';
import { el, onNewWidth, pageName } from './core.js';
import { chapter } from './state.js';
import { escapeHtml, typography } from './text.js';
import { buildBlock } from './blocks.js';
import { openVersions } from './versions.js';
export { buildArticle, fitArrows, layOut };

/* layout: one centered column, a subheading stays above its part, a caption under its photo */
const group = (c, ...L) => {
  const d = el('div', c);
  d.append(...L);
  return d;
};
const RUN = ['text', 'list'];
/* L = [kind, node] of every block */
const layOut = (a, L) => {
  let h = null;
  for (let i = 0; i < L.length; i++) {
    const [kind, n] = L[i],
      top = h ? [h] : [];
    if (kind === 'heading') {
      h = n;
      continue;
    }
    h = null;
    /* a list belongs to the text around it */
    if (RUN.includes(kind)) {
      const P = [n];
      while (RUN.includes(L[i + 1]?.[0])) P.push(L[++i][1]);
      a.append(group('row', ...top, group('run', ...P)));
    } else if (n.tagName === 'FIGURE') {
      n.prepend(...top);
      n.classList.add('row');
      a.append(n);
    } else a.append(group('row', ...top, n));
  }
};
/* the way to the next and the previous chapter */
const chapterArrow = (c, t, prev) =>
  `<a class="${prev ? 'was' : ''}" href="#${c.id}" aria-label="${t}: ${escapeHtml(c.title)}"><b>${typography(c.title)}</b><i><svg viewBox="0 0 13 22" aria-hidden="true"><path d="M2 2l9 9l-9 9"/></svg></i></a>`;

/* under the first title of an article that has several versions: which one this is. A press shows all of them and what has changed (versions.js) */
const versionLine = a => {
  const b = el('button', 'version', `Version ${a.version}, ${a.versions.find(v => v.version === a.version).date[1]}`);
  b.type = 'button';
  b.onclick = () => openVersions(a, b);
  return b;
};
/* the chapters of an article: a = the chapter in the page, nodes = its blocks by their numbers in the data, heads = the names of its subheadings, way = its address */
const buildArticle = article => {
  const all = article.data.chapters.map((c, i) => {
    const a = el('article', 'ch'),
      top = el('header', 'top'),
      heads = [];
    a.id = pageName(c.id);
    a.hidden = true;
    top.append(el('p', 'no', `Chapter ${i + 1}`), el('h1', '', typography(c.title)));
    if (!i && article.versions?.length > 1) top.append(versionLine(article));
    a.append(top);
    const nodes = c.blocks.map(b => {
      const n = buildBlock(b, article.data);
      if (kindOf(b) === 'heading') {
        heads.push(`${c.id}-${heads.length + 1}`);
        n.id = pageName(heads.at(-1));
      }
      return n;
    });
    const lead = nodes[c.blocks.findIndex(b => kindOf(b) === 'text')];
    if (lead)
      lead.innerHTML = lead.innerHTML.replace(
        /^([^<\s])(?:\s|&nbsp;)?/,
        (m, q) => `<span class="drop">${q}${m.length > 1 ? ' ' : ''}</span>`,
      );
    layOut(
      a,
      nodes.map((n, k) => [kindOf(c.blocks[k]), n]),
    );
    return {
      article,
      data: c,
      id: c.id,
      before: c.before,
      no: i + 1,
      title: c.title,
      way: `${article.id}/#${c.id}`,
      a,
      nodes,
      heads,
    };
  });
  all.forEach((c, i) => {
    const p = all[i - 1],
      n = all[i + 1];
    c.a.append(el('nav', 'next', (p ? chapterArrow(p, 'Previous', true) : '') + (n ? chapterArrow(n, 'Next') : '')));
  });
  return all;
};

/* arrow length follows the longest line of the title */
const fitArrows = () =>
  chapter?.a.querySelectorAll('.next b').forEach(b => {
    b.style.setProperty('--w', '100vw');
    const r = document.createRange();
    r.selectNodeContents(b);
    b.style.setProperty('--w', Math.ceil(r.getBoundingClientRect().width) + 1 + 'px');
    b.parentNode.style.setProperty('--long', b.offsetWidth);
  });
onNewWidth(() => fitArrows());
/* the font arrives after the text, so the width is measured again, otherwise the title wraps */ document.fonts?.ready.then(
  () => fitArrows(),
);
document.fonts?.addEventListener?.('loadingdone', () => fitArrows());
