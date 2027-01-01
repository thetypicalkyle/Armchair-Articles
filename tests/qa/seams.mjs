// Every motion of the site ten times slower, with a picture of every step. Finds what the eye sees and numbers of the page don't show: a strip that sticks out at an edge, a thing that is swapped at the end, a flash of one step.
// Run in the cloud, Playwright is needed: node tests/qa/seams.mjs [folder] [where to put the pictures] [device] [part of a name]. For each find there is a picture: before, at that step, after. Look at it before you fix anything.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serve, SITE } from '../../scripts/server.mjs';
const { chromium } = createRequire(execSync('npm root -g', { encoding: 'utf8' }).trim() + '/x.js')('playwright');
const [dir, to = '/tmp/seams', which = '', only = ''] = process.argv.slice(2),
  s = await serve(0, dir ? path.resolve(dir) : SITE),
  u = `http://127.0.0.1:${s.address().port}/`,
  SLOW = 10,
  nap = ms => new Promise(f => setTimeout(f, ms));
fs.mkdirSync(to, { recursive: true });
const DEV = [
  ['phone', 390, 844, 1],
  ['phone dark', 390, 844, 1],
  ['small', 320, 568, 1],
  ['side', 812, 375, 1],
  ['ipad', 768, 1024, 1],
  ['mac', 1512, 860, 0],
  ['mac dark', 1512, 860, 0],
].filter(d => !which || which.split(',').includes(d[0]));
/* the clock of the page can go slower: everything the site counts by itself, the motions of the browser are slowed by the browser */
const clock = () => {
  const real = performance.now.bind(performance),
    raf = requestAnimationFrame.bind(window),
    wait = setTimeout.bind(window);
  let k = 1,
    r0 = 0,
    f0 = 0;
  const now = () => f0 + (real() - r0) / k;
  window.slow = n => {
    f0 = now();
    r0 = real();
    k = n;
  };
  performance.now = now;
  window.requestAnimationFrame = f => raf(() => f(now()));
  window.setTimeout = (f, ms = 0, ...a) => wait(f, ms * k, ...a);
  try {
    localStorage.pulled = 1;
  } catch {}
  /* the blinking line in the search field is not a mistake */
  addEventListener('DOMContentLoaded', () =>
    document.getElementById('find')?.style.setProperty('caret-color', 'transparent'),
  );
};
/* the pictures are compared in a page of their own, by the mean brightness of cells of 8 by 8 pixels. A cell that changed at one step, while around it almost nothing changed right before and right after, is a swap. A motion changes its surroundings for several steps, and letters that move by a part of a pixel don't change the mean */
const CELL = 8;
/* the pictures come one by one, only the brightness of their cells is kept: hundreds of them at once are too much for the browser */
const measure = async ([x, C]) => {
  const i = new Image();
  i.src = 'data:image/png;base64,' + x;
  await i.decode();
  const W = Math.floor(i.width / C),
    H = Math.floor(i.height / C),
    c = (window.PAPER ||= new OffscreenCanvas(i.width, i.height).getContext('2d', { willReadFrequently: true }));
  c.drawImage(i, 0, 0);
  const w = W * C,
    d = c.getImageData(0, 0, w, H * C).data,
    m = new Float32Array(W * H);
  for (let j = 0; j < w * H * C; j++)
    m[((j / w / C) | 0) * W + (((j % w) / C) | 0)] += (d[j * 4] * 3 + d[j * 4 + 1] * 5 + d[j * 4 + 2] * 2) / 10 / C / C;
  (window.CELLS ||= []).push(m);
  window.SIZE = [W, H];
};
const compare = ([T, C, R]) => {
  const D = CELLS,
    [W, H] = SIZE;
  window.CELLS = [];
  const M = D.slice(1).map((z, i) => z.map((v, j) => Math.abs(v - D[i][j]))),
    /* the largest change around every cell */
    N = M.map(m => {
      const a = new Float32Array(m.length),
        b = new Float32Array(m.length);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++)
          for (let k = Math.max(0, x - R); k <= Math.min(W - 1, x + R); k++)
            a[y * W + x] = Math.max(a[y * W + x], m[y * W + k]);
      for (let y = 0; y < H; y++)
        for (let k = Math.max(0, y - R); k <= Math.min(H - 1, y + R); k++)
          for (let x = 0; x < W; x++) b[y * W + x] = Math.max(b[y * W + x], a[k * W + x]);
      return b;
    }),
    out = [];
  for (let i = 1; i < M.length; i++) {
    /* too long since the last picture: the computer was late, everything seems to jump */
    if (T[i + 1] - T[i] > 9 && i < M.length - 1) continue;
    const S = [];
    let far = 0;
    for (let j = 0; j < W * H; j++) {
      const v = M[i][j];
      if (v > 36 && Math.max(N[i - 1][j], N[i + 1]?.[j] ?? 0, N[i - 2]?.[j] ?? 0) < v * 0.35) {
        S.push([j % W, (j / W) | 0]);
        far = Math.max(far, v);
      }
    }
    if (S.length > 1) {
      const X = S.map(c => c[0] * C),
        Y = S.map(c => c[1] * C);
      out.push({
        i: i + 1,
        cells: S.length,
        far: Math.round(far),
        box: [Math.min(...X), Math.min(...Y), Math.max(...X) + C, Math.max(...Y) + C],
      });
    }
  }
  return out;
};
/* three pictures side by side: before, at the step, after */
const strip = async (L, [x, y, X, Y]) => {
  const I = [];
  for (const q of L) {
    const i = new Image();
    i.src = 'data:image/png;base64,' + q;
    await i.decode();
    I.push(i);
  }
  const P = 40,
    a = Math.max(0, x - P),
    b = Math.max(0, y - P),
    w = Math.min(I[0].width, X + P) - a,
    h = Math.min(I[0].height, Y + P) - b,
    c = document.createElement('canvas');
  c.width = (w + 8) * I.length;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#f0f';
  g.fillRect(0, 0, c.width, c.height);
  I.forEach((i, k) => g.drawImage(i, a, b, w, h, k * (w + 8), 0, w, h));
  return c.toDataURL('image/png').split(',')[1];
};
const found = [],
  say = x => (found.push(x), console.log(x));
