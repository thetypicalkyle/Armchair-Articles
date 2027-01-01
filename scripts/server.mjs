// Local preview of the site. The page reloads by itself when any file in site changes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepare } from './images.mjs';
import { build } from './build.mjs';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  SITE = path.join(ROOT, 'site');
const TYPE = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
};
export const files = dir =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(e => e.isFile())
    .map(e => path.relative(dir, path.join(e.parentPath, e.name)).replace(/\\/g, '/'))
    .sort();
const stamp = () =>
  String(
    Math.max(
      ...files(SITE)
        .filter(f => !f.startsWith('media/'))
        .map(f => fs.statSync(path.join(SITE, f)).mtimeMs),
    ),
  );
/* the pages, the code and the articles are made from the files of the site, anew after every change */
let made = null,
  madeAt = '';
const fresh = () => {
  const now = stamp();
  if (now !== madeAt) [made, madeAt] = [build(), now];
  return made;
};
export const serve = (port = 0, dir = SITE) =>
  new Promise((ok, no) => {
    const s = http.createServer((q, r) => {
      let p;
      try {
        p = decodeURIComponent(new URL(q.url, 'http://x').pathname)
          .slice(1)
          .replace(/(^|\/)$/, '$1index.html');
      } catch {
        r.writeHead(400).end();
        return;
      }
      if (p === 'ping') return r.end('armchair');
      if (p === 'stamp.js')
        return r.writeHead(200, { 'Content-Type': TYPE['.js'], 'Cache-Control': 'no-store' }).end(stamp());
      if (dir === SITE && !/^(media|fonts|style)\/|^icon/.test(p))
        try {
          const files = fresh(),
            known = files[p] != null,
            /* GitHub shows the page 404.html for an address that doesn't exist */
            text = known ? files[p] : files['404.html'];
          if (known || !/\.(?!html)\w+$/.test(p))
            return r
              .writeHead(known ? 200 : 404, {
                'Content-Type': TYPE[path.extname(p)] || TYPE['.html'],
                'Cache-Control': 'no-cache',
              })
              .end(text);
        } catch (e) {
          console.log('  ' + e.message);
          return r.writeHead(500).end(e.message);
        }
      const f = path.resolve(dir, p),
        type = TYPE[path.extname(f).toLowerCase()];
      if (!f.startsWith(dir + path.sep) || !type || !fs.existsSync(f)) return r.writeHead(404).end();
      const size = fs.statSync(f).size,
        m = /^bytes=(\d*)-(\d*)/.exec(q.headers.range || '');
      let a = 0,
        z = size - 1;
      if (m) {
        if (m[1]) {
          a = +m[1];
          if (m[2]) z = Math.min(z, +m[2]);
        } else a = Math.max(0, size - m[2]);
        if (a > z) return r.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
      }
      r.writeHead(m ? 206 : 200, {
        'Content-Type': type,
        'Content-Length': z - a + 1,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
        ...(m && { 'Content-Range': `bytes ${a}-${z}/${size}` }),
      });
      if (q.method === 'HEAD') return r.end();
      fs.createReadStream(f, { start: a, end: z })
        .on('error', () => r.destroy())
        .pipe(r);
    });
    s.on('error', no);
    s.listen(port, '127.0.0.1', () => ok(s));
  });
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const url = 'http://localhost:8787/',
    open = async () => {
      if (!process.argv.includes('--quiet'))
        (await import('node:child_process'))
          .spawn(
            ...({ win32: ['cmd', ['/c', 'start', '', url]], darwin: ['open', [url]] }[process.platform] || [
              'xdg-open',
              [url],
            ]),
            { detached: true, stdio: 'ignore' },
          )
          .on('error', () => {});
    };
  try {
    await prepare();
    await serve(8787);
    console.log(`\n  Site is open: ${url}\n  While this window is open, the site is visible only on this computer.\n`);
    await open();
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e;
    console.log('  Site is already open: ' + url);
    await open();
  }
}
