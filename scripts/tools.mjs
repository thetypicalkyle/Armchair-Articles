// Where to get the programs. On the user's computer they are in tools. In the cloud and on other computers they come from the system and npm install.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  HOST = path.join(ROOT, 'scripts/host.json');
const own = path.join(ROOT, 'tools/git/cmd/git.exe');
export const GIT = process.platform === 'win32' && fs.existsSync(own) ? own : 'git';
export const host = () => (fs.existsSync(HOST) ? JSON.parse(fs.readFileSync(HOST, 'utf8')) : {});
/* git for the project itself. Returns { ok, out, err } */
export const git = (...a) => {
  const r = spawnSync(GIT, ['-c', 'core.quotepath=false', ...a], { cwd: ROOT, encoding: 'utf8', maxBuffer: 2e8 });
  if (r.error) throw Error('git does not start: ' + r.error.message);
  return { ok: r.status === 0, out: r.stdout.trim(), err: r.stderr.trim() };
};
/* sharp prepares photos, esbuild minifies code */
export const need = name => {
  for (const d of ['package.json', 'tools/build/package.json'])
    try {
      return createRequire(path.join(ROOT, d))(name);
    } catch (e) {
      if (e.code !== 'MODULE_NOT_FOUND') throw e;
    }
  throw Error(`not found: ${name}. Run in the project folder: npm install`);
};
