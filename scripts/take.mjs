// Articles published from the editor (/edit) go straight to the branch main. This brings them into the source, so that the next build doesn't lose them. show.mjs calls it before every build.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './tools.mjs';
import { asText } from './article.js';

const SITE = path.join(ROOT, 'site'),
  git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 29 }),
  lines = (...a) =>
    git(...a)
      .toString()
      .split('\n')
      .filter(Boolean);
/* 27 December 2026 stands in the list as ['2026-12-27', '27 December 2026'] */
const day = d => (Array.isArray(d) ? d[0] : d);
/* returns the names of the articles that have changed. The editor signs its commits with "Editor: ", everything before the newest other commit is here already */
export const takeFromSite = branch => {
  const commits = lines('log', '--first-parent', '--format=%H %s', branch),
    at = commits.findIndex(c => !c.slice(41).startsWith('Editor: '));
  if (at < 1) return [];
  const from = commits[at].slice(0, 40),
    changed = lines('diff', '--name-only', '--no-renames', '--diff-filter=AM', from, branch),
    gone = lines('diff', '--name-only', '--no-renames', '--diff-filter=D', from, branch),
    { list, aside = [] } = JSON.parse(git('show', branch + ':edit/site.json')),
    names = new Set(commits.slice(0, at).map(c => c.slice(41).match(/^Editor: ([\w-]+)/)?.[1]));
  for (const f of changed) {
    if (!/^(articles|media)\//.test(f) || f.endsWith('.search.json')) continue;
    const bytes = git('show', `${branch}:${f}`),
      to = path.join(SITE, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, f.startsWith('articles/') ? asText(JSON.parse(bytes)) : bytes);
  }
  for (const f of gone) if (/^(articles|media)\//.test(f)) fs.rmSync(path.join(SITE, f), { force: true });
  fs.writeFileSync(
    path.join(SITE, 'articles/list.json'),
    `[\n${[...list, ...aside]
      .map(({ id, version, first, versions, way, seen, no }) =>
        JSON.stringify({
          id,
          version,
          ...(first && { first }),
          ...(way && { way }),
          ...(seen && { seen, no }),
          ...(versions && { versions: versions.map(v => ({ version: v.version, date: day(v.date), says: v.says })) }),
        }),
      )
      .map(x => ' ' + x)
      .join(',\n')}\n]\n`,
  );
  return [...names];
};
