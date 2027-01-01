// Every motion of the site many times in a row, with real taps. Finds the run in several that is worse than the others: late start, lost frames, a cut or a jump, a wrong end. For each slow place it says what kept the browser busy.
// Run in the cloud, Playwright is needed: node tests/qa/smooth.mjs [folder] [times=12] [slower=4] [part of a name] [device]. Nothing else may run on the computer at that time, or the numbers are wrong.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { serve, SITE } from '../../scripts/server.mjs';
const { chromium } = createRequire(execSync('npm root -g', { encoding: 'utf8' }).trim() + '/x.js')('playwright');
const [dir, times = 12, slower = 4, only = '', which = ''] = process.argv.slice(2),
  s = await serve(0, dir ? path.resolve(dir) : SITE),
  u = `http://127.0.0.1:${s.address().port}/`,
  b = await chromium.launch(),
  nap = ms => new Promise(f => setTimeout(f, ms));
const DEV = [
  ['phone', 390, 844, 1, 3],
  ['small', 320, 568, 1, 2],
  ['side', 812, 375, 1, 3],
  ['ipad', 768, 1024, 1, 2],
  ['mac', 1512, 860, 0, 2],
  ['large', 2560, 1300, 0, 1],
].filter(d => !which || d[0] === which);
/* what is watched. Each is a part of the page or nothing */
const watch = () => {
  const full = x => !x.hidden && +getComputedStyle(x).opacity > 0.98 && Math.abs(x.getBoundingClientRect().top) < 12;
  window.PARTS = {
    'home page': () => (cover.hidden || full(spot) ? null : cover),
    /* one line of the article and not all of it: its height and place change when it is frozen for a transition */
    'article': () =>
      main.hidden || full(spot)
        ? null
        : window.MARK?.isConnected && !MARK.closest('.ch').hidden
          ? MARK
          : chapter?.a.querySelector('h1'),
    'search': () => (spot.hidden ? null : spot),
    'window': () => (view.hidden || stage.className === 'wait' ? null : stage.querySelector('.pic,.note,video')),
    'title': () => document.querySelector('.word'),
    'corner button': () => deck,
    'theme button': () => byId('theme'),
    'header': () => document.querySelector('.head'),
    'chapter in the list': () => (pan.hidden ? null : (window.LEAF ||= chapters[5].in)),
    'pressed thing': () => window.TAPPED,
  };
  const see = x => {
    if (!x?.isConnected) return null;
    let o = 1;
    for (let n = x; n && n !== document; n = n.parentElement) {
      const c = getComputedStyle(n);
      if (c.display === 'none') return null;
      if (n === x && c.visibility === 'hidden') o = 0;
      o *= +c.opacity;
    }
    const r = x.getBoundingClientRect();
    /* outside the window nobody sees it */
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) o = 0;
    return [r.left + r.width / 2, r.top + r.height / 2, r.width, +o.toFixed(3)];
  };
  window.rec = () => {
    const F = [];
    window.MARK =
      chapter && [...chapter.a.querySelectorAll('h1,h2,p,figure')].find(x => x.getBoundingClientRect().top > 70);
    let on = true;
    const l = t => {
      const q = {};
      for (const k in PARTS) q[k] = see(PARTS[k]());
      F.push([t, performance.now(), q]);
      on && requestAnimationFrame(l);
    };
    requestAnimationFrame(l);
    window.recEnd = () => {
      on = false;
      return F;
    };
  };
  /* how everything stands when it is quiet */
  window.stand = () => {
    window.MARK = null;
    const R = {};
    for (const k in PARTS) if (k !== 'pressed thing') R[k] = see(PARTS[k]())?.map(Math.round).join(',') ?? '-';
    return {
      ...R,
      body: [...document.body.classList].sort().join(' '),
      dock: byId('dock').className,
      stage: stage.className,
      open: chapter?.id || 'home',
      scroll: Math.round(scrollY),
      parts: document.body.children.length,
      style: [main, cover, spot].map(x => x.getAttribute('style') || '').join('|'),
      busy: !!(transition || pending || document.querySelector('.pressed,.held,.lent,.froze')),
      motions: document.getAnimations().filter(a => a.timeline === document.timeline && a.playState === 'running')
        .length,
    };
  };
};
const photo = () => [...chapter.a.querySelectorAll('figure>img')][0],
  link = () =>
    (window.REF ||= [...chapter.a.querySelectorAll('.ref[data-k]')].find(
      x => sourceKind(source(x.dataset.k)) === 'page',
    ));
