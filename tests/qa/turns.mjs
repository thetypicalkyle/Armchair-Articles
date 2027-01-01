// Every motion is stopped by another one at many moments. In each frame the place, the size and the paleness of everything that moves are written down. What changes in one frame much more than before and after it is a jump.
// Run in the cloud, Playwright is needed: node tests/qa/turns.mjs [phone|mac] [part of a name] [slow, how many times the processor is slower].
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve, SITE } from '../../scripts/server.mjs';
const { chromium } = createRequire(execSync('npm root -g', { encoding: 'utf8' }).trim() + '/x.js')('playwright');
const [who = '', only = '', slow = 1] = process.argv.slice(2),
  s = await serve(0, process.env.SITE_DIR || SITE),
  u = `http://127.0.0.1:${s.address().port}/`,
  b = await chromium.launch();
/* page = where it starts, act = the first motion, then = what stops it. All are real commands of the site */
const CASES = [
  ['list open, closed', 'race', 'deck.click()', 'deck.click()'],
  ['list closed, opened', 'race+list', 'deck.click()', 'deck.click()'],
  ['list, a chapter, opened', 'race+list', 'chapters[3].leaf.click()', 'deck.click()'],
  ['photo open, closed', 'race+photo', 'P1.click()', 'closeViewer()'],
  ['photo closed, opened', 'race+photo+open', 'closeViewer()', 'P1.click()'],
  ['link open, closed', 'flight+link', 'P1.click()', 'closeViewer()'],
  ['link closed, opened', 'flight+link+open', 'closeViewer()', 'P1.click()'],
  ['link closed, another opened', 'flight+link+open', 'closeViewer()', 'P2.click()'],
  ['home, article, home', '', "visit('race')", "visit('')"],
  ['article, home, article', 'race', "visit('')", "visit('race')"],
  ['article, home, another', 'race', "visit('')", "visit('road')"],
  ['chapter, back', 'race', 'visit(chapters[1].id)', 'visit(chapters[0].id)'],
  ['chapter, next one', 'race', 'visit(chapters[1].id)', 'visit(chapters[2].id)'],
  ['chapter, home', 'race', 'visit(chapters[1].id)', "visit('')"],
  ['search open, closed', '', 'openSearch(true)', 'closeSearch()'],
  ['search closed, opened', '+search', 'closeSearch()', 'openSearch(true)'],
  ['search in article open, closed', 'race+list', "byId('ask').click()", 'closeSearch()'],
  ['search in article closed, list', 'race+list+ask', 'closeSearch()', 'deck.click()'],
  ['theme twice', 'race+list', "byId('theme').click()", "byId('theme').click()"],
  ['found word, home', '+search+typed', "results.querySelector('button').click()", "visit('')"],
];
const AT = [20, 90, 180, 300],
  DEV = [
    ['phone', { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }],
    ['mac', { viewport: { width: 1440, height: 860 } }],
  ].filter(d => !who || d[0] === who);
