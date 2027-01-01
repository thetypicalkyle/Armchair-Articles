// Looks for mistakes that the browser check can't see: names that don't exist, leftovers nobody uses, code that isn't in the common form.
// Run: node tests/lint.mjs (add --fix to put the code into the common form). Takes the two programs from npm, so it needs the internet and npm.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, SITE } from '../scripts/server.mjs';
const npx = (...a) =>
  spawnSync('npx', ['--yes', ...a], { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' });
let bad = 0;
const say = (name, r) => {
  if (r.status !== 0) bad++;
  console.log(
    `  ${r.status !== 0 ? 'FAIL' : 'ok  '}  ${name}${r.status !== 0 ? '\n' + (r.stdout || '') + (r.stderr || r.error) : ''}`,
  );
};
/* every file of the site names what it takes from the others and what it gives them, so each is checked alone */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-')),
  partsOf = folder =>
    fs
      .readdirSync(path.join(SITE, folder))
      .filter(f => f.endsWith('.js'))
      .map(f => [f, fs.readFileSync(path.join(SITE, folder, f), 'utf8')]),
  parts = partsOf('engine'),
  /* the editor is a program of its own around the site: its files are checked alone */
  editor = partsOf('editor');
fs.mkdirSync(path.join(dir, 'editor'));
for (const [f, text] of parts) fs.writeFileSync(path.join(dir, f), text);
for (const [f, text] of editor) fs.writeFileSync(path.join(dir, 'editor', f), text);
/* and all together: two files may not use one name for different things, a reader and the check would take one for the other */
fs.mkdirSync(path.join(dir, 'all'));
fs.writeFileSync(
  path.join(dir, 'all/all.js'),
  parts
    .map(([, text]) => text.replace(/^(import [\s\S]*?|export \{[\s\S]*?\});$/gm, x => x.replace(/[^\n]/g, '')))
    .join('\n'),
);
const gives = [...parts, ...editor].flatMap(([f, text]) =>
    (/^export \{([\s\S]*?)\};$/m.exec(text)?.[1].match(/[\w$]+/g) || []).map(n => [f, n]),
  ),
  taken = [
    ...[...parts, ...editor].map(p => p[1]),
    ...['build.mjs', 'page.js', 'article.js'].map(f => fs.readFileSync(path.join(ROOT, 'scripts', f), 'utf8')),
  ].flatMap(t => [...t.matchAll(/^import \{([\s\S]*?)\} from/gm)].flatMap(m => m[1].match(/[\w$]+/g))),
  spare = gives.filter(([, n]) => !taken.includes(n));
say('nothing is given that nobody takes', {
  status: spare.length,
  stdout: spare.map(x => x.join(': ')).join('\n') + '\n',
});
fs.writeFileSync(
  path.join(dir, 'eslint.config.mjs'),
  `const names = 'window document location history navigator localStorage sessionStorage performance console getComputedStyle getSelection Range matchMedia requestAnimationFrame cancelAnimationFrame setTimeout clearTimeout setInterval clearInterval queueMicrotask fetch URL Image createImageBitmap DOMMatrix IntersectionObserver ResizeObserver addEventListener removeEventListener crypto structuredClone indexedDB Blob TextEncoder OffscreenCanvas atob btoa URLSearchParams scrollTo scrollBy scrollX scrollY innerWidth innerHeight devicePixelRatio'.split(' '),
  globals = Object.fromEntries(names.map(n => [n, 'readonly']));
export default [
  { files: ['*.js', 'editor/*.js'], languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals },
    rules: { 'no-undef': 2, 'no-unused-vars': [2, { caughtErrors: 'none', ignoreRestSiblings: true }], 'no-dupe-keys': 2, 'no-redeclare': 2, 'no-unreachable': 2, 'no-self-assign': 2, 'no-const-assign': 2, 'no-import-assign': 2 } },
  { files: ['all/*.js'], languageOptions: { ecmaVersion: 2024, sourceType: 'script', globals }, rules: { 'no-undef': 2, 'no-redeclare': 2 } },
];
`,
);
const lint = spawnSync('npx', ['--yes', 'eslint@9.39.1', '.'], {
  cwd: dir,
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
say('no unknown and no unused names', lint);
fs.rmSync(dir, { recursive: true, force: true });
say(
  'the code is in the common form',
  npx(
    'prettier@3.10.3',
    process.argv.includes('--fix') ? '--write' : '--check',
    'site/engine/*.js',
    'site/style/*.css',
    'scripts/*.{js,mjs}',
    'tests/**/*.mjs',
  ),
);
process.exitCode = bad ? 1 : 0;
