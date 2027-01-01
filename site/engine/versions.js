/* the versions of an article. Readers get the chosen one, the others stay and can be opened from here */
import { el, ROOT } from './core.js';
import { growOpen } from './refs.js';
import { escapeHtml } from './text.js';
import { centerViewer, closing, fillViewer, whenShut } from './viewer.js';
export { openVersions };

const openVersions = (a, from) => {
  if (closing) return whenShut(() => openVersions(a, from));
  const now = a.newest || a,
    line = v => {
      const shown = v.version === a.version,
        name = `Version ${v.version}`,
        way = v.version === now.version ? now.id + '/' : `${now.id}/v${v.version}/`;
      return `<div><p>${shown ? `<b>${name}</b>` : `<a class="in" href="${ROOT + way}">${name}</a>`}<small>${v.date[1]}${shown ? ', open now' : ''}</small></p>${v.says ? `<p>${escapeHtml(v.says)}</p>` : ''}</div>`;
    },
    n = el(
      'article',
      'note versions',
      `<div class="read" tabindex="-1"><h3>Versions</h3>${[...a.versions].reverse().map(line).join('')}</div>`,
    );
  n.lang = 'en';
  fillViewer(n, '', from);
  centerViewer();
  growOpen(n, from);
};