/* name, what is tapped (or a function with the page), how long to look, on which device */
const PAIRS = [
  {
    at: 'race',
    walk: true,
    list: [['every chapter in turn', () => [...chapter.a.querySelectorAll('.next a')].at(-1), 1000]],
  },
  {
    at: 'photos',
    show: photo,
    push: true,
    list: [
      ['photo opens right after scrolling', photo, 900],
      ['photo closes right after that', () => byId('shut'), 800],
    ],
  },
  {
    at: '',
    list: [
      ['home to article', () => PICS[0].a, 1300],
      ['article to home', () => logo, 1100],
    ],
  },
  {
    at: '',
    only: 'phone',
    list: [
      ['home to search', () => below, 1500],
      ['search to home', () => (getComputedStyle(deck).visibility === 'hidden' ? logo : deck), 1300],
    ],
  },
  {
    at: '',
    only: 'phone',
    list: [
      ['swipe to search', 'up', 1500],
      ['swipe from search', 'down', 1300],
    ],
  },
  {
    at: 'race',
    end: true,
    list: [
      ['next chapter', () => [...chapter.a.querySelectorAll('.next a')].at(-1), 900],
      ['previous chapter', () => [...chapter.a.querySelectorAll('.next a')][0], 900],
    ],
  },
  {
    at: 'photos',
    show: photo,
    list: [
      ['photo opens', photo, 900],
      ['photo closes', () => byId('shut'), 800],
    ],
  },
  {
    at: 'photos',
    show: link,
    list: [
      ['link opens', link, 900],
      ['link closes', () => byId('shut'), 800],
    ],
  },
  {
    at: 'race',
    list: [
      ['list opens', () => deck, 900],
      ['list closes', () => deck, 700],
    ],
  },
  {
    at: 'race',
    list: [
      ['list for search', () => deck, 900],
      ['list to search', () => byId('ask'), 1500],
      ['search closes in the article', () => (getComputedStyle(deck).visibility === 'hidden' ? logo : deck), 900],
    ],
  },
  {
    at: 'race',
    list: [
      ['list for theme', () => deck, 900],
      ['theme', () => byId('theme'), 700],
      ['theme back', () => byId('theme'), 700],
      ['list closes after theme', () => deck, 700],
    ],
  },
];
const out = {},
  note = (dev, name, kind, run, text, size) => ((out[`${dev} | ${name}`] ??= {})[kind] ??= []).push([run, text, size]);