const watch = () => {
  window.P1 = null;
  const near = x => x && x.getClientRects().length > 0;
  window.filmOf = ms =>
    new Promise(done => {
      const T = [],
        t0 = performance.now(),
        step = () => {
          const now = performance.now() - t0,
            row = { t: Math.round(now) },
            put = (n, e, more = {}) => {
              if (!near(e)) return;
              let o = 1;
              for (let x = e; x && x !== document.body; x = x.parentElement) {
                const s = getComputedStyle(x);
                if (s.visibility === 'hidden' && x === e) o = 0;
                o *= +s.opacity;
              }
              const r = e.getBoundingClientRect();
              row[n] = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, o, ...more };
            };
          put('cover', cover);
          if (!main.hidden)
            main.classList.contains('froze')
              ? put('frozen', main)
              : put('chapter ' + chapter?.id, chapter?.a.firstElementChild);
          if (!spot.hidden) put('search', spot);
          if (!pan.hidden) for (const i of [0, 3]) put('row' + i, chapters[i].leaf.querySelector('.tile'));
          if (!veil.hidden) put('veil', veil);
          for (const x of ['deck', 'down', 'theme', 'ask']) put(x, byId(x));
          put('logo', logo.firstElementChild);
          if (!cover.hidden) put('big', cover.querySelector('h1 span'));
          document.querySelectorAll('.word').forEach((w, i) => put('title', i ? null : w));
          const o = !view.hidden && stage.firstElementChild,
            skin = !view.hidden && view.querySelector('i.skin'),
            full = skin && +getComputedStyle(skin).opacity > 0.5;
          if (full) put('skin', skin);
          else if (o && !stage.matches('.wait')) put('window', o);
          const said = !view.hidden && stage.querySelector(':scope > p');
          if (said && !stage.matches('.wait, .set')) put('caption', said);
          if (P1?.matches('img') && !main.hidden) put('photo', P1.classList.contains('lent') ? null : P1);
          row.ground = { x: 0, y: 0, w: 0, o: 1, c: getComputedStyle(document.body).backgroundColor };
          if (!view.hidden) put('dusk', byId('dusk'));
          T.push(row);
          now < ms ? requestAnimationFrame(step) : done(T);
        };
      step();
    });
};
/* a jump = one step that is large by itself and much larger than its neighbors */
const jumps = T => {
  const J = [];
  const names = new Set(T.flatMap(r => Object.keys(r).filter(k => k !== 't')));
  for (const n of names) {
    const A = T.map(r => r[n] || null);
    for (let i = 1; i < A.length; i++) {
      const [p, q] = [A[i - 1], A[i]],
        dt = Math.max(1, (T[i].t - T[i - 1].t) / 16.7);
      if (p && q && !inView(p) && !inView(q)) continue;
      if (!p || !q) {
        if (/^(chapter|frozen|search|cover|row|veil|skin)/.test(n)) continue;
        const x = p || q,
          t = p ? T[i] : T[i - 1];
        if (x && x.o > 0.35 && inView(x, n)) {
          /* one thing takes the place of another: a window of a photo or a link, the moving title of the logo or of the big title */
          const same = {
            photo: ['window'],
            window: ['photo', 'skin'],
            logo: ['title'],
            big: ['title'],
            title: ['logo', 'big'],
          }[n];
          if (n === 'window' && t.skin) continue;
          if (!same?.some(k => t[k] && Math.abs(t[k].w - x.w) < 6 && Math.abs(t[k].y - x.y) < 6))
            J.push([T[i].t, n, p ? 'vanishes' : 'appears', x.o.toFixed(2)]);
        }
        continue;
      }
      if (p.o < 0.06 && q.o < 0.06) continue;
      for (const k of n === 'veil' || n === 'dusk' ? ['o'] : ['x', 'y', 'w', 'o']) {
        const d = Math.abs(q[k] - p[k]) / dt,
          before = i > 1 && A[i - 2] ? Math.abs(p[k] - A[i - 2][k]) : 0,
          after = A[i + 1] ? Math.abs(A[i + 1][k] - q[k]) : 0,
          floor = k === 'o' ? 0.3 : k === 'w' ? 14 : 22;
        if (d > floor && d > 2.6 * Math.max(before, after) && (k === 'o' || Math.max(p.o, q.o) > 0.25))
          J.push([T[i].t, n, k, p[k].toFixed(k === 'o' ? 2 : 0) + ' > ' + q[k].toFixed(k === 'o' ? 2 : 0)]);
      }
    }
  }
  return J;
};
let H = 0;
const inView = x => x.y > -10 && x.y < H + 10;
let total = 0;
for (const [dev, o] of DEV) {
  H = o.viewport.height;
  const c = await b.newContext({ ...o, bypassCSP: true }),
    p = await c.newPage();
  p.on('pageerror', e => console.log(dev, 'ERROR', e.message.slice(0, 160)));
  await p.addInitScript(() => {
    try {
      localStorage.pulled = 1;
    } catch {}
  });
  await p.route(/youtube|ytimg/, r => r.abort());
  if (+slow > 1) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +slow });
  for (const [name, from, act, then] of CASES) {
    if (only && !name.includes(only)) continue;
    const found = {};
    for (const at of [...AT, 0]) {
      const [id, ...more] = from.split('+');
      await p.goto(u + 'x', { waitUntil: 'commit' }).catch(() => {});
      await p.goto(u + (id ? '#' + id : ''));
      await p.waitForFunction(() => document.documentElement.classList.contains('run') && chapters.length);
      await p.evaluate(watch);
      await p.waitForTimeout(350);
      for (const m of more) {
        await p.evaluate(m => {
          if (m === 'list') deck.click();
          if (m === 'ask') byId('ask').click();
          if (m === 'photo') (window.P1 = chapter.a.querySelector('figure>img')).scrollIntoView({ block: 'center' });
          if (m === 'link') {
            [window.P1, window.P2] = [...chapter.a.querySelectorAll('.ref[data-k]')]
              .filter(x => sourceKind(source(x.dataset.k)) === 'page')
              .slice(1);
            P1.scrollIntoView({ block: 'center' });
          }
          if (m === 'open') P1.click();
          if (m === 'search') openSearch(true);
          if (m === 'typed') {
            find.value = 'луна';
            showResults();
          }
        }, m);
        await p.waitForTimeout(950);
      }
      const T = await p.evaluate(
        async ([act, then, at]) => {
          const L = filmOf(at + 1100);
          eval(act);
          if (at) {
            await new Promise(f => setTimeout(f, at));
            eval(then);
          }
          return L;
        },
        [act, then, at],
      );
      if (process.env.SHOW)
        for (const r of T)
          console.log(
            at,
            r.t,
            Object.entries(r)
              .filter(([k]) => process.env.SHOW.split(',').includes(k))
              .map(([k, v]) => `${k} ${v.x.toFixed(0)},${v.y.toFixed(0)} w${v.w.toFixed(0)} o${v.o.toFixed(2)}`)
              .join('  '),
          );
      for (const [t, n, k, v] of jumps(T)) (found[n + ' ' + k] ??= []).push(`${at || 'alone'}: ${t} ms ${v}`);
    }
    const F = Object.entries(found);
    total += F.length;
    console.log(dev.padEnd(6), name.padEnd(32), F.length ? '' : 'smooth');
    for (const [k, L] of F)
      console.log(
        '         ',
        k.padEnd(16),
        L.slice(0, 5).join(' | ') + (L.length > 5 ? ` and ${L.length - 5} more` : ''),
      );
  }
  await c.close();
}
console.log(total ? `${total} kinds of jumps` : 'nothing jumps');
await b.close();
s.close();