const work = async ([name, w, h, t]) => {
  /* its own browser for every device: thousands of pictures are too much for one */
  const b = await chromium.launch(),
    c = await b.newContext({
      viewport: { width: w, height: h },
      isMobile: !!t,
      hasTouch: !!t,
      colorScheme: /dark/.test(name) ? 'dark' : 'light',
    }),
    p = await c.newPage(),
    lab = await c.newPage(),
    d = await c.newCDPSession(p);
  await p.bringToFront();
  await p.addInitScript(clock);
  /* something visible instead of the pages the cloud can't reach */
  await p.route(/youtube/, r => r.fulfill({ contentType: 'text/html', body: '<body style="background:#000">' }));
  await p.route(/ytimg/, r => r.abort());
  const any = path.join(SITE, 'media/web/visor-900.webp');
  await p.route(/images-api/, r =>
    r.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { collection: { items: [{ href: 'https://images-assets.nasa.gov/x~large.jpg' }] } },
    }),
  );
  await p.route(/wikimedia|images-assets/, r => r.fulfill({ contentType: 'image/webp', path: any }));
  await p.goto(u);
  await p.waitForFunction(() => typeof chapter !== 'undefined' && chapter !== undefined && chapters.length);
  await nap(1500);
  await d.send('Animation.enable');
  const ev = f => p.evaluate(f);
  let slowed = false;
  const run = async (n, f, ms = 700) => {
    if (process.env.SHOW)
      console.log(name, n, await ev("(chapter?.id + ' ' + !!transition + ' ' + document.body.className)"));
    if (only && !n.includes(only)) {
      typeof f === 'function' ? await f() : await ev(`(${f})()`);
      return nap(ms + 400);
    }
    slowed = true;
    await ev(`window.slow(${SLOW})`);
    await d.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW });
    const L = [],
      T = [],
      shot = async () => {
        T.push(await ev('performance.now()'));
        L.push((await d.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data);
      };
    await shot();
    await shot();
    const t0 = await ev('performance.now()');
    if (typeof f === 'function') await f();
    else await ev(`(${f})()`);
    while (T.at(-1) - t0 < ms) await shot();
    slowed = false;
    await ev('window.slow(1)');
    await d.send('Animation.setPlaybackRate', { playbackRate: 1 });
    await nap(500);
    await shot();
    T[T.length - 1] = t0 + ms + 100;
    if (process.env.KEEP)
      L.forEach((x, i) =>
        fs.writeFileSync(
          path.join(
            to,
            `${name}-${n}-f${String(i).padStart(3, '0')}-${Math.round(T[i] - t0)}.png`.replace(/[^\w.-]+/g, '-'),
          ),
          Buffer.from(x, 'base64'),
        ),
      );
    await lab.bringToFront();
    for (const x of L) await lab.evaluate(measure, [x, CELL]);
    const R = await lab.evaluate(compare, [T, CELL, 4]);
    let k = 0;
    for (const x of R.sort((a, b) => b.cells * b.far - a.cells * a.far).slice(0, 4)) {
      const file = `${name}-${n}-${++k}`.replace(/\W+/g, '-') + '.png',
        q = await lab.evaluate(
          `(${strip})(${JSON.stringify([L[x.i - 1], L[x.i], L[Math.min(L.length - 1, x.i + 1)]])}, ${JSON.stringify(x.box)})`,
        );
      fs.writeFileSync(path.join(to, file), Buffer.from(q, 'base64'));
      say(
        `${name} | ${n}: a swap of ${x.cells} cells, strength ${x.far}, at ${Math.round(T[x.i] - t0)} ms, ${x.box.join(',')} -> ${file}`,
      );
    }
    await p.bringToFront();
    await nap(200);
  };
  const go = async h => {
      await ev(`visit('${h}')`);
      await nap(1700);
    },
    middle = async f => {
      await ev(`(${f})().scrollIntoView({ block: 'center' })`);
      await nap(900);
    };
  /* a press like a real one: the finger stays 90 milliseconds */
  const tap =
    (f, ms = 90) =>
    async () => {
      const [x, y] = await ev(
        `(() => { const L = [...(${f})().getClientRects()].sort((a, b) => b.width - a.width)[0]; return [L.left + L.width * 0.4, L.height < 90 ? L.top + L.height / 2 : Math.max(L.top, 70) / 2 + Math.min(L.bottom, innerHeight - 5) / 2]; })()`,
      );
      if (t) {
        await d.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await nap(ms * (slowed ? SLOW * 0.7 : 0.6));
        await d.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await p.mouse.move(x, y);
        await nap(slowed ? 300 * SLOW * 0.3 : 100);
        await p.mouse.down();
        await nap(ms * (slowed ? SLOW * 0.7 : 0.6));
        await p.mouse.up();
      }
    };
  const PIC = '() => PICS[0].a',
    DECK = '() => deck',
    /* search has no cross on an upright touch screen, there the logo leads back */
    OUT = `() => (getComputedStyle(deck).visibility === 'hidden' ? logo : deck)`,
    SHUT = "() => byId('shut')";
  await run('home to article, the first time', tap(PIC), 1700);
  await ev('scrollTo(0, 0)');
  await run('article to home', tap('() => logo'), 800);
  await run('home to article', tap(PIC), 900);
  await run('list opens', tap(DECK), 800);
  await run('theme in the list', tap("() => byId('theme')"), 700);
  await run('theme back in the list', tap("() => byId('theme')"), 700);
  await run('chapter from the list', tap("() => chapters[4].leaf.querySelector('.tile')"), 900);
  await go('race');
  await ev('deck.click()');
  await nap(700);
  await run('list closes', tap(DECK), 600);
  await ev('deck.click()');
  await nap(700);
  await run('list to search', tap("() => byId('ask')"), 1100);
  await ev("find.value = 'луна'; showResults()");
  await nap(500);
  await run('search result', tap("() => results.querySelector('button:not(.title)')"), 1500);
  await ev('openSearch()');
  await nap(1200);
  await run('search closes in the article', tap(OUT), 900);
  await go('race');
  await ev('scrollTo(0, 1500)');
  await nap(900);
  await run('header comes back', '() => scrollBy(0, -60)', 500);
  await run('header leaves', '() => scrollBy(0, 200)', 500);
  await run('to the end', tap("() => byId('down')"), 1500);
  await ev('scrollTo(0, 1e6)');
  await nap(800);
  await run('next chapter', tap("() => [...chapter.a.querySelectorAll('.next a')].at(-1)"), 800);
  await ev('scrollTo(0, 1e6)');
  await nap(800);
  await run('previous chapter', tap("() => [...chapter.a.querySelectorAll('.next a')][0]"), 800);
  /* photos of three shapes: the usual one, the tallest and the last one */
  const P = await ev(
    `(() => { const L = [...document.querySelectorAll('figure>img')]; const tall = [...L].sort((a, b) => +a.style.getPropertyValue('--ar') - +b.style.getPropertyValue('--ar'))[0]; window.SHOWN = [L[0], tall, L.at(-1)]; return SHOWN.map(i => i.closest('.ch').id); })()`,
  );
  for (const [i, n] of ['first photo', 'tall photo', 'last photo'].entries()) {
    await go(P[i]);
    await middle(`() => SHOWN[${i}]`);
    await run(n + ' opens', tap(`() => SHOWN[${i}]`), 800);
    await run(n + ' closes', tap(SHUT), 700);
  }
  /* a link of every kind, one that takes two lines, one under a photo */
  const K = await ev(`(() => {
    const L = [...document.querySelectorAll('.ref[data-k]')], R = window.LINKS = {};
    for (const l of L) { const k = l.dataset.k, kind = sourceKind(source(k)), n = kind !== 'page' ? kind : noteFor(source(k), l.textContent)?.photo ? 'note with a picture' : 'note'; R[n] ??= l; if (l.closest('figcaption')) R['link under a photo'] ??= l; }
    return Object.fromEntries(Object.entries(R).map(([k, l]) => [k, l.closest('.ch').id])); })()`);
  for (const k in K) {
    await go(K[k]);
    await middle(`() => LINKS['${k}']`);
    await run(`link (${k}) opens`, tap(`() => LINKS['${k}']`), k === 'photo' || k === 'youtube' ? 1100 : 800);
    await run(`link (${k}) closes`, tap(SHUT), 700);
  }
  if (
    await ev(
      `(() => { const L = [...chapter.a.querySelectorAll('.ref[data-k]')].filter(l => sourceKind(source(l.dataset.k)) === 'page' && l.getClientRects().length > 1); window.TWO = L[0]; return !!L[0]; })()`,
    )
  ) {
    await middle('() => TWO');
    await run('link on two lines opens', tap('() => TWO'), 800);
    await run('link on two lines closes', tap(SHUT), 700);
  }
  await go('');
  await run('home to search', tap('() => (below.offsetWidth ? below : deck)'), 1500);
  await run('theme in search', tap("() => byId('theme')"), 700);
  await run('search to home', tap(OUT), 1300);
  await run('theme at home', "() => byId('theme').click()", 700);
  await b.close();
};
const Q = [...DEV];
await Promise.all(
  [0, 1].map(async () => {
    while (Q.length) {
      const d = Q.shift();
      await work(d).catch(e => say(`${d[0]} | STOPPED: ${e.message.slice(0, 300)}`));
    }
  }),
);
if (!found.length) console.log('nothing found');
process.exit();