/* in the middle of a motion the second tap would miss what it should press, so the way is turned back like with the Back button */
const other = new Map([
  ['article to home', "visit('')"],
  ['home to article', "visit('race')"],
  ['next chapter', "visit('road')"],
  ['previous chapter', "visit('race')"],
  ['home to search', 'openSearch()'],
  ['search to home', 'closeSearch()'],
]);
const mean = {};
for (const [dev, w, h, touch, dpr] of DEV) {
  const c = await b.newContext({
      viewport: { width: w, height: h },
      isMobile: !!touch,
      hasTouch: !!touch,
      deviceScaleFactor: dpr,
    }),
    p = await c.newPage(),
    d = await c.newCDPSession(p),
    err = [];
  p.on('pageerror', e => err.push(e.message.slice(0, 140)));
  await p.addInitScript(() => {
    localStorage.pulled = 1;
  });
  await p.route(/youtube|ytimg/, r => r.abort());
  await p.goto(u);
  await p.waitForFunction(() => typeof chapter !== 'undefined' && chapter !== undefined && chapters.length);
  await nap(1500);
  await p.evaluate(watch);
  const spotOf = f =>
    p.evaluate(`(() => { const x = (${f})(); window.TAPPED = x; const L = [...x.getClientRects()].sort((a, b) => b.width - a.width)[0];
      const y0 = Math.max(L.top, 60), y1 = Math.min(L.bottom, innerHeight - 4); return [L.left + L.width * 0.4, L.height > 200 ? y0 + (y1 - y0) * 0.4 : L.top + L.height / 2]; })()`);
  const finger = (type, x, y) =>
    d.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] }).catch(() => {});
  const act = async f => {
    if (typeof f === 'string' && f.endsWith(')')) return p.evaluate(f);
    if (f === 'up' || f === 'down') {
      const y = f === 'up' ? h * 0.75 : h * 0.4,
        k = f === 'up' ? -1 : 1;
      await finger('touchStart', w * 0.8, y);
      for (let i = 1; i <= 14; i++) {
        await finger('touchMove', w * 0.8, y + k * i * 13);
        await nap(8);
      }
      return finger('touchEnd');
    }
    const [x, y] = await spotOf(f);
    if (touch) {
      await finger('touchStart', x, y);
      await nap(55);
      await finger('touchEnd');
      /* a touch sent this way gives no click in some versions, then it is made by hand */
    } else {
      await p.mouse.move(x, y);
      await nap(60);
      await p.mouse.down();
      await nap(50);
      await p.mouse.up();
    }
  };
  const quiet = async () => {
    for (let i = 0; i < 40; i++) {
      if (await p.evaluate(() => !transition && !pending && !closing)) break;
      await nap(100);
    }
  };
  const reset = async g => {
    await p.evaluate(() => {
      if (!view.hidden) closeViewer(false);
      if (bodyClass.contains('fanned')) closeList();
      if (bodyClass.contains('seeking')) closeSearch();
    });
    await nap(900);
    await quiet();
    /* the home page opens the article where the reader stopped, so that is always the start of the first chapter */
    if (!g.at) {
      await p.evaluate(() => chapter?.id !== 'race' && visit('race'));
      await nap(1500);
      await p.evaluate(() => scrollTo(0, 0));
      await nap(500);
    }
    await p.evaluate(h => chapter?.id !== h && !(h === '' && !chapter) && visit(h), g.at);
    await nap(1500);
    await quiet();
    if (g.end) await p.evaluate(() => scrollTo(0, 1e6));
    if (g.show) await p.evaluate(`(${g.show})().scrollIntoView({ block: 'center' })`);
    await nap(900);
  };
  await d.send('Emulation.setCPUThrottlingRate', { rate: +slower });
  for (const g of PAIRS) {
    if (g.only && g.only !== dev) continue;
    if (only && !g.list.some(l => l[0].includes(only))) continue;
    await reset(g);
    const ends = {},
      paths = {};
    /* after the normal rounds every pair is interrupted: the second tap comes in the middle of the first motion, and then a third one */
    const turns = g.list.length === 2 && !g.push ? [60, 160, 300] : [],
      J = [];
    for (let n = 0; n <= +times; n++) for (const [name, f, ms] of g.list) J.push([n, name, [[f, 0]], ms, name]);
    for (let n = 1; n <= Math.ceil(times / 12); n++)
      for (const w of turns) {
        const [A, B] = g.list.map(([n, f, ms]) => [n, other.get(n) || f, ms]);
        const add = (name, L, like, begin) =>
          J.push([n + '/' + w, name, L.map((f, i) => [f, i < L.length - 1 ? w : 0]), A[2] + B[2], like, begin]);
        add(A[0] + ', turned back', [A[1], B[1]], B[0], []);
        add(A[0] + ', back and again', [A[1], B[1], A[1]], A[0], []);
        add(B[0] + ', turned back', [B[1], A[1]], A[0], [A[1], A[2]]);
      }
    for (const [n, name, acts, ms, like, begin] of J) {
      /* an interrupted one begins from a known place, not from where the one before it has ended */
      if (begin) {
        await d.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        await reset(g);
        if (begin.length) {
          await act(begin[0]);
          await nap(begin[1]);
          await quiet();
        }
        await d.send('Emulation.setCPUThrottlingRate', { rate: +slower });
      }
      if (g.end || g.walk) await p.evaluate(() => scrollTo(0, 1e6));
      if (g.end || g.walk) await nap(500);
      if (g.push && like === g.list[0][0]) {
        await p.evaluate(`(${g.show})().scrollIntoView({ block: 'center' }); scrollBy(0, 60)`);
        await nap(700);
      }
      const T = [];
      const got = e => T.push(...e.value);
      d.on('Tracing.dataCollected', got);
      await d.send('Tracing.start', {
        transferMode: 'ReportEvents',
        traceConfig: {
          includedCategories: ['devtools.timeline', 'blink.user_timing', 'v8', 'disabled-by-default-v8.gc', 'cc'],
        },
      });
      await p.evaluate(() => {
        rec();
        window.T0 = 0;
        addEventListener('click', () => (window.T0 ||= performance.now()), { capture: true, once: true });
        performance.mark('zero');
        window.ZERO = performance.now();
      });
      const t0 = await p.evaluate(() => performance.now());
      if (g.push && like === g.list[0][0]) {
        await p.evaluate(() => scrollBy({ top: -120, behavior: 'smooth' }));
        await nap(220);
      }
      for (const [f, w] of acts) {
        await act(f).catch(() => {});
        await nap(w);
      }
      await nap(ms);
      const [F, click, zero] = await p.evaluate(() => [recEnd(), T0, ZERO]);
      const end = new Promise(f => d.once('Tracing.tracingComplete', f));
      await d.send('Tracing.end');
      await end;
      d.off('Tracing.dataCollected', got);
      await quiet();
      const S = await p.evaluate(() => stand());
      if (process.env.SHOW && n < 3) console.log(name, n, 'click', Math.round(click - t0), JSON.stringify(S));
      if (!n) {
        ends[like] = S;
        continue;
      }
      /* a round of the pair begins from another place than the first one, so the end is compared with the second */
      if (n === 1) ends[like] = S;
      if (!g.walk) {
        const W = Object.keys(S).filter(k => S[k] !== ends[like][k]);
        if (W.length)
          note(dev, name, 'wrong end', n, W.map(k => `${k}: ${S[k]} instead of ${ends[like][k]}`).join('; '), W.length);
      }
      const from = click || t0,
        mark = T.find(e => e.name === 'zero' && /user_timing/.test(e.cat)),
        tid = mark?.tid,
        at = ts => (ts - mark.ts) / 1000 + zero,
        own = T.filter(e => e.tid === tid && e.pid === mark.pid && e.ph === 'X' && e.dur > 1500).map(e => ({
          n: e.name,
          a: at(e.ts),
          z: at(e.ts + e.dur),
          d: e.dur / 1000,
          i: e.args?.data?.url
            ? `${e.args.data.functionName || ''}@${e.args.data.url.split('/').pop()}:${e.args.data.lineNumber}`
            : '',
        }));
      const why = (a, z) => {
        const K = {};
        for (const e of own) {
          if (
            /^v8\.callFunction/.test(e.n) ||
            (/^(RunTask|ThreadControllerImpl|ThreadPool|Task|V8\.Execute|FireAnimationFrame|TimerFire|EventDispatch|RunMicrotasks|v8\.|PageAnimator|WebFrame|LocalFrameView::(?!layout)|Blink|ProxyMain|SingleThread)/.test(
              e.n,
            ) &&
              !e.i)
          )
            continue;
          const o = Math.min(e.z, z) - Math.max(e.a, a);
          if (o > 1.5) K[e.n + (e.i ? ' ' + e.i : '')] = (K[e.n + (e.i ? ' ' + e.i : '')] || 0) + o;
        }
        return Object.entries(K)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([k, v]) => `${k} ${Math.round(v)}`)
          .join(', ');
      };
      /* when something visible has begun and ended */
      const G = F.filter(f => f[1] >= from - 30);
      const lost = [];
      let first = 0,
        lastT = 0;
      const track = {};
      for (const k in G[0]?.[2] || {}) {
        const P = G.map(f => f[2][k]),
          A = P[0],
          far = (a, b) => (!a || !b ? 0 : Math.hypot(a[0] - b[0], a[1] - b[1]) + Math.abs(a[2] - b[2]));
        let way = 0;
        for (let i = 1; i < P.length; i++) {
          const m = far(P[i - 1], P[i]),
            o = Math.abs((P[i]?.[3] || 0) - (P[i - 1]?.[3] || 0)),
            seen = (P[i]?.[3] || 0) > 0.05 || (P[i - 1]?.[3] || 0) > 0.05;
          way += m;
          if (seen && (m > 0.4 || o > 0.01)) {
            const t = G[i][0];
            if (!first || t < first) first = t;
            lastT = Math.max(lastT, t);
          }
        }
        if (way > 12) track[k] = [P, way];
      }
      /* the answer to the finger has to grow, not to appear in one frame */
      for (let i = 1; i < G.length; i++) {
        const [a, z] = [G[i - 1][2]['pressed thing'], G[i][2]['pressed thing']];
        if (
          acts.length === 1 &&
          a &&
          z &&
          a[3] > 0.5 &&
          z[3] > 0.5 &&
          Math.abs(a[2] - z[2]) / a[2] > 0.035 &&
          G[i][0] - G[i - 1][0] < 25
        )
          note(
            dev,
            name,
            'pressed in one frame',
            n,
            `width ${Math.round(a[2])} to ${Math.round(z[2])}, ${Math.round(G[i][0] - from)} ms after the tap`,
            1,
          );
      }
      if (!first) {
        note(dev, name, 'nothing moved', n, '', 1);
        continue;
      }
      const wait = first - from;
      for (let i = 1; i < G.length; i++) {
        const gap = G[i][1] - G[i - 1][1];
        if (G[i][0] < first - 40 || G[i - 1][0] > lastT) continue;
        if (gap > 28) lost.push([gap, G[i - 1][1], G[i][1]]);
      }
      const R = (mean[`${dev} | ${name}`] ??= []);
      const miss = lost.reduce((x, l) => x + Math.round(l[0] / 16.7) - 1, 0);
      R.push([wait, miss, Math.max(0, ...lost.map(l => l[0])), lastT - first]);
      if (wait > 90) note(dev, name, 'late start', n, `${Math.round(wait)} ms (${why(from, first)})`, wait);
      for (const [gap, a, z] of lost)
        if (gap > 40)
          note(
            dev,
            name,
            'stands still',
            n,
            `${Math.round(gap)} ms, ${Math.round(a - first)} ms after the start (${why(a, z)})`,
            gap,
          );
      /* one step that is a large part of the whole way, although the frame came in time = the motion was cut */
      for (const k in track) {
        if (k === 'pressed thing') continue;
        const [P, way] = track[k];
        for (let i = 1; i < P.length; i++) {
          if (!P[i] || !P[i - 1] || Math.max(P[i][3], P[i - 1][3]) < 0.15) continue;
          const m = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) + Math.abs(P[i][2] - P[i - 1][2]),
            dt = G[i][0] - G[i - 1][0];
          if (m > 20 && m / way > 0.2 && m / Math.max(1, dt / 16.7) / way > 0.14)
            note(
              dev,
              name,
              'jump',
              n,
              `${k}: ${Math.round(m)} px of ${Math.round(way)} in ${Math.round(dt)} ms, ${Math.round(G[i][0] - first)} ms after the start`,
              m,
            );
        }
      }
    }
  }
  if (err.length) console.log(dev, 'errors:', [...new Set(err)]);
  await c.close();
}
const mid = L => L.sort((a, b) => a - b)[L.length >> 1];
console.log(`\n${times} times each, processor ${slower} times slower. Usual / worst\n`);
for (const k in mean) {
  const c = i => mean[k].map(x => x[i]);
  console.log(
    `${k}: start ${Math.round(mid(c(0)))} / ${Math.round(Math.max(...c(0)))} ms, lost frames ${mid(c(1))} / ${Math.max(...c(1))} (${c(1).join(' ')}), longest stop ${Math.round(mid(c(2)))} / ${Math.round(Math.max(...c(2)))} ms`,
  );
}
console.log('');
for (const k in out)
  for (const kind in out[k]) {
    const L = out[k][kind],
      R = new Set(L.map(x => x[0]));
    console.log(`${k} | ${kind} in ${R.size} of ${mean[k]?.length || times}`);
    for (const x of L.sort((a, b) => b[2] - a[2]).slice(0, 3)) console.log(`     run ${x[0]}: ${x[1]}`);
  }
await b.close();
process.exit();
