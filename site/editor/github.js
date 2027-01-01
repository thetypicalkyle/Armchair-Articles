/* the way to GitHub, where the site lies. The key belongs to the author, opens this one repository and is kept only on this device (store.js). Without it everything can be written, and nothing can be published */
import { el, ROOT } from '../engine/core.js';
import { fieldsOf } from './parts.js';
import { openPanel } from './window.js';
import { setKey, theKey } from './store.js';
export { askKey, commit, headOf, treeOf, readFile, blobAt };

/* https://name.github.io/Folder/ is the repository name/Folder, https://name.github.io/ is name/name.github.io. On the author's own computer the page doesn't say it, so the list of the site does (edit/site.json) */
let place = null;
const repository = async () =>
  (place ??= await fetch(ROOT + 'edit/site.json', { cache: 'no-cache' })
    .then(r => r.json())
    .then(({ live }) => {
      const u = new URL(live),
        name = u.hostname.split('.')[0],
        folder = u.pathname.split('/')[1];
      return { owner: name, full: `${name}/${folder || u.hostname}`, name: folder || u.hostname };
    }));
const SAYS = {
  401: 'GitHub does not know this key any more. Make a new one.',
  403: 'This key may not write here. It needs the permission "Contents: Read and write" for this repository.',
  404: 'The key does not open this repository. Choose the repository when you make the key.',
};
const api = async (path, { method = 'GET', body, raw, key = theKey() } = {}) => {
  const { full } = await repository();
  let r;
  try {
    r = await fetch(`https://api.github.com/repos/${full}/${path}`, {
      method,
      cache: 'no-store',
      headers: {
        'Accept': raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(key && { Authorization: 'Bearer ' + key }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
  } catch {
    throw Error('GitHub did not answer. Check the internet and try again. Nothing is lost.');
  }
  if (r.ok) return raw ? r : r.json();
  const e = Error(SAYS[r.status] || `GitHub answered with the error ${r.status}. Try again in a minute.`);
  e.status = r.status;
  throw e;
};
const headOf = async branch => {
  try {
    return (await api('git/ref/heads/' + branch)).object.sha;
  } catch (e) {
    /* a branch that isn't there yet */
    if (e.status === 404) return null;
    throw e;
  }
};
/* every file of a commit: { path: { sha, size } } */
const treeOf = async commitSha => {
  const t = await api(`git/trees/${commitSha}?recursive=1`);
  return Object.fromEntries(t.tree.filter(x => x.type === 'blob').map(x => [x.path, x]));
};
const blobAt = async sha => (await api('git/blobs/' + sha, { raw: true })).blob();
const readFile = async (path, ref) => (await api(`contents/${path}?ref=${ref}`, { raw: true })).text();
const bytesOf = blob =>
  new Promise((ok, no) => {
    const r = new window.FileReader();
    r.onload = () => ok(r.result.split(',')[1] || '');
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });
/* one commit with all files at once, so the site is never half new. files = [{ path, text | blob | gone }], make(head) gives them for the newest state of the branch and is asked again when somebody else was faster */
const commit = async (branch, message, make, say = () => {}) => {
  for (let turn = 0; ; turn++) {
    const head = await headOf(branch),
      files = await make(head),
      heavy = files.filter(f => f.blob),
      tree = files
        .filter(f => !f.blob)
        .map(f => ({ path: f.path, mode: '100644', type: 'blob', ...(f.gone ? { sha: null } : { content: f.text }) }));
    let sent = 0;
    const next = async () => {
      for (let f; (f = heavy.shift());) {
        const { sha } = await api('git/blobs', {
          method: 'POST',
          body: { content: await bytesOf(f.blob), encoding: 'base64' },
        });
        tree.push({ path: f.path, mode: '100644', type: 'blob', sha });
        say(++sent);
      }
    };
    await Promise.all([next(), next(), next()]);
    const base = head && (await api('git/commits/' + head)).tree.sha,
      { sha } = await api('git/trees', { method: 'POST', body: { ...(base && { base_tree: base }), tree } }),
      made = await api('git/commits', {
        method: 'POST',
        body: {
          message,
          tree: sha,
          parents: head ? [head] : [],
          author: { name: 'Armchair Articles', email: 'armchairarticles@users.noreply.github.com' },
        },
      });
    try {
      await (head
        ? api('git/refs/heads/' + branch, { method: 'PATCH', body: { sha: made.sha } })
        : api('git/refs', { method: 'POST', body: { ref: 'refs/heads/' + branch, sha: made.sha } }));
      return made.sha;
    } catch (e) {
      if (e.status !== 422 || turn > 3) throw e;
    }
  }
};
/* asks for the key once. The link opens GitHub with almost everything filled in */
const askKey = async () => {
  const { owner, name } = await repository(),
    link = `https://github.com/settings/personal-access-tokens/new?name=Armchair+Articles+editor&description=Saves+and+publishes+articles&target_name=${owner}&expires_in=none&contents=write`,
    body = el(
      'div',
      'plain',
      `<p>GitHub has to know this browser before it lets it change the site. You do this one time. After that Publish simply publishes, this is not asked again.</p>
      <ol><li><a href="${link}" target="_blank" rel="noopener">Open GitHub</a>. Almost everything is filled in.</li>
      <li>Under "Repository access" choose "Only select repositories", then <b>${name}</b>.</li>
      <li>Press "Generate token" at the bottom, and again in the question.</li>
      <li>Copy the key and paste it here.</li></ol>`,
    ),
    fields = fieldsOf([{ k: 'key', says: 'Key', type: 'password', place: 'github_pat_…' }]);
  body.append(fields.node);
  return new Promise(done =>
    openPanel({
      title: 'Connect to GitHub, one time',
      body,
      closed: () => done(!!theKey()),
      buttons: [
        {
          says: 'Connect',
          main: true,
          run: async () => {
            const k = (fields.values().key || '').trim();
            if (!/^(github_pat_|ghp_)\w{20,}$/.test(k))
              throw Error('This does not look like a key. It begins with github_pat_');
            /* a few letters are left there to see if the key may write. They belong to no file */
            await api('git/blobs', { method: 'POST', key: k, body: { content: 'key', encoding: 'utf-8' } });
            await setKey(k);
          },
        },
      ],
    }),
  );
};
