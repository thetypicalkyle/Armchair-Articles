// Random fast actions on five devices, also turning the phone. After each series the page is checked: did anything stay behind, is anything in the wrong place.
// Run in the cloud, Playwright is needed: node tests/qa/chaos.mjs [seconds] [seed] [slow] [folder]. A series that fails is printed with its actions. slow = pictures arrive late.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { serve, SITE } from '../../scripts/server.mjs';
const { chromium } = createRequire(execSync('npm root -g', { encoding: 'utf8' }).trim() + '/x.js')('playwright');
const s = await serve(0, process.argv[5] ? path.resolve(process.argv[5]) : SITE),
  u = `http://127.0.0.1:${s.address().port}/`,
  b = await chromium.launch();
const END = Date.now() + 1000 * (process.argv[2] || 60);
const DEV = [
    ['phone', 390, 844, 1],
    ['small', 320, 568, 1],
    ['side', 812, 375, 1],
    ['ipad', 768, 1024, 1],
    ['mac', 1512, 860, 0],
  ],
  seen = {};
let rounds = 0;
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
await Promise.all(
  DEV.map(async ([name, w, h, t], di) => {
    let sd = +(process.argv[3] || 1) * 100 + di + 1;
    while (Date.now() < END) {
      sd += 10;
      const R = rnd(((sd * 7919) % 2147483646) + 1);
      for (let i = 0; i < 5; i++) R();
      const pick = L => L[Math.floor(R() * L.length)];
      const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!t, hasTouch: !!t }),
        p = await c.newPage(),
        err = [];
      p.on('pageerror', e => err.push(e.message.slice(0, 120)));
      await p.addInitScript(() => {
        try {
          localStorage.pulled = 1;
        } catch {}
      });
      await p.route(/youtube|ytimg/, r => r.abort());
      if (process.argv[4] === 'slow')
        await p.route(/media/, async r => {
          await new Promise(f => setTimeout(f, 300 + Math.floor(R() * 1500)));
          r.continue().catch(() => {});
        });
      await p.goto(u + pick(['', '#race', '#photos', '#kubrick']));
      await p.waitForFunction(() => typeof chapter !== 'undefined' && chapter !== undefined && chapters.length);
      await p.waitForTimeout(700);
      for (let g = 0; g < 5 && Date.now() < END; g++) {
        rounds++;
        const log = [];
        const tapAt = async (x, y) => (t ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
        const box = sel =>
          p.evaluate(sel => {
            const L = [...document.querySelectorAll(sel)].filter(e => {
              const r = e.getBoundingClientRect();
              return r.width && r.top > 0 && r.bottom < innerHeight && getComputedStyle(e).visibility !== 'hidden';
            });
            const e = L[Math.floor(L.length / 2)];
            if (!e) return null;
            const r = e.getClientRects()[0];
            return [r.left + r.width / 2, r.top + r.height / 2];
          }, sel);
        const press = n => async () => {
          const q = await box(n);
          if (q) await tapAt(...q);
          else log.push('(none)');
        };
        const A = {
          deck: press('#deck'),
          theme: press('#theme'),
          ask: press('#ask'),
          down: press('#down'),
          logo: press('#logo'),
          flap: press('.flap'),
          photo: press('figure>img'),
          ref: press('.ref'),
          next: press('.next a'),
          leaf: press('.leaf'),
          wheel: async () => {
            for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -100);
          },
          shut: press('#shut'),
          turn: press('.turn'),
          below: press('#below'),
          res: press('#res button'),
          back: () => p.evaluate(() => history.back()),
          fwd: () => p.evaluate(() => history.forward()),
          esc: () => p.keyboard.press('Escape'),
          type: () =>
            p.evaluate(() => {
              if (!spot.hidden) {
                find.value = 'луна';
                showResults();
              }
            }),
          end: () => p.evaluate(() => scrollTo(0, 1e6)),
          mid: () => p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight / 2)),
          up: () => p.evaluate(() => scrollBy(0, -200)),
          empty: () => tapAt(w * 0.03, h * 0.4),
          right: () => p.keyboard.press('ArrowRight'),
          turnphone: async () => {
            const v = p.viewportSize();
            await p.setViewportSize(
              t ? { width: v.height, height: v.width } : { width: pick([1512, 1100, 900]), height: 860 },
            );
          },
        };
        const n = 3 + Math.floor(R() * 6);
        for (let i = 0; i < n; i++) {
          const k = pick(Object.keys(A)),
            ms = pick([0, 0, 40, 90, 160, 260, 450]);
          log.push(k + (ms ? '+' + ms : ''));
          await A[k]().catch(e => log.push('!' + e.message.slice(0, 40)));
          if (ms) await p.waitForTimeout(ms);
        }
        await p.waitForTimeout(1500);
        /* the small move of the home page that hints at search (nudge in pull.js) runs by itself again and again, that is no motion that never ended */
        await p.waitForFunction(() => (!transition || pulling?.hint) && !closing, { timeout: 3000 }).catch(() => {});
        await p.waitForTimeout(150);
        await p.waitForFunction(() => !pulling?.hint, { timeout: 3000 }).catch(() => {});
        if (!p.url().startsWith(u)) break;
        const bad = await p.evaluate(() => {
          const e = [],
            D = document,
            q = s => D.querySelectorAll(s).length,
            B = D.body.classList,
            vis = x => {
              const s = getComputedStyle(x);
              return x.getClientRects().length && s.visibility !== 'hidden' && +s.opacity > 0.01;
            };
          if (transition) e.push('transition never ended');
          for (const s of ['.strip', '.word', '.froze', '.sliding', '.pressed', '.held', '.steady'])
            if (q(s)) e.push('left ' + s);
          if (view.hidden && q('.lent')) e.push('photo left empty');
          if (main.style.cssText || cover.style.cssText) e.push('left styles');
          const op = chapters.filter(c => !c.a.hidden);
          if (
            chapter
              ? op.length !== 1 || op[0] !== chapter || main.hidden || !cover.hidden
              : cover.hidden || !main.hidden
          )
            e.push('wrong page');
          if (chapterAt(currentAddress()) !== chapter)
            e.push('address ' + currentAddress() + ' but open ' + (chapter?.id || 'home'));
          if (B.contains('fanned') && (pan.hidden || !vis(pan))) e.push('list class without list');
          if (!B.contains('fanned') && !pan.hidden) e.push('list stays');
          if (B.contains('seeking') !== !spot.hidden) e.push('search class and search differ');
          if (B.contains('front') !== !chapter) e.push('front class');
          if (!view.hidden && !stage.querySelector('.pic,.note,figure,p')) e.push('empty window');
          if (!view.hidden && !stage.matches('.wait')) {
            const r = stage.firstElementChild.getBoundingClientRect();
            if (!vis(stage.firstElementChild)) e.push('window invisible');
            if (r.height > innerHeight * 1.6 && r.height > r.width * 2.2) e.push('window much taller');
            if (r.left < -1 || r.right > innerWidth + 1) e.push('window wider than screen');
          }
          if (D.scrollingElement.scrollWidth > innerWidth + 1) e.push('page wider than screen');
          const last = chapter ? chapter.a.getBoundingClientRect().bottom + scrollY : innerHeight,
            far = D.documentElement.scrollHeight - Math.max(last, innerHeight);
          /* open search is a part of the page and makes it longer behind the bars of Safari, but then nothing can be scrolled */
          if (far > 3 && !B.contains('seeking')) e.push('empty space under the page ' + Math.round(far));
          if (chapter && view.hidden && !B.contains('seeking') && !B.contains('away')) {
            const r = logo.getBoundingClientRect();
            if (!vis(logo) || Math.abs(r.left + r.width / 2 - D.documentElement.clientWidth / 2) > 2 || r.top < 0)
              e.push(
                'logo not in place ' +
                  Math.round(r.left) +
                  ',' +
                  Math.round(r.top) +
                  ' op ' +
                  getComputedStyle(logo).opacity,
              );
          }
          if (!chapter && !B.contains('seeking')) {
            const r = about.getBoundingClientRect();
            if (Math.abs(r.left + r.width / 2 - innerWidth / 2) > 2) e.push('caption off center');
            if (r.bottom > innerHeight + 1) e.push('caption under the edge ' + Math.round(r.bottom - innerHeight));
          }
          if (D.querySelector('#dock.shift')) e.push('buttons stay hidden');
          if (B.contains('seeking') || B.contains('fanned'))
            for (const x of B.contains('seeking') && D.documentElement.classList.contains('handy')
              ? ['theme']
              : ['deck', 'theme'])
              if (!vis(byId(x))) e.push(x + ' missing');
          const a = D.activeElement;
          if (a && a !== D.body && a !== byId('lure') && !a.getClientRects().length)
            e.push('focus on a hidden thing ' + a.id);
          return e;
        });
        // the page under an open thing must stand still
        const over = await p.evaluate(() =>
          !view.hidden
            ? 'window'
            : document.body.classList.contains('fanned')
              ? 'list'
              : document.body.classList.contains('seeking')
                ? 'search'
                : '',
        );
        if (over) {
          const y = await p.evaluate(() => scrollY);
          if (t) {
            const d = await c.newCDPSession(p),
              v = p.viewportSize(),
              T = (type, y) =>
                d.send('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: v.width / 2, y }] });
            for (const [a, z] of [
              [0.75, 0.35],
              [0.35, 0.75],
            ]) {
              await T('touchStart', v.height * a);
              for (let i = 1; i <= 8; i++) {
                await T('touchMove', v.height * (a + ((z - a) * i) / 8));
                await p.waitForTimeout(12);
              }
              await T('touchEnd');
              await p.waitForTimeout(350);
            }
          } else {
            await p.mouse.move(w * 0.3, h * 0.6);
            for (const d of [300, -300]) {
              await p.mouse.wheel(0, d);
              await p.waitForTimeout(200);
            }
          }
          const z = await p.evaluate(() => [
            scrollY,
            !view.hidden || document.body.classList.contains('fanned') || document.body.classList.contains('seeking'),
          ]);
          if (z[1] && Math.abs(z[0] - y) > 2) bad.push(`the page under the ${over} scrolls`);
        }
        for (const x of [...bad, ...err.splice(0).map(x => 'ERROR ' + x)]) {
          const k = x.replace(/-?\d+/g, 'N');
          (seen[k] ??= { n: 0, on: new Set(), ex: [] }).n++;
          seen[k].on.add(name);
          if (seen[k].ex.length < 3) seen[k].ex.push(name + ' ' + x + ' <- ' + log.join(' '));
        }
        if (bad.length) break;
      }
      await c.close();
    }
  }),
);
console.log('series', rounds);
for (const k of Object.keys(seen).sort((a, b) => seen[b].n - seen[a].n))
  console.log(`\n${seen[k].n}x ${k} [${[...seen[k].on]}]\n   ` + seen[k].ex.join('\n   '));
await b.close();
process.exit();
