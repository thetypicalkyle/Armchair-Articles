/* the versions of an article for its author: which one readers get, a new one from this text or from an empty page */
import { el, fileUrl } from '../engine/core.js';
import { escapeHtml } from '../engine/text.js';
import { openPanel } from './window.js';
import { tell } from './menus.js';
import { addMoment } from './moments.js';
import { chooseVersion } from './publish.js';
import { draftFor, flush, touch } from './session.js';
import { keepDraft } from './store.js';
export { openVersionsDesk };

const startVersion = async (a, from) => {
  await flush();
  const d = draftFor(a),
    before = addMoment(d, 'before'),
    L = a.versions || [{ version: a.version }];
  d.as = Math.max(...L.map(v => v.version)) + 1;
  if (from === 'empty') {
    const c = { id: 'chapter-1', title: '', blocks: [] };
    d.article.chapters = [c];
    d.auto = ['chapter-1'];
  } else if (from) {
    const old = await (await fetch(fileUrl(from.file))).json();
    for (const k of Object.keys(d.article)) delete d.article[k];
    Object.assign(d.article, old);
  }
  touch();
  await before;
  await keepDraft(d);
  await flush();
  from ? location.reload() : tell(`This is version ${d.as} now. Readers keep the one they have until you publish.`);
};
const openVersionsDesk = a => {
  const L = [...(a.versions || [{ version: a.version, date: a.date, file: a.file }])].reverse(),
    body = el('div', 'version-list'),
    button = (says, run) => {
      const b = el('button', 'quiet', says);
      b.type = 'button';
      b.onclick = run;
      return b;
    },
    panel = openPanel({ title: 'Versions', body });
  for (const v of L) {
    const row = el(
      'div',
      v.version === a.version ? 'cur' : '',
      `<b>Version ${v.version}</b><small>${v.date[1]}${v.version === a.version ? ', readers get this one' : ''}</small>${v.says ? `<p>${escapeHtml(v.says)}</p>` : ''}`,
    );
    if (v.version !== a.version)
      row.append(
        button('Give it to readers', () => {
          panel.close();
          chooseVersion(a, v.version);
        }),
        button('Write on from it', () => {
          panel.close();
          startVersion(a, v);
        }),
      );
    body.append(row);
  }
  const ends = el('div', '', '<b>A new one</b>');
  ends.append(
    button('From this text', () => {
      panel.close();
      startVersion(a);
    }),
    button('From an empty page', () => {
      panel.close();
      startVersion(a, 'empty');
    }),
  );
  body.append(ends);
};
