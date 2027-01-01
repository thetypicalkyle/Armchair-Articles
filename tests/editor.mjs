// Goes through the editor in Chrome as its author does: a new article, text, a photo, a link, Save and Cancel, publishing, a second version, only by link, private, deleting. The site and GitHub are played from memory, nothing leaves the computer. Run: node tests/editor.mjs (about a minute)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT, SITE } from '../scripts/server.mjs';
import { build } from '../scripts/build.mjs';
import { host } from '../scripts/tools.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'),
  LIVE = host().live,
  BASE = new URL(LIVE).pathname,
  PHOTO = path.join(ROOT, 'articles/media/t_storm.jpg'),
  TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', txt: 'text/plain' },
  file = (buf, sha = crypto.createHash('sha1').update(buf).digest('hex')) => ({ buf, sha, size: buf.length });
let bad = 0;
const say = (name, ok) => {
  if (!ok) bad++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${name}`);
};

/* the repository: branches, commits = { path: file }, files that have been sent */
const first = {};
for (const [f, text] of Object.entries(build('20270101000000'))) first[f] = file(Buffer.from(text));
for (const f of fs.readdirSync(SITE, { recursive: true }).map(f => f.replace(/\\/g, '/')))
  if (/^(icon|fonts\/|media\/web\/)/.test(f) && fs.statSync(path.join(SITE, f)).isFile())
    first[f] = file(fs.readFileSync(path.join(SITE, f)));
const refs = { main: 'c0' },
  commits = { c0: first },
  sent = {},
  now = f => commits[refs.main][f];
const site = route => {
  const u = new URL(route.request().url()),
    f = decodeURIComponent(u.pathname)
      .replace(BASE, '')
      .replace(/(^|\/)$/, '$1index.html'),
    x = now(f) || now('404.html');
  return route.fulfill({
    status: now(f) ? 200 : 404,
    contentType: now(f) ? TYPES[f.split('.').pop()] || 'application/octet-stream' : 'text/html',
    body: x.buf,
  });
};
const github = route => {
  const q = route.request(),
    u = new URL(q.url()),
    p = u.pathname.split('/').slice(4).join('/'),
    headers = Object.fromEntries(['origin', 'headers', 'methods'].map(x => ['access-control-allow-' + x, '*'])),
    json = (x, status = 200) =>
      route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(x) }),
    after = start => (p.startsWith(start) ? p.slice(start.length) : ''),
    b = q.postDataJSON() || {};
  if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  if (after('git/ref/heads/'))
    return refs[after('git/ref/heads/')] ? json({ object: { sha: refs[after('git/ref/heads/')] } }) : json({}, 404);
  if (after('git/trees/'))
    return json({
      tree: Object.entries(commits[after('git/trees/')]).map(([path, { sha, size }]) => ({
        ...{ path, sha, size },
        type: 'blob',
      })),
    });
  if (after('contents/'))
    return route.fulfill({ headers, body: commits[u.searchParams.get('ref')][after('contents/')].buf });
  if (after('git/commits/')) return json({ tree: { sha: after('git/commits/') } });
  if (p === 'git/blobs') {
    const x = file(Buffer.from(b.content, b.encoding));
    sent[x.sha] = x;
    return json({ sha: x.sha }, 201);
  }
  if (p === 'git/trees') {
    const t = { ...commits[b.base_tree] },
      sha = 'c' + Object.keys(commits).length;
    for (const f of b.tree) {
      if (f.sha === null) delete t[f.path];
      else t[f.path] = f.sha ? sent[f.sha] : file(Buffer.from(f.content));
    }
    commits[sha] = t;
    return json({ sha }, 201);
  }
  if (p === 'git/commits') return json({ sha: b.tree }, 201);
  refs[(b.ref || p).split('heads/')[1]] = b.sha;
  return json({});
};

const browser = await chromium.launch(),
  context = await browser.newContext({ viewport: { width: 1512, height: 860 } });
await context.route(new URL(LIVE).origin + '/**', site);
await context.route('https://api.github.com/**', github);
const page = await context.newPage(),
  errors = [],
  wait = ms => page.waitForTimeout(ms),
  menu = async what => {
    await page.click('.editor-bar .more');
    /* at once, while the words are still on their way out of the icon */
    const r = await page.locator('.fan-menu button', { hasText: what }).boundingBox();
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  },
  ready = text => page.locator('.told', { hasText: text }).waitFor({ timeout: 30000 }),
  inSite = k => JSON.parse(now('edit/site.json').buf)[k],
  list = () => inSite('list');
page.setDefaultTimeout(8000);
page.on('pageerror', e => errors.push(e.message));
try {
  await page.goto(LIVE + 'pole/edit#now');
  await page.waitForSelector('.login');
  say('a stranger sees only the login', !(await page.locator('.desk,.flap').count()));
  /* the password is written nowhere, also not here: the visit counts as remembered */
  await page.evaluate(() => (localStorage.editor = Date.now()));
  await page.reload();
  await page.waitForSelector('.desk:visible');
  say('any address with /edit opens the same place', page.url() === LIVE + 'pole/edit/#now');
  say('looking changes nothing', /Published/.test(await page.locator('.editor-bar').innerText()));

  await page.goto(LIVE + 'edit/');
  await page.click('#dock .list-more');
  await page.waitForSelector('.panel-wrap.in');
  await page.keyboard.type('Письма из будущего');
  say('the language follows the title', (await page.locator('.cover-sheet .tongue').innerText()) === 'Russian');
  await page.click('.panel-wrap button:text-is("Start writing")');
  await page.waitForFunction(() => document.activeElement?.matches('h1[data-hint]'));
  await page.keyboard.type('Первое письмо');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Оно пришло утром');
  for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowLeft');
  await page.click('.choices >> text=Link');
  await page.waitForFunction(() => document.activeElement?.matches('.linking h3'));
  await page.keyboard.type('Утро');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Начало дня');
  await page.keyboard.press('Escape');
  await wait(1200);
  await page.locator('.desk:visible').focus();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.click('.rail.plus');
  const chooser = page.waitForEvent('filechooser');
  await page.click('.menu >> text="Photo"');
  await (await chooser).setFiles(PHOTO);
  await page.waitForSelector('.desk:visible figure img');
  await wait(700);
  const text = () => page.evaluate(() => [...document.querySelectorAll('.desk')].find(x => x.offsetParent).innerText),
    before = await text();
  await page.reload();
  await page.waitForSelector('.desk:visible figure img');
  say('a reload loses nothing', before.length > 15 && (await text()) === before);

  const lines = () =>
      page.evaluate(() =>
        [...[...document.querySelectorAll('.desk')].find(x => x.offsetParent).children]
          .map(x => x.textContent)
          .filter(Boolean),
      ),
    press = what => page.click(`.editor-bar button.on >> text="${what}"`);
  await press('Save');
  await page.locator('.desk:visible').focus();
  await page.keyboard.press('Control+End');
  for (const t of ['# Вечер', '- раз']) {
    await page.keyboard.type(t);
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Enter');
  await page.keyboard.type('Тут *важное* слово');
  say(
    'signs make a subheading, a list and slanted words',
    (await page.locator('.desk:visible > h2, .desk:visible li, .desk:visible i').allInnerTexts()).join() ===
      'Вечер,раз,важное',
  );
  await page.keyboard.press('Enter');
  await page.keyboard.type('/');
  await page.keyboard.type('tabl');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.desk:visible table');
  await page.keyboard.type('Час');
  const more = (await lines()).length;
  await press('Cancel');
  await ready('the last Save');
  const less = await text();
  await page.click('.told button');
  await page.waitForSelector('.desk:visible table');
  say(
    'Cancel goes back to the last Save, Undo brings the rest again',
    less === before && (await lines()).length === more,
  );
  const at = () =>
      page.evaluate(
        () => document.activeElement.matches('.desk,h1[data-hint]') && getSelection().focusNode?.textContent,
      ),
    low = await page.locator('.desk:visible').boundingBox();
  await page.evaluate(() => document.activeElement.blur());
  await page.mouse.click(low.x - 120, Math.min(700, low.y + low.height - 10));
  const beside = await at();
  await page.evaluate(() => (document.activeElement.blur(), scrollTo(0, 0)));
  await page.mouse.click(1300, 130);
  say('a press beside the text puts the cursor there', beside !== false && (await at()) === 'Первое письмо');
  const block = page.locator('.desk:visible > h2');
  await block.scrollIntoViewIfNeeded();
  await block.hover();
  const from = await page.locator('.rail.dots').boundingBox(),
    goal = await page.locator('.desk:visible > p:visible').last().boundingBox();
  await page.mouse.move(from.x + 20, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + 20, goal.y + goal.height, { steps: 6 });
  await page.mouse.up();
  say('a block moves where it is pulled', (await lines()).at(-1) === 'Вечер');
  await press('Cancel');
  await page.waitForSelector('.desk:visible table', { state: 'detached' });

  await page.click('.editor-bar >> text=Publish');
  await page.click('.panel-wrap button:text-is("Publish")');
  await page.fill('.panel-wrap input', 'github_pat_' + 'a'.repeat(40));
  await page.click('.panel-wrap button:text-is("Connect")');
  await ready('It is on the site');
  const a = list().at(-1),
    data = JSON.parse(now(a.file.split('?')[0]).buf),
    [, photo] = data.chapters[0].blocks;
  say('the article is on the site', a.title === 'Письма из будущего' && !!now(a.id + '/index.html'));
  say(
    'with its link, its photo, its cover and its words for the search',
    data.sources.n1?.blocks[0] === 'Начало дня' &&
      !!now(`media/web/${photo.photo}.webp`) &&
      !!now(a.cover.large.split('?')[0]) &&
      /Оно пришло утром/.test(now(a.search.split('?')[0]).buf),
  );
  const reader = await context.newPage();
  reader.on('pageerror', e => errors.push('reader: ' + e.message));
  await reader.goto(LIVE + a.id + '/');
  await reader.waitForSelector('article:visible .ref');
  say('a reader can open it', (await reader.locator('h1:visible').innerText()) === 'Первое письмо');

  await menu('Versions');
  await page.click('text=From this text');
  await wait(500);
  await page.locator('.desk:visible').focus();
  await page.keyboard.press('Control+Home');
  await page.keyboard.type('Вот. ');
  await page.click('.editor-bar >> text=Publish');
  await page.click('.panel-wrap button:text-is("Publish")');
  await ready('It is on the site');
  await reader.goto(`${LIVE}${a.id}/v1/`);
  await reader.waitForSelector('article:visible .ref');
  say(
    'a second version, and the first one stays readable',
    list().at(-1).version === 2 && !/Вот/.test(await reader.locator('article:visible').innerText()),
  );
  const choose = async (who, told) => {
    await page.click('.editor-bar .out');
    await page.click(`.seen-by b:text-is("${who}")`);
    await page.click('.panel-wrap button:text-is("Done")');
    await ready(told);
  };
  await choose('Only with the link', 'Only people with the link');
  const [by] = inSite('aside');
  await reader.goto(`${LIVE}${by.way}/`);
  await reader.waitForSelector('article:visible .ref');
  await reader.click('#logo');
  await reader.waitForSelector('.flap:visible');
  await reader.waitForTimeout(1200);
  say(
    'by link: its page opens, and nothing on the site knows of it',
    /^[\w-]+-\w{12}$/.test(by.way) &&
      !now(a.id + '/index.html') &&
      !now('index.html').buf.toString().includes(by.way) &&
      (await reader.locator('.flap').count()) === list().length,
  );
  await choose('Private', 'It is private now');
  say('private: no page at all', !now(by.way + '/index.html') && !now(a.id + '/index.html'));
  await page.reload();
  await page.waitForSelector('.desk:visible .ref');
  say('the editor still opens it', /Private/.test(await page.locator('.editor-bar').innerText()));
  await choose('Everyone', 'Everyone can see it');
  say(
    'and it can come back to everyone',
    list().at(-1).id === a.id && list().at(-1).versions.length === 2 && !!now(a.id + '/v1/index.html'),
  );
  await choose('Private', 'It is private now');
  await menu('Delete');
  await page.click('.panel-wrap button:text-is("Delete")');
  await page.waitForURL(LIVE + 'edit/');
  await page.waitForSelector('.flap');
  say(
    'a private article can be deleted',
    !Object.keys(commits[refs.main]).some(f => f.startsWith(`articles/${a.id}/`)) && !inSite('aside').length,
  );
} catch (e) {
  say('the way through the editor: ' + e.message.split('\n')[0], false);
}
say('no errors on the page' + (errors.length ? ': ' + [...new Set(errors)].join('; ') : ''), !errors.length);
await browser.close();
process.exit(bad ? 1 : 0);
