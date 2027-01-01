// Checks the site against rules/approved.md. Run: Check.bat. Flags: --approve saves the current look as correct, --quick only the main checks (after a text change), --all also lists what passed.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { ROOT, SITE, files, serve } from '../scripts/server.mjs';
import { prepare } from '../scripts/images.mjs';
import { build, articles } from '../scripts/build.mjs';
import { photosIn } from '../scripts/article.js';
import { need } from '../scripts/tools.mjs';
const APPROVE = process.argv.includes('--approve'),
  QUICK = process.argv.includes('--quick'),
  /* --only=2.12,4.17 runs just these rules, for work on one thing. It never replaces the full check */
  ONLY = process.argv
    .find(a => a.startsWith('--only='))
    ?.slice(7)
    .split(','),
  /* --part=1, 2 or 3 runs a third of the check, so the three can run at the same time: 1 = the files and the way through the site, 2 = habits, addresses and loading, 3 = smoothness, which needs the computer for itself */
  PART = +(process.argv.find(a => a.startsWith('--part=')) || '').slice(7),
  /* letters are drawn a little differently on Windows, Mac and in the cloud, so each system has its own approved screenshots */ OLD =
    path.join(ROOT, 'tests/approved', process.platform),
  NEW = path.join(ROOT, 'tests/changed'),
  started = Date.now(),
  nap = ms => new Promise(f => setTimeout(f, ms));
/* when the words of a link come back while its window closes, in milliseconds: shut in site/engine/viewer.js */
const WORDS_AT = 205;
const bad = [],
  good = [];
let now = 1;
/* the n-th part of the check begins. false = it isn't asked for */
const begins = n => {
  now = n;
  return !PART || PART === n;
};
const say = (rule, name, err) => {
  (err ? bad : good).push([rule, name, err]);
};
const test = async (rule, name, f) => {
  if ((ONLY && !ONLY.includes(rule)) || (PART && PART !== now)) return;
  let e;
  try {
    e = await f();
  } catch (x) {
    e = 'the check crashed: ' + String(x.message).split('\n')[0];
  }
  say(
    rule,
    name,
    Array.isArray(e)
      ? e.length
        ? e.slice(0, 6).join('; ') + (e.length > 6 ? ` and ${e.length - 6} more` : '')
        : ''
      : e || '',
  );
};

await prepare();
/* files */
const read = f => fs.readFileSync(path.join(SITE, f), 'utf8'),
  L = files(SITE),
  code = L.filter(f => /\.(js|css|html)$/.test(f));
/* made = the pages, the code and the files of the articles as the site gets them, A = the articles. Every check needs them, also when only some rules run */
const attempt = f => {
  try {
    return [f(), null];
  } catch (e) {
    return [null, e];
  }
};
const [made, typo] = attempt(build),
  [A, unread] = attempt(articles);
await test('1.8', 'Code has no typos', () => {
  if (typo) throw typo;
});
await test('2.12', 'No button changes its color under a mouse', () => {
  /* on a phone they don't either (user's decision, 31.12.2026) */
  const text = code
    .filter(f => f.endsWith('.css'))
    .map(read)
    .join('\n');
  return [...text.matchAll(/([^{}]*:hover[^{}]*)\{([^}]*)\}/g)]
    .filter(([, s, c]) => /(^|\s|;)(color|background[a-z-]*):/.test(c) && !/\.(ref|in|open)\b/.test(s))
    .map(m => m[1].trim());
});
await test('5.5', 'Article files can be read', () => {
  if (unread) throw unread;
});
for (const { article, entry } of A || []) {
  const { sources, photos, chapters } = article,
    t = (rule, name, f) => test(rule, `${entry.id}: ${name}`, f),
    text = JSON.stringify(chapters),
    have = new Set(L.filter(f => f.startsWith('media/')).map(f => f.slice(6))),
    B = chapters.flatMap(c => c.blocks.filter(b => typeof b === 'object'));
  await t('4.5', 'the title has up to 80 letters, so it fits under its cover', () =>
    article.title.length > 80 ? article.title.length + ' letters' : '',
  );
  await t('5.5', 'every link has a source', () =>
    [...text.matchAll(/\]\(\^([^)]+)\)/g)]
      .map(m => m[1])
      .concat(B.flatMap(b => [b.source, ...(b.photos || []).map(x => x.source)]).filter(Boolean))
      .filter(k => !sources[k]),
  );
  await t('5.5', 'source addresses are correct', () =>
    Object.entries(sources)
      .filter(([, s]) => !s.title || !URL.canParse(s.url) || !/^https?:/.test(s.url))
      .map(([k]) => k),
  );
  await t('7.5', 'all pictures and videos are in place', () =>
    [
      ...photosIn(article).map(n => n + '.jpg'),
      ...B.filter(b => b.video).map(b => b.video + '.mp4'),
      `web/${entry.id}-card.jpg`,
    ].filter(f => !have.has(f)),
  );
  await t('7.5', 'the sizes of all photos are known', () => photosIn(article).filter(n => !photos[n]));
  /* the articles that only fill the test site take their facts from there */
  await t('7.3', 'no Wikipedia among the sources', () =>
    Object.entries(entry.first ? sources : {})
      .filter(([, s]) => /wikipedia\.org/.test(s.url))
      .map(([k]) => k),
  );
  await t('7.4', 'no feet, pounds, inches or Fahrenheit', () =>
    [
      ...(text + JSON.stringify(sources)).matchAll(
        /.{0,20}(?<![а-яё])(фут(а|ов|ы)?|фунт(а|ов|ы)?|дюйм(а|ов|ы)?|фаренгейт[а-я]*)(?![а-яё]).{0,90}/gi,
      ),
    ]
      .filter(m => !/(то есть|равен|это|\()\s?[^.]{0,30}\d/.test(m[0]))
      .map(m => m[0]),
  );
  /* a link in a chat shows the title, the picture and the chapters of the article, and not those of the site */
  await t('1.15', 'the article has a page of its own with its title and picture', () => {
    const page = made[entry.id + '/index.html'] || '',
      has = x => page.includes(x);
    return [
      !has(`<title>${entry.title} · Armchair Articles</title>`) && 'no title',
      !has(`<meta property="og:title" content="${entry.title}">`) && 'no title for a chat',
      !new RegExp(`property="og:image" content="https://[^"]+/media/web/${entry.id}-card\\.jpg`).test(page) &&
        'no picture for a chat',
      !has(`href="../${entry.file}"`) && 'the text is not loaded ahead',
      /(href|src)="(?!\.\.\/|[#/]|https:|\.\/)[^"]+"/.test(page) && 'an address counted from the wrong folder',
    ].filter(Boolean);
  });
}
/* Chrome knows svh and dvh since 108. Without another height the home page had no picture in an older one (bug 157) */
await test('1.8', 'a height only new browsers know has one for the older ones', () =>
  L.filter(f => f.endsWith('.css')).flatMap(f => {
    const S = read(f).split('\n');
    return S.filter((x, i) => /\d[sdl]vh/.test(x) && !/@supports|--vh: 1svh/.test(x) && !/\dvh;/.test(S[i - 1])).map(
      x => `${f}: ${x.trim()}`,
    );
  }),
);
await test('1.4', 'No emoji', () =>
  L.filter(f => /\.(js|css|html|json)$/.test(f)).filter(f => /\p{Extended_Pictographic}(?<![©®™↔↗▶])/u.test(read(f))),
);
await test('1.4', 'Corners are square', () =>
  [
    ...code
      .filter(f => f.endsWith('.css'))
      .map(read)
      .join('')
      .matchAll(/border-radius:\s*(?!0)[^;}]+/g),
  ].map(m => m[0]),
);
await test('4.9', 'No subtitles', () =>
  code.filter(f => /<track|createElement\('track'\)|cc_load_policy=1/.test(read(f))),
);

/* language: files that work with Russian article text (search, line breaks, this check) and the article itself may contain Russian words, but their comments may not */
const own = ['.', 'plans', 'scripts', 'tests', 'site', 'site/engine', 'site/style', 'site/articles/moon'].flatMap(d =>
  fs
    .readdirSync(path.join(ROOT, d), { withFileTypes: true })
    .filter(f => f.isFile() && /\.(md|bat|js|mjs|css|html|json)$|^\.git/.test(f.name))
    .map(f => path.join(d, f.name).replace(/\\/g, '/')),
);
const foreign = re =>
  own.filter(f => {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8'),
      mixed = /^site\/articles\/|^site\/engine\/(article|library|start|text)\.js$|^tests\/(check|editor)\.mjs$/.test(f);
    return re.test(mixed ? (t.match(/\/\*[\s\S]*?\*\/|^\/\/.*$/gm) || []).join('\n') : t);
  });
await test('1.2', 'No Russian outside the article text', () => foreign(/[\u0400-\u04ff]/));
await test('1.9', 'No long dashes outside the article text', () => foreign(/[\u2013\u2014]/));

