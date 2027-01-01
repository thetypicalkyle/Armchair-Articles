/* the preview of the site on port 8787 and the same pages on 8788 with eyes: they write down where the chapter list really is on every frame */
import http from 'node:http';
import fs from 'node:fs';
import { prepare } from '../../scripts/images.mjs';
import { serve } from '../../scripts/server.mjs';
const eyes = fs.readFileSync(new URL('eyes.js', import.meta.url), 'utf8');
await prepare();
await serve(8787);
http
  .createServer((q, r) => {
    if (q.method === 'POST') {
      let s = '';
      q.on('data', d => (s += d)).on('end', () => (console.log('EYES ' + s), r.end()));
      return;
    }
    http.get({ port: 8787, host: '127.0.0.1', path: q.url, headers: q.headers }, a => {
      if (!/html/.test(a.headers['content-type'])) return (r.writeHead(a.statusCode, a.headers), a.pipe(r));
      let s = '';
      a.on('data', d => (s += d)).on('end', () => {
        r.writeHead(a.statusCode, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        r.end(s.replace('</body>', `<script>${eyes}</script></body>`));
      });
    });
  })
  .listen(8788, '127.0.0.1');
