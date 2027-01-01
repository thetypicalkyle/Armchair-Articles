// The zoom of an opened photo on six screens with real fingers, a wheel and a trackpad: does the point under the hand stay under it, does anything jump from one frame to the next, does the photo come back to its place.
// Run in the cloud, Playwright is needed: node tests/qa/zoom.mjs [folder] [slower=1, how many times the processor is slower] [device,...]. About a minute.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { serve, SITE } from '../../scripts/server.mjs';
const { chromium } = createRequire(execSync('npm root -g', { encoding: 'utf8' }).trim() + '/x.js')('playwright');
const [dir, slower = 1, which = ''] = process.argv.slice(2),
  s = await serve(0, dir ? path.resolve(dir) : SITE),
  b = await chromium.launch(),
  nap = ms => new Promise(f => setTimeout(f, ms));
const DEV = [
  ['phone', 390, 844, 1],
  ['small', 320, 568, 1],
  ['side', 844, 390, 1],
  ['ipad', 820, 1180, 1],
  ['mac', 1512, 860, 0],
  ['large', 2560, 1300, 0],
].filter(d => !which || which.split(',').includes(d[0]));
/* where the photo is: its middle, its width and how far it is turned, once in every frame */
const watch = () => {
  window.qaPhoto = () => {
    const i = stage.querySelector('.pic .core')?.firstChild;
    if (!i) return null;
    const r = i.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  };
  window.qaFilm = () => {
    const T = (window.F = []);
    const step = () => {
      if (window.F !== T) return;
      const p = qaPhoto();
      T.push([performance.now(), p]);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  window.qaCut = () => {
    const T = window.F;
    window.F = null;
    return T;
  };
};
/* a jump = in one frame the photo moves much more than in the frames before and after it */
const jumps = T => {
  const L = T.filter(x => x[1]),
    d = L.slice(1)
      .map((x, i) => {
        const [p, q] = [L[i][1], x[1]];
        /* counted for one frame of 60 in a second, so a late frame is not a jump */
        const way = Math.hypot(q.x - p.x, q.y - p.y) + Math.abs(q.w - p.w) / 2;
        return [way / Math.max(1, (x[0] - L[i][0]) / 16.7), x[0] - L[0][0], Math.round(q.w)];
      })
      /* the hand of this test doesn't move in every frame */
      .filter(x => x[0] > 0.01);
  if (process.env.SHOW && d.length)
    console.log(d.map(x => `${Math.round(x[1])}:${Math.round(x[0])}(${x[2]})`).join(' '));
  return d
    .map(([v, t], i) => {
      const near = [d[i - 2], d[i - 1], d[i + 1], d[i + 2]].filter(Boolean).map(x => x[0]);
      return v > 24 && near.length > 1 && v > 2.6 * Math.max(...near)
        ? `${Math.round(v)} px at ${Math.round(t)} ms`
        : 0;
    })
    .filter(Boolean);
};
let bad = 0;
const one = async ([dev, w, h, touch]) => {
  const out = [],
    say = (what, ok, more = '') => {
      if (!ok) bad++;
      out.push(`${ok ? '  ok ' : ' BAD '} ${dev} | ${what}${more && ': ' + more}`);
    },
    c = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch }),
    p = await c.newPage(),
    d = await c.newCDPSession(p),
    err = [];
  p.on('pageerror', e => err.push(e.message.slice(0, 160)));
  await p.addInitScript(() => {
    try {
      localStorage.pulled = 1;
    } catch {}
  });
  await p.route(/youtube|ytimg/, r => r.abort());
  await p.goto(`http://127.0.0.1:${s.address().port}/#race`);
  await p.waitForFunction(() => typeof chapter !== 'undefined' && chapter !== undefined && chapters.length);
  await nap(900);
  await p.evaluate(watch);
  if (slower > 1) await d.send('Emulation.setCPUThrottlingRate', { rate: +slower });
  const photo = () => p.evaluate(() => qaPhoto()),
    state = () => p.evaluate(() => ({ s: zoom?.s ?? 1, a: zoom?.a ?? 0, open: !view.hidden && !closing })),
    T = (type, L) =>
      d.send('Input.dispatchTouchEvent', { type, touchPoints: L.map(([x, y], id) => ({ x, y, id })) }).catch(() => {}),
    open = async () => {
      await p.evaluate(() => {
        const i = chapter.a.querySelector('figure>img');
        if (scrollY < 1) i.scrollIntoView({ block: 'center', behavior: 'instant' });
        i.click();
      });
      await p.waitForFunction(() => stage.matches('.flown,.up') && !stage.matches('.wait'));
      await nap(900);
    },
    /* the hand moves once in every frame, otherwise its own steps look like jumps */
    frame = () => p.evaluate(() => new Promise(requestAnimationFrame)),
    film = () => p.evaluate(() => qaFilm()),
    cut = async () => jumps(await p.evaluate(() => qaCut())),
    away = async () => {
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => view.hidden, null, { timeout: 3000 }).catch(() => say('closes', false));
      await nap(250);
    },
    /* where a point of the photo, given as a part of its width and height, is seen */
    part = (q, x, y) => [(x - (q.x - q.w / 2)) / q.w, (y - (q.y - q.h / 2)) / q.h],
    slip = (a, z) => Math.hypot((a[0] - z[0]) * z[2], (a[1] - z[1]) * z[3]);
  await open();
  const home = await photo(),
    at = [home.x + home.w * 0.2, home.y - home.h * 0.15],
    back = async what => {
      const q = await photo();
      const off = Math.max(Math.abs(q.x - home.x), Math.abs(q.y - home.y), Math.abs(q.w - home.w));
      say(what + ', the photo is back in its place', off < 1.5, off < 1.5 ? '' : off.toFixed(1) + ' px away');
    };
  let rest = null;
  const same = async (what, f) => {
    const a = await photo(),
      k = part(a, ...at);
    await film();
    await f();
    await nap(500);
    const J = await cut(),
      /* two fingers: seen while they still rest, after that a photo smaller than the screen goes to its middle */
      z = rest || (await photo()),
      off = slip(k, [...part(z, ...at), z.w, z.h]);
    say(
      what + ' keeps the point under the hand',
      off < 3 || off < z.w / a.w,
      off < 3 ? '' : off.toFixed(1) + ' px away',
    );
    say(what + ' without a jump', !J.length, J.slice(0, 3).join('; '));
    return z.w / a.w;
  };
  if (!touch) {
    await p.mouse.move(...at);
    /* the wheel turns without a pause: the photo has to go along at once. It stood still until the wheel stopped and then shot up */
    for (let i = 0; i < 36; i++) {
      p.mouse.wheel(0, -14);
      await nap(12);
    }
    const late = await p.evaluate(() => [zoom.s, zoomGoal]);
    say('it grows while the wheel turns', late[0] > 1 + (late[1] - 1) * 0.5, late.map(x => x.toFixed(2)).join(' of ')); // prettier-ignore
    await nap(700);
    await p.mouse.click(...at);
    await nap(700);
    const k = await same('the wheel', async () => {
      for (let i = 0; i < 8; i++) {
        await p.mouse.wheel(0, -120);
        await nap(40);
      }
    });
    say('the wheel makes it larger', k > 2, k.toFixed(2));
    await film();
    await p.mouse.down();
    for (let i = 1; i <= 20; i++) {
      await p.mouse.move(at[0] - i * 9, at[1] - i * 5);
      await frame();
    }
    const a = await photo();
    await p.mouse.up();
    await nap(900);
    const J = await cut();
    say('a drag without a jump', !J.length, J.slice(0, 3).join('; '));
    say('a drag moves it', a.x < home.x + 400 && (await state()).open);
    await film();
    await p.mouse.click(...at);
    await nap(700);
    const J2 = await cut();
    say('a click shows it whole, no jump', !J2.length && (await state()).open, J2.slice(0, 3).join('; '));
    await back('after a click');
    for (let i = 0; i < 40; i++) await p.mouse.wheel(0, -240);
    await nap(700);
    say('not larger than 8 times', Math.abs((await state()).s - 8) < 0.05, (await state()).s.toFixed(2));
    for (let i = 0; i < 40; i++) await p.mouse.wheel(0, 240);
    await nap(900);
    await back('wheel all the way out');
  } else {
    const pinch = async (from, to, turn = 0, n = 18, left = 0) => {
      const L = i => {
        const r = (from + ((to - from) * i) / n) / 2,
          a = (turn * i) / n + 0.5;
        return [
          [at[0] - Math.cos(a) * r, at[1] - Math.sin(a) * r],
          [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r],
        ];
      };
      await T('touchStart', [L(0)[0]]);
      await T('touchStart', L(0));
      for (let i = 1; i <= n; i++) {
        await T('touchMove', L(i));
        await frame();
      }
      /* the fingers rest before they leave, or it would be a throw */
      await nap(140);
      rest = await photo();
      if (left) await T('touchEnd', [L(n)[0]]);
      await T('touchEnd', []);
    };
    const k = await same('two fingers', () => pinch(60, 60 * Math.min(4, (0.9 * Math.min(w, h)) / 60)));
    say('two fingers make it larger', k > 2, k.toFixed(2));
    await film();
    await pinch(100, 100, 0.6);
    await nap(700);
    let J = await cut();
    say('turned by two fingers it stands straight again', (await state()).a === 0, JSON.stringify(await state()));
    say('turning without a jump', !J.length, J.slice(0, 3).join('; '));
    /* a throw */
    await film();
    await T('touchStart', [at]);
    for (let i = 1; i <= 8; i++) {
      await T('touchMove', [[at[0] - i * 12, at[1] - i * 6]]);
      await frame();
    }
    await T('touchEnd', []);
    await nap(1500);
    J = await cut();
    say('a throw without a jump', !J.length, J.slice(0, 3).join('; '));
    /* far past the edge and back */
    await film();
    await T('touchStart', [[w * 0.1, h * 0.5]]);
    for (let i = 1; i <= 30; i++) {
      await T('touchMove', [[w * 0.1 + (w * 0.8 * i) / 30, h * 0.5]]);
      await frame();
    }
    await T('touchEnd', []);
    await nap(1400);
    J = await cut();
    const e = await photo();
    say('past its edge it comes back', e.w < w || e.x - e.w / 2 < 1.5, Math.round(e.x - e.w / 2) + ' px');
    say('past its edge without a jump', !J.length, J.slice(0, 3).join('; '));
    const tap = async () => {
      await p.touchscreen.tap(...at);
      await nap(70);
      await p.touchscreen.tap(...at);
    };
    await film();
    await tap();
    await nap(800);
    J = await cut();
    say('two taps show it whole, no jump', !J.length && (await state()).open, J.slice(0, 3).join('; '));
    await back('after two taps');
    await film();
    await tap();
    await nap(800);
    J = await cut();
    say(
      'two taps make it larger, no jump',
      !J.length && (await state()).s > 2,
      J.slice(0, 3).join('; ') || (await state()).s.toFixed(2),
    );
    /* one finger leaves a little earlier than the other: the photo may not jump to it */
    await film();
    await pinch(160, 90, 0, 14, 1);
    await nap(900);
    J = await cut();
    say('one finger leaves first, no jump', !J.length, J.slice(0, 3).join('; '));
    /* smaller than whole = it closes */
    if ((await state()).s > 1.01) await tap();
    await nap(700);
    if (!(await state()).open) await open();
    await film();
    await pinch(200, 70);
    await nap(600);
    J = await cut();
    say('a pinch inward closes it', !(await state()).open, JSON.stringify(await state()));
    say('closing by a pinch without a jump', !J.length, J.slice(0, 3).join('; '));
    if (!(await state()).open) await open();
  }
  /* closing from a large size, in the middle of a motion, and opening again */
  const grow = async () => {
    if (touch) {
      await p.touchscreen.tap(...at);
      await nap(60);
      await p.touchscreen.tap(...at);
    } else {
      await p.mouse.move(...at);
      for (let i = 0; i < 6; i++) await p.mouse.wheel(0, -120);
    }
  };
  for (const ms of [40, 160, 700]) {
    await film();
    await grow();
    await nap(ms);
    await p.keyboard.press('Escape');
    await nap(900);
    const J = await cut(),
      left = await p.evaluate(() => [
        view.hidden,
        view.className,
        document.querySelectorAll('.lent').length,
        zoom === null,
        byId('shut').style.translate,
      ]);
    say(`closed ${ms} ms after it began to grow, no jump`, !J.length, J.slice(0, 3).join('; '));
    say(
      'nothing is left',
      left[0] && !left[2] && left[3] && !left[4],
      left[0] && !left[2] && left[3] && !left[4] ? '' : JSON.stringify(left),
    );
    await open();
    await back('opened again');
  }
  /* the window changes its shape while the photo is large */
  await grow();
  await nap(600);
  await p.setViewportSize({ width: touch ? h : Math.round(w * 0.7), height: touch ? w : h });
  await nap(900);
  const q = await photo(),
    v = p.viewportSize();
  say('the screen is turned: the photo is on it', q.x + q.w / 2 > 40 && q.x - q.w / 2 < v.width - 40 && q.y + q.h / 2 > 40 && q.y - q.h / 2 < v.height - 40, `${Math.round(q.x)},${Math.round(q.y)} ${Math.round(q.w)}`); // prettier-ignore
  /* its place in the article is not on the screen: it fades in the size that is seen */
  if (!(await state()).open) await open();
  const m = await photo();
  at.splice(0, 2, m.x, m.y);
  await nap(300);
  await grow();
  await nap(700);
  const big = (await state()).s;
  await p.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }));
  await film();
  await nap(100);
  await away();
  const J3 = await cut();
  say(
    'closing without a place to go to, no jump',
    big > 1.5 && !J3.length,
    big.toFixed(1) + ' times larger. ' + J3.join('; '),
  );
  say('the page is not zoomed itself', (await p.evaluate(() => visualViewport.scale)) === 1);
  say('no errors', !err.length, err.join(' '));
  console.log(out.filter(x => x.startsWith(' BAD')).join('\n') || `  ok  ${dev}, ${out.length} things`);
  await c.close();
};
/* two at a time, more would slow each other down */
await Promise.all(
  [0, 1].map(async k => {
    for (let i = k; i < DEV.length; i += 2) await one(DEV[i]);
  }),
);
console.log(bad ? bad + ' to look at' : 'all good');
await b.close();
process.exit();