/* weight: a light site opens fast and doesn't lag */
await test('8.1', 'Pictures up to 800 KB, videos up to 24 MB', () =>
  L.filter(f => fs.statSync(path.join(SITE, f)).size > (f.endsWith('.mp4') ? 24e6 : 8e5)).map(
    f => f + ' ' + Math.round(fs.statSync(path.join(SITE, f)).size / 1024) + ' KB',
  ),
);
/* safety: what the page may load and run is listed in index.html */
const CSP = /Content-Security-Policy" content="([^"]+)"/.exec(read('index.html'))?.[1] || '',
  allowed = d => new RegExp(`(?:^|; )${d} ([^;]*)`).exec(CSP)?.[1].split(' ') || [];
await test('11.1', 'Scripts inside index.html are the ones that are allowed', () => {
  const now = [...read('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`,
  );
  const listed = allowed('script-src');
  return [
    ...now.filter(h => !listed.includes(h)).map(h => 'add ' + h),
    ...listed.filter(h => h !== "'self'" && !now.includes(h)).map(h => 'remove ' + h),
  ];
});
await test('11.2', 'No code, styles or fonts from other sites', () =>
  code
    .filter(f => /<(script|link)[^>]+(src|href)="(https?:)?\/\/|@import|url\(["']?(https?:)?\/\//.test(read(f)))
    .map(f => f + ' loads from another site'),
);
await test('8.4', 'The picture that index.html loads in advance is the one the home page shows', () => {
  const want = `href="${A[0].entry.cover.large}"`;
  return made['index.html'].includes(want) ? '' : 'it should be ' + want;
});
await test('8.2', 'Engine files stay small', () =>
  code
    .filter(f => /^(engine|style)\//.test(f) && fs.statSync(path.join(SITE, f)).size > 16000)
    .map(f => f + ': time to split it'),
);

/* browser */
const exe = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find(f => f && fs.existsSync(f));
const shots = {};
let hung = null;
if (!exe) say('1.8', 'Browser check', 'Chrome or Edge not found');
else {
  const srv = await serve(0, process.env.BUILT || SITE),
    home = `http://127.0.0.1:${srv.address().port}/`,
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'armchair-'));
  const chrome = spawn(
    exe,
    [
      ...(process.platform === 'linux' && process.getuid() === 0 ? ['--no-sandbox'] : []),
      /* a cloud computer has no mouse, so Chrome turns hover styles off there. This tells it that a mouse is connected */ ...(process.platform ===
      'linux'
        ? ['--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4']
        : []),
      '--headless=new',
      '--remote-debugging-port=0',
      '--user-data-dir=' + tmp,
      '--no-first-run',
      '--no-default-browser-check',
      '--mute-audio',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=1600,1100',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--disable-features=CalculateNativeWinOcclusion',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const at = await new Promise((ok, no) => {
    let t = '';
    chrome.stderr.on('data', d => {
      t += d;
      const m = /ws:\/\/\S+/.exec(t);
      if (m) ok(m[0]);
    });
    chrome.on('exit', () => no(Error('the browser did not start')));
    setTimeout(() => no(Error('the browser does not respond')), 20000).unref();
  });
  const ws = new WebSocket(at);
  await new Promise(f => (ws.onopen = f));
  let n = 0;
  const wait = new Map(),
    on = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const w = wait.get(m.id);
      wait.delete(m.id);
      m.error ? w[1](Error(m.error.message)) : w[0](m.result);
    } else on.forEach(f => f(m));
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, no) => {
      wait.set(++n, [ok, no]);
      ws.send(JSON.stringify({ id: n, method, params, sessionId }));
    });
  hung = setTimeout(() => {
    console.log('The check is stuck');
    chrome.kill();
    process.exit(2);
  }, 560000);
  const open = async (w, h, phone) => {
    /* every page has a storage of its own, so pages that run at the same time don't share the reading place */
    const { browserContextId } = await send('Target.createBrowserContext'),
      { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true, browserContextId }),
      { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true }),
      errors = [],
      cmd = (m, p) => send(m, p, s);
    on.push(m => {
      if (m.sessionId !== s) return;
      if (m.method === 'Runtime.exceptionThrown')
        errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
        errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
      if (
        m.method === 'Log.entryAdded' &&
        m.params.entry.level === 'error' &&
        (/Content Security Policy/.test(m.params.entry.text) ||
          !/youtube|ERR_BLOCKED|ytimg/.test(m.params.entry.text + m.params.entry.url))
      )
        errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
    });
    for (const d of ['Runtime', 'Log', 'Page', 'Network']) await cmd(d + '.enable');
    await cmd('Network.setBlockedURLs', { urls: ['*youtube*', '*ytimg*'] });
    /* some browsers tell the new size of the window late, 5.1 plays that */
    await cmd('Page.addScriptToEvaluateOnNewDocument', {
      source: "addEventListener('resize', e => window.toldLate && e.stopImmediatePropagation())",
    });
    await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!phone });
    if (phone) await cmd('Emulation.setTouchEmulationEnabled', { enabled: true });
    await cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
    const js = async f => {
      const r = await cmd('Runtime.evaluate', {
        expression: typeof f === 'string' ? f : `(${f})()`,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      });
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    const mouse = (type, x, y, more = {}) => cmd('Input.dispatchMouseEvent', { type, x, y, ...more });
    const click = async (x, y) => {
      await mouse('mouseMoved', x, y);
      await mouse('mousePressed', x, y, { button: 'left', clickCount: 1 });
      await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 });
    };
    const key = async (k, code = k) => {
      const c = { Escape: 27 }[k];
      await cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: c });
      await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: c });
    };
    const load = async (h = '', late) => {
      await cmd('Page.navigate', { url: 'about:blank' });
      await cmd('Page.navigate', { url: home + h });
      for (let i = 0; i < 100; i++) {
        if (
          await js(
            "typeof busy !== 'undefined' && chapter !== undefined && document.readyState === 'complete' && document.fonts.status === 'loaded'",
          ).catch(() => 0)
        )
          break;
        await nap(50);
      }
      await js(() => {
        window.nap = ms => new Promise(f => setTimeout(f, ms));
        /* a link that opens a note, and not a photo or a video */
        window.noted = a => sourceKind(source(a.dataset.k)) === 'page';
        /* the reader has stopped here before, null = has never read the article */
        window.stopAt = p => (p ? (places[article.id] = { at: Date.now(), ...p }) : delete places[article.id]);
        /* the chapter can be seen in the open list, not behind its edge */
        window.listed = c => poseAt(chapters.indexOf(c), rowNow()).o >= 0.02;
        /* the rule by which Safari paints a strip at an edge of the screen, from the source of its engine (fixedContainerEdges in LocalFrameView.cpp) */
        window.striped = () =>
          [...document.querySelectorAll('body *')]
            .filter(x => {
              const s = getComputedStyle(x);
              if (!/fixed|sticky/.test(s.position) || s.visibility === 'hidden' || +s.opacity < 0.05) return false;
              const r = x.getBoundingClientRect(),
                at = y => r.left <= innerWidth / 2 && r.right >= innerWidth / 2 && r.top <= y && r.bottom >= y,
                wide = r.width >= innerWidth * 0.9,
                high = r.height >= innerHeight * 0.9;
              if (!(at(4) || at(innerHeight - 4)) || !(wide || high)) return false;
              /* one that is clearly taller than the screen is left alone, but not an empty half transparent one */
              const dims = !x.firstElementChild && (+s.opacity < 1 || /0\.\d+\)$/.test(s.backgroundColor));
              return !(wide && r.height > innerHeight * 1.05 && !dims);
            })
            .map(x => x.id || x.className);
        window.idle = async () => {
          for (let i = 0; i < 120; i++) {
            await nap(25);
            if (
              !transition &&
              !closing &&
              !pending &&
              !document.querySelector('#stage:is(.wait,.set)') &&
              !document.getAnimations().some(
                a =>
                  a.playState === 'running' &&
                  /* motion tied to scrolling has no end of its own */
                  a.timeline === document.timeline &&
                  a.effect?.getComputedTiming().iterations !== Infinity,
              )
            )
              return;
          }
          throw Error('motion did not end in 3 seconds');
        };
      });
      /* on the home page the article in front comes a moment later. Most checks need it, the one of 1.16 looks at the way it comes */
      if (!late) await js('article ? 0 : loadArticle(ARTICLES[0]).then(() => putInPage(ARTICLES[0]))');
      /* the computers that check have no graphics chip, and playing one takes a tenth of a second for every frame of the wheel. So the wheel is drawn only for the pictures of the page, everything else about it works as always */
      if (!late)
        await js(async () => {
          await prepareHome();
          const draw = painter.draw;
          if (draw) painter.draw = (...a) => window.wheelSeen && draw(...a);
        });
      await js('idle()');
    };
    const shot = async name => {
      await js("document.activeElement?.id === 'find' || document.activeElement?.blur()");
      await js('document.fonts.ready.then(() => idle()).then(() => nap(60))');
      /* the wheel has come to rest */
      await js('(async () => { for (let i = 0; i < 100 && !isStill(); i++) await nap(50); })()');
      await js('window.wheelSeen = true; drawShelf()');
      shots[(phone ? 'phone ' : 'desktop ') + name] = (await cmd('Page.captureScreenshot', { format: 'png' })).data;
      await js('wheelSeen = false');
    };
    return { js, mouse, click, key, load, shot, errors, cmd, close: () => send('Target.closeTarget', { targetId }) };
  };
  const run = async (tag, w, h, phone) => {
    const p = await open(w, h, phone),
      t = (r, name, f) => test(r, `${tag}: ${name}`, f),
      { js } = p;
    await p.load();
    await t('1.2', 'no Russian in the home page interface', () =>
      js(() => {
        const T = [...document.querySelectorAll('#mast,#cover,#dock button,#shut,#find')].flatMap(e => [
          e.innerText,
          ...[e, ...e.querySelectorAll('*')].flatMap(x =>
            ['title', 'aria-label', 'placeholder'].map(a => x.getAttribute(a)),
          ),
        ]);
        return T.filter(x => /[а-яё]/i.test(x || ''));
      }),
    );
    await p.shot('home');
    await t('3.1', 'home page caption is centered', () =>
      js(() => {
        const r = about.getBoundingClientRect(),
          d = r.left + r.width / 2 - document.documentElement.clientWidth / 2;
        return Math.abs(d) > 1 ? `off by ${Math.round(d)}` : '';
      }),
    );
    await t('2.3', 'home to article transition takes about half a second, the first opening is longer', () =>
      js(async () => {
        const go1 = async () => {
          await whenDecoded(photosSeenFirst(chapters[0]), 3000);
          const a = performance.now();
          visit('race');
          while (transition) await new Promise(requestAnimationFrame);
          const d = Math.round(performance.now() - a);
          await idle();
          visit('');
          await idle();
          return d;
        };
        stopAt(null);
        const first = await go1(),
          again = await go1(),
          e = [];
        if (first < 780 || first > 1300) e.push('first ' + first + ' ms');
        if (again < 430 || again > 850) e.push('again ' + again + ' ms');
        return e;
      }),
    );
    await t('2.2', 'interrupted transitions leave no traces', () =>
      js(async () => {
        await idle();
        for (const [h, ms] of [
          ['', 200],
          ['race', 250],
          ['', 120],
          ['flight', 300],
          ['', 0],
        ]) {
          visit(h);
          await nap(ms);
        }
        await idle();
        await nap(60);
        const e = [];
        if (cover.hidden || !main.hidden) e.push('wrong page is visible');
        if (document.querySelector('.strip,.word,.froze')) e.push('transition layer is left');
        if (main.style.cssText || cover.style.cssText) e.push('transition styles are left');
        if (currentAddress()) e.push('address ' + currentAddress());
        return e;
      }),
    );
    await t('1.10', 'old chapter addresses open the same chapters', () =>
      js(async () => {
        const e = [];
        for (const c of chapters)
          for (const end of ['', '-1']) {
            if (end && !byId(c.id + end)) continue;
            /* from the time when the whole site was one article: /#name */
            if (fullAddress(`#${c.before}${end}`) !== c.way + end)
              e.push(`/#${c.before}${end} leads to ` + fullAddress(`#${c.before}${end}`));
            location.hash = c.before + end;
            await nap(30);
            await idle();
            if (chapter !== c || currentAddress() !== c.way + end)
              e.push(c.before + end + ' opened ' + currentAddress());
          }
        visit('');
        await idle();
        return e;
      }),
    );
    await js("visit('race'); idle()");
    await p.shot('chapter');
    /* all chapters */
    const all = await js(async () => {
      const R = {
        wide: [],
        pics: [],
        junk: [],
        punct: [],
        next: [],
        width: [],
        notes: [],
        inner: [],
        play: [],
        eng: [],
      };
      for (const c of chapters) {
        visit(c.id);
        await idle();
        const a = c.a;
        for (const i of a.querySelectorAll('img')) i.loading = 'eager';
        await Promise.all(
          [...a.querySelectorAll('img')].map(i =>
            i.complete ? 0 : Promise.race([new Promise(f => (i.onload = i.onerror = f)), nap(8000)]),
          ),
        );
        for (const i of a.querySelectorAll('img'))
          if (!i.naturalWidth && !/ytimg/.test(i.src)) R.pics.push(c.id + ' ' + i.src.split('/').pop());
        if (document.scrollingElement.scrollWidth > innerWidth) R.wide.push(c.id);
        for (const e of a.querySelectorAll('p,h1,h2,figure,nav,table')) {
          const r = e.getBoundingClientRect();
          if (
            r.width &&
            (r.right > innerWidth + 1 || r.left < -1) &&
            !e.closest('.wide,.scroll') &&
            getComputedStyle(e.parentNode).overflowX === 'visible'
          )
            R.wide.push(c.id + ' ' + e.tagName + ' ' + e.textContent.slice(0, 20));
        }
        if (/undefined|NaN|\[object|\]\(\^/.test(a.innerText)) R.junk.push(c.id);
        for (const l of a.querySelectorAll('.ref')) {
          const x = l.nextSibling;
          if (x?.nodeType === 3 && /^[\u2060]*[.,;:!?)»]/.test(x.data)) {
            const r = document.createRange(),
              i = x.data.search(/[.,;:!?)»]/);
            r.setStart(x, i);
            r.setEnd(x, i + 1);
            const q = r.getBoundingClientRect(),
              z = [...l.getClientRects()].at(-1);
            if (q.top > z.bottom - 2) R.punct.push(c.id + ' «' + l.textContent.trim().slice(-24) + '»');
          }
          const k = l.dataset.k;
          if (k && noted(l)) {
            const m = noteFor(source(k), l.textContent);
            if (!m || !(m.text?.length > 20 || m.photo)) R.notes.push(k);
          }
        }
        for (const x of a.querySelectorAll('a.in'))
          if (!byId(pageName(x.getAttribute('href').slice(1)))) R.inner.push(c.id + ' ' + x.getAttribute('href'));
        {
          const col =
            innerWidth > 700 ? a.querySelector('.run p').getBoundingClientRect() : { left: 0, width: innerWidth };
          for (const x of a.querySelectorAll('figure>img,.cmp,.reel,figure>video,.yt')) {
            const q = x.getBoundingClientRect();
            if (Math.abs(q.width - col.width) > 1.5 || Math.abs(q.left - col.left) > 1.5)
              R.width.push(
                `${c.id} ${(x.currentSrc || x.src || x.querySelector('img')?.src || x.className).split('/').pop()}: ${Math.round(q.width)} instead of ${Math.round(col.width)}`,
              );
            else if (innerWidth > 700 && q.height > innerHeight * 0.86) R.width.push(`${c.id} taller than the screen`);
          }
        }
        for (const b of a.querySelectorAll('.next b')) {
          const r = document.createRange();
          r.selectNodeContents(b);
          const two = r.getBoundingClientRect().height > parseFloat(getComputedStyle(b).fontSize) * 2;
          b.style.whiteSpace = 'nowrap';
          const full = r.getBoundingClientRect().width;
          b.style.whiteSpace = '';
          if (two && (innerWidth > 760 || full + 24 <= b.closest('nav').clientWidth / 2 - 8))
            R.next.push(c.id + ' «' + b.textContent + '»');
        }
        for (const v of a.querySelectorAll('video')) if (!v.paused || v.autoplay) R.play.push(c.id);
        for (const f of a.querySelectorAll('iframe')) if (/autoplay=1/.test(f.src)) R.play.push(c.id + ' YouTube');
        for (const e of a.querySelectorAll('button[aria-label],button[title],.next a'))
          for (const x of ['aria-label', 'title']) {
            const y = e.getAttribute(x);
            if (y && /[а-яё]/i.test(y.replace(/«.*»|: .*/, ''))) R.eng.push(y);
          }
      }
      return R;
    }).catch(e => ({ fail: e.message.split('\n')[0] }));
    const part = (r, name, k) => t(r, name, () => all.fail || all[k]);
    await part('1.7', 'nothing goes past the edge in 14 chapters', 'wide');
    await part('7.5', 'all pictures loaded in 14 chapters', 'pics');
    await part('1.8', 'no code fragments in the text', 'junk');
    await part('4.11', 'all pictures and videos are as wide as the text', 'width');
    await part('4.4', 'punctuation stays with its link', 'punct');
    await part('5.5', 'every link has a note', 'notes');
    await part('5.5', 'links to other chapters work', 'inner');
    await part('4.8', 'videos do not start by themselves', 'play');
    await part('1.2', 'button labels are in English', 'eng');
    await part('4.5', 'titles on the bottom arrows fit one line', 'next');
    /* a chapter called Down took the look of the arrow button Down and stood outside the page. So every chapter of every article is looked at, by its place and by what lies under a click */
    await t('1.7', 'every chapter of every article stands in its place and everything in it can be pressed', () =>
      js(async () => {
        const e = [];
        let place = null;
        for (const a of ARTICLES) {
          await loadArticle(a);
          for (const c of chaptersOf(a)) {
            showPage(c.way, false);
            const n = a.id + '/' + c.id,
              r = c.a.getBoundingClientRect(),
              now = [r.left, r.width].map(Math.round).join();
            place ??= now;
            if (now !== place) e.push(`${n} stands at ${now} instead of ${place}`);
            if (!c.leaf.querySelector('img,i')?.matches('img,i:not(:empty)'))
              e.push(n + ' has an empty picture in the list');
            if (root.scrollWidth > innerWidth) e.push(n + ' goes past the edge');
            for (const x of c.a.querySelectorAll('.ref,.in,.next a,figure>img,.reel,.cmp,figure>video,.yt,button')) {
              x.scrollIntoView({ block: 'center', behavior: 'instant' });
              /* at the end of a chapter the corner buttons of a phone make room */
              if (x.matches('.next a')) await nap(innerWidth < 700 ? 320 : 0);
              const q = [...x.getClientRects()].sort((a, b) => b.width - a.width)[0],
                hit = q && document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
              if (q && !(hit && (x.contains(hit) || hit.contains(x)) && hit !== c.a && c.a.contains(hit)))
                e.push(`${n}: ${x.className || x.tagName} can't be pressed`);
            }
            for (const i of c.a.querySelectorAll('.reel img'))
              if (getComputedStyle(i).objectFit !== 'cover') e.push(n + ': strips around a photo in a set');
          }
        }
        const names = [...document.querySelectorAll('[id]')].map(x => x.id);
        e.push(...names.filter((x, i) => names.indexOf(x) !== i).map(x => 'two things are called ' + x));
        const first = ARTICLES.find(a => a.first);
        showPage(first.id + '/#' + chaptersOf(first)[0].id);
        return e.slice(0, 12);
      }),
    );
    await t('5.10', 'the photos of a set have one form, so there is never a strip around one', () =>
      js(() =>
        [...document.querySelectorAll('.reel')].flatMap(x => {
          const [w, h] = article.data.photos[x.querySelector('img').dataset.img],
            r = Math.max(TALL, w / h);
          return [
            ...(Math.abs(parseFloat(x.style.aspectRatio) - r) > 0.01 ? ['the first photo does not give the form'] : []),
            ...[...x.querySelectorAll('img')]
              .filter(i => getComputedStyle(i).objectFit !== 'cover')
              .map(i => i.dataset.img),
          ];
        }),
      ),
    );
    if (phone)
      await t('1.11', 'a chapter shorter than the screen has the button of the chapter list', () =>
        js(async () => {
          visit('race');
          await idle();
          const away = [...chapter.a.children].slice(1).filter(x => !x.matches('.next'));
          away.forEach(x => (x.style.display = 'none'));
          scrollTo(0, 0);
          restartHeader();
          checkEnd(true);
          await nap(500);
          const r = deck.getBoundingClientRect(),
            there = deck.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
          away.forEach(x => (x.style.display = ''));
          checkEnd(true);
          return there ? '' : 'no button';
        }),
      );
    await js(
      "visit('flight'); idle().then(async () => { for (let i = 0; i < 3; i++) { scrollTo(0, 1e6); await nap(250); } })",
    );
    await p.shot('chapter end');
    /* link window */
    await js("visit('hoax'); idle()");
    await t('2.5', 'a note and a photo open with the same motion: out of what was pressed, growing evenly', () =>
      js(async () => {
        const e = [],
          film = async (n, from, o) => {
            from.scrollIntoView({ block: 'center' });
            await nap(300);
            const a = from.getClientRects()[0],
              P = [];
            from.click();
            for (const s = performance.now(); performance.now() - s < 700;) {
              await new Promise(requestAnimationFrame);
              const x = stage.querySelector(o);
              if (!x || getComputedStyle(x).visibility === 'hidden') continue;
              const r = x.getBoundingClientRect();
              P.push([
                r.width,
                r.left + r.width / 2,
                +getComputedStyle(byId('shut')).opacity,
                byId('shut').getBoundingClientRect().left - r.right,
              ]);
            }
            await idle();
            if (P.length < 5) return e.push(n + ' did not open');
            const z = P.at(-1);
            /* a note begins as a small patch under the pressed point (2.18), a photo in its own size */
            if (n === 'note' ? P[0][0] > a.width : Math.abs(P[0][0] - a.width) > z[0] * 0.45)
              e.push(`${n} does not start from its place: ${Math.round(P[0][0])} instead of ${Math.round(a.width)}`);
            const up = Math.sign(z[0] - P[0][0]);
            for (let i = 1; i < P.length; i++) {
              if ((P[i][0] - P[i - 1][0]) * up < -1) {
                e.push(n + ' jerks');
                break;
              }
            }
            if (P.some((p, i) => i && p[2] < P[i - 1][2] - 0.02)) e.push(n + ': the close button blinks');
            if (P.some(p => Math.abs(p[3] - z[3]) > 6)) e.push(n + ': the close button does not ride with the window');
            byId('shut').click();
            await idle();
            await nap(100);
          };
        visit('hoax');
        await idle();
        await film('note', document.querySelector('#text-hoax .ref[data-k=reagan1]'), '.note');
        await film('photo', chapter.a.querySelector('figure>img[data-s]'), 'img');
        document.querySelector('#text-hoax .ref[data-k=reagan1]').click();
        await nap(500);
        return e;
      }),
    );
    await p.shot('card');
    const spotOf =
      "(() => { const b = byId('shut').querySelector('svg').getBoundingClientRect(), o = stage.firstElementChild.getBoundingClientRect(), s = getComputedStyle(byId('shut')), right = b.right - 4.5, want = Math.min(o.right, innerWidth - 20.5), gap = o.top - b.bottom; return Math.abs(right - want) > 1.5 || gap < 6 || gap > 14 ? `off by ${Math.round(right - want)}, gap ${Math.round(gap)}` : b.top < 0 ? 'above the screen' : +s.opacity < .99 ? 'not visible' : s.backgroundColor !== 'rgba(0, 0, 0, 0)' ? 'has a background' : ''; })()";
    await t('5.2', 'close button is over the right edge of the note', () => js(spotOf));
    await t('5.3', 'Escape closes the window', async () => {
      await p.key('Escape');
      return js("idle().then(() => view.hidden ? '' : 'stayed open')");
    });
    await t('5.1', 'a link in every chapter opens a window that fits the screen', () =>
      js(async () => {
        const e = [];
        for (const c of chapters) {
          visit(c.id);
          await idle();
          const l = [...c.a.querySelectorAll('.ref[data-k]')].find(x => noted(x));
          if (!l) continue;
          l.click();
          await nap(480);
          const n = stage.querySelector('.note'),
            r = n?.getBoundingClientRect();
          if (!n) e.push(c.id + ' did not open');
          else if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)
            e.push(c.id + ' does not fit');
          else if (
            !stage.querySelector('.credit a')?.href.startsWith('http') ||
            !stage.querySelector('.credit a').textContent.startsWith('Open ')
          )
            e.push(c.id + ' no source link');
          byId('shut').click();
          await idle();
          if (!view.hidden) e.push(c.id + ' did not close');
        }
        return e;
      }),
    );
    await t('5.4', 'Ctrl click does not open the window', () =>
      js(async () => {
        const l = [...chapter.a.querySelectorAll('.ref[data-k]')][0];
        let took = null;
        addEventListener(
          'click',
          e => {
            took = e.defaultPrevented;
            e.preventDefault();
          },
          { once: true },
        );
        l.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
        await nap(30);
        return took || !view.hidden ? 'the window opened' : '';
      }),
    );
    /* photos */
    await t('5.1', 'photo opens with its source and closes with the close button', async () => {
      const e = await js(async () => {
        visit('photos');
        await idle();
        const i = chapter.a.querySelector('figure>img[data-s]');
        i.scrollIntoView({ block: 'center' });
        await nap(150);
        const was = i.getBoundingClientRect();
        i.click();
        let first = null,
          gap = 0;
        for (const a = performance.now(); performance.now() - a < 500;) {
          await new Promise(requestAnimationFrame);
          const x = stage.querySelector(':scope>.pic');
          if (x && getComputedStyle(x).visibility === 'visible') first ??= x.getBoundingClientRect();
          else if (i.classList.contains('lent')) gap++;
        }
        await idle();
        const b = stage.querySelector(':scope>.pic');
        if (!b) return 'did not open';
        if (!first) return 'did not appear';
        if (gap) return 'the photo disappears for a moment';
        const end = b.getBoundingClientRect(),
          far = (a, b) =>
            Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2) +
            Math.abs(a.width - b.width);
        if (far(first, end) < 2 && far(was, end) > 20) return 'the photo flickers in its final place before it flies';
        const r = b.getBoundingClientRect();
        if (r.right > innerWidth + 1 || r.left < -1) return 'does not fit';
        if (!stage.querySelector('.credit')) return 'no source';
      });
      if (e) return e;
      const s = await js(spotOf);
      if (s) return 'close button: ' + s;
      await p.shot('photo');
      return js(
        "byId('shut').click(); idle().then(() => !view.hidden ? 'did not close' : [...chapter.a.querySelectorAll('img')].some(i => i.classList.contains('lent')) ? 'the photo in the article disappeared' : '')",
      );
    });
    /* slider */
    await t('4.7', 'comparison slider moves', async () => {
      const r = await js(async () => {
          const c = chapters.find(c => c.a.querySelector('.cmp'));
          visit(c.id);
          await idle();
          const x = c.a.querySelector('.cmp');
          x.scrollIntoView({ block: 'center' });
          await nap(150);
          const q = x.getBoundingClientRect();
          return [q.left, q.top, q.width, q.height];
        }),
        y = r[1] + r[3] / 2,
        x = k => r[0] + r[2] * k;
      await p.mouse('mousePressed', x(0.5), y, { button: 'left', buttons: 1, clickCount: 1 });
      await p.mouse('mouseMoved', x(0.25), y, { button: 'left', buttons: 1 });
      await p.mouse('mouseReleased', x(0.25), y, { button: 'left', clickCount: 1 });
      const at = await js("parseFloat(chapter.a.querySelector('.cmp .bar').style.left)");
      return Math.abs(at - 25) > 2 ? `stands at ${at}%` : '';
    });
    /* search */
    await t('6.1', 'search is empty until something is typed', () =>
      js(
        "openSearch(); idle().then(() => spot.hidden ? 'did not open' : results.children.length ? 'shows ' + results.children.length : '')",
      ),
    );
    await t('6.2', 'search finds words and shows no chapter picture on the left', () =>
      js(async () => {
        find.value = 'кубрик';
        showResults();
        await nap(60);
        const R = [...results.querySelectorAll('button')];
        if (R.length < 3) return 'found ' + R.length;
        if (!results.querySelector('mark')) return 'the word is not highlighted';
        find.value = 'ыыыыщщ';
        showResults();
        if (results.querySelector('button')) return 'finds nonsense';
        find.value = 'луноход';
        showResults();
      }),
    );
    await p.shot('search');
    await t('6.1', 'a search result opens its chapter and everything closes cleanly', () =>
      js(async () => {
        find.value = 'кубрик';
        showResults();
        await nap(50);
        [...results.querySelectorAll('button')][1].click();
        await nap(60);
        await idle();
        await nap(300);
        return !spot.hidden
          ? 'search did not close'
          : !chapter
            ? 'the chapter did not open'
            : document.body.classList.contains('seeking') || document.documentElement.classList.contains('seeking')
              ? 'a trace of search is left'
              : '';
      }),
    );
    await t('4.10', 'the list shows at most ten chapters and opens the right one', async () => {
      const e = await js(
        "visit('race'); idle().then(() => { scrollTo(0, 0); return nap(200); }).then(() => { byId('deck').click(); return nap(500); }).then(() => leaves.querySelectorAll('.leaf').length === chapters.length && !pan.hidden ? '' : 'chapters in the list: ' + leaves.querySelectorAll('.leaf').length)",
      );
      if (e) return e;
      const z = await js(
        "[...leaves.querySelectorAll('img')].filter(i => !i.src.startsWith(location.origin)).map(i => i.src).join()",
      );
      if (z) return 'icon from another site: ' + z;
      await p.shot('chapters');
      return js(
        "leaves.querySelector('.leaf').click(); nap(100).then(idle).then(() => nap(300)).then(() => currentAddress() === chapters[0].way || currentAddress() === chapters.at(-1).way ? '' : 'opened ' + currentAddress())",
      );
    });
    /* outline */
    if (!phone)
      await t('4.2', 'picture outlines are the same', async () => {
        const e = [],
          put = async s => {
            const r = await js(
              `(async () => { const i = ${s}; i.scrollIntoView({ block: 'center' }); await nap(150); const q = i.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; })()`,
            );
            await p.mouse('mouseMoved', r[0] - 3, r[1]);
            await p.mouse('mouseMoved', ...r);
            await nap(450);
          },
          ink = await js(
            "visit('photos'); idle().then(() => { const d = document.createElement('i'); d.style.color = 'var(--ink)'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; })",
          );
        await put("chapter.a.querySelector('figure>img')");
        const a = await js(
          "(() => { const c = getComputedStyle(chapter.a.querySelector('figure>img')); return [parseFloat(c.outlineWidth), c.outlineColor]; })()",
        );
        if (a[1] !== ink) e.push('no outline in the article: ' + a[1]);
        await js("visit(''); idle()");
        await put('PICS[middle()].a');
        const b = await js(
          "(() => { const a = document.querySelector('.flap.hot'), c = a && getComputedStyle(a, ':after'); return a ? [parseFloat(c.borderTopWidth), painter.works ? PICS[middle()].h : +c.opacity, c.borderTopColor] : [0, 0]; })()",
        );
        if (b[1] < 0.99) e.push('no outline on the home page');
        if (Math.abs(a[0] - b[0]) > 0.5) e.push(`in the article ${a[0]}, on the home page ${b[0]}`);
        await p.mouse('mouseMoved', 5, 5);
        await nap(400);
        return e;
      });
    if (!phone)
      await t(
        '5.6',
        'photos with arrows grow, answer and open like a single photo, the arrows can be pressed',
        async () => {
          const e = [],
            get = () =>
              js(
                "(() => { const w = chapter.a.querySelector('.reel'), f = w.parentNode, c = getComputedStyle(w), m = x => rectOf(x).slice(0, 2); return { k: w.getBoundingClientRect().width / w.offsetWidth, rim: c.outlineColor, says: m(f.querySelector('.says')), l: m(f.querySelector('.turn.l')), r: m(f.querySelector('.turn.r')), lab: m(f.querySelector('.lab')), n: f.querySelector('.lab').textContent }; })()",
              );
          await js(
            "visit(chapters.find(c => c.a.querySelector('.reel')).id); idle().then(() => { chapter.a.querySelector('.reel').scrollIntoView({ block: 'center' }); return nap(300); })",
          );
          await p.mouse('mouseMoved', 5, 5);
          await nap(450);
          const a = await get(),
            [x, y, W, H] = await js("rectOf(chapter.a.querySelector('.reel'))");
          await p.mouse('mouseMoved', x + W / 2, y + H / 2);
          await nap(500);
          const b = await get();
          if (Math.abs(b.k - 1.02) > 0.002) e.push('grows to ' + b.k.toFixed(3));
          if (b.rim === a.rim) e.push('no outline');
          if (Math.abs(b.says[1] - a.says[1] - 11) > 0.6) e.push('the caption does not move down');
          const edge = (W * 0.02) / 2;
          if (b.l[0] - a.l[0] > -edge - 3 || b.r[0] - a.r[0] < edge + 3) e.push('the arrows do not move along');
          if (b.lab[0] - a.lab[0] > -edge - 3) e.push('the counter does not move along');
          /* an arrow under the mouse: the photo stays grown and changes */
          await p.click(b.r[0] + 22, b.r[1] + 22);
          await nap(700);
          const c = await get();
          if (c.n === b.n) e.push('the arrow does not work on a grown photo');
          if (Math.abs(c.k - 1.02) > 0.002) e.push('over an arrow it is not grown');
          /* a click opens the photo that is seen, and it comes home to its place at rest */
          await p.click(x + W / 2, y + H / 2);
          await js('idle()');
          const o = await js(
            "[!view.hidden && !!stage.querySelector('canvas')?.width, chapter.a.querySelector('.reel .on').classList.contains('lent'), rectOf(chapter.a.querySelector('.reel'))[2]]",
          );
          if (!o[0]) e.push('a click does not open it');
          if (!o[1]) e.push('its place does not get empty');
          if (Math.abs(o[2] - W) > 0.6) e.push('its place is not as large as at rest');
          await p.key('Escape');
          await js('idle()');
          await p.mouse('mouseMoved', 5, 5);
          await nap(500);
          /* closed right after the press: the class of the press is still there, and the place has to be as large as at rest (bug 140) */
          const pressed = await js(
            "[chapter.a.querySelector('.reel .on'), chapters[0].a.querySelector('figure>img')].map(i => { i.classList.add('pressed', 'lent'); const s = getComputedStyle(i.closest('.reel') || i).scale; i.classList.remove('pressed', 'lent'); return s; })",
          );
          if (pressed.some(x => x !== 'none')) e.push('the empty place is still pressed: ' + pressed);
          const d = await get();
          if (Math.abs(d.k - 1) > 0.001 || Math.abs(d.says[1] - a.says[1]) > 0.6) e.push('does not come back');
          return e;
        },
      );
    /* theme */
    await t('1.3', 'light and dark theme', () =>
      js(async () => {
        visit('race');
        await idle();
        const c = () => getComputedStyle(document.body).backgroundColor,
          a = c();
        if (a !== 'rgb(255, 255, 255)') return 'background ' + a;
        byId('theme').click();
        await nap(600);
        const b = [c(), getComputedStyle(root).backgroundColor],
          ink = getComputedStyle(chapter.a.querySelector('p:not(.no)')).color;
        const lum = s => {
          const m = s.match(/[\d.]+/g).map(Number);
          return m[0] + m[1] + m[2];
        };
        if (Math.min(...b.filter(x => !/, 0\)$/.test(x)).map(lum)) > 200)
          return 'the background did not get dark: ' + b;
        if (lum(ink) < 500) return 'dark text on dark';
        if (localStorage.look !== 'dark') return 'the choice was not saved';
      }),
    );
    await js('scrollTo(0, 0)');
    await p.shot('chapter dark');
    await t('1.3', 'the theme switches back', () =>
      js(async () => {
        byId('theme').click();
        await nap(600);
        const ok = !root.dataset.theme;
        return !ok ? 'stayed dark' : localStorage.look ? 'the device theme is not followed again' : '';
      }),
    );
    await t('1.8', 'no console errors', () => [...new Set(p.errors)]);
    await p.close();
  };
  /* frames are compared here, so it runs when nothing else does */
  const fastPresses = async (tag, w, h, phone) => {
    const p = await open(w, h, phone),
      js = p.js;
    await p.load();
    await test('2.21', `${tag}: very fast presses on a photo never cut a motion`, async () => {
      const [x, y] = await js(async () => {
        visit('flight');
        await idle();
        const i = chapter.a.querySelector('figure>img');
        i.scrollIntoView({ block: 'center' });
        await nap(300);
        window.F = [];
        window.fl = 0;
        (function l() {
          const o = !view.hidden && !stage.matches('.wait') && stage.querySelector('.pic');
          F.push([performance.now(), (o || i).getBoundingClientRect().width, !!o]);
          fl = requestAnimationFrame(l);
        })();
        const r = i.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      });
      for (let i = 0; i < 12; i++) {
        if (phone) await p.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        else await p.mouse('mousePressed', x, y, { button: 'left', clickCount: 1 });
        await nap(30);
        if (phone) await p.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        else await p.mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 });
        await nap(90);
      }
      await nap(700);
      return js(async () => {
        cancelAnimationFrame(fl);
        closeViewer();
        await idle();
        /* a press makes the photo 4.5 percent smaller, by 1 or 2 percent in a frame. Almost all of it in one frame is a cut */
        return F.slice(1).flatMap(([t, w, o], i) => {
          const [t0, w0, o0] = F[i];
          return t - t0 < 25 && !(o && o0) && Math.abs(w - w0) / w0 > 0.035
            ? [`${Math.round(w0)} to ${Math.round(w)} in one frame`]
            : [];
        });
      });
    });
    await p.close();
  };
  const taps = async (tag, w, h, phone) => {
    const p = await open(w, h, phone),
      t = (r, name, f) => test(r, `${tag}: ${name}`, f),
      { js } = p;
    await p.load();
    if (!phone) {
      await t('7.7', 'every caption ends with a period', () =>
        js(() =>
          [...new Set([...document.querySelectorAll('.ch [data-cap]')].map(x => x.dataset.cap.trim()))]
            .filter(c => c && !/[.!?…]»?$/.test(c))
            .map(c => c.slice(0, 60)),
        ),
      );
      await t('6.10', 'selected text has no gray gaps at the ends of a link', async () => {
        const e = [];
        await js("visit('flight'); idle()");
        const c = JSON.parse(
          await js(async () => {
            const l = [...chapter.a.querySelectorAll('.ref[data-k]')].find(
                x => x.closest('p') && x.getClientRects().length > 1,
              ),
              q = l.closest('p');
            l.scrollIntoView({ block: 'center' });
            getSelection().selectAllChildren(q);
            await nap(300);
            window.tint = getComputedStyle(l).backgroundColor.match(/\d+/g).map(Number);
            const r = q.getBoundingClientRect();
            return JSON.stringify({ x: r.left, y: r.top + scrollY, width: r.width, height: r.height, scale: 1 });
          }),
        );
        const shot = (await p.cmd('Page.captureScreenshot', { format: 'png', clip: c })).data,
          n = await js(
            `(async () => { const b = new Image(); b.src = 'data:image/png;base64,${shot}'; await b.decode(); const c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d'); x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, b.width, b.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (tint.every((v, k) => Math.abs(d[i + k] - v) < 3)) n++; getSelection().removeAllRanges(); return n; })()`,
          );
        if (n > 40) e.push(n + ' pixels of the link stay gray');
        return e;
      });
    }
    await t('6.7', 'while the page is dimmed a press only brings it back, the next one works', async () => {
      const e = [],
        press = async ([x, y]) => {
          if (phone) {
            await p.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
            await p.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          } else await p.click(x, y);
          await nap(700);
        },
        look = () => js(() => [view.hidden, bodyClass.contains('glowing'), chapter?.id, bodyClass.contains('fanned')]);
      for (const what of ['.ref[data-k]', '#deck', '#logo']) {
        const at = await js(
          `(async () => { const what = ${JSON.stringify(what)};
            closeViewer(); await idle(); visit('race'); await idle();
            openSearch(); find.value = 'луна'; showResults(); results.querySelector('button').click();
            for (const s = performance.now(); !document.querySelector('.hit.lit') && performance.now() - s < 3000; ) await nap(10);
            const r = [...(what[0] === '#' ? document : chapter.a).querySelectorAll(what)].map(x => x.getClientRects()[0]).find(r => r && r.width && r.top > 70 * (what[0] !== '#') && r.bottom < innerHeight - 20 * (what[0] !== '#'));
            return r && [r.left + r.width / 2, r.top + r.height / 2]; })()`,
        );
        if (!at) {
          e.push(what + ' is not on the screen');
          continue;
        }
        const was = await look();
        if (!was[1]) e.push(what + ': the page was not dimmed');
        await press(at);
        const then = await look();
        if (then[1]) e.push(what + ': the press did not bring the page back');
        if (then[0] !== was[0] || then[2] !== was[2] || then[3] !== was[3])
          e.push(what + ' was pressed on a dimmed page');
        await press(at);
        const last = await look();
        if (last[0] === was[0] && last[2] === was[2] && last[3] === was[3]) e.push(what + ' does not work after that');
        if (what === '#deck') await press(at);
      }
      return e;
    });
    await t('2.12', 'a photo that is held stays pressed and opens in one motion, it can not be dragged', async () => {
      const [x, y] = await js(async () => {
        visit('flight');
        await idle();
        const i = chapter.a.querySelector('figure>img');
        i.scrollIntoView({ block: 'center' });
        await nap(300);
        window.F = [];
        window.fl = 0;
        (function l() {
          F.push(
            ((!view.hidden && stage.className !== 'wait' && stage.querySelector('.pic')) || i).getBoundingClientRect()
              .width,
          );
          fl = requestAnimationFrame(l);
        })();
        const r = i.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      });
      if (phone) await p.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      else await p.mouse('mousePressed', x, y, { button: 'left', clickCount: 1 });
      await nap(800);
      if (phone) await p.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      else await p.mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 });
      await nap(800);
      return js(async () => {
        cancelAnimationFrame(fl);
        const e = [],
          low = F.indexOf(Math.min(...F));
        if (view.hidden) e.push('it does not open');
        if (F.some((v, k) => k && k <= low && v > F[k - 1] + 0.5)) e.push('it grows while it is held');
        if (F.some((v, k) => k > low && v < F[k - 1] - 0.5))
          e.push(
            'it shrinks again on the way ' +
              F.filter((v, k) => k > low && Math.abs(v - F[k - 1]) > 0.4)
                .map(v => v.toFixed(1))
                .join(' '),
          );
        const d = new DragEvent('dragstart', { bubbles: true, cancelable: true });
        last.dispatchEvent(d);
        if (!d.defaultPrevented) e.push('it can be dragged');
        closeViewer();
        await idle();
        return e;
      });
    });
    await t('5.6', 'photos and windows open on every click, even in a row and while closing', () =>
      js(async () => {
        const e = [],
          seen = n => {
            let o = 1;
            for (let x = n; x; x = x.parentElement) {
              const c = getComputedStyle(x);
              if (c.visibility === 'hidden' || c.display === 'none') return 0;
              o *= +c.opacity;
            }
            return o;
          },
          ok = w => {
            const n = stage.firstElementChild,
              r = n?.getBoundingClientRect();
            if (view.hidden || !n) e.push(w + ': did not open');
            else if (seen(n) < 0.99) e.push(w + ': opened invisible');
            else if (Math.abs(r.left + r.width / 2 - innerWidth / 2) > 2) e.push(w + ': off center');
          };
        visit('photos');
        await idle();
        const I = [...chapter.a.querySelectorAll('figure>img')].slice(0, 3),
          l = [...chapter.a.querySelectorAll('.ref[data-k]')].find(x => noted(x));
        I[0].scrollIntoView({ block: 'center' });
        await Promise.all(
          I.map(i => {
            i.loading = 'eager';
            return i.decode().catch(() => 0);
          }),
        );
        for (const [ms, name] of [
          [0, 'right after closing'],
          [40, 'after 40 ms'],
          [120, 'after 120 ms'],
          [230, 'after 230 ms'],
          [400, 'after 400 ms'],
        ])
          for (const [x, y] of [
            [I[0], I[0]],
            [I[0], l],
            [l, I[1]],
            [l, l],
          ]) {
            x.click();
            await nap(ms + 30);
            byId('shut').click();
            await nap(ms);
            const old = view.hidden ? null : stage.firstElementChild,
              fresh = () => stage.firstElementChild !== old && stage.firstElementChild;
            y.click();
            /* the window before gets home first (bug 107). Other tabs can keep the computer busy, so we wait up to a second and a half instead of looking at one moment */ for (
              const a = performance.now();
              performance.now() - a < 1500 && !(fresh() && seen(fresh()) > 0.99);
            )
              await nap(20);
            await nap(300);
            ok((x === l ? 'window' : 'photo') + ', then ' + (y === l ? 'window' : 'photo') + ', ' + name);
            byId('shut').click();
            await idle();
            await nap(40);
            if (!view.hidden) e.push('did not close ' + name);
          }
        if (document.querySelector('.lent')) e.push('the photo in the article stayed empty');
        return [...new Set(e)];
      }),
    );
    /* a click with a real pointer: nothing covers the photo while the window closes */
    await t('5.6', 'a click while closing is not lost', async () => {
      const c = await js(
        "(async () => { const i = chapter.a.querySelector('figure>img'); i.scrollIntoView({ block: 'center' }); await nap(200); const r = i.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()",
      );
      await p.click(...c);
      await js('idle()');
      await p.key('Escape');
      await nap(60);
      await p.click(...c);
      return js(
        "nap(600).then(() => { const r = view.hidden ? 'the click was lost' : ''; if (!r) byId('shut').click(); return idle().then(() => r); })",
      );
    });
    await t('5.6', 'photos switch without showing the background', () =>
      js(async () => {
        const c = chapters.find(c => c.a.querySelector('.reel'));
        visit(c.id);
        await idle();
        const w = c.a.querySelector('.reel');
        w.scrollIntoView({ block: 'center' });
        const P = [...w.querySelectorAll('img')];
        await nap(200);
        w.querySelector('.turn.r').click();
        let low = 1;
        for (const a = performance.now(); performance.now() - a < 700;) {
          await new Promise(requestAnimationFrame);
          low = Math.min(low, 1 - P.reduce((q, i) => q * (1 - +getComputedStyle(i).opacity), 1));
        }
        return !P[1].classList.contains('on')
          ? 'did not switch'
          : low < 0.9
            ? 'the background shows through: ' + low.toFixed(2)
            : '';
      }),
    );
    await t('1.8', 'no console errors with fast clicks', () => [...new Set(p.errors)]);
    await p.close();
  };
  /* reading place, theme of the device, hints, search and the header: each needs a page of its own */
  const habits = async (tag, w, h, phone) => {
    const p = await open(w, h, phone),
      t = (r, name, f) => test(r, `${tag}: ${name}`, f),
      { js } = p;
    await p.load();
    await t('10.1', 'the theme is the same as on the device', async () => {
      const c = () => js('nap(450).then(() => getComputedStyle(document.body).backgroundColor)'),
        set = v => p.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: v }] });
      await set('dark');
      const a = await c();
      await p.load();
      const b = await c();
      await set('light');
      const d = await c();
      return a !== 'rgb(18, 18, 18)'
        ? 'did not follow while open: ' + a
        : b !== a
          ? 'did not open dark: ' + b
          : d !== 'rgb(255, 255, 255)'
            ? 'did not return: ' + d
            : '';
    });
    await t(
      '4.14',
      'the chapter list shows at most ten, scrolls with the hand and shows that there is more',
      async () => {
        await js("visit('race'); idle().then(() => { byId('deck').click(); return nap(700); })");
        const now = () =>
            js(
              "({ full: chapters.filter(c => new DOMMatrix(getComputedStyle(c.leaf).transform).a > .97).map(c => c.no), small: chapters.filter(c => listed(c) && new DOMMatrix(getComputedStyle(c.leaf).transform).a < .9).map(c => c.no), r: rowNow(), y: chapters[4].leaf.querySelector('.tile').getBoundingClientRect().top, tied: scrollDriven, open: bodyClass.contains('fanned') })",
            ),
          a = await now(),
          e = [];
        if (a.full[0] !== 1 || a.full.length > 10 || a.full.length < (phone ? 4 : 6)) e.push('starts with ' + a.full);
        if (!a.small.length) e.push('no small rows under the last one');
        if (!a.tied) e.push('the code moves the rows, not the browser');
        /* bug 92: the browser draws a chapter as large as the largest scale in its animation, only then slanted letters are sharp */
        const fine = await js(
          '[new DOMMatrix(chapters[0].tie.effect.getKeyframes().at(-1).transform).a, drawScale(), devicePixelRatio, new DOMMatrix(getComputedStyle(chapters[0].leaf).transform).a].join()',
        );
        const [far, want, dpr] = fine.split(',').map(Number);
        if (Math.abs(far - want) > 0.05 || (dpr < 2.5 && want < 1.5))
          e.push('the chapters are drawn without spare pixels: ' + fine);
        if (phone) {
          const T = (type, y) =>
            p.cmd('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: 250, y }] });
          await T('touchStart', 600);
          for (let i = 1; i < 8; i++) {
            await T('touchMove', 600 - i * 10);
            await nap(16);
          }
          await nap(40);
          const m = await now();
          /* the first pixels tell the browser that this is a scroll and not a tap */
          if (a.y - m.y < 52 || a.y - m.y > 74) e.push(`the finger moved 70, the row ${Math.round(a.y - m.y)}`);
          for (let i = 8; i < 30; i++) {
            await T('touchMove', 600 - i * 12);
            await nap(12);
          }
          await T('touchEnd');
          await T('touchStart', 600);
          for (let i = 1; i < 30; i++) {
            await T('touchMove', 600 - i * 12);
            await nap(12);
          }
          await T('touchEnd');
        } else
          for (let i = 0; i < 40; i++) {
            await p.cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 1300, y: 500, deltaX: 0, deltaY: 30 });
            await nap(10);
          }
        await nap(900);
        const b = await now();
        if (b.full.at(-1) !== 14) e.push('ends with ' + b.full);
        if (b.r > 0.01) e.push('stops before the end');
        if (!b.open) e.push('the list closed');
        await js('closeList(); nap(500)');
        return e;
      },
    );
    await t('4.15', 'the chapter list comes out of its button and goes back into it', () =>
      js(async () => {
        const b = deck.getBoundingClientRect(),
          x = b.left + 23,
          y = b.top + 23,
          far = () =>
            Math.max(
              ...chapters
                .filter(c => listed(c))
                .map(c => {
                  const r = c.leaf.querySelector('.tile').getBoundingClientRect();
                  return Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
                }),
            ),
          P = [],
          film = async ms => {
            const L = [];
            for (const a = performance.now(); performance.now() - a < ms;) {
              await new Promise(requestAnimationFrame);
              if (!pan.hidden) L.push(far());
            }
            return L;
          };
        deck.click();
        const A = await film(600);
        deck.click();
        const B = await film(500),
          e = [];
        if (A[0] > innerHeight * 0.3) e.push('does not start at the button: ' + Math.round(A[0]));
        if (B.at(-1) > 14) e.push('does not end at the button: ' + Math.round(B.at(-1)));
        if (B.some((v, i) => i && v > B[i - 1] + 1)) e.push('closing jerks');
        return e;
      }),
    );
    await t('10.4', 'the one reset shows the slow first opening again, also when a chapter was left open', async () => {
      await js(
        `localStorage.places = JSON.stringify({ moon: { id: 'flight', i: 3, k: .1, at: Date.now() } }); localStorage.look = 'dark'; localStorage.start = 1; chapter = null`,
      );
      await p.load('moon/#flight');
      const slow = () =>
          js(
            "visit(''); idle().then(async () => { const to = chapterAt('moon/').id; visit('moon/'); while (!bodyClass.contains('sliding')) await nap(5); const ms = main.getAnimations()[0].effect.getTiming().duration; await idle(); return [to, ms, root.dataset.theme]; })",
          ),
        a = await slow(),
        b = await slow();
      await js("localStorage.removeItem('look')");
      await p.load();
      return a[0] !== 'race'
        ? 'the place stayed'
        : a[1] < 700
          ? 'opens quickly: ' + a[1]
          : b[1] > 700
            ? 'slow the second time too'
            : a[2] !== 'dark'
              ? 'the theme is lost'
              : '';
    });
    await t('10.4', 'the reading place is forgotten after a week', async () => {
      const at = async days => {
        await js(
          `localStorage.places = JSON.stringify({ moon: { id: 'flight', i: 3, k: .1, at: Date.now() - ${days} * 864e5 } }); chapter = null`,
        );
        await p.load();
        return js("chapterAt('moon/').id");
      };
      await js("visit(''); idle()");
      const a = await at(6),
        b = await at(8);
      return a !== 'flight' ? 'forgotten after 6 days' : b !== 'race' ? 'kept after 8 days' : '';
    });
    await t('2.4', 'the text does not jump at the end of a page when leaving and returning', () =>
      js(async () => {
        const e = [];
        for (const id of ['flight', 'unknown']) {
          visit(id);
          await idle();
          scrollTo(0, 1e6);
          await nap(350);
          const x = [...chapter.a.children].at(-2),
            track = async f => {
              const R = [];
              let on = true;
              (function l() {
                const r = x.getBoundingClientRect();
                if (r.height) R.push(r.top);
                on && requestAnimationFrame(l);
              })();
              f();
              await nap(1200);
              on = false;
              return R;
            };
          const a = x.getBoundingClientRect().top,
            out = await track(() => visit(''));
          if (Math.abs(out[1] - a) > 6) e.push(`${id}: leaving starts with a jump of ${Math.round(out[1] - a)}`);
          stopAt({ id, i: x.parentNode.children.length - 2, k: 0.9 });
          const back = await track(() => visit(id)),
            z = back.at(-1);
          const i = back.findIndex(v => Math.abs(v - z) < 1.2);
          if (
            back.slice(i).some(v => Math.abs(v - z) > 1.5) ||
            back.slice(1, i).some((v, j, L) => j && v > L[j - 1] + 2)
          )
            e.push(id + ': arriving ends with a jump');
          visit('');
          await idle();
        }
        return e;
      }),
    );
    if (phone)
      await t('1.11', 'buttons do not lie on text', () =>
        js(async () => {
          const e = [],
            hit = (b, r) => r.width && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top;
          visit('');
          await idle();
          for (const s of about.querySelectorAll('b,time,span span'))
            if (hit(deck.getBoundingClientRect(), s.getBoundingClientRect())) e.push('home page: ' + s.textContent);
          visit('flight');
          await idle();
          for (let i = 0; i < 12; i++) {
            scrollBy(0, 60);
            await nap(20);
          }
          await nap(500);
          if (+getComputedStyle(deck).opacity || getComputedStyle(deck).visibility !== 'hidden')
            e.push('stay on the text while reading down');
          scrollTo(0, 1e6);
          await nap(700);
          scrollBy(0, -60);
          await nap(700);
          if (+getComputedStyle(deck).opacity) e.push('the menu covers the way to the next chapter');
          scrollBy(0, -400);
          await nap(700);
          if (+getComputedStyle(deck).opacity < 1) e.push('do not return');
          openSearch();
          await idle();
          await nap(300);
          /* the theme button goes with the keyboard (bug 130). The keyboard is played, the same way as Safari tells about it: the height it will have at the start of its way up, the lost focus at the start of its way down and the height only at the end */
          let high = innerHeight;
          Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => high });
          const keys = h => {
              high = innerHeight - h;
              visualViewport.dispatchEvent(new Event('resize'));
            },
            theme = byId('theme'),
            film = async (n, act) => {
              const P = [];
              act();
              for (const a = performance.now(); performance.now() - a < 900;) {
                await new Promise(requestAnimationFrame);
                const r = theme.getBoundingClientRect(),
                  s = getComputedStyle(theme);
                P.push([performance.now() - a, r.top, r.left]);
                if (+s.opacity < 0.98 || s.visibility === 'hidden' || r.bottom > innerHeight)
                  e.push(n + ': the theme button leaves the screen');
              }
              const [from, to] = [P[0][1], P.at(-1)[1]],
                half = P.find(q => Math.abs(q[1] - from) > Math.abs(to - from) / 2);
              if (P.some(q => Math.abs(q[2] - P[0][2]) > 1)) e.push(n + ': it moves sideways');
              if (!half || half[0] > 170) e.push(`${n}: it comes late, half of the way after ${half?.[0]}`);
              if (P.some((q, k) => k && (q[1] - P[k - 1][1]) * (to - from) < -1))
                e.push(n + ': it turns around on the way');
              return innerHeight - theme.getBoundingClientRect().bottom;
            };
          await nap(700);
          if (getComputedStyle(deck).visibility !== 'hidden') e.push('search has a cross');
          const low = innerHeight - theme.getBoundingClientRect().bottom;
          if (low < 0 || low > 40) e.push('in search the theme button is not at the bottom');
          if (innerWidth - theme.getBoundingClientRect().right > 40)
            e.push('in search the theme button is not on the right');
          find.focus();
          await nap(50);
          if (Math.abs((await film('the keyboard comes', () => keys(300))) - low - 300) > 1)
            e.push('it is not over the keyboard');
          const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
          theme.dispatchEvent(press);
          if (!press.defaultPrevented) e.push('the theme button closes the keyboard');
          if (
            Math.abs(
              (await film('the keyboard goes', () => {
                find.blur();
                setTimeout(keys, 400, 0);
              })) - low,
            ) > 1
          )
            e.push('it does not come back down');
          /* a focus without a keyboard: nothing moves (bug 145) */
          keys(0);
          await nap(500);
          find.focus();
          for (let i = 0; i < 40; i++) {
            await new Promise(requestAnimationFrame);
            if (Math.abs(innerHeight - theme.getBoundingClientRect().bottom - low) > 1)
              e.push('without a keyboard the theme button jumps');
          }
          delete visualViewport.height;
          /* the article under search stays where it is */
          const pull = new Event('touchmove', { bubbles: true, cancelable: true });
          pull.touches = [{ clientX: 100, clientY: 300 }];
          spot.dispatchEvent(pull);
          if (!pull.defaultPrevented) e.push('the article moves behind search');
          closeSearch();
          await nap(400);
          if (getComputedStyle(chapter.a).paddingBottom.replace('px', '') > 60)
            e.push('a large empty place at the end of the page');
          return e;
        }),
      );
    await t('6.6', 'from the chapters to search the background stays white', async () => {
      await js("visit('race'); idle().then(() => { deck.click(); return nap(700); })");
      return js(async () => {
        byId('ask').click();
        let low = 1;
        for (const a = performance.now(); performance.now() - a < 600;) {
          await new Promise(requestAnimationFrame);
          low = Math.min(
            low,
            1 - (1 - +getComputedStyle(spot).opacity) * (1 - (veil.hidden ? 0 : +getComputedStyle(veil).opacity)),
          );
        }
        closeSearch();
        await idle();
        await nap(80);
        return low < 0.95 ? 'the article shows through: ' + low.toFixed(2) : '';
      });
    });
    await t('3.4', 'the home page is one screen with four equal spaces', () =>
      js(async () => {
        visit('');
        await idle();
        await nap(100);
        const s = parseFloat(getComputedStyle(bigTitle).fontSize),
          c = parseFloat(getComputedStyle(about.firstChild).fontSize),
          r = bigTitle.getBoundingClientRect(),
          p = byId('row').getBoundingClientRect(),
          a = about.getBoundingClientRect(),
          G = [
            r.top + s * 0.115,
            p.top - r.bottom + s * 0.105,
            a.top - p.bottom + c * 0.2,
            innerHeight - a.bottom + 5 - parseFloat(getComputedStyle(cover).paddingBottom),
          ].map(Math.round),
          e = [];
        if (Math.max(...G) - Math.min(...G) > 2) e.push('spaces ' + G);
        if (root.scrollHeight > innerHeight) e.push('scrolls by ' + (root.scrollHeight - innerHeight));
        return e;
      }),
    );
    await t('10.3', 'the article opens where the reader stopped', async () => {
      const a = await js(
        "(async () => { visit('flight'); await idle(); const x = [...chapter.a.querySelectorAll('.run p')][7]; scrollTo(0, scrollY + x.getBoundingClientRect().top - 60); await nap(350); return scrollY; })()",
      );
      await js("visit(''); idle()");
      await js('visit(addressOfLink(PICS[0].a)); idle()');
      const b = await js("[chapter?.id, scrollY, main.style.cssText].join('|')");
      if (b.split('|')[0] !== 'flight' || Math.abs(b.split('|')[1] - a) > 3 || b.split('|')[2])
        return `stopped at ${a}, returned to ${b}`;
      await js("visit(''); idle()");
      await p.load();
      await js("document.querySelector('.flap').click(); idle()");
      const c = await js('[chapter?.id, scrollY].join("|")');
      return c.split('|')[0] !== 'flight' || Math.abs(c.split('|')[1] - a) > 3
        ? `after opening the site again ${c} instead of ${a}`
        : '';
    });
    await t('6.4', 'a search result on the home page opens the article from below and stops at the word', () =>
      js(async () => {
        visit('');
        await idle();
        byId('deck').click();
        await idle();
        find.value = 'луноход';
        showResults();
        await nap(60);
        [...results.querySelectorAll('button')][1].click();
        /* a busy computer: the way begins when its photo is drawn (2.14) */
        for (const s = performance.now(); !transition && performance.now() - s < 1500;) await nap(4);
        const a = performance.now();
        await nap(30);
        const y = new DOMMatrix(getComputedStyle(main).transform).f,
          early = document.querySelectorAll('.pale').length,
          wet = document.querySelector('.hit');
        /* the search that leaves and the buttons get pale too, the logo doesn't (bug 133) */
        await nap(180);
        const light = ['.panel', '#dock'].filter(x => +getComputedStyle(document.querySelector(x)).opacity > 0.3),
          name = +getComputedStyle(logo).opacity;
        while (transition) await new Promise(requestAnimationFrame);
        const d = performance.now() - a,
          m = document.querySelector('.hit'),
          q = m?.getBoundingClientRect();
        const e = [];
        if (wet) e.push('the orange comes before the page has arrived');
        if (y < innerHeight / 2) e.push('does not come from below');
        if (!early) e.push('the text is not pale from the start');
        if (light.length) e.push(light + ' stay bright');
        if (name < 0.95) e.push('the logo gets pale');
        if (d < 430 || d > 850) e.push(Math.round(d) + ' ms');
        if (!m) e.push('the word is not marked');
        else if (q.top < 0 || q.bottom > innerHeight) e.push('the word is off the screen');
        if (!spot.hidden || main.style.cssText) e.push('traces are left');
        await nap(450);
        const o = m && getComputedStyle(m);
        if (
          o?.backgroundColor !== 'rgb(255, 181, 71)' ||
          /* the last thousandths of the curve are less than a pixel */ !(o.clipPath.match(/[\d.]+/g) || [9]).every(
            x => +x < 0.1,
          )
        )
          e.push('the word is not orange: ' + o?.clipPath);
        await nap(450);
        if (!document.querySelector('.pale')) e.push('the mark goes away too soon');
        await nap(1300);
        if (document.querySelector('.hit,.pale,.clear')) e.push('the mark stays');
        return e;
      }),
    );
    await t('6.5', 'search stands where the chapter title stands', () =>
      js(async () => {
        visit('race');
        await idle();
        scrollTo(0, 0);
        const a = chapter.a.querySelector('h1').getBoundingClientRect();
        openSearch();
        await idle();
        const b = find.getBoundingClientRect(),
          s = getComputedStyle(find).fontSize === getComputedStyle(chapter.a.querySelector('h1')).fontSize;
        closeSearch();
        await idle();
        await nap(100);
        const oneLine = parseFloat(getComputedStyle(find).fontSize) * 1.09;
        return !s
          ? 'another size'
          : Math.abs(a.left - b.left) > 1 || Math.abs(a.top + oneLine / 2 - b.top - b.height / 2) > 1.5
            ? `off by ${Math.round(b.left - a.left)}, ${Math.round(b.top + b.height / 2 - a.top - oneLine / 2)}`
            : '';
      }),
    );
    await t('4.12', 'the header hides when reading down and returns after a short move up, evenly', () =>
      js(async () => {
        visit('flight');
        await idle();
        const go = async (d, n) => {
            for (let i = 0; i < n; i++) {
              scrollBy(0, d);
              await nap(30);
            }
          },
          away = () => bodyClass.contains('away'),
          e = [];
        await go(60, 14);
        if (!away()) e.push('did not hide');
        await go(-8, 3);
        if (!away()) e.push('returned after a small move');
        await go(60, 4);
        await nap(400);
        const P = [];
        scrollBy(0, -40);
        for (const a = performance.now(); performance.now() - a < 600;) {
          await new Promise(requestAnimationFrame);
          P.push(document.querySelector('.head').getBoundingClientRect().top);
        }
        if (away() || P.at(-1)) e.push('did not return');
        if (new Set(P.map(Math.round)).size < 7 || P.some((v, i) => i && v < P[i - 1] - 0.5)) e.push('comes in steps');
        return e;
      }),
    );
    await t(
      '1.13',
      'the site icon has no background, is black in a light theme and white in a dark one, at two addresses',
      async () => {
        const set = v =>
            p.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: v }] }),
          look = () =>
            js(async () => {
              await nap(100);
              const out = [],
                L = [...document.querySelectorAll('link[rel*=icon]')];
              for (const l of L) {
                const i = new Image();
                i.src = l.href;
                if (
                  await i.decode().then(
                    () => 0,
                    () => 1,
                  )
                ) {
                  out.push([l.rel, l.href, 'does not load']);
                  continue;
                }
                const c = document.createElement('canvas'),
                  x = c.getContext('2d');
                c.width = c.height = 48;
                x.drawImage(i, 0, 0, 48, 48);
                const d = x.getImageData(0, 0, 48, 48).data;
                let ink = 0,
                  light = 0;
                for (let k = 0; k < d.length; k += 4)
                  if (d[k + 3] > 250) {
                    ink++;
                    light += d[k] / 255;
                  }
                out.push([
                  l.rel,
                  l.href,
                  d[(48 + 1) * 4 + 3] || d[(48 + 46) * 4 + 3]
                    ? 'has a background'
                    : light / ink > 0.9
                      ? 'white'
                      : light / ink < 0.4
                        ? 'black'
                        : 'gray',
                ]);
              }
              return out;
            });
        const e = [],
          seen = {};
        for (const [v, want] of [
          ['light', 'black'],
          ['dark', 'white'],
          ['light', 'black'],
        ]) {
          await set(v);
          const r = await look();
          if (r.length < 2) e.push('icon links are missing');
          for (const [rel, href, c] of r)
            if (rel === 'icon') {
              if (c !== want) e.push(v + ' theme: ' + href + ' is ' + c);
              if (seen[href] && seen[href] !== v) e.push('one address for both themes: ' + href);
              seen[href] = v;
            } else if (c === 'does not load') e.push(href + ' ' + c);
        }
        const sizes = await js(async () => {
          const b = new DataView(await (await fetch(document.querySelector('link[rel=icon]').href)).arrayBuffer());
          return b.getUint32(0, true) === 65536
            ? Array.from({ length: b.getUint16(4, true) }, (_, i) => b.getUint8(6 + i * 16))
            : [];
        });
        if (![16, 32, 48].every(n => sizes.includes(n)))
          e.push('the icon has no drawing of its own for a browser tab: ' + sizes);
        return e;
      },
    );
    await t('4.12', 'the logo is in the center', () =>
      js(() => {
        const r = byId('logo').getBoundingClientRect(),
          d = r.left + r.width / 2 - document.documentElement.clientWidth / 2;
        /* the thin lines of the small letters must fill about one pixel, or they are only gray (bug 147) */
        const bold = +getComputedStyle(byId('logo')).getPropertyValue('--bold');
        return Math.abs(d) > 1
          ? 'off by ' + Math.round(d)
          : devicePixelRatio === 1 && bold < 18
            ? 'the thin lines are too thin for this screen: ' + bold
            : '';
      }),
    );
    await t(
      '4.12',
      'the title and the logo change into each other without a jump: the first and the last frame are the same letters',
      () =>
        js(async () => {
          const e = [];
          await whenDecoded(photosSeenFirst(chapters[0]), 3000);
          /* the size of the letters on the screen and the thickness added to them */
          const letters = x => {
              const s = getComputedStyle(x),
                k = s.transform === 'none' ? 1 : new DOMMatrix(s.transform).a;
              return [parseFloat(s.fontSize) * k, +s.getPropertyValue('--bold')];
            },
            word = () => letters(document.querySelector('.word'));
          const same = n => {
            [...document.querySelectorAll('.word')].forEach((w, i) => {
              const x = n[i],
                a = w.getBoundingClientRect(),
                b = x.getBoundingClientRect(),
                [s, z] = [w, x].map(letters);
              /* the shapes stand on whole pixels while they fly and wherever the page puts them when they rest */
              if (
                Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top)) > 0.6 ||
                Math.abs(a.width - b.width) > 0.3
              )
                e.push(
                  `word ${i + 1} is beside its place by ${(a.left - b.left).toFixed(1)}, ${(a.top - b.top).toFixed(1)}`,
                );
              if (Math.abs(s[0] - z[0]) > 0.1 || Math.abs(s[1] - z[1]) > 0.1)
                e.push(`word ${i + 1} has other letters: ${s} instead of ${z}`);
            });
          };
          for (const [h, A, B] of [
            ['', logoWords, titleWords],
            ['race', titleWords, logoWords],
          ]) {
            visit(h ? '' : 'race');
            await idle();
            visit(h);
            /* it stands ready for two frames before it moves */
            await twoFrames();
            await nap(20);
            const L = document.getAnimations().filter(a => a.effect.getTiming().duration > 400),
              put = async v => {
                L.forEach(a => {
                  a.pause();
                  a.currentTime = v * a.effect.getTiming().duration;
                });
                await nap(60);
              };
            await put(0);
            const P = [];
            if (document.querySelectorAll('.word').length !== 2) e.push('more than one layer of letters');
            same(A);
            for (const v of [0, 0.1, 0.2, 0.4, 0.7, 0.9999]) {
              await put(v);
              P.push(word());
            }
            same(B);
            for (const k of [0, 1])
              if (P.some((x, i) => i && (x[k] - P[i - 1][k]) * (P.at(-1)[k] - P[0][k]) < 0))
                e.push('the letters go back and forth');
            L.forEach(a => a.play());
            await idle();
          }
          return e;
        }),
    );
    await t('2.13', 'what is open does not jump when a phone browser hides its bars', async () => {
      await js(
        "(async () => { visit('photos'); await idle(); const i = [...chapter.a.querySelectorAll('figure>img')][1]; i.scrollIntoView({ block: 'center' }); await whenDecoded([i], 3000); await nap(300); window.TOP = []; window.tops = true; (function l() { const o = document.querySelector('#stage:not(.wait)>.pic'); if (o) TOP.push(o.getBoundingClientRect().top); tops && requestAnimationFrame(l); })(); i.click(); })()",
      );
      await nap(330);
      await p.cmd('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: h - 90,
        deviceScaleFactor: 1,
        mobile: !!phone,
      });
      await nap(600);
      const T = await js('tops = false, TOP');
      await p.cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!phone });
      await js("byId('shut').click(); idle().then(() => nap(100))");
      const dir = Math.sign(T.at(-1) - T[0]);
      return T.length < 8
        ? 'did not open'
        : T.some((v, i) => i && (v - T[i - 1]) * dir < -1.5) || Math.abs(T.at(-1) - T.at(-12)) > 1
          ? 'jumps: ' + T.map(Math.round).join()
          : '';
    });
    /* the connection is really gone here: nothing is allowed to load. Before, the loading was only played by a slow decode(), and the photo that never opened stayed unseen (bug 134) */
    const cut = async on => {
      await p.cmd('Network.setCacheDisabled', { cacheDisabled: on });
      await p.cmd('Network.setBlockedURLs', { urls: ['*youtube*', '*ytimg*', ...(on ? ['*.webp*'] : [])] });
    };
    await t('2.14', 'a photo that is still loading opens later, not from the middle', async () => {
      await js(async () => {
        visit('photos');
        await idle();
        window.i14 = chapter.a.querySelector('figure>img');
        i14.scrollIntoView({ block: 'center' });
        await nap(300);
      });
      await cut(true);
      const e = await js(async () => {
        const e = [],
          i = i14;
        /* the photo itself breaks off */
        i.src = i.src + '?again';
        await nap(120);
        i.click();
        await nap(250);
        if (i.classList.contains('lent')) e.push('the photo disappears before the other one is ready');
        if (!i.classList.contains('held')) e.push('no answer while waiting');
        if (+getComputedStyle(byId('dusk')).opacity > 0.02) e.push('the page gets dark before the photo is ready');
        await nap(450);
        const line = byId('load').firstElementChild.getBoundingClientRect();
        if (+getComputedStyle(byId('haze')).opacity < 0.9) e.push('a long loading is not seen');
        if (Math.abs((line.top + line.bottom) / 2 - innerHeight / 2) > 1)
          e.push('the loading line is not in the middle');
        return e;
      });
      await cut(false);
      e.push(
        ...(await js(async () => {
          const e = [],
            i = i14,
            a = i.getBoundingClientRect();
          let first = null;
          for (const s = performance.now(); performance.now() - s < 6000 && !first;) {
            await new Promise(requestAnimationFrame);
            if (i.classList.contains('lent')) first = stage.firstElementChild.getBoundingClientRect();
          }
          if (!first) e.push('the connection is back, and the photo never opens');
          else if (Math.abs(first.width - a.width) > a.width * 0.15) e.push('starts from the middle');
          await idle();
          if (root.classList.contains('loading')) e.push('the loading line stays over the open photo');
          byId('shut').click();
          await idle();
          await nap(80);
          return e;
        })),
      );
      return [...new Set(e)];
    });
    await t('2.14', 'a photo that stands in the article opens at once, even without the internet', async () => {
      await cut(true);
      const e = await js(async () => {
        const e = [];
        for (const i of [...chapter.a.querySelectorAll('figure>img')].filter(isDrawn).slice(0, 2)) {
          i.scrollIntoView({ block: 'center' });
          await nap(200);
          const s = performance.now();
          i.click();
          while (!stage.classList.contains('flown') && performance.now() - s < 1500) {
            await new Promise(requestAnimationFrame);
            if (root.classList.contains('loading')) e.push('the haze shows over a photo that is there already');
          }
          const d = performance.now() - s;
          if (d > 450) e.push(`${i.dataset.img} waits ${Math.round(d)} ms`);
          await idle();
          const c = stage.querySelector('.core')?.firstChild;
          if (!c?.width) e.push(i.dataset.img + ' is empty');
          else if (!c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[3])
            e.push('nothing is drawn');
          /* more pixels than the screen shows cost a phone frames of the flight (bug 141), much fewer would look soft */
          const need = Math.min(
            c.offsetWidth * devicePixelRatio,
            /-900/.test(i.currentSrc) ? 900 : article.data.photos[i.dataset.img][0],
          );
          if (Math.abs(c.width - need) > 1)
            e.push(`the flying copy is ${c.width} pixels wide, ${Math.round(need)} are seen`);
          closeViewer();
          await idle();
          await nap(80);
        }
        return [...new Set(e)];
      });
      await cut(false);
      /* the other photos that broke off meanwhile come by themselves */
      const late = await js(async () => {
        const L = [...document.images].filter(
          i => i.complete && !i.naturalWidth && /\.webp/.test(i.currentSrc || i.src),
        );
        for (const s = performance.now(); L.some(i => !isDrawn(i)) && performance.now() - s < 12e3;) await nap(60);
        return L.filter(i => !isDrawn(i)).length;
      });
      return late ? [...e, late + ' photos stay empty after the connection is back'] : e;
    });
    await t('4.16', 'the button down scrolls the page to its end', () =>
      js(async () => {
        visit('photos');
        await idle();
        scrollTo(0, 0);
        await nap(200);
        const P = [];
        byId('down').click();
        for (const a = performance.now(); performance.now() - a < 1500;) {
          await new Promise(requestAnimationFrame);
          P.push(scrollY);
        }
        const far = root.scrollHeight - innerHeight;
        return Math.abs(P.at(-1) - far) > 2 ? `stopped at ${P.at(-1)} of ${far}` : new Set(P).size < 12 ? 'jumps' : '';
      }),
    );
    await t('10.5', 'with a new theme everything changes at the same moment', () =>
      js(async () => {
        visit('race');
        await idle();
        scrollTo(0, 0);
        await nap(300);
        const N = [
            [document.body, 'backgroundColor'],
            [chapter.a.querySelector('.ref'), 'backgroundColor'],
            [chapter.a.querySelector('.run p'), 'color'],
            [chapters[2].leaf.querySelector('.t'), 'color'],
            [logo, 'color'],
            [chapter.a.querySelector('.no'), 'color'],
          ],
          now = () => N.map(([n, k]) => +getComputedStyle(n)[k].match(/[\d.]+/)[0]),
          a = now(),
          F = [];
        byId('theme').click();
        for (const s = performance.now(); performance.now() - s < 500;) {
          await new Promise(requestAnimationFrame);
          F.push(now());
        }
        const z = F.at(-1);
        byId('theme').click();
        await nap(500);
        const off = Math.max(
          ...F.map(f => {
            const q = f.map((v, i) => (v - a[i]) / (z[i] - a[i]));
            return Math.max(...q) - Math.min(...q);
          }),
        );
        return off > 0.08 ? 'one part is late by ' + Math.round(off * 100) + '%' : F.length < 8 ? 'no motion' : '';
      }),
    );
    if (!phone)
      await t('6.9', 'the orange follows the letters of the line under the pointer', async () => {
        const at = await js(
          "(async () => { visit(''); await idle(); openSearch(); find.value = 'moon'; showResults(); await nap(500); const r = results.querySelector('mark').getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; })()",
        );
        await p.mouse('mouseMoved', at[0] - 60, at[1]);
        await p.mouse('mouseMoved', ...at);
        await nap(500);
        return js(async () => {
          const m = results.querySelector('mark'),
            L = [...m.querySelectorAll('.q')].map(x => x.getBoundingClientRect()),
            b = m.getBoundingClientRect(),
            s = new DOMMatrix(getComputedStyle(m, ':before').transform),
            em = parseFloat(getComputedStyle(m).fontSize) * 0.07,
            l = b.left - em + s.e,
            r = l + (b.width + em * 2) * s.a;
          closeSearch();
          await idle();
          return !L.length || s.a === 1
            ? 'does not move'
            : Math.abs(l + em - L[0].left) > 4 || Math.abs(r - em - L.at(-1).right) > 4
              ? `orange ${Math.round(l)} to ${Math.round(r)}, letters ${Math.round(L[0].left)} to ${Math.round(L.at(-1).right)}`
              : '';
        });
      });
    await t('6.7', 'every search result opens from below and shows its word in orange', () =>
      js(async () => {
        const e = [];
        visit('race');
        await idle();
        for (const [q, k] of [
          ['спутник', 1],
          ['луна', 0],
          ['гонка', 0],
          ['кубрик', 3],
          ['кадр', 5],
        ]) {
          openSearch();
          find.value = q;
          showResults();
          const b = [...results.querySelectorAll('button')],
            x = b[Math.min(k, b.length - 1)],
            at = chapter.id;
          if (!x) {
            e.push(q + ': nothing found');
            continue;
          }
          x.click();
          for (const s = performance.now(); !transition && performance.now() - s < 1500;) await nap(4);
          await nap(30);
          const y = new DOMMatrix(getComputedStyle(main).transform).f;
          await idle();
          await nap(60);
          const m = [...document.querySelectorAll('.hit')],
            r = m[0]?.getBoundingClientRect();
          if (y < innerHeight * 0.15) e.push(`${q} from ${at}: does not come from below`);
          if (!m.length) e.push(q + ': no orange word');
          else if (
            !m.some(n => {
              const r = n.getBoundingClientRect();
              return r.top > 40 && r.bottom < innerHeight;
            })
          )
            e.push(q + ': the word is off the screen');
          if (!document.querySelector('.pale')) e.push(q + ': the rest is not pale');
        }
        endHighlight();
        return e;
      }),
    );
    await t('6.8', 'search closes softly inside an article, also when it was opened from the chapters', () =>
      js(async () => {
        const e = [];
        visit('race');
        await idle();
        for (const list of [false, true]) {
          if (list) {
            deck.click();
            await nap(500);
            byId('ask').click();
          } else openSearch();
          await nap(500);
          deck.click();
          const P = [];
          for (const a = performance.now(); performance.now() - a < 450;) {
            await new Promise(requestAnimationFrame);
            P.push(spot.hidden ? 0 : +getComputedStyle(spot).opacity);
          }
          if (P.at(-1)) e.push('did not close');
          if (P.filter(v => v > 0.03 && v < 0.97).length < 4)
            e.push((list ? 'from the chapters' : 'by key') + ': vanishes at once');
        }
        /* 2.15: closed while it is still opening */ openSearch();
        await nap(110);
        deck.click();
        const Q = [];
        for (const a = performance.now(); performance.now() - a < 500;) {
          await new Promise(requestAnimationFrame);
          Q.push(spot.hidden ? 0 : +getComputedStyle(spot).opacity);
        }
        if (Q.at(-1)) e.push('stays open after two fast clicks');
        if (Q.some((v, i) => i && Q[i - 1] - v > 0.45)) e.push('a fast click cuts the motion off');
        return e;
      }),
    );
    if (phone)
      await t('2.12', 'a tap shows an answer at once, scrolling does not', async () => {
        await js("visit('photos'); idle()");
        const c = await js(
            "(async () => { const i = chapter.a.querySelector('figure>img'); i.scrollIntoView({ block: 'center' }); await nap(300); const r = i.getBoundingClientRect(); return [r.left + 100, r.top + 60]; })()",
          ),
          T = (type, y) => p.cmd('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: c[0], y }] }),
          lit = () => js("!!document.querySelector('.pressed')"),
          e = [];
        await T('touchStart', c[1]);
        await nap(90);
        if (!(await lit())) e.push('no answer to a tap');
        for (let i = 1; i < 6; i++) {
          await T('touchMove', c[1] - i * 12);
          await nap(12);
        }
        if (await lit()) e.push('answers to scrolling');
        await T('touchEnd');
        await nap(300);
        if (await lit()) e.push('the answer stays');
        return e;
      });
    await t(
      '5.9',
      'an opened photo can be zoomed, and what is under the pointer or the fingers stays there',
      async () => {
        const e = [],
          where = () => js("rectOf(stage.querySelector('.core').firstChild)"),
          film =
            "window.F = []; (function l() { const o = stage.querySelector('.core'); if (o && !view.hidden) F.push([...rectOf(o), zoom?.s || 1]); window.fz = requestAnimationFrame(l); })()",
          open = () =>
            js(
              "(async () => { const i = chapter.a.querySelector('figure>img'); i.scrollIntoView({ block: 'center' }); await nap(200); i.click(); await idle(); await nap(120); })()",
            );
        await js("visit('photos'); idle()");
        await open();
        const b = await where(),
          [x, y] = [Math.round(b[0] + b[2] * 0.7), Math.round(b[1] + b[3] * 0.35)],
          under = ([l, t, w, h]) => [(x - l) / w, (y - t) / h],
          slip = L =>
            Math.max(...L.map(r => Math.hypot((under(r)[0] - under(b)[0]) * r[2], (under(r)[1] - under(b)[1]) * r[3])));
        if (!phone) {
          const wheel = async (n, dy) => {
            for (let i = 0; i < n; i++) {
              await p.mouse('mouseWheel', x, y, { deltaX: 0, deltaY: dy });
              await nap(50);
            }
            await nap(450);
          };
          await js(film);
          await wheel(6, -100);
          const F = await js('F');
          if (!(F.at(-1)[4] > 4)) e.push('the wheel hardly zooms: ' + F.at(-1)[4]);
          if (slip(F) > 1.5) e.push(`the point under the pointer slips by ${slip(F).toFixed(1)}`);
          if (new Set(F.map(f => Math.round(f[2]))).size < 12) e.push('the wheel zooms in steps');
          /* a wheel that turns fast: the browser tells it just before every frame (bug 118) */
          await wheel(8, 120);
          await js(
            'window.R = []; (function l() { zoom && R.push(zoom.s / zoomGoal); window.fr = requestAnimationFrame(l); })()',
          );
          for (let i = 0; i < 40; i++) {
            p.mouse('mouseWheel', x, y, { deltaX: 0, deltaY: -18 });
            await nap(8);
          }
          const late = await js('cancelAnimationFrame(fr); R.slice(-9)');
          if (late.at(-1) < 0.5) e.push(`the photo hangs behind the wheel: ${late.at(-1).toFixed(2)} of its size`);
          await nap(400);
          await wheel(8, -120);
          if ((await js('zoom.s')) !== 8) e.push('the zoom has no end');
          const a = await where();
          await p.mouse('mousePressed', x, y, { button: 'left', clickCount: 1 });
          for (let i = 1; i <= 6; i++)
            await p.mouse('mouseMoved', x - i * 20, y + i * 10, { button: 'left', buttons: 1 });
          const c = await where();
          if (Math.abs(c[0] - a[0] + 120) > 1 || Math.abs(c[1] - a[1] - 60) > 1)
            e.push('the photo does not go with the mouse');
          await p.mouse('mouseReleased', x - 120, y + 60, { button: 'left', clickCount: 1 });
          await nap(300);
          if (await js('view.hidden || !zoomed()')) e.push('a drag counts as a click');
          await p.click(x, y);
          await nap(900);
          const d = await where();
          if (
            d.some((v, i) => Math.abs(v - b[i]) > 0.6) ||
            (await js('view.hidden || !!stage.querySelector(".core").style.transform'))
          )
            e.push('a click does not show the whole photo');
          if (await js("+getComputedStyle(stage.querySelector('p')).opacity < 0.98"))
            e.push('the caption did not come back');
          await wheel(4, -100);
        } else {
          const T = (type, L) =>
              p.cmd('Input.dispatchTouchEvent', { type, touchPoints: L.map(([x, y], id) => ({ x, y, id })) }),
            pinch = async (from, to, turn = 0) => {
              for (let i = 0; i <= 10; i++) {
                const d = from + ((to - from) * i) / 10,
                  a = (turn * i) / 10,
                  [c, s] = [Math.cos(a) * d, Math.sin(a) * d];
                await T(i ? 'touchMove' : 'touchStart', [
                  [x - c, y - s],
                  [x + c, y + s],
                ]);
                await nap(16);
              }
            },
            tap = async () => {
              await T('touchStart', [[x, y]]);
              await T('touchEnd', []);
            };
          await js(film);
          await pinch(30, 110);
          const F = await js('F');
          if (slip(F) > 1.5) e.push(`the point between the fingers slips by ${slip(F).toFixed(1)}`);
          if (Math.abs(F.at(-1)[4] - 110 / 30) > 0.05) e.push('the photo does not go with the fingers: ' + F.at(-1)[4]);
          await T('touchEnd', []);
          await nap(900);
          const free = (a, s) =>
            a[0] > 0.6 || a[0] + a[2] < w - 0.6 || (a[3] > s && (a[1] > 0.6 || a[1] + a[3] < s - 0.6));
          if (free(await where(), h)) e.push('an empty place stays beside the photo');
          if (
            await js(
              "getComputedStyle(closeButton).visibility !== 'hidden' || [...stage.querySelectorAll('p')].some(q => +getComputedStyle(q).opacity > 0.02 || getComputedStyle(stage.firstElementChild).zIndex === 'auto')",
            )
          )
            e.push('the cross or the caption is seen beside a zoomed photo');
          await pinch(60, 60, 0.2);
          if ((await js('zoom.a')) !== 0) e.push('the photo turns by a small turn of the fingers');
          await T('touchEnd', []);
          await nap(400);
          await pinch(60, 60, 0.6);
          if (Math.abs((await js('zoom.a')) - (0.6 - (await js('TURN')))) > 0.02)
            e.push('the photo does not turn with the fingers');
          await T('touchEnd', []);
          await nap(900);
          if ((await js('zoom.a')) !== 0) e.push('the photo stays turned');
          await T('touchStart', [[x, y]]);
          for (let i = 1; i <= 6; i++) (await T('touchMove', [[x + i * 60, y]]), await nap(16));
          await T('touchEnd', []);
          await nap(1200);
          if (free(await where(), h)) e.push('thrown away, it does not come back to the edge');
          await tap();
          await nap(70);
          await tap();
          await nap(500);
          if (await js('view.hidden || zoomed()')) e.push('two taps do not show the whole photo');
          await tap();
          await nap(70);
          await tap();
          await nap(500);
          if (await js('view.hidden || !zoomed()')) e.push('two taps do not zoom');
          if ((await js('visualViewport.scale')) !== 1) e.push('the page itself is zoomed');
        }
        const from = await where();
        await js('cancelAnimationFrame(fz); ' + film + '; byId("shut").click()');
        await nap(600);
        const G = await js('F'),
          home = await js("rectOf(chapter.a.querySelector('figure>img'))");
        if (Math.abs(G[0][2] - from[2]) > 2) e.push('closing begins with a jump');
        if (G.some((g, i) => i && g[2] > G[i - 1][2] + 1)) e.push('closing jerks');
        if (G.at(-1)[2] > Math.max(home[2], (home[3] * b[2]) / b[3]) * 1.06) e.push('it does not get home');
        if (
          await js(
            "!view.hidden || view.className !== '' || !!document.querySelector('.lent') || !!closeButton.style.translate",
          )
        )
          e.push('traces are left');
        await open();
        if (phone) {
          const T = (type, L) =>
            p.cmd('Input.dispatchTouchEvent', { type, touchPoints: L.map(([x, y], id) => ({ x, y, id })) });
          await T('touchStart', [[x - 120, y], [x + 60, y]]); // prettier-ignore
          for (let i = 1; i <= 8; i++) (await T('touchMove', [[x - 120 + i * 13, y], [x + 60 - i * 5, y]]), await nap(16)); // prettier-ignore
          await T('touchEnd', []);
          await nap(600);
          if (await js('!view.hidden')) e.push('a pinch inward does not close it');
          await open();
          const low = b[1] + b[3] + 60;
          await T('touchStart', [[x, y]]);
          for (let i = 0; i <= 8; i++) (await T(i ? 'touchMove' : 'touchStart', [[x, y], [x, low - i * 30]]), await nap(16)); // prettier-ignore
          await T('touchEnd', []);
          await nap(600);
          if (await js('!view.hidden')) e.push('with one finger beside the photo it does not close');
          await open();
          await T('touchStart', [[x, y]]);
          await T('touchEnd', []);
          await nap(800);
          if (await js('!view.hidden')) e.push('one tap does not close it');
        } else {
          await p.click(x, y);
          await nap(500);
          if (await js('!view.hidden')) e.push('a click does not close it');
        }
        /* its place in the article is not on the screen any more */
        await open();
        const H = await js(async () => {
          zoomable();
          glideTo(innerWidth / 2, innerHeight / 2, 3);
          await nap(500);
          const F = [rectOf(stage.querySelector('.core'))[2]];
          scrollTo(0, 1e5);
          closeViewer();
          while (!view.hidden) {
            F.push(rectOf(stage.querySelector('.core'))[2]);
            await new Promise(requestAnimationFrame);
          }
          scrollTo(0, 0);
          return F;
        });
        if (H.some(v => Math.abs(v - H[0]) > H[0] * 0.02))
          e.push('it changes its size at once when its place is off the screen');
        await js('idle()');
        return e;
      },
    );
    await t('5.1', 'an opened photo and a note stand in the center of the screen', () =>
      js(async () => {
        const e = [],
          see = async (n, open) => {
            open();
            await nap(480);
            await idle();
            await nap(60);
            const r = stage.firstElementChild.getBoundingClientRect(),
              p = (stage.querySelector(':scope>p') || byId('shut')).getBoundingClientRect(),
              d = (r.top + r.bottom) / 2 - innerHeight / 2;
            if (p.bottom < innerHeight - 24 && Math.abs(d) > 1.5) e.push(`${n}: off by ${Math.round(d)}`);
            if (n === 'photo' && p.top < r.bottom) e.push(n + ': the caption lies on it');
            if (n === 'note' && (r.height > innerHeight * 0.85 || r.width > 761 || r.width < Math.min(innerWidth, 700)))
              e.push(`the note is ${Math.round(r.width)} by ${Math.round(r.height)}`);
            byId('shut').click();
            await idle();
            await nap(60);
          };
        visit('photos');
        await idle();
        await see('photo', () => openPhoto(chapter.a.querySelector('figure>img')));
        await see('note', () => openNote(source('vanguard'), chapter.a.querySelector('.ref')));
        return e;
      }),
    );
    if (phone)
      await t('5.1', 'what is open stays in the middle when the address bar opens and closes', async () => {
        const e = [];
        const size = h =>
          p.cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
        await js("visit('photos'); idle()");
        for (const [n, open] of [
          ['photo', "openPhoto(chapter.a.querySelector('figure>img'))"],
          ['note', "openNote(source('vanguard'), chapter.a.querySelector('.ref'))"],
        ]) {
          await js(open + '; idle().then(() => nap(80))');
          for (const to of [h - 90, h]) {
            await js(
              'window.Y = []; (function l() { const r = stage.firstElementChild.getBoundingClientRect(); Y.push((r.top + r.bottom) / 2); window.yl = requestAnimationFrame(l); })()',
            );
            await size(to);
            await nap(600);
            const [Y, H] = await js('cancelAnimationFrame(yl); [Y, innerHeight]');
            if (Math.abs(Y.at(-1) - H / 2) > 1.5) e.push(`${n}: off by ${Math.round(Y.at(-1) - H / 2)} at ${H}`);
            if (Y.some((y, i) => i && Math.abs(y - Y[i - 1]) > 24)) e.push(n + ' jumps to its new place');
          }
          await js('closeViewer(); idle().then(() => nap(80))');
        }
        /* the loading line, in both ways a browser may tell its new height: at once, or step by step with the event only at the end */
        await js("root.classList.add('loading'); nap(300)");
        for (const [n, steps] of [
          ['at once', 1],
          ['step by step', 12],
        ])
          for (const to of [h - 96, h]) {
            const from = to === h ? h - 96 : h;
            await js(
              `window.toldLate = ${steps > 1}; window.Y = []; (function l() { const r = byId('load').firstElementChild.getBoundingClientRect(); Y.push((r.top + r.bottom) / 2); window.yl = requestAnimationFrame(l); })()`,
            );
            for (let i = 1; i <= steps; i++) {
              await size(Math.round(from + ((to - from) * i) / steps));
              await nap(24);
            }
            await js("window.toldLate = false; dispatchEvent(new Event('resize'))");
            await nap(500);
            const Y = await js('cancelAnimationFrame(yl); Y'),
              way = Math.sign(to - from);
            if (Math.abs(Y.at(-1) - to / 2) > 1) e.push(`the loading line ${n}: ${Y.at(-1)} and not ${to / 2}`);
            if (Y.some((y, i) => i && (y - Y[i - 1]) * way < -1)) e.push(`the loading line ${n}: goes back and forth`);
            if (Y.some((y, i) => i && Math.abs(y - Y[i - 1]) > 24)) e.push(`the loading line ${n}: jumps`);
          }
        await js("root.classList.remove('loading')");
        return e;
      });
    await t('4.12', 'the logo and the big title are never missing for a frame', () =>
      js(async () => {
        const e = [],
          seen = x =>
            x.getClientRects().length &&
            getComputedStyle(x).visibility !== 'hidden' &&
            +getComputedStyle(x).opacity > 0.95;
        for (const act of [
          () => visit('race'),
          () => visit(''),
          () => handheld.matches && openSearch(true),
          () => handheld.matches && closeSearch(),
        ]) {
          act();
          let n = 0;
          for (const a = performance.now(); performance.now() - a < 1100;) {
            await new Promise(requestAnimationFrame);
            if (!document.querySelector('.word') && !seen(logo) && !seen(cover.querySelector('h1'))) n++;
          }
          if (n) e.push(`gone for ${n} frames after ${act}`);
        }
        visit('');
        await idle();
        return e;
      }),
    );
    if (phone) {
      await t('3.5', 'in the search of an article the logo stands in its place, whatever moves the page', () =>
        js(async () => {
          const e = [],
            top = () => Math.round(logo.getBoundingClientRect().top * 10) / 10;
          visit('flight');
          await idle();
          const right = top();
          for (const [n, by] of [
            ['a little', 18],
            ['more', 60],
          ]) {
            scrollTo(0, 900);
            await nap(60);
            scrollTo(0, 1000);
            await nap(60);
            bodyClass.add('away');
            await nap(400);
            const y = scrollY;
            openSearch();
            await nap(90);
            /* this is how a phone brings a field into view */
            scrollBy(0, by);
            await nap(700);
            if (bodyClass.contains('away')) e.push(n + ': the header is hidden');
            if (Math.abs(top() - right) > 0.5) e.push(`${n}: the logo is at ${top()} and not at ${right}`);
            if (Math.abs(spot.getBoundingClientRect().top) > 0.5) e.push(n + ': the page of search has moved');
            closeSearch();
            await idle();
            await nap(300);
            if (Math.abs(scrollY - y) > 0.5) e.push(`${n}: the article moved by ${scrollY - y}`);
          }
          return e;
        }),
      );
      await t('3.5', 'the theme button of search leaves as it came, down under the edge', () =>
        js(async () => {
          visit('');
          await idle();
          openSearch(true);
          await nap(1500);
          /* also from its place over the keyboard */
          seatDock(300);
          await nap(500);
          closeSearch();
          const e = [];
          for (const a = performance.now(); performance.now() - a < 900;) {
            await new Promise(requestAnimationFrame);
            for (const x of [byId('theme')]) {
              const s = getComputedStyle(x),
                r = x.getBoundingClientRect();
              if (
                r.top < innerHeight - 4 &&
                performance.now() - a < 160 &&
                (s.visibility === 'hidden' || +s.opacity < 0.95)
              )
                e.push(x.id + ' vanishes on the page');
              if (
                r.top < innerHeight - 4 &&
                performance.now() - a > 420 &&
                s.visibility !== 'hidden' &&
                +s.opacity > 0.05
              )
                e.push(x.id + ' comes back');
            }
          }
          await idle();
          return [...new Set(e)];
        }),
      );
      await t('4.14', 'the chapter list gives way a little at its two ends and never jumps there', async () => {
        const e = [];
        await js("visit('race'); idle().then(() => { deck.click(); return nap(700); })");
        const T = (type, y) =>
            p.cmd('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: 250, y }] }),
          at = "chapters[6].leaf.querySelector('.tile').getBoundingClientRect().top",
          film = `window.L = []; (function l() { L.push(${at}); window.ll = requestAnimationFrame(l); })()`;
        for (const [n, a, d] of [
          ['start', 300, 1],
          ['end', 560, -1],
        ]) {
          await js(`pan.scrollTop = ${d < 0 ? 1e6 : 0}; nap(300)`);
          const y0 = await js(at);
          await js(film);
          await T('touchStart', a);
          for (let i = 1; i <= 20; i++) {
            await T('touchMove', a + d * i * 12);
            await nap(16);
          }
          const y1 = await js(at);
          /* a finger that trembles at the end */
          for (let i = 0; i < 12; i++) {
            await T('touchMove', a + d * (239 + (i % 2)));
            await nap(16);
          }
          await T('touchEnd');
          /* taken again on its way home: it goes on from there */
          await nap(60);
          const y3 = await js(at);
          await T('touchStart', a);
          for (let i = 1; i <= 5; i++) await T('touchMove', a + d * i * 4);
          const y4 = await js(at);
          await T('touchEnd');
          const y2 = await js(`nap(700).then(() => ${at})`),
            L = await js('cancelAnimationFrame(ll); L'),
            far = (y1 - y0) * d;
          if (far < 30 || far > 60) e.push(`${n}: gives way by ${far.toFixed(1)} pixels`);
          if (Math.abs(y2 - y0) > 1) e.push(`${n}: does not come back, ${(y2 - y0).toFixed(1)}`);
          if ((y4 - y0) * d < 2) e.push(`${n}: a finger does not hold it on its way, ${y3 - y0} ${y4 - y0}`);
          if (L.some((y, i) => i && Math.abs(y - L[i - 1]) > 14))
            e.push(`${n}: jumps by ${Math.max(...L.map((y, i) => (i ? Math.abs(y - L[i - 1]) : 0))).toFixed(1)}`);
          /* a throw runs out there */
          await js(`pan.scrollTop = ${d < 0 ? 'pan.scrollHeight - pan.clientHeight - 200' : 200}; nap(200)`);
          await js(film);
          await js(
            `(async () => { for (let i = 1; i <= 8; i++) { await new Promise(requestAnimationFrame); pan.scrollTop -= ${d * 25}; } await nap(700); })()`,
          );
          const M = await js('cancelAnimationFrame(ll); L'),
            most = Math.max(...M.map(y => (y - y0) * d));
          if (most < 12 || most > 45) e.push(`${n}: a throw goes ${most.toFixed(1)} pixels past the end`);
          if (Math.abs(M.at(-1) - y0) > 1) e.push(n + ': a throw does not come back');
        }
        await js('closeList(); nap(400)');
        return e;
      });
    }
    /* a window that still closes, and a list on its way back (bug 107) */
    await t('2.21', 'a motion that is stopped by another one goes on from what is seen', () =>
      js(async () => {
        const e = [];
        visit('flight');
        await idle();
        const watch = async (n, get, most, ms = 700) => {
          let was = null;
          for (const a = performance.now(); performance.now() - a < ms;) {
            await new Promise(requestAnimationFrame);
            const v = get();
            if (was != null && v != null && Math.abs(v - was) > most)
              e.push(`${n}: from ${was.toFixed(2)} to ${v.toFixed(2)}`);
            was = v;
          }
        };
        const R = [...chapter.a.querySelectorAll('.ref[data-k]')].filter(x => noted(x)),
          dark = () => (view.hidden ? 0 : +getComputedStyle(byId('dusk')).opacity);
        for (const ms of [30, 90, 180]) {
          R[1].scrollIntoView({ block: 'center' });
          await nap(200);
          R[1].click();
          await nap(ms);
          closeViewer();
          await watch(`dark after ${ms}`, dark, 0.4, 500);
          await idle();
          R[1].click();
          await idle();
          closeViewer();
          await nap(ms);
          R[2].click();
          await watch(`dark, opened again after ${ms}`, dark, 0.5, 400);
          await idle();
          if (view.hidden) e.push('the second window did not open');
          closeViewer();
          await idle();
          deck.click();
          await nap(700);
          deck.click();
          await nap(ms);
          const y = () => chapters[1].leaf.querySelector('.tile').getBoundingClientRect().top,
            a = y();
          deck.click();
          await new Promise(requestAnimationFrame);
          if (Math.abs(y() - a) > innerHeight * 0.16) e.push('the list begins anew after ' + ms);
          await nap(500);
          deck.click();
          await nap(400);
        }
        for (const ms of [0, 20, 200]) {
          visit('');
          await nap(ms);
          visit('flight');
          await idle();
          if (chapter?.id !== 'flight' || cover.hidden === false) e.push('wrong page after turning back');
        }
        return [...new Set(e)];
      }),
    );
    await t('2.21', 'on a slow connection the address always names the chapter that is open', () =>
      js(async () => {
        const e = [],
          P = HTMLImageElement.prototype,
          own = P.decode,
          had = Object.getOwnPropertyDescriptor(P, 'complete'),
          slow = on => {
            P.decode = on ? () => nap(700) : own;
            Object.defineProperty(P, 'complete', on ? { get: () => false, configurable: true } : had);
          },
          same = n =>
            chapterAt(currentAddress()) === chapter || e.push(`${n}: ${currentAddress()}, open is ${chapter?.id}`);
        visit('photos');
        await idle();
        visit('flight');
        await idle();
        const away = () => visit('photos'),
          back = () => history.back();
        for (const [n, go] of [
          ['next chapter', away],
          ['Back', back],
        ])
          for (const [m, open, close] of [
            ['list', () => deck.click(), () => closeList()],
            ['photo', () => chapter.a.querySelector('figure>img').click(), () => closeViewer()],
            [
              'link',
              () => [...chapter.a.querySelectorAll('.ref[data-k]')].find(x => noted(x)).click(),
              () => closeViewer(),
            ],
          ]) {
            for (const c of ['photos', 'flight']) {
              visit(c);
              await idle();
            }
            slow(true);
            go();
            await nap(60);
            open();
            await nap(1000);
            slow(false);
            await idle();
            same(`${n}, then ${m}`);
            close();
            await idle();
            await nap(120);
            same(`${n}, then ${m} closed`);
          }
        visit('photos');
        await idle();
        same('after all');
        if (chapter.id !== 'photos') e.push('the next visit does not come');
        return e;
      }),
    );
    /* round five */
    await t('2.15', 'every button is pressed into its own center and has a motion', () =>
      js(async () => {
        const e = [],
          film = async (n, x) => {
            const c = () => {
                const r = x.getBoundingClientRect();
                return [r.left + r.width / 2, r.top + r.height / 2, r.width];
              },
              a = c(),
              W = [];
            x.classList.add('pressed');
            for (const s = performance.now(); performance.now() - s < 300;) {
              await new Promise(requestAnimationFrame);
              W.push(c());
            }
            x.classList.remove('pressed');
            await nap(300);
            if (W.some(b => Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.6)) e.push(n + ' moves aside');
            if (W.at(-1)[2] > a[2] * 0.9) e.push(n + ' is not pressed in');
            if (new Set(W.map(b => Math.round(b[2] * 4))).size < 4) e.push(n + ' has no motion');
          };
        const c = chapters.find(c => c.a.querySelector('.reel'));
        visit(c.id);
        await idle();
        const T = c.a.querySelector('.turn.r');
        T.scrollIntoView({ block: 'center' });
        await nap(500);
        await film('photo switch', T);
        scrollTo(0, 0);
        await nap(500);
        await film('menu', deck);
        await film('down', byId('down'));
        deck.click();
        await nap(700);
        for (const k of ['deck', 'theme', 'ask']) await film(k, byId(k));
        closeList();
        await nap(400);
        c.a.querySelector('figure img').click();
        await idle();
        await film('cross', closeButton);
        closeViewer();
        await idle();
        return e;
      }),
    );
    await t('2.15', 'the sign on the theme button turns while the theme changes', () =>
      js(async () => {
        visit('race');
        await idle();
        deck.click();
        await nap(700);
        byId('theme').click();
        const S = [];
        for (const a = performance.now(); performance.now() - a < 420;) {
          await new Promise(requestAnimationFrame);
          S.push(+getComputedStyle(document.querySelector('#theme .sun')).opacity);
        }
        byId('theme').click();
        await nap(500);
        closeList();
        await nap(350);
        return S.at(-1) < 0.98
          ? 'the new sign did not come'
          : S.filter(v => v > 0.02 && v < 0.98).length < 5
            ? 'it changes at once'
            : '';
      }),
    );
    await t(
      '2.16',
      'the picture on the home page is pressed into its own center, on a phone it tilts and the article waits for it',
      async () => {
        await js("visit(''); idle().then(() => nap(400))");
        const q = await js(
            '(() => { const r = PICS[middle()].a.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()',
          ),
          [x, y] = [q[0] + q[2] * 0.8, q[1] + q[3] * 0.25],
          e = [];
        if (!phone) {
          await p.mouse('mouseMoved', x, y);
          await nap(700);
        }
        await js(
          "window.F = []; (function l() { const P = PICS[middle()], r = P.a.getBoundingClientRect(), q = new DOMMatrix(P.a.style.transform).transformPoint(); F.push([P.s, P.rx, P.ry, r.width && q.x / q.w, bodyClass.contains('sliding'), performance.now() - (window.touchAt || 1e9)]); window.fl = requestAnimationFrame(l); })()",
        );
        if (phone) {
          await js(
            "window.touchAt = 0; addEventListener('pointerdown', () => (touchAt = performance.now()), { once: true, capture: true })",
          );
          await p.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
          await p.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else {
          await p.mouse('mousePressed', x, y, { button: 'left', clickCount: 1 });
          await nap(80);
          await p.mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 });
        }
        await nap(900);
        /* at the end the home page is hidden and has no place */
        const F = await js('cancelAnimationFrame(fl); idle().then(() => F.filter(f => f[3]))'),
          go = F.findIndex(f => f[4]),
          deep = Math.max(...F.map(f => f[0]));
        if (go < 0) e.push('the article did not open');
        if (deep < 0.7) e.push('hardly pressed: ' + deep.toFixed(2));
        /* the picture goes on sinking while the article comes, so nobody waits for it (bug 121) */
        if (phone && F[go]?.[5] > 200) e.push(`the article comes ${Math.round(F[go][5])} ms after the touch`);
        if (phone && !(Math.max(...F.map(f => f[1])) > 8 && Math.max(...F.map(f => f[2])) > 8))
          e.push(
            'does not tilt to the finger: ' +
              [1, 2].map(k => Math.max(...F.map(f => f[k])).toFixed(1)).join(' and ') +
              `, ${F.filter(f => f[5] > 0 && f[5] < 400).length} frames`,
          );
        /* the middle of the picture itself, not of the box around it: a tilted picture has a lopsided box */
        if (F.some((f, k) => k && Math.abs(f[3] - F[k - 1][3]) > 5) || F.some(f => Math.abs(f[3] - F[0][3]) > 12))
          e.push('jumps aside');
        return e;
      },
    );
    await t('2.12', 'a pressed photo in an article does not tilt', () =>
      js(async () => {
        visit('flight');
        await idle();
        const i = chapter.a.querySelector('figure>img');
        i.classList.add('pressed');
        await nap(300);
        const flat = new DOMMatrix(getComputedStyle(i).transform).is2D;
        i.classList.remove('pressed');
        await nap(200);
        return flat ? '' : 'it tilts';
      }),
    );
    await t('4.12', 'the title lands in its place even if the page changes on the way', () =>
      js(async () => {
        visit('flight');
        await idle();
        visit('');
        await nap(180);
        /* like the bars of a phone that come back */
        cover.style.paddingTop = '24px';
        let last = null;
        while (transition) {
          const w = document.querySelector('.word');
          if (w) last = w.getBoundingClientRect();
          await new Promise(requestAnimationFrame);
        }
        const r = titleWords[0].getBoundingClientRect();
        cover.style.paddingTop = '';
        await nap(100);
        const d = Math.hypot(last.left - r.left, last.top - r.top);
        return d > 2.5 ? `jumps by ${d.toFixed(1)} pixels` : '';
      }),
    );
    await t('2.18', 'a window opens out of the pressed point of a link and closes into it, also over two lines', () =>
      js(async () => {
        const e = [];
        visit('flight');
        await idle();
        const R = [...chapter.a.querySelectorAll('.ref[data-k]')].filter(x => noted(x)),
          two = R.find(x => x.getClientRects().length > 1),
          one = R.filter(x => x.getClientRects().length === 1).sort((a, b) => b.offsetWidth - a.offsetWidth)[0],
          alpha = l => (/^rgba/.test(getComputedStyle(l).color) ? +getComputedStyle(l).color.split(/[,)]/)[3] : 1);
        for (const [l, line, part] of [
          [two, 0, 0.9],
          [two, 1, 0.2],
          [one, 0, 0.03],
          [one, 0, 0.97],
        ]) {
          l.scrollIntoView({ block: 'center' });
          await nap(300);
          const r = l.getClientRects()[line],
            x = r.left + r.width * part,
            inside = q => q.left > r.left - 1 && q.right < r.right + 1 && q.top > r.top - 1 && q.bottom < r.bottom + 1,
            skin = () => view.querySelector('i.skin');
          const tap = { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: r.top + r.height / 2 };
          l.dispatchEvent(new MouseEvent('click', tap));
          for (const t = performance.now(); !skin() && performance.now() - t < 2000;)
            await new Promise(requestAnimationFrame);
          const a = skin()?.getBoundingClientRect();
          if (!a || !inside(a) || a.width > 60 || x < a.left - 2 || x > a.right + 2)
            e.push('does not begin at the pressed point');
          if (alpha(l) > 0.02) e.push('the words are still there when the window comes');
          await idle();
          if (getComputedStyle(l).backgroundColor === 'rgba(0, 0, 0, 0)') e.push('the gray place is gone');
          closeViewer();
          let last = null,
            late = 0,
            empty = 0,
            was = 0;
          const t0 = performance.now();
          while (performance.now() - t0 < 700) {
            await new Promise(requestAnimationFrame);
            if (view.hidden) break;
            last = skin().getBoundingClientRect();
            /* the gray place without its words, once the window no longer covers it */
            const now = performance.now();
            if (was && last.width < r.width * 1.4 && alpha(l) < 0.5 && +getComputedStyle(skin()).opacity < 0.5)
              empty += now - was;
            was = now;
            if (performance.now() - t0 > 100) late = Math.max(late, +getComputedStyle(closeButton).opacity);
          }
          if (!inside(last)) e.push('ends beside the link');
          if (late > 0.05) e.push('the cross is still there at the end');
          if (empty > 60) e.push(`the link stands empty for ${Math.round(empty)} ms`);
          await idle();
          await nap(200);
          if (alpha(l) < 1) e.push('the words did not come back');
        }
        return [...new Set(e)];
      }),
    );
    await t('2.18', 'a photo closed at any moment of its opening is never seen twice and never jumps', () =>
      js(async () => {
        const e = [];
        visit('race');
        await idle();
        const i = chapter.a.querySelector('figure>img');
        i.scrollIntoView({ block: 'center' });
        await nap(400);
        const r = i.getBoundingClientRect(),
          press = k => {
            for (const type of k)
              i.dispatchEvent(
                new PointerEvent(type, {
                  bubbles: true,
                  pointerType: 'touch',
                  clientX: r.left + 60,
                  clientY: r.top + 60,
                }),
              );
          };
        for (const when of ['set', 'set', 'flown', 'flown']) {
          press(['pointerdown', 'pointerup']);
          i.click();
          for (let n = 0; n < 90 && !stage.classList.contains(when); n++) await new Promise(requestAnimationFrame);
          closeViewer();
          let was = 0;
          for (const a = performance.now(); performance.now() - a < 700;) {
            await new Promise(requestAnimationFrame);
            const o = view.hidden ? null : stage.querySelector('.pic'),
              seen = !i.classList.contains('lent') && i.getBoundingClientRect(),
              up = o?.getBoundingClientRect();
            if (!seen && !up) e.push(`${when}: no photo at all`);
            if (seen && up && Math.abs(seen.width - up.width) > 1) e.push(`${when}: seen twice`);
            const w = (up || seen).width;
            if (when === 'set' && was && Math.abs(w - was) > r.width * 0.025)
              e.push(`${when}: jumps from ${was} to ${w}`);
            was = w;
          }
          await idle();
          await nap(60);
        }
        return [...new Set(e)];
      }),
    );
    await t('2.18', 'a window lands on its link without a jump, compared pixel by pixel', async () => {
      /* bugs 102 and 109: something changed at once at the end of the way and was seen as a flicker. The last part of the way is drawn step by step, as a screen shows it. A pixel that changes at once by more than something that fades can change is a jump. Where the edge of the moving window passes over the letters is no jump */
      const e = [];
      await js("visit('flight'); idle()");
      for (let i = 0; i < 5; i++) {
        const c = JSON.parse(
          await js(
            `(async () => {
              const R = [...chapter.a.querySelectorAll('.ref[data-k]')].filter(x => noted(x)),
                two = R.filter(x => x.getClientRects().length > 1), l = ${i} < 2 && two[${i}] ? two[${i}] : R[${i}];
              l.scrollIntoView({ block: 'center' });
              scrollBy(0, ${i * 13.3});
              await nap(300);
              l.click();
              await idle();
              const r = l.getBoundingClientRect();
              closeViewer();
              clearTimeout(closing);
              l.blur();
              window.parts = document.getAnimations().filter(a => a.timeline === document.timeline);
              window.back = 0;
              window.skinAt = () => { const s = view.querySelector('.skin'); return s ? rectOf(s) : null; };
              window.stepTo = async v => {
                if (v > ${WORDS_AT} && !back) {
                  back = 1;
                  giveBack(last);
                  await new Promise(requestAnimationFrame);
                  for (const a of l.getAnimations()) { a.pause(); parts.push(a); a.late = ${WORDS_AT}; }
                }
                parts.forEach(a => { a.pause(); a.currentTime = Math.max(0, v - (a.late || 0)); });
                await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
              };
              await stepTo(100);
              return JSON.stringify({ x: 0, y: Math.round(r.top + scrollY) - 12, width: innerWidth, height: Math.round(r.height) + 24, scale: 1 });
            })()`,
          ),
        );
        let old = null,
          was = null;
        for (const s of [...Array.from({ length: 14 }, (_, k) => 101 + k * 16.7), 'clean']) {
          await js(s === 'clean' ? 'cleanViewer(); nap(60)' : `stepTo(${s})`);
          const skin = await js('skinAt()');
          const now = (await p.cmd('Page.captureScreenshot', { format: 'png', clip: c })).data;
          if (old) {
            const n = await js(
              `(async () => { const get = async s => { const b = new Image(); b.src = 'data:image/png;base64,' + s; await b.decode(); const c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d'); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height).data; }, a = await get('${old}'), b = await get('${now}'); W = ${JSON.stringify([was, skin])}, on = ([l, t, w, h], x, y) => { const d = Math.min(x + 0.5 - l, l + w - x - 0.5, y + 0.5 - t, t + h - y - 0.5); return d > 1.5 ? 1 : d < -1.5 ? 0 : NaN; }; let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 90) { const x = (i / 4) % ${c.width}, y = Math.floor(i / 4 / ${c.width}) + ${c.y} - scrollY; if (!W[1] || on(W[0], x, y) === on(W[1], x, y)) n++; } return n; })()`,
            );
            if (n > 3 && s > 200) e.push(`link ${i + 1} at ${s}: ${n} pixels jump`);
            if (n > 3 && s === 'clean') e.push(`link ${i + 1} at the end: ${n} pixels jump`);
          }
          old = now;
          was = skin;
        }
        await js('idle()');
      }
      return e;
    });
    await t('2.18', 'a video opened from a link has exactly the size of its window', () =>
      js(async () => {
        visit('flight');
        await idle();
        const l = [...chapter.a.querySelectorAll('.ref[data-k]')].find(
          x => sourceKind(source(x.dataset.k)) === 'youtube',
        );
        l.scrollIntoView({ block: 'center' });
        await nap(200);
        l.click();
        await idle();
        const w = stage.firstElementChild.getBoundingClientRect(),
          v = stage.querySelector('.yt').getBoundingClientRect();
        closeViewer();
        await idle();
        await nap(60);
        return Math.abs(v.left - w.left) + Math.abs(v.right - w.right) > 1
          ? `the video is ${Math.round(v.left)} to ${Math.round(v.right)}, its window ${Math.round(w.left)} to ${Math.round(w.right)}`
          : '';
      }),
    );
    await t(
      '4.18',
      'the logo can be pressed while an article is still opening, and everything turns back',
      async () => {
        const at = await js(
          "(async () => { visit('race'); await idle(); const r = logo.getBoundingClientRect(); visit(''); await idle(); visit('race'); await nap(200); return [r.left + r.width / 2, r.top + r.height / 2]; })()",
        );
        await p.click(...at);
        return js("idle().then(() => (bodyClass.contains('front') ? '' : 'the press did nothing'))");
      },
    );
    await t('4.18', 'after search and after the chapter list the corner buttons change together and softly', () =>
      js(async () => {
        const e = [],
          down = byId('down');
        visit('race');
        await idle();
        const watch = async (n, ms) => {
          let was = null;
          for (const a = performance.now(); performance.now() - a < ms;) {
            await new Promise(requestAnimationFrame);
            const s = getComputedStyle(down),
              now = [+s.opacity, s.backgroundColor];
            if (handheld.matches && now[0] > 0.9 && getComputedStyle(deck).visibility !== 'hidden')
              if (Math.abs(down.getBoundingClientRect().top - deck.getBoundingClientRect().top) > 3)
                e.push(n + ': the button down moves apart from the other one');
            if (was && was[0] > 0.1 && was[1] !== now[1]) e.push(n + ': its square goes at once');
            was = now;
          }
        };
        deck.click();
        await nap(500);
        byId('ask').click();
        await idle();
        await nap(400);
        deck.click();
        await watch('search closes', 900);
        await idle();
        deck.click();
        await watch('the list opens', 500);
        await idle();
        deck.click();
        await watch('the list closes', 500);
        await idle();
        return [...new Set(e)];
      }),
    );
    await t('4.18', 'the button down and the chapter button are there from the start of every chapter', () =>
      js(async () => {
        const e = [],
          there = n => {
            if (scrollY + innerHeight > root.scrollHeight - 170) return;
            for (const x of [byId('down'), deck])
              if (getComputedStyle(x).visibility === 'hidden') e.push(`${n}: no ${x.id}`);
          },
          end = async () => {
            scrollTo(0, 1e6);
            await nap(450);
          };
        visit('race');
        await idle();
        for (const [n, act] of [
          ['next chapter', () => chapter.a.querySelector('.next a:not(.was)').click()],
          ['previous chapter', () => chapter.a.querySelector('.next .was').click()],
          ['chapter list', () => (deck.click(), nap(400).then(() => chapters[3].leaf.click()))],
        ]) {
          await end();
          await act();
          await nap(420);
          there(n);
          await idle();
          there(n + ' at the end');
        }
        await end();
        visit('');
        await nap(200);
        visit(chapters[3].id);
        await idle();
        scrollTo(0, 0);
        visit('');
        await nap(200);
        visit(chapters[3].id);
        await idle();
        await nap(420);
        there('turned back on the way home');
        visit('');
        await idle();
        visit(chapters[1].id);
        await idle();
        await nap(420);
        there('from the home page');
        return e;
      }),
    );
    await t('2.12', 'everything that can be pressed answers with a motion, one kind in one way', () =>
      js(async () => {
        const e = [],
          look = x => {
            const s = getComputedStyle(
              /* a set of photos sinks as a whole */
              (x.matches('.reel img') && x.parentNode) ||
                x.querySelector?.('.tile') ||
                (x.closest('#res') && x.querySelector('img')) ||
                x,
            );
            return [s.scale, s.opacity, s.backgroundColor, s.translate].join(' ');
          },
          kinds = {},
          press = async x => {
            const a = look(x),
              F = [];
            x.classList.add('pressed');
            for (let i = 0; i < 14; i++) {
              await new Promise(requestAnimationFrame);
              F.push(look(x));
            }
            x.classList.remove('pressed');
            const n = x.id || x.className || x.tagName;
            if (F.at(-1) === a) e.push(n + ' does not answer');
            else if (new Set(F).size < 4 && !x.matches('.ref,.in')) e.push(n + ' changes in one step');
            if (x.matches('button:not(#below, #res button)')) kinds[F.at(-1).split(' ')[0]] = n;
            await nap(30);
          };
        visit('flight');
        await idle();
        scrollTo(0, 0);
        await nap(300);
        for (const s of ['#down', '#deck', '#theme', '#ask']) await press(document.querySelector(s));
        openPhoto(chapter.a.querySelector('figure>img'));
        await idle();
        await press(closeButton);
        closeViewer();
        await idle();
        await nap(60);
        for (const c of [
          chapter,
          chapters.find(c => c.a.querySelector('.reel')),
          chapters.find(c => c.a.querySelector('.btn')),
        ].filter(Boolean)) {
          visit(c.id);
          await idle();
          for (const s of ['.ref', '.in', 'figure>img', '.reel img.on', '.turn.r', '.btn', '.back', '.next a']) {
            const x = c.a.querySelector(s);
            if (x) await press(x);
          }
        }
        if (Object.keys(kinds).length > 1) e.push('buttons sink differently: ' + JSON.stringify(kinds));
        return e;
      }),
    );
    await t('2.20', 'also on the way from page to page there is no layer from which Safari would paint a strip', () =>
      js(async () => {
        const e = new Set(),
          scan = n => striped().forEach(x => e.add(`${n}: ${x}`)),
          during = async (n, f) => {
            f();
            for (const a = performance.now(); performance.now() - a < 700;) {
              await new Promise(requestAnimationFrame);
              scan(n);
            }
          };
        visit('');
        await idle();
        await during('home to search', () => openSearch());
        await during('search to home', () => closeSearch());
        await during('home to article', () => visit('flight'));
        scrollTo(0, 2000);
        await nap(200);
        await during('article to search', () => openSearch());
        find.value = 'луноход';
        showResults();
        await nap(100);
        await during('result to article', () => results.querySelector('button').click());
        await during('chapter list', () => deck.click());
        await during('list away', () => deck.click());
        await during('article to home', () => visit(''));
        await during('home into the middle of an article', () => visit('flight', { go: () => scrollTo(0, 2500) }));
        return [...e];
      }),
    );
    if (phone)
      await t('3.6', 'the home page of a phone never shows a button, whatever the reader comes from', () =>
        js(async () => {
          const e = new Set(),
            film = async (n, f, after = 120, ms = 900, left = 0) => {
              const a = performance.now();
              f();
              while (performance.now() - a < ms) {
                await new Promise(requestAnimationFrame);
                const d = performance.now() - a;
                /* they leave as they came, down under the edge (3.5) */
                if (left && d > left && d < left + 260) continue;
                if (d < after || !bodyClass.contains('front') || bodyClass.contains('seeking')) continue;
                for (const x of dock.children) {
                  const s = getComputedStyle(x);
                  if (s.visibility !== 'hidden' && +s.opacity > 0.02 && x.getBoundingClientRect().top < innerHeight)
                    e.add(`${n}: ${x.id} after ${Math.round(d / 50) * 50} ms`);
                }
              }
            };
          visit('flight');
          await idle();
          await film('from an article', () => visit(''));
          await film(
            'from search',
            () => {
              openSearch(true);
              setTimeout(() => closeSearch(), 1200);
            },
            0,
            2200,
            1200,
          );
          await film(
            'search turned back at once',
            () => {
              openSearch(true);
              setTimeout(() => closeSearch(), 150);
            },
            0,
            1600,
            150,
          );
          root.classList.remove('run');
          if (getComputedStyle(dock).display !== 'none') e.add('buttons before the code of the site has come');
          root.classList.add('run');
          return [...e];
        }),
      );
    if (phone)
      await t('3.7', 'the gestures of the phone itself work: pull down to reload, a pull up belongs to search', () =>
        js(async () => {
          const e = [],
            swipe = (x, a, b) => {
              const T = (k, y) => {
                const t = new Touch({ identifier: 1, target: x, clientX: 200, clientY: y }),
                  v = new TouchEvent(k, {
                    bubbles: true,
                    cancelable: true,
                    touches: k === 'touchend' ? [] : [t],
                    changedTouches: [t],
                  });
                x.dispatchEvent(v);
                return v.defaultPrevented;
              };
              T('touchstart', a);
              const first = T('touchmove', a + Math.sign(b - a) * 4),
                next = T('touchmove', b);
              T('touchend', b);
              return [first, next];
            };
          for (const h of ['', 'flight']) {
            visit(h);
            await idle();
            scrollTo(0, 0);
            const x = h ? chapter.a : cover;
            for (const y of [root, document.body, x]) {
              const s = getComputedStyle(y);
              if (s.overscrollBehaviorY !== 'auto') e.push(`${h || 'home'}: the pull at the edge is switched off`);
              if (!/auto|manipulation|pan-y|pan-down/.test(s.touchAction))
                e.push(`${h || 'home'}: touch-action ${s.touchAction}`);
            }
            if (swipe(x, 200, 260).some(v => v)) e.push(`${h || 'home'}: a pull down is taken from the browser`);
          }
          visit('');
          await idle();
          if (!swipe(cover, 500, 490)[0]) e.push('the first movement up is not taken for search');
          await nap(900);
          if (bodyClass.contains('seeking')) closeSearch();
          await nap(900);
          return e;
        }),
      );
    await t('5.7', 'a tall photo opens at once and never covers its text', () =>
      js(async () => {
        const e = [],
          own = HTMLImageElement.prototype.decode,
          L = [];
        for (const c of chapters)
          for (const i of c.a.querySelectorAll('figure>img')) {
            const [w, h] = article.data.photos[i.dataset.img];
            if (h > w) L.push([c, i]);
          }
        for (const [c, i] of L.slice(0, 4)) {
          visit(c.id);
          await idle();
          i.scrollIntoView({ block: 'center' });
          await whenLoaded(i);
          await nap(150);
          HTMLImageElement.prototype.decode = function () {
            return nap(1500).then(() => own.call(this));
          };
          const a = performance.now();
          i.click();
          while (!stage.classList.contains('flown') && performance.now() - a < 2500) await nap(10);
          const d = performance.now() - a;
          HTMLImageElement.prototype.decode = own;
          await nap(500);
          const P = stage.querySelector('.pic').getBoundingClientRect(),
            T = stage.querySelector('p').getBoundingClientRect();
          if (d > 700) e.push(`${i.dataset.img} waits ${Math.round(d)} ms`);
          if (T.top < P.bottom + 8) e.push(i.dataset.img + ' covers its text');
          if (T.bottom - innerHeight > view.scrollHeight - view.clientHeight + 1)
            e.push(i.dataset.img + ': the text cannot be reached');
          closeViewer();
          await idle();
          await nap(60);
        }
        return e;
      }),
    );
    await t('4.16', 'the number in the chapter list is large enough and the photo is cut out under it', () =>
      js(async () => {
        visit('race');
        await idle();
        deck.click();
        await nap(700);
        const l = chapter.leaf,
          b = l.querySelector('b'),
          q = l.querySelector('.tile'),
          e = [];
        if (parseFloat(getComputedStyle(b).fontSize) < 12) e.push('number of ' + getComputedStyle(b).fontSize);
        if (b.offsetWidth < q.offsetWidth * 0.38) e.push('small square');
        if (!/^polygon/.test(getComputedStyle(l.querySelector('img')).clipPath))
          e.push('the photo lies under the number');
        closeList();
        await nap(350);
        return e;
      }),
    );
    await t('6.8', 'the orange moves only to the right and the text under it stands still', () =>
      js(async () => {
        visit('race');
        await idle();
        const c = chapterAt('flight'),
          at = c.nodes.findIndex(n => n.tagName === 'P' && n.querySelector('.ref')),
          n = c.nodes[at],
          word = searchForm(n.querySelector('.ref').textContent.trim().split(' ')[0]),
          e = [];
        openFound(c.way, at, [word]);
        while (transition || !document.querySelector('.hit')) await nap(5);
        const x = document.querySelector('.hit'),
          top = n.getBoundingClientRect().top,
          P = [];
        let still = true;
        for (const a = performance.now(); performance.now() - a < 2400 && x.isConnected;) {
          await new Promise(requestAnimationFrame);
          const m = /inset\(\S+?(?: ([\d.]+)\S*)?(?: \S+ ([\d.]+)\S*)?\)/.exec(getComputedStyle(x).clipPath);
          if (x.isConnected) P.push([100 - (+m?.[1] || 0), +m?.[2] || 0]);
          if (Math.abs(n.getBoundingClientRect().top - top) > 0.1) still = false;
        }
        if (P.some((v, i) => i && (v[0] < P[i - 1][0] - 0.1 || v[1] < P[i - 1][1] - 0.1))) e.push('goes back');
        if (Math.max(...P.map(v => v[1])) < 50) e.push('does not leave to the right');
        if (!still) e.push('the text moves');
        endHighlight();
        return e;
      }),
    );
    if (!phone)
      await t(
        '4.17',
        'the hint over a link does not flash at a quick click and does not make the page longer',
        async () => {
          const r = await js(
              "visit('flight'); idle().then(async () => { const l = [...chapter.a.querySelectorAll('.ref')].at(-1); l.scrollIntoView({ block: 'center' }); await nap(500); const q = l.getClientRects()[0]; return [q.left + 8, q.top + 6]; })",
            ),
            e = [],
            on = () => js("tip.classList.contains('on')");
          await p.mouse('mouseMoved', r[0] - 300, r[1] - 200);
          await p.mouse('mouseMoved', ...r);
          await nap(120);
          if (await on()) e.push('comes at once');
          await nap(300);
          if (!(await on())) e.push('does not come');
          await p.mouse('mouseMoved', r[0] - 300, r[1] - 200);
          await nap(400);
          await js("visit(''); idle()");
          const far = await js('root.scrollHeight - innerHeight');
          if (far > 0) e.push(`the home page is ${far} longer`);
          await js("visit('race'); idle()");
          return e;
        },
      );
    if (phone)
      await t(
        '3.5',
        'search under the home page: a weak pull returns, a strong one snaps, pulling down leads back',
        async () => {
          const T = (type, y) =>
              p.cmd('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: 200, y }] }),
            drag = async (a, b, end = true) => {
              await T('touchStart', a);
              for (let i = 1; i <= 12; i++) {
                await T('touchMove', a + ((b - a) * i) / 12);
                await nap(24);
              }
              if (end) await T('touchEnd');
            },
            now = () => js("({ up: -cover.getBoundingClientRect().top, open: bodyClass.contains('seeking') })"),
            rest = () => js('(async () => { while (transition) await nap(20); await nap(60); })()'),
            e = [];
          await js("localStorage.removeItem('pulled'); visit(''); idle()");
          if (await js("getComputedStyle(below).display === 'none' || getComputedStyle(deck).visibility !== 'hidden'"))
            e.push('no words at the bottom');
          const S = await js(
            '(() => { const a = below.getBoundingClientRect(), b = about.getBoundingClientRect(); return [a.top + 12 - b.bottom, innerHeight - a.bottom, root.scrollHeight - innerHeight]; })()',
          );
          if (S[0] < 8 || S[1] < 0 || S[2] > 0) e.push('does not fit on one screen: ' + S.map(Math.round));
          await drag(600, 510, false);
          const m = await now();
          if (m.up < 15 || m.up > 60) e.push(`the finger moved 90, the page ${Math.round(m.up)}`);
          /* the words lie deeper, so they go up half as fast as the page */
          const deep = await js(
            '(() => { const w = below.firstElementChild.getBoundingClientRect(), b = below.getBoundingClientRect(); return w.top + w.height / 2 - b.top - b.height / 2; })()',
          );
          if (Math.abs(deep - m.up / 2) > 3) e.push(`the page moved ${m.up}, the words stayed behind by ${deep}`);
          /* the picture goes under the ground of the title and not over it (bug 143) */
          if (
            await js(
              "(() => { const a = document.querySelector('.strip').getBoundingClientRect(); document.querySelector('.strip').style.pointerEvents = 'auto'; return !document.elementFromPoint(innerWidth / 2, a.bottom - 3).closest('.strip'); })()",
            )
          )
            e.push('the page goes over the ground of the title');
          await T('touchEnd');
          await rest();
          if ((await now()).open) e.push('a weak pull opens it');
          await drag(600, 440);
          await rest();
          const b = await now();
          if (!b.open || (await js('spot.hidden || document.activeElement !== find')))
            e.push('a strong pull does not open it');
          if (await js("document.querySelector('.word,.strip') || bodyClass.contains('sliding')"))
            e.push('traces are left');
          await drag(200, 380);
          await rest();
          if ((await now()).open || !(await js('spot.hidden'))) e.push('pulling down does not lead back');
          /* in an article the same: pulled down a little it comes back, pulled further it closes, and the logo closes it too */
          await js("visit('race'); idle().then(() => { openSearch(true); return nap(700); })");
          await drag(200, 230);
          await nap(500);
          if (!(await now()).open) e.push('in an article a weak pull closes search');
          await drag(200, 420);
          await nap(700);
          if ((await now()).open || !(await js('spot.hidden')))
            e.push('in an article pulling down does not close search');
          await js('openSearch(true); nap(700)');
          await js('logo.click(); nap(700)');
          if (await js("bodyClass.contains('seeking') || !chapter"))
            e.push('in an article the logo does not close search');
          /* the results go only up and down */
          await js("openSearch(true); find.value = 'луна'; showResults(); nap(400)");
          if (
            await js(
              "(results.scrollLeft = 50, results.scrollLeft) || getComputedStyle(results).touchAction !== 'pan-y'",
            )
          )
            e.push('the results can be moved sideways');
          await js("closeSearch(); nap(500).then(() => visit('')); idle()");
          return e;
        },
      );
    if (phone)
      await t('3.5', 'an iPhone that stops for its keyboard makes the page neither jump nor stand still', async () => {
        const e = [],
          z = await open(w, h, true),
          T = (type, y) => z.cmd('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: 200, y }] });
        await z.cmd('Emulation.setUserAgentOverride', {
          userAgent:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
        });
        await z.load();
        await z.js(async () => {
          localStorage.pulled = 1;
          /* an iPhone stands still for about so long when it gets its keyboard ready, and then tells that it rises (bug 153). A field that asks for no keyboard costs nothing */
          window.rises = 0;
          const stand = up =>
            setTimeout(() => {
              for (const a = performance.now(); performance.now() - a < 90;);
              if (!up) return;
              rises++;
              window.visualViewport.dispatchEvent(new Event('resize'));
            }, 4);
          let up = false;
          const look = () => {
            const now = [lure, find].includes(document.activeElement) && document.activeElement.inputMode !== 'none';
            if (now !== up) stand((up = now));
          };
          for (const x of [lure, find]) {
            x.addEventListener('focus', look);
            x.addEventListener('blur', () => setTimeout(look));
            new MutationObserver(look).observe(x, { attributeFilter: ['inputmode'] });
          }
        });
        const film =
            'window.L = []; (function l() { L.push([spot.hidden ? null : spot.getBoundingClientRect().top, !!pulling?.hand]); window.ll = requestAnimationFrame(l); })()',
          fast = [13, 30, 13, 30, 20, 20];
        for (let i = 0; i < 6; i++) {
          await z.js(film);
          const back = i % 2,
            d = back ? 1 : -1;
          await T('touchStart', back ? 200 : 600);
          for (let k = 1; k * fast[i] <= 180; k++) {
            await T('touchMove', (back ? 200 : 600) + d * k * fast[i]);
            await nap(12);
          }
          await T('touchEnd');
          await z.js('nap(1100)');
          const L = (await z.js('cancelAnimationFrame(ll); L')).filter(x => x[0] !== null),
            n = back ? 'back' : 'there',
            far = Math.max(...L.slice(1).map((x, k) => Math.abs(x[0] - L[k][0]))),
            /* the last place under the finger, and how long the page stays there (bug 156) */
            last = L.findLastIndex(x => x[1]),
            still = L.slice(last + 1).findIndex(x => Math.abs(x[0] - L[last][0]) > 1);
          if (far > 110) e.push(`${n}: ${Math.round(far)} pixels in one frame`);
          if (last < 0 || still < 0) e.push(n + ': the finger does not move the page');
          if (still > 1) e.push(`${n}: the page stands still for ${still} frames when the finger has passed the point`);
          const field = await z.js('[document.activeElement.id, rises, bodyClass.contains("seeking")].join()');
          if (field !== (back ? `,${(i + 1) / 2},false` : `find,${i / 2 + 1},true`))
            e.push(`${n}: field, keyboards, search: ${field}`);
        }
        /* taken by a finger in the middle of its way, the page goes on from there (bug 155) */
        for (const back of [false, true]) {
          await z.js(
            `window.L = []; (function l() { L.push(pulling?.p); window.ll = requestAnimationFrame(l); })(); ${back ? 'closeSearch' : 'openSearch'}(); nap(10)`,
          );
          await T('touchStart', 300);
          for (let k = 1; k <= 5; k++) {
            await T('touchMove', 300 + (back ? -5 : 5) * k);
            await nap(12);
          }
          const held = await z.js('!!pulling?.hand');
          await T('touchEnd');
          await z.js('idle()');
          const L = await z.js('cancelAnimationFrame(ll); L.filter(p => p != null)'),
            far = Math.max(...L.slice(1).map((p, i) => Math.abs(p - L[i])));
          if (!held) e.push('a finger does not take the page on its way');
          if (far > 0.2) e.push(`taken on its way the page jumps by ${far.toFixed(2)}`);
        }
        e.push(...z.errors);
        await z.close();
        return [...new Set(e)];
      });
    if (phone)
      await t(
        '2.20',
        'an article on its way home leaves the whole screen of an iPhone, also behind the address bar',
        async () => {
          const z = await open(w, h, true);
          await z.cmd('Emulation.setUserAgentOverride', {
            userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Safari/604.1',
          });
          await z.cmd('Emulation.setDeviceMetricsOverride', {
            width: w,
            height: h,
            screenWidth: w,
            screenHeight: h + 160,
            deviceScaleFactor: 1,
            mobile: true,
          });
          await z.load('moon/#flight');
          const e = await z.js(async () => {
            const e = [],
              far = async (n, go) => {
                let end = 0;
                go();
                for (const a = performance.now(); performance.now() - a < 900; await new Promise(requestAnimationFrame))
                  if (transition) end = Math.max(end, main.getBoundingClientRect().top);
                await idle();
                if (end < screen.height - 6) e.push(`${n}: ${Math.round(end)} of ${screen.height}`);
              };
            await far('leaves', () => visit(''));
            await far('comes', () => visit('flight'));
            return e;
          });
          await z.close();
          return e;
        },
      );
    if (phone)
      await t(
        '2.22',
        'a phone asked for less motion: the swipe works, everything fades and nothing flies',
        async () => {
          const e = [],
            z = await open(w, h, true),
            less = v =>
              z.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: v }] }),
            swipe = async (a, b) => {
              const T = (type, y) =>
                z.cmd('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: 200, y }] });
              await T('touchStart', a);
              for (let k = 1; k <= 8; k++) {
                await T('touchMove', a + ((b - a) * k) / 8);
                await nap(12);
              }
              await T('touchEnd');
              await z.js('nap(900)');
            };
          await less('reduce');
          await z.load();
          await swipe(600, 400);
          if (!(await z.js("bodyClass.contains('seeking') && document.activeElement === find")))
            e.push('a swipe up does not open search');
          await swipe(200, 400);
          if (await z.js("bodyClass.contains('seeking') || !spot.hidden")) e.push('a swipe down does not lead back');
          /* the browser itself never takes a swipe up */
          if (!/pan-down/.test(await z.js('getComputedStyle(cover).touchAction')))
            e.push('a slow phone may scroll instead');
          e.push(
            ...(await z.js(async () => {
              const e = [],
                /* what runs in the next moments: fades, and things that move */
                look = async (n, f) => {
                  let fades = 0;
                  const moves = new Set();
                  await f();
                  for (
                    const a = performance.now();
                    performance.now() - a < 400;
                    await new Promise(requestAnimationFrame)
                  )
                    for (const x of document.getAnimations()) {
                      if (
                        x.timeline !== document.timeline ||
                        x.playState !== 'running' ||
                        x.transitionProperty === 'scale'
                      )
                        continue;
                      for (const k of x.effect.getKeyframes()) {
                        if ('opacity' in k) fades++;
                        if (
                          !/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(k.transform ?? 'none') ||
                          (k.translate ?? 'none') !== 'none'
                        )
                          moves.add(x.effect.target?.id || x.effect.target?.className || x.effect.target?.tagName);
                      }
                    }
                  if (!fades) e.push(n + ': comes at once, without a fade');
                  if (moves.size) e.push(`${n}: moves ${[...moves].slice(0, 3)}`);
                  await idle();
                };
              await look('article', () => visit('race'));
              if (chapter?.id !== 'race') e.push('the article does not open');
              await look('list', () => deck.click());
              await look('list closes', () => deck.click());
              const i = chapter.a.querySelector('figure>img');
              i.scrollIntoView({ block: 'center' });
              await nap(300);
              await look('photo', () => i.click());
              await look('photo closes', () => closeViewer());
              await look('home', () => visit(''));
              await look('search', () => openSearch());
              await look('search closes', () => closeSearch());
              return e;
            })),
            ...z.errors,
          );
          await z.close();
          return e;
        },
      );
    if (phone)
      await t('3.5', 'on the way to search the browser moves everything by itself, and every part ends softly', () =>
        js(async () => {
          const e = [];
          localStorage.pulled = 1;
          visit('');
          await idle();
          const parts = () => ({
              'page': cover,
              'search': spot,
              'ground': document.querySelector('.strip'),
              'first word': document.querySelectorAll('.word')[0],
              'second word': document.querySelectorAll('.word')[1],
              'words': below.firstElementChild,
            }),
            places = () => Object.entries(parts()).map(([n, x]) => [n, x ? x.getBoundingClientRect().top : null]);
          for (const [n, go] of [
            ['there', openSearch],
            ['back', closeSearch],
          ]) {
            go();
            await nap(60);
            /* a phone is busy for up to a tenth of a second when its keyboard comes. What the page moves itself stands still for that time and then jumps (bug 153) */
            for (const [k, x] of Object.entries(parts()))
              if (!x?.getAnimations().some(a => a.playState === 'running' && a.effect.getKeyframes()[0].transform))
                e.push(`${n}: the page itself moves ${k}`);
            const L = [];
            while (transition) {
              await new Promise(requestAnimationFrame);
              L.push(places());
            }
            await new Promise(requestAnimationFrame);
            L.push(places());
            for (const [i, [k]] of L[0].entries()) {
              const at = L.map(r => r[i][1]).filter(y => y !== null),
                last = at.slice(-5),
                seen = k !== 'words' || n === 'back',
                jump = Math.max(...last.slice(1).map((y, j) => Math.abs(y - last[j])));
              if (seen && !(k === 'search' && n === 'back') && !(k === 'page' && n === 'there') && jump > 2)
                e.push(`${n}: ${k} jumps by ${jump.toFixed(1)} at the end`);
            }
          }
          return [...new Set(e)];
        }),
      );
    if (phone)
      await t('3.5', 'a device turned on its side in the middle of the way to search can open it at once', async () => {
        await js("localStorage.pulled = 1; visit(''); idle()");
        await js('openSearch(true); nap(150)');
        await p.cmd('Emulation.setDeviceMetricsOverride', {
          width: 812,
          height: 375,
          deviceScaleFactor: 1,
          mobile: true,
        });
        const r = await js(
          "nap(120).then(() => { const was = !!pulling; closeSearch(); return nap(500).then(() => (openSearch(), nap(900))).then(() => [was, bodyClass.contains('seeking'), spot.hidden]); })",
        );
        await js('closeSearch(); nap(500)');
        await p.cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
        await js("nap(300).then(() => visit('')); idle()");
        return [r[0] && 'the way goes on after the turn', !(r[1] && !r[2]) && 'search does not open'].filter(Boolean);
      });
    if (phone)
      await t('3.5', 'the home page moves a little by itself after three seconds, until search was opened once', () =>
        js(async () => {
          const e = [],
            film = async () => {
              visit('race');
              await idle();
              visit('');
              await idle();
              let top = 0;
              for (const a = performance.now(); performance.now() - a < 4500;) {
                await new Promise(requestAnimationFrame);
                top = Math.max(top, -cover.getBoundingClientRect().top);
              }
              return top;
            };
          localStorage.removeItem('pulled');
          const a = await film();
          localStorage.pulled = 1;
          const b = await film();
          if (a < 15 || a > 60) e.push('moves by ' + Math.round(a));
          if (b) e.push('moves again after it was used');
          return e;
        }),
      );
    await t(
      '1.12',
      'no fixed layer from which Safari would paint a strip at an edge of the screen, the dimming is a part of the page',
      () =>
        js(async () => {
          const e = [],
            look1 = n => striped().forEach(x => e.push(`${n}: ${x}`)),
            deep = (n, x) => {
              const r = x.getBoundingClientRect();
              if (getComputedStyle(x).position !== 'absolute' || r.top > 0 || r.bottom < innerHeight)
                e.push(n + ': the page is not covered');
            };
          visit('flight');
          await idle();
          scrollTo(0, 1500);
          await nap(200);
          look1('article');
          deck.click();
          await nap(500);
          look1('list');
          deep('list', veil);
          byId('ask').click();
          await nap(500);
          look1('search');
          deep('search', byId('floor'));
          closeSearch();
          await nap(400);
          chapter.a.querySelectorAll('figure>img')[1].click();
          await nap(900);
          look1('photo');
          deep('photo', byId('dusk'));
          byId('shut').click();
          await idle();
          visit('');
          await idle();
          openSearch();
          while (transition) await new Promise(requestAnimationFrame);
          await nap(100);
          look1('search on the home page');
          closeSearch();
          await idle();
          while (transition) await nap(30);
          return e;
        }),
    );
    await t(
      '1.12',
      'the ground of the page gets dark and light together with what dims it, at any place of the page',
      () =>
        js(async () => {
          const e = [],
            same = n => {
              const [a, b] = [root, byId('dusk')].map(x => {
                const s = getComputedStyle(x);
                return [s.transitionDuration, s.transitionDelay, s.transitionTimingFunction].join(' ');
              });
              if (a !== b) e.push(`${n}: the ground ${a}, the dark ${b}`);
            };
          visit('flight');
          await idle();
          for (const y of [0, 1500]) {
            scrollTo(0, y);
            await nap(100);
            chapter.a.querySelectorAll('figure>img')[1].click();
            await idle();
            root.classList.add('dusky');
            same(`open at ${y}`);
            closeViewer();
            root.classList.remove('dusky');
            same(`closes at ${y}`);
            await idle();
          }
          return e;
        }),
    );
    if (phone)
      await t('4.11', 'an opened photo, video and note are as wide as the screen', () =>
        js(async () => {
          const e = [],
            w = async (n, open) => {
              open();
              await nap(480);
              await idle();
              const r = stage.firstElementChild.getBoundingClientRect();
              if (Math.abs(r.width - innerWidth) > 1 || Math.abs(r.left) > 1)
                e.push(`${n}: ${Math.round(r.width)} instead of ${innerWidth}`);
              byId('shut').click();
              await idle();
              await nap(60);
            };
          visit('photos');
          await idle();
          for (const i of chapter.a.querySelectorAll('figure>img')) await w(i.dataset.img, () => openPhoto(i));
          await w('note', () => openNote(source('vanguard'), chapter.a.querySelector('.ref')));
          await w('video', () => openSource('kubv', chapter.a.querySelector('.ref')));
          return e;
        }),
      );
    else
      await t('4.13', 'the hint does not blink on a link and does not stay after a window closes', async () => {
        const L = await js(
          "(async () => { visit('race'); await idle(); const a = [...chapter.a.querySelectorAll('.ref[data-k]')].find(x => noted(x)); a.scrollIntoView({ block: 'center' }); await nap(200); const r = a.getClientRects()[0]; return [r.left, r.right, (r.top + r.bottom) / 2]; })()",
        );
        const hint = () => js('+getComputedStyle(tip).opacity'),
          e = [];
        await p.mouse('mouseMoved', L[0] + 5, L[2]);
        await nap(700);
        if ((await hint()) < 0.99) return 'the hint did not appear';
        await js(
          'window.H = 1; window.stopH = false; (function k() { H = Math.min(H, +getComputedStyle(tip).opacity); stopH || requestAnimationFrame(k); })()',
        );
        for (let i = 0; i < 40; i++) {
          await p.mouse('mouseMoved', L[0] + 4 + (L[1] - L[0] - 8) * Math.abs(Math.sin(i / 6)), L[2]);
          await nap(12);
        }
        if ((await js('stopH = true; H')) < 0.99) e.push('blinks');
        await p.click(L[0] + 5, L[2]);
        await js('idle()');
        await p.click(20, 400);
        await js('idle()');
        await p.mouse('mouseMoved', 700, L[2] + 160);
        await nap(400);
        if ((await hint()) > 0.01) e.push('stays after closing');
        /* the mouse rests over the link while the window over it closes: nobody asked for a hint */
        await p.click(L[0] + 5, L[2]);
        await js('idle()');
        await p.mouse('mouseMoved', L[0] + 9, L[2]);
        await p.key('Escape');
        await js('idle()');
        await nap(600);
        if (!(await js('document.querySelector(".ref:hover")')))
          e.push('the mouse is not over the link, nothing is checked');
        if ((await hint()) > 0.01) e.push('comes up by itself after a window closes');
        return e;
      });
    await t('1.8', 'no console errors', () => [...new Set(p.errors)]);
    await p.close();
  };
  try {
    if (begins(1))
      await Promise.all([
        run('Computer', 1440, 900),
        run('Phone', 375, 812, true),
        taps('Computer', 1440, 900),
        taps('Phone', 375, 812, true),
      ]);
    if (begins(2)) await Promise.all([habits('Computer', 1440, 900), habits('Phone', 375, 812, true)]);
  } catch (e) {
    say('1.8', 'Browser check', String(e.message).split('\n')[0]);
  }

  begins(2);
  /* code files arrive one by one with a delay: something on the page may run before the rest of the code loads. The browser asks for the next one when the one before is there, so each waits the same time. With a delay that grew the last files never came, and only the first half of the code was tried */
  await test('1.8', 'the page works when code loads slowly', async () => {
    const z = await open(1440, 900);
    on.push(m => {
      if (m.method === 'Fetch.requestPaused')
        setTimeout(() => z.cmd('Fetch.continueRequest', { requestId: m.params.requestId }).catch(() => {}), 70);
    });
    await z.cmd('Fetch.enable', { patterns: [{ urlPattern: '*.js*' }] });
    await z.load();
    on.pop();
    const e = [...z.errors];
    await z.close();
    return e;
  });
  /* the wheel with its real articles: what the user found on 1 January 2027 */
  for (const [tag, w, h, phone] of [
    ['Computer', 1440, 900, false],
    ['Small phone', 320, 568, true],
    ['Phone', 390, 844, true],
    ['Phone sideways', 844, 390, true],
    ['iPad', 834, 1194, true],
  ]) {
    const z = await open(w, h, phone);
    await z.load();
    await test('4.5', `${tag}: no title touches the covers or leaves its place`, () =>
      z.js(async () => {
        await prepareHome();
        const e = [];
        for (const p of PICS) {
          flow.at = flow.to = slotOf(p.i);
          fitShelf(true);
          const b = byId('about').firstChild.getBoundingClientRect();
          if (b.top < byId('row').getBoundingClientRect().bottom + 8) e.push(p.d.title + ' touches the cover');
          if (b.left < 0 || b.right > innerWidth) e.push(p.d.title + ' goes past the edge');
          if (b.bottom > byId('about').lastChild.getBoundingClientRect().top + 2)
            e.push(p.d.title + ' touches its date');
        }
        return e;
      }),
    );
    await test('2.16', `${tag}: two covers only touch when they change places, so nothing changes in one frame`, () =>
      z.js(() => {
        flow.at = 0.5;
        drawShelf();
        const [a, b] = [PICS[0], PICS[1]].map(p => p.a.querySelector('img').getBoundingClientRect());
        flow.at = flow.to = 0;
        drawShelf();
        return a.right > b.left + 1 ? `they overlap by ${Math.round(a.right - b.left)}` : '';
      }),
    );
    if (w === 390 || w === 1440)
      await test(
        '10.3',
        `${tag}: an article that was only opened is not "In progress", home shows the one that was read`,
        () =>
          z.js(async () => {
            const e = [],
              says = () => PICS[middle()].label?.says,
              there = async h => {
                visit(h);
                await idle();
                await nap(350);
              };
            await there('bridges/');
            scrollTo(0, 0);
            savePlace();
            await there('');
            if (PICS[middle()].d.id !== 'bridges') e.push('home shows ' + PICS[middle()].d.id);
            if (says() === 'In progress') e.push('In progress at the very start');
            await there('bridges/');
            scrollTo(0, 100);
            await nap(400);
            await there('');
            if (says() !== 'In progress') e.push('after a scroll it says ' + says());
            return e;
          }),
      );
    await test('2.16', `${tag}: a title of another size grows or shrinks evenly while it is typed anew`, () =>
      z.js(async () => {
        const box = byId('about').firstChild,
          say = id => PICS.find(p => p.d.id === id).d.title,
          e = [],
          sizes = () => linesOf(box).flat();
        for (const [from, to] of [
          ['title', 'moon'],
          ['title', 'tea'],
          ['moon', 'title'],
        ]) {
          box.stop?.();
          setText(box, say(from));
          const was = sizes();
          retype(box, say(to));
          const now = sizes(),
            way = `${from} to ${to}: `;
          if (Math.abs(was[0].h - now[0].h) > 1) e.push(way + `the letters jump from ${was[0].h} to ${now[0].h}`);
          if (now.length < was.length - 3) e.push(way + `${was.length - now.length} letters are gone at once`);
          for (let i = 0; i < 20; i++) {
            await nap(16);
            const r = sizes().filter(l => l.x < 0 || l.x > innerWidth);
            if (r.length > 1) e.push(way + 'letters leave the screen');
          }
        }
        return [...new Set(e)];
      }),
    );
    if (w === 390)
      await test(
        '10.3',
        'Phone: after a reload the article that is being read is in front, otherwise a new one',
        async () => {
          const front = async store => {
            await z.js(`localStorage.places = ${JSON.stringify(JSON.stringify(store))}`);
            await z.load();
            return z.js('[PICS[middle()].d.id, flow.to, PICS[middle()].label?.says].join()');
          };
          const at = Date.now(),
            read = (id, part, days) => ({ id, i: 1, k: 0, part, at: at - days * 864e5 }),
            e = [];
          for (const [want, store] of [
            ['pole', { bridges: read('storm', 0.4, 2), pole: read('start', 0.2, 1) }],
            ['moon', { pole: read('start', 0.2, 9) }],
            ['bridges', { moon: read('race', 0.2, 9) }],
          ]) {
            const got = await front(store);
            if (!got.startsWith(want + ',')) e.push(`${want} should be in front, not ${got}`);
          }
          return e;
        },
      );
    if (w === 390)
      await test(
        '4.14',
        'Phone: a long swipe through 26 chapters, nothing is laid out or taken away under it',
        async () => {
          await z.js(async () => {
            visit('alphabet/');
            await idle();
            await nap(300);
            deck.click();
            await nap(700);
            window.worked = [];
            const t0 = performance.now();
            new MutationObserver(L => {
              for (const m of L)
                if (/soon/.test(m.target.className + m.oldValue)) worked.push(Math.round(performance.now() - t0));
            }).observe(main, { subtree: true, attributeFilter: ['class'], attributeOldValue: true });
          });
          const touch = (type, y) =>
            z.cmd('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: w - 60, y }] : [] });
          await touch('touchStart', h * 0.75);
          await nap(90);
          for (let i = 1; i <= 8; i++) await touch('touchMove', h * (0.75 - i * 0.06));
          await touch('touchEnd');
          await nap(1300);
          return z.js(() => {
            const late = worked.filter(t => t > 400),
              points = chapters.reduce((n, c) => n + c.tie.effect.getKeyframes().length, 0),
              e = [];
            if (pan.scrollTop < 200) e.push('the list did not move');
            if (late.length) e.push(`a chapter was laid out or taken away ${late} ms after the touch`);
            if (points > 900) e.push(points + ' points of motion');
            closeList();
            return e;
          });
        },
      );
    if (w === 390)
      await test('5.7', 'Phone: a chapter shorter than the screen has the button of the chapter list', () =>
        z.js(async () => {
          visit('alphabet/#ink');
          await idle();
          await nap(400);
          const r = deck.getBoundingClientRect();
          return deck.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
            ? ''
            : 'no button';
        }),
      );
    await z.close();
  }
  await test('7.5', 'a lost answer of the network is asked for again, the page is not loaded anew', async () => {
    const z = await open(390, 844, true);
    await z.load();
    let lost = 0;
    on.push(m => {
      if (m.method === 'Fetch.requestPaused')
        z.cmd(lost++ ? 'Fetch.continueRequest' : 'Fetch.failRequest', {
          requestId: m.params.requestId,
          ...(lost === 1 && { errorReason: 'ConnectionReset' }),
        }).catch(() => {});
    });
    await z.cmd('Fetch.enable', { patterns: [{ urlPattern: '*/articles/pole/*' }] });
    const got = await z.js(
      "(async () => { window.same = true; visit('pole/'); for (let i = 0; i < 60 && !chapter; i++) await nap(50); await idle(); return chapter?.article.id; })()",
    );
    on.pop();
    const same = await z.js('window.same');
    await z.close();
    return !lost
      ? 'nothing was asked for'
      : !same
        ? 'the page was loaded anew'
        : got !== 'pole'
          ? 'it does not open'
          : '';
  });
  /* YouTube is played by a small page that answers as slowly as a bad connection. A video gets its sound only when it stands still */
  await test('4.8', 'a YouTube video never begins by itself, also on a slow connection', async () => {
    const e = [];
    for (const [start, stop] of [
      [200, 30],
      [200, 1500],
      [6500, 30],
    ]) {
      const z = await open(1440, 900),
        player = `<script>let id, want = false, sound = true, coming;
          const say = (event, info) => parent.postMessage(JSON.stringify({ event, info, id }), '*'),
            set = s => { if (s === 1 && sound) parent.postMessage('played alone', '*'); say('onStateChange', s); };
          addEventListener('message', e => { const { event, func } = JSON.parse(e.data);
            if (event === 'listening' && !id) { id = JSON.parse(e.data).id; say('onReady', null); }
            if (func === 'mute') sound = false;
            if (func === 'unMute') { sound = true; if (want) parent.postMessage('played alone', '*'); }
            if (func === 'playVideo') { want = true; coming = setTimeout(set, ${start}, 1); }
            if (func === 'cueVideoById') { clearTimeout(coming); want = false; set(5); }
            if (func === 'pauseVideo') setTimeout(() => { want = false; set(2); }, ${stop});
            if (func === 'seekTo') setTimeout(() => { want = true; set(1); }, ${stop} + 600); });</script>`;
      on.push(m => {
        if (m.method === 'Fetch.requestPaused')
          z.cmd('Fetch.fulfillRequest', {
            requestId: m.params.requestId,
            responseCode: 200,
            responseHeaders: [{ name: 'Content-Type', value: 'text/html' }],
            body: Buffer.from(player).toString('base64'),
          }).catch(() => {});
      });
      await z.cmd('Network.setBlockedURLs', { urls: ['*ytimg*'] });
      await z.cmd('Fetch.enable', { patterns: [{ urlPattern: '*youtube.com/embed*' }] });
      await z.load('films/#old');
      const got = await z.js(
        `(() => { const L = []; addEventListener('message', e => e.data === 'played alone' && L.push(1)); return nap(${start + stop + 1800}).then(() => [L.length, players.filter(p => p.state?.() === 'ready').length]); })()`,
      );
      if (got[0]) e.push(`plays by itself (${start}, ${stop})`);
      if (!got[1]) e.push(`the player is never shown (${start}, ${stop})`);
      on.pop();
      await z.close();
    }
    return e;
  });
  /* in one file (build.mjs) a part that is used before it is ready is only empty and nobody notices. As separate files the browser says it */
  await test('1.8', 'the code also runs as the separate files it is written in', async () => {
    if (process.env.BUILT) return '';
    const z = await open(1440, 900),
      body = Buffer.from("import('/engine/start.js')").toString('base64');
    on.push(m => {
      if (m.method === 'Fetch.requestPaused')
        z.cmd('Fetch.fulfillRequest', {
          requestId: m.params.requestId,
          responseCode: 200,
          responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }],
          body,
        }).catch(() => {});
    });
    await z.cmd('Fetch.enable', { patterns: [{ urlPattern: '*/app.js*' }] });
    const e = [];
    for (const [h, what] of [
      ['', '#cover:not([hidden]) .flap'],
      ['moon/#photos', '#text-photos:not([hidden])'],
    ]) {
      await z.cmd('Page.navigate', { url: 'about:blank' });
      await z.cmd('Page.navigate', { url: home + h });
      await nap(1200);
      if (!(await z.js(`!!document.querySelector('.run ${what}')`))) e.push('/' + h + ' does not open');
    }
    on.pop();
    e.push(...z.errors);
    await z.close();
    return e;
  });
  await test('2.14', 'a lost answer of the network is asked for again, the page is not loaded anew', async () => {
    const z = await open(390, 844, true);
    let lost = 0;
    on.push(m => {
      if (m.method === 'Fetch.requestPaused')
        z.cmd(lost++ ? 'Fetch.continueRequest' : 'Fetch.failRequest', {
          requestId: m.params.requestId,
          ...(lost === 1 && { errorReason: 'ConnectionReset' }),
        }).catch(() => {});
    });
    await z.cmd('Fetch.enable', { patterns: [{ urlPattern: '*/articles/moon/v*' }] });
    await z.load('', true);
    const got = await z
      .js(
        "(async () => { window.same = true; visit('moon/#race'); for (let i = 0; i < 60 && !chapter; i++) await nap(50); return window.same && chapter?.id; })()",
      )
      .catch(() => 'nothing, the page was loaded anew');
    on.pop();
    await z.close();
    return !lost ? 'nothing was asked for' : got !== 'race' ? 'it opens ' + got : '';
  });
  /* YouTube is played by a small page that answers as slowly as a bad connection. A video gets its sound only when it stands still */
  await test('4.8', 'a YouTube video never begins by itself, also on a slow connection', async () => {
    const e = [];
    for (const [start, stop] of [
      [200, 1500],
      [6500, 30],
    ]) {
      const z = await open(1440, 900),
        player = `<script>let id, want = false, sound = true, coming;
          const say = (event, info) => parent.postMessage(JSON.stringify({ event, info, id }), '*'),
            set = s => { if (s === 1 && sound) parent.postMessage('played alone', '*'); say('onStateChange', s); };
          addEventListener('message', e => { const { event, func } = JSON.parse(e.data);
            if (event === 'listening' && !id) { id = JSON.parse(e.data).id; say('onReady', null); }
            if (func === 'mute') sound = false;
            if (func === 'unMute') { sound = true; if (want) parent.postMessage('played alone', '*'); }
            if (func === 'playVideo') { want = true; coming = setTimeout(set, ${start}, 1); }
            if (func === 'cueVideoById') { clearTimeout(coming); want = false; set(5); }
            if (func === 'pauseVideo') setTimeout(() => { want = false; set(2); }, ${stop});
            if (func === 'seekTo') setTimeout(() => { want = true; set(1); }, ${stop} + 600); });</script>`;
      on.push(m => {
        if (m.method === 'Fetch.requestPaused')
          z.cmd('Fetch.fulfillRequest', {
            requestId: m.params.requestId,
            responseCode: 200,
            responseHeaders: [{ name: 'Content-Type', value: 'text/html' }],
            body: Buffer.from(player).toString('base64'),
          }).catch(() => {});
      });
      await z.cmd('Network.setBlockedURLs', { urls: ['*ytimg*'] });
      await z.cmd('Fetch.enable', { patterns: [{ urlPattern: '*youtube*/embed*' }] });
      await z.load('moon/#race');
      const got = await z.js(
        `(async () => { const L = []; addEventListener('message', e => e.data === 'played alone' && L.push(1)); const c = chapters.find(c => c.a.querySelector('.yt')); visit(c.way); await idle(); c.a.querySelector('.yt').scrollIntoView({ block: 'center' }); await nap(${start + stop + 1800}); return [L.length, players.filter(p => p.state?.() === 'ready').length]; })()`,
      );
      if (got[0]) e.push(`plays by itself (${start}, ${stop})`);
      if (!got[1]) e.push(`the player is never shown (${start}, ${stop})`);
      on.pop();
      await z.close();
    }
    return e;
  });
  /* there is one article now, so a second one is made up in the page: the same chapters with the same names, but its text is late */
  await test('1.16', 'an article comes when it is needed, and two articles do not mix', async () => {
    const z = await open(1440, 900);
    await z.load('', true);
    const r = await z.js(async () => {
      const e = [],
        own = window.fetch,
        is = (n, id, way) => {
          if ((chapter?.article.id || 'home') !== id || currentAddress() !== way)
            e.push(`${n}: open is ${chapter?.way || 'home'}, address ${currentAddress()}`);
          const L = [...main.querySelectorAll('.ch')];
          if (chapter && (L.filter(x => !x.hidden).length !== 1 || L.length !== chapter.article.data.chapters.length))
            e.push(n + ': chapters of two articles');
          if (chapter && leaves.children.length !== L.length) e.push(n + ': the list is of another article');
        },
        back = async f => {
          f();
          await nap(150);
          await idle();
        };
      for (let i = 0; i < 100 && !chapters.length; i++) await nap(50);
      if (!chapters.length) e.push('the article in front did not come by itself');
      const two = {
          ...ARTICLES[0],
          ...{ id: 'two', first: false, title: 'Two', file: 'two.json', search: 'two.search.json' },
          ...{ data: null, built: null, texts: null },
        },
        text = { ...ARTICLES[0].data, chapters: ARTICLES[0].data.chapters.slice(0, 3) };
      ARTICLES.push(two);
      let fail = false;
      window.fetch = async (u, ...x) => {
        if (!/two\./.test(u)) return own(u, ...x);
        await nap(900);
        if (fail) throw Error('no connection');
        return new Response(JSON.stringify(/search/.test(u) ? searchText(text) : text));
      };
      /* search on the home page looks into both, before the text of the second one has been loaded */
      openSearch();
      find.value = 'спутник';
      showResults();
      const few = rows().length;
      await nap(1100);
      if (rows().length <= few) e.push('search does not find what has come later');
      closeSearch();
      await nap(400);
      visit('moon/');
      await idle();
      is('the first', 'moon', 'moon/#race');
      visit('two/#road');
      await nap(600);
      if (!root.classList.contains('loading')) e.push('a slow article shows no sign of loading');
      is('while it loads', 'moon', 'moon/#race');
      for (let i = 0; i < 40 && (transition || chapter.article !== two); i++) await nap(50);
      await idle();
      is('the second', 'two', 'two/#road');
      if (root.classList.contains('loading')) e.push('the sign of loading stays');
      await back(() => visit('flight'));
      is('a chapter of the second', 'two', 'two/#flight');
      if (chapter !== chapters.at(-1) || chapter.a.querySelector('.next a:not(.was)'))
        e.push('the last chapter leads further');
      for (const [n, id, way] of [
        ['Back', 'two', 'two/#road'],
        ['Back to the first', 'moon', 'moon/#race'],
        ['Back to the home page', 'home', ''],
      ]) {
        await back(() => history.back());
        is(n, id, way);
      }
      await back(() => history.go(2));
      is('two steps forward', 'two', 'two/#road');
      scrollTo(0, 1200);
      await nap(400);
      await back(() => visit(''));
      await back(() => visit('two/'));
      is('again from the home page', 'two', 'two/#road');
      if (Math.abs(scrollY - 1200) > 3) e.push('its reading place is lost: ' + scrollY);
      if (placeIn(ARTICLES[0])?.id !== 'race') e.push('the reading place of the first is lost');
      /* something else is opened while it loads: it doesn't come any more */
      two.data = two.built = null;
      await back(() => visit('moon/#photos'));
      visit('two/#race');
      await nap(300);
      visit('moon/#hoax');
      await nap(1200);
      await idle();
      is('a newer wish', 'moon', 'moon/#hoax');
      two.data = two.built = null;
      fail = true;
      await loadArticle(two).then(
        () => e.push('a failed load is taken for an article'),
        () => {},
      );
      fail = false;
      await loadArticle(two).catch(() => e.push('after a failed load it never comes'));
      window.fetch = own;
      return e;
    });
    await z.load('moon/');
    const direct = await z.js("chapter?.way + ' ' + currentAddress() + ' ' + document.querySelectorAll('.ch').length");
    await z.load('moon/#hoax-6');
    const exact1 = await z.js(
      "currentAddress() + ' ' + Math.abs(byId('text-hoax-6').getBoundingClientRect().top) / innerHeight",
    );
    /* the address of the article says it itself when its text can't come */
    const e = [...r, ...z.errors];
    if (!/^moon\/#\w+ moon\/#\w+ 14$/.test(direct)) e.push('/moon/ opens ' + direct);
    if (!/^moon\/#hoax-6 0/.test(exact1)) e.push('/moon/#hoax-6 opens ' + exact1);
    await z.close();
    return e;
  });
  if (begins(3) && !QUICK) {
    await fastPresses('Computer', 1440, 900);
    await fastPresses('Phone', 375, 812, true);
    /* smoothness: the processor is slowed 4 times, like a weak computer */
    const g = await open(1440, 900);
    await g.load();
    const slow = r => g.cmd('Emulation.setCPUThrottlingRate', { rate: r });
    /* a cloud computer has no graphics card, so its processor also draws the picture. That leaves less for the page than on a real weak computer, and 3 times is the fair slowdown there */
    const RATE =
      process.platform === 'linux' &&
      (await g.js(() => {
        const c = document.createElement('canvas').getContext('webgl'),
          x = c?.getExtension('WEBGL_debug_renderer_info');
        return !x || /swiftshader|llvmpipe/i.test(c.getParameter(x.UNMASKED_RENDERER_WEBGL));
      }))
        ? 3
        : 4;
    /* the computer may be busy, so the best of three tries counts */
    const probe = async f => {
      let r;
      for (let i = 0; i < 3; i++) {
        const x = await once(f);
        if (!r || x.fps > r.fps) r = x;
        if (r.fps >= 40) break;
      }
      return r;
    };
    const once = async f => {
      await g.js(
        'window.F = []; window.go1 = true; (function l(t) { F.push(t); go1 && requestAnimationFrame(l); })(performance.now())',
      );
      await f();
      const F = await g.js('go1 = false; F');
      const d = F.slice(1)
        .map((t, i) => t - F[i])
        .slice(1);
      return { fps: Math.round((d.length / (F.at(-1) - F[0])) * 1000), worst: Math.round(Math.max(...d)) };
    };
    /* movement every 8 ms, like a trackpad */
    const wave = async p => {
        for (let i = 0; i < 110; i++) {
          g.mouse('mouseMoved', ...p(i)).catch(() => {});
          await nap(8);
        }
      } /* a game or another program running nearby only lowers the number, so a low result is measured up to three times. A real slowdown stays in all three */,
      smooth = async f => {
        const all = [];
        for (let i = 0; i < 3; i++) {
          if (i) await nap(1500);
          const { fps } = await probe(f);
          all.push(fps);
          if (fps >= 40) return '';
        }
        return `${all.join(', ')} frames per second in three runs, at least 40 needed`;
      };
    await test('2.7', 'Smooth: home page picture under the pointer', async () => {
      await slow(RATE);
      return await smooth(() => wave(i => [720 + 90 * Math.sin(i / 9), 520 + 90 * Math.cos(i / 13)]));
    });
    await test('2.7', 'Smooth: into the article and back', async () => {
      await g.mouse('mouseMoved', 5, 890);
      await nap(400);
      return await smooth(async () => {
        await g.js("visit('race')");
        await nap(1000);
        await g.js("visit('')");
        await nap(1000);
      });
    });
    await test('2.7', 'Smooth: article scrolling', async () => {
      await g.js("visit('photos'); nap(1200)");
      return await smooth(async () => {
        for (let i = 0; i < 60; i++) {
          g.cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 500, deltaX: 0, deltaY: 90 }).catch(
            () => {},
          );
          await nap(16);
        }
      });
    });
    await test('2.7', 'Smooth: chapter list under a trackpad', async () => {
      await g.js("byId('deck').click(); nap(900)");
      return await smooth(() => wave(i => [1330 - (i % 3), 780 - 330 * (1 - Math.cos(i / 16))]));
    });
    await test('2.7', 'Smooth: search results under the pointer', async () => {
      await g.js(
        "closeList(); openSearch(); nap(600).then(() => { find.value = 'луна'; showResults(); return nap(300); })",
      );
      const r = await smooth(() => wave(i => [500 + i, 420 + 200 * Math.sin(i / 12)]));
      await slow(1);
      return r;
    });
    await g.close();

    /* all screen sizes: from a small iPhone to a large monitor */
    await test('1.7', 'Nine screen sizes: home, chapter, windows, list and search fit', async () => {
      const e = [],
        sweep = async list => {
          const z = await open(1440, 900);
          for (const [w, h, name] of list) {
            await z.cmd('Emulation.setDeviceMetricsOverride', {
              width: w,
              height: h,
              deviceScaleFactor: 1,
              mobile: w < 1000,
            });
            await z.cmd('Emulation.setTouchEmulationEnabled', { enabled: w < 1100 });
            await z.load();
            for (const x of await z.js(async () => {
              const e = [],
                out = (n, s) => {
                  const r = n.getBoundingClientRect();
                  if (r.left < -1 || r.right > innerWidth + 1) e.push(s + ' wider than the screen');
                  if (r.top < -1 || r.bottom > innerHeight + 1) e.push(s + ' taller than the screen');
                },
                side = s => {
                  if (document.scrollingElement.scrollWidth > innerWidth + 1) e.push(s + ' scrolls sideways');
                };
              side('home');
              const r = about.getBoundingClientRect();
              if (Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2) > 1)
                e.push('caption is off center');
              for (const id of ['race', 'photos', 'hoax']) {
                visit(id);
                await idle();
                side(id);
              }
              const l = [...chapter.a.querySelectorAll('.ref[data-k]')].find(x => noted(x));
              l.click();
              await idle();
              out(stage.querySelector('.note'), 'link window');
              byId('shut').click();
              await idle();
              await nap(40);
              visit('photos');
              await idle();
              const i = chapter.a.querySelector('figure>img');
              i.scrollIntoView({ block: 'center' });
              await nap(150);
              i.click();
              await nap(450);
              await idle();
              const b = stage.querySelector(':scope>.pic');
              b ? out(b, 'photo') : e.push('the photo did not open');
              byId('shut').click();
              await idle();
              await nap(40);
              byId('deck').click();
              await nap(700);
              const S = chapters.filter(c => listed(c)),
                Q = S.map(c => c.leaf.getBoundingClientRect()),
                full = S.filter(c => new DOMMatrix(getComputedStyle(c.leaf).transform).a > 0.97);
              /* the small rows at the edge only show that there is more */ if (full.length > 10 || full.length < 3)
                e.push('chapters in the list: ' + full.length);
              if (
                Q.some(r => r.right > innerWidth + 1) ||
                S.some(c => c.leaf.querySelector('.t').getBoundingClientRect().left < 0) ||
                full.some(c => c.leaf.getBoundingClientRect().width < 40)
              )
                e.push('chapter list is wider than the screen');
              if (Q.some(r => r.top < -1)) e.push('chapter list is taller than the screen');
              closeList();
              await nap(350);
              openSearch();
              await idle();
              find.value = 'луна';
              showResults();
              await nap(60);
              if ([...results.querySelectorAll('button')].some(x => x.getBoundingClientRect().right > innerWidth + 1))
                e.push('search is wider than the screen');
              closeSearch();
              await nap(400);
              return e;
            }))
              e.push(name + ': ' + x);
          }
          e.push(...new Set(z.errors));
          await z.close();
        };
      await Promise.all(
        [
          [
            [320, 568, 'iPhone SE'],
            [360, 740, 'Android'],
            [430, 932, 'iPhone Pro Max'],
          ],
          [
            [812, 375, 'phone sideways'],
            [768, 1024, 'iPad'],
            [1024, 768, 'iPad sideways'],
          ],
          [
            [1280, 720, 'MacBook Air'],
            [1512, 860, 'MacBook Pro'],
            [2560, 1440, 'large monitor'],
          ],
        ].map(sweep),
      );
      return e;
    });
    /* the page under an open thing, and the page during a change of chapters */
    await test('2.19', 'the page stands still under everything that opens and never gets wider', async () => {
      const e = [];
      for (const [w, h, phone] of [
        [1440, 900, false],
        [812, 375, true],
      ]) {
        const z = await open(w, h, phone),
          name = phone ? 'phone sideways' : 'computer',
          press = async () => {
            const k = { key: 'PageDown', code: 'PageDown', windowsVirtualKeyCode: 34 };
            await z.cmd('Input.dispatchKeyEvent', { type: 'keyDown', ...k });
            await z.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
          },
          drag = async () => {
            const T = (type, y) =>
              z.cmd('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: w * 0.4, y }] });
            await T('touchStart', h * 0.25);
            for (let i = 1; i < 9; i++) {
              await T('touchMove', h * 0.25 + (h * 0.4 * i) / 8);
              await nap(16);
            }
            await T('touchEnd');
          },
          y = () => z.js('scrollY'),
          move1 = async () => {
            await (phone ? drag() : press());
            await nap(400);
          };
        await z.load();
        await z.js("visit('photos'); idle().then(() => { scrollTo(0, 1500); return nap(300); })");
        const a = await y();
        await move1();
        if (Math.abs((await y()) - a) < 20) e.push(name + ': the page does not scroll at all');
        for (const [n, on, off] of [
          ['the chapter list', 'deck.click()', 'closeList()'],
          ['search', 'openSearch()', 'closeSearch()'],
          ['a photo', "chapter.a.querySelector('figure>img').click()", 'closeViewer()'],
        ]) {
          await z.js(`${on}; nap(700)`);
          const from = await y();
          await move1();
          const d = Math.round((await y()) - from);
          if (Math.abs(d) > 1) e.push(`${name}: the page moves ${d} under ${n}`);
          await z.js(`${off}; nap(600)`);
        }
        e.push(
          ...(
            await z.js(async () => {
              let more = 0,
                low = 1;
              const watch = async h => {
                visit(h);
                for (const a = performance.now(); performance.now() - a < 750;) {
                  await new Promise(requestAnimationFrame);
                  more = Math.max(more, document.scrollingElement.scrollWidth - innerWidth);
                  if (!h || !chapter) continue;
                  low = Math.min(low, +getComputedStyle(deck).opacity);
                }
                await idle();
              };
              for (const h of ['race', 'dust', 'road']) await watch(h);
              scrollTo(0, 2500);
              await nap(400);
              await watch('');
              low = 1;
              await watch('road');
              return [
                more > 1 ? `the page gets ${more} wider while chapters change` : '',
                low < 0.9 ? 'the corner button blinks when an article opens in the middle' : '',
              ].filter(Boolean);
            })
          ).map(x => name + ': ' + x),
        );
        await z.close();
      }
      return e;
    });
    /* a safety net: even if foreign code gets into the page one day, the browser doesn't run it */
    await test('11.3', 'code from outside does not run on the page', async () => {
      const z = await open(1440, 900);
      await z.load();
      const r = await z.js(async () => {
        const e = [],
          box = document.createElement('div'),
          code = document.createElement('script'),
          far = document.createElement('script');
        box.innerHTML = '<img src="nothing.jpg" onerror="window.HACK = 1">';
        code.textContent = 'window.HACK = 2';
        far.src = 'https://example.com/x.js';
        const stopped1 = [];
        document.addEventListener('securitypolicyviolation', v => stopped1.push(v.effectiveDirective));
        document.body.append(box, code, far);
        const sent = await fetch('https://example.com/').then(
          () => true,
          () => false,
        );
        await nap(400);
        if (window.HACK) e.push('foreign code ran');
        if (sent) e.push('data can be sent to another site');
        for (const d of ['script-src-attr', 'script-src-elem', 'connect-src'])
          if (!stopped1.includes(d)) e.push(d + ' is not limited');
        return e;
      });
      await z.close();
      return r;
    });
    /* video players: each one is a whole website, too many of them make an iPhone reload the page */
    await test(
      '8.5',
      'players that are not needed leave the page, experiments that stand still are not drawn',
      async () => {
        const z = await open(1440, 900);
        await z.load();
        const r = await z.js(async () => {
          const e = [],
            live = () => document.querySelectorAll('.yt iframe').length;
          visit('kubrick');
          await idle();
          for (const f of chapter.a.querySelectorAll('.yt')) {
            f.scrollIntoView({ block: 'center' });
            await nap(450);
            if (!f.querySelector('iframe')) e.push('no player on the screen');
          }
          if (live() > 5) e.push(live() + ' players at once in one chapter');
          visit('unknown');
          await idle();
          await nap(300);
          if (live()) e.push(live() + ' players left after the chapter');
          visit('kubrick');
          await idle();
          chapter.a.querySelector('.yt').scrollIntoView({ block: 'center' });
          await nap(600);
          if (!chapter.a.querySelector('.yt iframe')) e.push('the player does not come back');
          visit('photos');
          await idle();
          const own = CanvasRenderingContext2D.prototype.clearRect;
          let n = 0;
          CanvasRenderingContext2D.prototype.clearRect = function (...a) {
            n++;
            own.apply(this, a);
          };
          const w = [...chapter.a.querySelectorAll('.sim')].find(w => w.querySelector('[aria-label=Exposure]'));
          w.scrollIntoView({ block: 'center' });
          await nap(700);
          if (!n) e.push('the experiment is not drawn');
          n = 0;
          await nap(400);
          if (n) e.push(`a still experiment was drawn ${n} times`);
          const i = w.querySelector('input'),
            c = w.querySelector('canvas'),
            a = c.toDataURL();
          i.value = 90;
          i.dispatchEvent(new Event('input', { bubbles: true }));
          await nap(100);
          if (c.toDataURL() === a) e.push('the experiment does not answer');
          CanvasRenderingContext2D.prototype.clearRect = own;
          return e;
        });
        await z.close();
        return r;
      },
    );
    /* weight of the first load */
    await test('8.1', 'Home page with code is under 900 KB', async () => {
      const z = await open(1440, 900);
      const urls = {};
      let sum = 0;
      /* counted is what travels to a reader: the code without comments and spaces, and every text packed, as GitHub Pages sends it. The server of this check sends it unpacked */
      const { transformSync } = need('esbuild'),
        spare = u => {
          const name = u.split('?')[0].replace(home, ''),
            loader = /\.(js|css)$/.exec(name)?.[1];
          if (!/\.(js|css|json)$/.test(name) || !(name in made || L.includes(name))) return 0;
          const own = Buffer.from(made[name] ?? read(name)),
            sent =
              loader && !process.env.BUILT
                ? transformSync(own.toString(), { loader, minify: true, charset: 'utf8' }).code
                : own;
          return own.length - zlib.gzipSync(sent).length;
        };
      on.push(m => {
        if (m.method === 'Network.responseReceived') urls[m.params.requestId] = m.params.response.url;
        if (m.method === 'Network.loadingFinished')
          sum += m.params.encodedDataLength - spare(urls[m.params.requestId] || '');
      });
      await z.load();
      return sum > 9e5 ? Math.round(sum / 1024) + ' KB' : '';
    });
  }
  /* page look against the approved screenshots */
  fs.mkdirSync(OLD, { recursive: true });
  fs.mkdirSync(NEW, { recursive: true });
  for (const f of files(NEW)) fs.rmSync(path.join(NEW, f));
  begins(1);
  if (APPROVE) for (const k in shots) fs.writeFileSync(path.join(OLD, k + '.png'), Buffer.from(shots[k], 'base64'));
  const q = await open(800, 600);
  await q.cmd('Page.navigate', { url: home + 'version.txt' });
  await test('8.3', 'Pages look the same as approved', async () => {
    const e = [];
    for (const k in shots) {
      const f = path.join(OLD, k + '.png');
      if (!fs.existsSync(f)) {
        fs.writeFileSync(path.join(NEW, k + '.png'), Buffer.from(shots[k], 'base64'));
        e.push(k + ': no approved screenshot');
        continue;
      }
      const r = await q.js(
        `(async () => { const get = async s => { const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d'); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); }; const [a, b] = await Promise.all([get('${fs.readFileSync(f).toString('base64')}'), get('${shots[k]}')]); if (a.width !== b.width || a.height !== b.height) return 100; let d = 0; for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 60) d++; return d / a.data.length * 400; })()`,
      );
      if (r > 0.1) {
        fs.writeFileSync(path.join(NEW, k + '.png'), Buffer.from(shots[k], 'base64'));
        e.push(`${k}: differs by ${r.toFixed(1)}%`);
      }
    }
    return e;
  });
  clearTimeout(hung);
  await send('Browser.close').catch(() => {});
  ws.close();
  await new Promise(f => {
    if (chrome.exitCode !== null) f();
    else {
      chrome.on('exit', f);
      setTimeout(f, 4000);
    }
  });
  srv.closeAllConnections();
  srv.close();
  try {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {}
}

/* result */
if (process.argv.includes('--all')) for (const [r, name] of good) console.log(`  ok   ${r}  ${name}`);
for (const [r, name, e] of bad) console.log(`  FAIL  ${r}  ${name}\n       ${e}`);
console.log(
  `\n  ${bad.length ? `Failed: ${bad.length}, passed: ${good.length}` : `All good, checks passed: ${good.length}`}. Time: ${Math.round((Date.now() - started) / 1000)} s`,
);
if (bad.some(b => b[0] === '8.3'))
  console.log(
    '  The new look is in tests/changed, the old one in tests/approved. If you like the new one, run Approve look.bat',
  );
process.exitCode = bad.length ? 1 : 0;
