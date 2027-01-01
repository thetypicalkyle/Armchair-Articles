// Every action filmed frame by frame on four devices. Finds what blinks, what jumps after it has stopped, and a page that moves under an open thing.
// Run in the cloud, Playwright is needed: node tests/qa/film.mjs [folder]. Not every line is a bug: look at the frame before you fix anything.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { serve, SITE } from '../../scripts/server.mjs';
const { chromium } = createRequire(execSync('npm root -g', { encoding: 'utf8' }).trim() + '/x.js')('playwright');
const s = await serve(0, process.argv[2] ? path.resolve(process.argv[2]) : SITE),
  u = `http://127.0.0.1:${s.address().port}/`,
  b = await chromium.launch();
const DEV = [
  ['phone', 390, 844, 1],
  ['side', 812, 375, 1],
  ['ipad', 768, 1024, 1],
  ['mac', 1512, 860, 0],
];
const out = [];
await Promise.all(
  DEV.map(async ([name, w, h, t]) => {
    const c = await b.newContext({
        viewport: { width: w, height: h },
        isMobile: !!t,
        hasTouch: !!t,
        deviceScaleFactor: 1,
      }),
      p = await c.newPage(),
      d = await c.newCDPSession(p);
    await p.addInitScript(() => {
      try {
        localStorage.pulled = 1;
      } catch {}
    });
    await p.route(/youtube|ytimg/, r => r.abort());
    await p.goto(u);
    await p.waitForFunction(() => typeof chapter !== 'undefined' && chapter !== undefined && chapters.length);
    await p.waitForTimeout(1500);
    await p.evaluate(() => {
      window.nap2 = ms => new Promise(f => setTimeout(f, ms));
      window.film = async (f, ms, quick) => {
        const ids = {
          'logo': () => logo,
          'title': () => bigTitle,
          'deck': () => deck,
          'theme': () => byId('theme'),
          'ask': () => byId('ask'),
          'down': () => byId('down'),
          'shut': () => byId('shut'),
          'caption': () => about,
          'find': () => find,
          'chapter title': () => chapter?.a.querySelector('h1'),
          'open thing': () => (view.hidden ? null : stage.firstElementChild),
          'theme sign': () =>
            [...byId('theme').children].sort((a, b) => getComputedStyle(b).opacity - getComputedStyle(a).opacity)[0],
          'main sign': () =>
            [...deck.children].sort((a, b) => getComputedStyle(b).opacity - getComputedStyle(a).opacity)[0],
          'word': () => document.querySelector('.word'),
          'line': () => window.LINE1,
        };
        const F = [];
        let on = 1;
        const see = x => {
          if (!x || !x.isConnected) return null;
          let o = 1;
          for (let n = x; n && n !== document; n = n.parentElement) {
            const s = getComputedStyle(n);
            if (s.display === 'none') return null;
            if (n === x && s.visibility === 'hidden') o = 0;
            o *= +s.opacity;
          }
          const r = x.getBoundingClientRect();
          return [+o.toFixed(3), r.left + r.width / 2, r.top + r.height / 2, r.width];
        };
        (function l(t) {
          const q = { t };
          for (const k in ids) {
            const x = ids[k]();
            q[k] = see(x);
            if (q[k]) q[k].push(x);
          }
          F.push(q);
          on && requestAnimationFrame(l);
        })(performance.now());
        await nap2(40);
        f();
        await nap2(ms);
        on = 0;
        const bad = [];
        for (const k in ids) {
          /* what lies outside the window nobody sees, so a button may change its sign there */
          const S = F.map(q => q[k]);
          const vis = S.filter(q => !q || (q[2] > 0 && q[2] < innerHeight)).map(q => (q ? q[0] : 0)),
            a = vis[0],
            z = vis.at(-1);
          if (k !== 'word' && a > 0.9 && z > 0.9) {
            const m = Math.min(...vis);
            if (k !== 'title' && m < (/sign/.test(k) ? 0.4 : 0.75)) bad.push(k + ' blinks, down to ' + m);
          } else if (k !== 'word' && k !== 'open thing') {
            let up = 0,
              peak = 0,
              dip = 0;
            for (const v of vis) {
              if (a > 0.9 ? 0 : 1) {
                peak = Math.max(peak, v);
                if (peak > 0.5 && v < peak - 0.3 && z > 0.9) dip = 1;
              }
            }
            if (dip && !quick) bad.push(k + ' comes, goes and comes again');
            if (!quick && a < 0.1 && z < 0.1 && Math.max(...vis) > 0.15)
              bad.push(k + ' flashes, up to ' + Math.max(...vis));
          }
          let still = 0;
          for (let i = 1; i < S.length; i++) {
            const p = S[i - 1],
              q = S[i];
            if (!p || !q || p[4] !== q[4] || q[0] < 0.3 || p[0] < 0.3) {
              still = 0;
              continue;
            }
            const m = Math.hypot(q[1] - p[1], q[2] - p[2]);
            if (m < 0.3) still++;
            else {
              if (
                q[2] > 0 &&
                q[2] < innerHeight &&
                p[2] > 0 &&
                p[2] < innerHeight &&
                still >= 4 &&
                i > 6 &&
                m > 1.5 &&
                S.slice(i + 1, i + 4).every((r, j) => !r || Math.hypot(r[1] - q[1], r[2] - q[2]) < 0.3)
              )
                bad.push(
                  `${k} jumps ${Math.round(q[1] - p[1])},${Math.round(q[2] - p[2])} at ${Math.round(F[i].t - F[0].t)} ms after standing still`,
                );
              still = 0;
            }
          }
        }
        return bad;
      };
    });
    const run = async (n, f, ms = 1100) => {
      const r = await p
        .evaluate(`film(${f},${ms},${/fast|close,|and closes/.test(n)})`)
        .catch(e => ['CRASH ' + e.message.slice(0, 100)]);
      for (const x of r) out.push(name + ' | ' + n + ': ' + x);
      await p.waitForTimeout(80);
    };
    const ev = f => p.evaluate(f),
      wait = ms => p.waitForTimeout(ms);
    const over = async n => {
      for (const [k, q] of [
        [0.62, 0.25],
        [0.25, 0.62],
        [0.12, 0.05],
        [0.95, 0.6],
      ]) {
        /* a pull down closes search (rule 3.4), and then the page may move again */
        if (/search/.test(n) && (await ev(() => spot.hidden))) {
          await ev(() => openSearch());
          await wait(1300);
        }
        const y = await ev(() => scrollY);
        if (t) {
          const T = (type, y) =>
            d.send('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: w * 0.4, y }] });
          await T('touchStart', h * k);
          for (let i = 1; i <= 8; i++) {
            await T('touchMove', h * (k + ((q - k) * i) / 8));
            await wait(12);
          }
          await T('touchEnd');
        } else {
          await p.mouse.move(w * 0.4, h * k);
          await p.mouse.wheel(0, (k - q) * h);
        }
        await wait(300);
        const z = await ev(() => scrollY);
        if (Math.abs(z - y) > 2 && !(/search/.test(n) && (await ev(() => spot.hidden)))) {
          out.push(`${name} | page moves ${Math.round(z - y)} under ${n} (from ${k} of the height)`);
          await p.evaluate(y => scrollTo(0, y), y);
          await wait(100);
        }
      }
      if (!t)
        for (const k of ['Space', 'PageDown', 'End', 'ArrowDown']) {
          const y = await ev(() => scrollY);
          if (/search/.test(n) && k !== 'PageDown') continue;
          await p.keyboard.press(k);
          await wait(350);
          const z = await ev(() => [scrollY, !view.hidden || !spot.hidden || !pan.hidden]);
          if (z[1] && Math.abs(z[0] - y) > 2) {
            out.push(`${name} | page moves ${Math.round(z[0] - y)} under ${n} (key ${k})`);
            await p.evaluate(y => scrollTo(0, y), y);
            await wait(100);
          }
          if (!z[1]) break;
        }
    };
    await run('home to article', "()=>visit('race')", 1500);
    await run('article to home', "()=>visit('')");
    await run('home to article again', "()=>visit('race')");
    await ev(() => {
      scrollTo(0, 1500);
      window.LINE1 = [...chapter.a.querySelectorAll('.run p')].find(x => x.getBoundingClientRect().top > 120);
    });
    await wait(500);
    await run(
      'header comes back',
      '()=>{let i=0;const k=()=>{scrollBy(0,-12);if(++i<8)requestAnimationFrame(k)};k()}',
      700,
    );
    await run('theme with nothing open', "()=>byId('theme').click()", 700);
    await run('list opens', '()=>deck.click()');
    await run('theme in the list', "()=>byId('theme').click()", 700);
    await over('the list');
    await run('list to search', "()=>byId('ask').click()");
    await over('empty search');
    await run('theme in search', "()=>byId('theme').click()", 700);
    await ev(() => {
      find.value = 'луна';
      showResults();
    });
    await wait(200);
    await over('search with results');
    await ev(() => {
      find.value = 'щщщ';
      showResults();
    });
    await over('search with nothing found');
    await run('search closes', '()=>closeSearch()');
    await run('list opens and closes', '()=>{deck.click();setTimeout(()=>deck.click(),700)}', 1500);
    await run('search opens', '()=>openSearch()');
    await run('search closes fast', '()=>{closeSearch()}');
    await run(
      'search open, close, open',
      '()=>{openSearch();setTimeout(()=>closeSearch(),120);setTimeout(()=>openSearch(),240)}',
      1400,
    );
    await ev(() => {
      closeSearch();
    });
    await wait(500);
    await run('next chapter', "()=>visit('photos')");
    await run('theme twice fast', "()=>{byId('theme').click();setTimeout(()=>byId('theme').click(),120)}", 900);
    await ev(() => {
      const i = chapter.a.querySelector('figure>img');
      i.scrollIntoView({ block: 'center' });
      window.LINE1 = i.closest('figure').querySelector('figcaption');
    });
    await wait(900);
    await run('photo opens', "()=>chapter.a.querySelector('figure>img').click()");
    await over('a photo');
    await run('photo closes', '()=>closeViewer()');
    await run(
      'photo open and close fast',
      "()=>{chapter.a.querySelector('figure>img').click();setTimeout(()=>closeViewer(),200)}",
      1300,
    );
    await ev(() => {
      const l = [...chapter.a.querySelectorAll('.ref[data-k]')].find(x => sourceKind(source(x.dataset.k)) === 'page');
      window.REF = l;
      l.scrollIntoView({ block: 'center' });
      window.LINE1 = l.closest('p') || l;
    });
    await wait(700);
    await run('note opens', '()=>REF.click()');
    await over('a note');
    await run('note closes', '()=>closeViewer()');
    await run('to home from the middle', "()=>visit('')");
    await run('back to the middle', "()=>visit('photos')");
    await ev(() => visit(''));
    await wait(1200);
    await run('home: search opens', '()=>openSearch()', 1500);
    await over('search on the home page');
    await run('home: theme in search', "()=>byId('theme').click()", 700);
    await run('home: search closes', '()=>closeSearch()', 1500);
    await run('home: search open and close fast', '()=>{openSearch();setTimeout(()=>closeSearch(),250)}', 1700);
    await ev(() => {
      openSearch();
    });
    await wait(1200);
    await ev(() => {
      find.value = 'луна';
      showResults();
    });
    await run('result opens an article', "()=>results.querySelector('button:not(.title)').click()", 2600);
    await run('home after a result', "()=>visit('')", 1400);
    await run('home, article, home fast', "()=>{visit('race');setTimeout(()=>visit(''),200);}", 1800);
    await c.close();
  }),
);
console.log(out.sort().join('\n') || 'nothing found');
await b.close();
process.exit();
