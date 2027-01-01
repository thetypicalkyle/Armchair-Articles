/* what is kept on this device: the drafts, their photos and videos, and the key of GitHub. Everything that is written is here a moment later, without the internet.
   A draft: key = its name in the store, id = the address of its article, article = the whole article as in its file, changed = when it was written last, published = the time of the last publishing, kept = the time of the last Save, same = the site has the same text, seen = who may see it (publish.js), entry = its line in the list as it was published last, files = the addresses of its photos and videos that only this device has, sent = the mark of its copy on GitHub (drafts.js) */
import { own } from '../engine/core.js';
export { readMoments, keepMoments, dropMoments, loadStore, drafts, draftOf, keepDraft, dropDraft, keepFile, dropFile, fileOf, theKey, setKey, storeFails };

const drafts = [];
let base = null,
  key = null;
const open = () =>
  new Promise((ok, no) => {
    const q = indexedDB.open('armchair-editor', 1);
    q.onupgradeneeded = () => {
      for (const t of ['drafts', 'files', 'other']) q.result.createObjectStore(t);
    };
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
  });
const ask = (table, mode, f) =>
  new Promise((ok, no) => {
    const t = base.transaction(table, mode),
      q = f(t.objectStore(table));
    t.oncomplete = () => ok(q?.result);
    t.onerror = t.onabort = () => no(t.error);
  });
/* a private window or a full disk: the editor works, but it says so */
let storeFails = false;
const write = (table, name, value) =>
  base
    ? ask(table, 'readwrite', s => (value === undefined ? s.delete(name) : s.put(value, name))).catch(() => {
        storeFails = true;
      })
    : Promise.resolve();
const loadStore = async () => {
  try {
    base = await open();
    drafts.push(...(await ask('drafts', 'readonly', s => s.getAll())));
    const names = await ask('files', 'readonly', s => s.getAllKeys()),
      blobs = await ask('files', 'readonly', s => s.getAll());
    names.forEach((n, i) => own.set(n, URL.createObjectURL(blobs[i])));
    key = (await ask('other', 'readonly', s => s.get('key'))) || null;
    /* the browser is asked not to clean it away by itself */
    navigator.storage?.persist?.();
  } catch {
    storeFails = true;
  }
};
const draftOf = id => drafts.find(d => d.id === id);
/* writing goes one after another, so the last one always wins. */
let line = Promise.resolve();
const keepDraft = d => {
  if (!drafts.includes(d)) drafts.push(d);
  const copy = structuredClone(d);
  return (line = line.then(() => write('drafts', d.key, copy)));
};
const dropDraft = d => {
  drafts.splice(drafts.indexOf(d), 1);
  return (line = line.then(() => write('drafts', d.key)));
};
/* a cover keeps its address when its picture changes, all other names follow from what is in the file */
const keepFile = (name, blob, again) => {
  if (again || !own.has(name)) own.set(name, URL.createObjectURL(blob));
  return (line = line.then(() => write('files', name, blob)));
};
const dropFile = name => {
  own.delete(name);
  return (line = line.then(() => write('files', name)));
};
const fileOf = name => (base ? ask('files', 'readonly', s => s.get(name)) : fetch(own.get(name)).then(r => r.blob()));
/* the history of a draft (moments.js) */
const readMoments = async k => base && ask('other', 'readonly', s => s.get('history:' + k)),
  keepMoments = (k, L) => write('other', 'history:' + k, L),
  dropMoments = k => write('other', 'history:' + k);
const theKey = () => key;
const setKey = k => {
  key = k;
  return write('other', 'key', k || undefined);
};
