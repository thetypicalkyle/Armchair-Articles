/* Save, Cancel and the history of an article. The editor keeps every letter by itself. Save marks a place to come back to, Cancel comes back to it, and the history brings back any moment in between. Whatever is taken away this way can be brought back at once */
import { el, fileUrl } from '../engine/core.js';
import { searchText } from '../engine/content.js';
import { article } from '../engine/state.js';
import { escapeHtml } from '../engine/text.js';
import { putText } from './chapterdesk.js';
import { addMoment, lastSave, momentsOf } from './moments.js';
import { openPanel } from './window.js';
import { tell } from './menus.js';
import { draftFor, flush, save, stateOf } from './session.js';
import { keepDraft } from './store.js';
export { saveNow, cancel, openHistory, backToSite };

const saveNow = async () => {
  if (!article || !stateOf(article).open) return;
  saveNow.done?.();
  await save();
};
/* m = a moment. like = the time of the last Save that fits to it: after Cancel there is nothing to save, after the history there is */
const bring = async (a, m, like, says) => {
  await flush();
  const d = draftFor(a),
    now = { text: JSON.stringify(d.article), auto: d.auto, same: d.same, kept: d.kept };
  await addMoment(d, 'before', now.text);
  await putText(a, m.text, m.auto);
  d.same = m.same;
  d.kept = like ?? d.changed;
  await keepDraft(d);
  await flush();
  if (says) tell(says, { says: 'Undo', run: () => article === a && bring(a, now, now.kept) });
};
const cancel = async () => {
  const a = article,
    { draft, open } = stateOf(a);
  if (!open) return;
  const m = await lastSave(draft);
  if (m) await bring(a, m, undefined, 'The changes since the last Save are gone.');
};
/* the text becomes what readers have now */
const backToSite = async a => {
  const L = await momentsOf(draftFor(a)),
    text =
      L.findLast(m => m.same)?.text || JSON.stringify(await (await fetch(fileUrl(a.file), { cache: 'no-cache' })).json());
  await bring(a, { text, auto: [], same: true }, undefined, 'The article is what it is on the site.');
};

const WHY = { now: 'As it is on the site', start: 'Before the changes', saved: 'Saved', published: 'Published', auto: 'Kept by itself', before: 'Before going back' },
  clock = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
  dayOf = t => {
    const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
    return days < 1
      ? 'Today'
      : days < 2
        ? 'Yesterday'
        : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  },
  wordsIn = data => searchText(data).reduce((n, c) => n + c.found.reduce((k, f) => k + f.says.split(/\s+/).length, 0), 0);
/* only to see which moment it is: the text without its looks */
const sheetOf = data =>
  `<h3>${escapeHtml(data.title || 'Untitled')}</h3>` +
  data.chapters
    .map((c, i) => {
      const found = searchText({ ...data, chapters: [c] })[0].found;
      return `<h4>${i + 1}. ${escapeHtml(c.title || 'No name yet')}</h4>${found
        .filter((f, k) => k || f.says !== c.title)
        .map(f => `<p>${escapeHtml(f.says)}</p>`).join('')}`;
    })
    .join('');
const openHistory = async a => {
  await flush();
  const d = draftFor(a),
    L = [...(await momentsOf(d))].reverse(),
    now = JSON.stringify(d.article),
    body = el('div', 'history', '<div class="moments"></div><div class="sheet-of" tabindex="0"></div>'),
    [names, sheet] = body.children;
  /* nothing was changed yet: there is only the text of now */
  if (!L.length) L.push({ text: now, at: Date.now(), why: 'now' });
  let chosen = null;
  const choose = (m, b) => {
      chosen = m;
      for (const x of names.children) x.setAttribute('aria-pressed', x === b);
      sheet.innerHTML = sheetOf(JSON.parse(m.text));
      sheet.scrollTop = 0;
      back.node.hidden = m.text === now;
    },
    back = {
      says: 'Bring it back',
      main: true,
      run: () => bring(a, chosen, 0, `The text from ${dayOf(chosen.at).toLowerCase()}, ${clock(chosen.at)} is back.`),
    };
  const panel = openPanel({ title: 'History', body, buttons: [back], wide: 'widest' });
  for (const m of L) {
    const b = el(
      'button',
      '',
      `<b>${dayOf(m.at)}, ${clock(m.at)}</b><small>${WHY[m.why]}, ${wordsIn(JSON.parse(m.text))} words</small>`,
    );
    b.type = 'button';
    b.onclick = () => choose(m, b);
    b.ondblclick = () => back.node.hidden || back.node.click();
    names.append(b);
  }
  choose(L[0], names.firstChild);
  names.firstChild.focus({ preventScroll: true });
  return panel;
};
addEventListener(
  'keydown',
  e => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.code !== 'KeyS') return;
    e.preventDefault();
    if (!document.querySelector('.panel-wrap.in') && document.body.classList.contains('front') === false) saveNow();
  },
  true,
);
