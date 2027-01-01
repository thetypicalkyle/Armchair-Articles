// Puts the built test site on the branch main, which GitHub Pages shows: node scripts/show.mjs "what changed". With --only-build it stops before the push and says where the files are. Run the check before it, this script only builds.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { prepare } from './images.mjs';
import { build } from './build.mjs';
import { takeFromSite } from './take.mjs';
import { ROOT, host } from './tools.mjs';

const [note = 'Update the test site'] = process.argv.slice(2).filter(a => !a.startsWith('--')),
  git = (dir, ...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }),
  SITE = path.join(ROOT, 'site'),
  OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'test-site-')),
  put = (f, text) => {
    fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true });
    fs.writeFileSync(path.join(OUT, f), text);
  },
  version = new Date().toISOString().replace(/\D/g, '').slice(0, 14);

git(ROOT, 'fetch', '-q', 'origin', 'main');
/* what the author has published from the editor since the last time belongs to the site too */
const taken = takeFromSite('origin/main');
if (taken.length) console.log(`From the editor: ${taken.join(', ')}. Commit it with the source.`);
await prepare();
git(ROOT, 'worktree', 'add', '-q', '--detach', OUT, 'origin/main');
try {
  for (const f of fs.readdirSync(OUT)) if (f !== '.git') fs.rmSync(path.join(OUT, f), { recursive: true });
  /* copied as they are: icons, fonts, media. The originals of the photos stay here */
  for (const f of fs.readdirSync(SITE, { recursive: true }).map(f => f.replace(/\\/g, '/')))
    if (
      /^(icon[^/]*$|fonts\/|media\/)/.test(f) &&
      (!f.endsWith('.jpg') || f.endsWith('-card.jpg')) &&
      fs.statSync(path.join(SITE, f)).isFile()
    )
      put(f, fs.readFileSync(path.join(SITE, f)));
  const seed = fs.readFileSync(path.join(ROOT, 'articles/seed.js'), 'utf8');
  for (const [f, text] of Object.entries({
    ...build(version),
    'version.txt': version,
    '.nojekyll': '',
    'seed.js': seed,
  }))
    /* seed.js runs before the site and only here: the code of the site knows nothing of it */
    put(f, text.replace(/<script src="((?:\.\.\/)?)app\.js/, `<script src="$1seed.js?v=${version}"></script>\n$&`));
  /* the addresses of the first drafts */
  for (const old of ['wheel', 'bubble'])
    put(
      old + '/index.html',
      '<!DOCTYPE html><meta charset="utf-8"><title>Moved</title><meta http-equiv="refresh" content="0; url=../"><a href="../">It is on the front page now</a>\n',
    );
  if (process.argv.includes('--only-build')) console.log(OUT);
  else {
    git(OUT, 'add', '-A');
    git(
      OUT,
      ...['-c', 'user.name=Armchair Articles', '-c', 'user.email=armchairarticles@users.noreply.github.com'],
      ...['commit', '-q', '-m', note],
    );
    git(OUT, 'push', '-q', 'origin', 'HEAD:main');
    console.log(`Version ${version} is on its way: ${host().live}`);
  }
} finally {
  if (!process.argv.includes('--only-build')) git(ROOT, 'worktree', 'remove', '--force', OUT);
}
