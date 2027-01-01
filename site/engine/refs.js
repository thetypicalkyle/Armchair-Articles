/* what opens from a link in the text: a note, a photo or a video of the source */
import { el, isDrawn, keepTrying, nap, photoUrl, whenDecoded } from './core.js';
import { article, source } from './state.js';
import { startWhenDrawn } from './motion.js';
import { holdPressed } from './wait.js';
import { deepLink, noteFor, siteName, sourceKind } from './links.js';
import { escapeHtml, typography } from './text.js';
import { flyOpen } from './flight.js';
import { centerViewer, closeButton, closing, fillViewer, lendPhoto, shadeTop, stage, whenShut } from './viewer.js';
import { photoFrame, revealPhoto, sayPhotoFailed, setPhotoSize, whenLoaded } from './photos.js';
import { nearScreen, players, youtubePlayer } from './video.js';
import { kindOf } from './content.js';
import { layOut } from './article.js';
import { buildBlock } from './blocks.js';
export { sourceLine, photoAddress, openSource, growOpen };

/* under everything that opens: a quiet underlined line to the source. It doesn't look like the links in the text and says what it does */
const sourceLine = (s, n) =>
  s.url &&
  `<span class="credit"><a class="open" href="${deepLink(s, n)}" target="_blank" rel="noopener">Open ${siteName(s.url)}${n?.page ? ', page\u00a0' + n.page : ''}</a></span>`;
/* a window written in the editor: blocks, the same as in a chapter. The answer is the window and what ends its videos and sounds when it has closed */
const builtNote = s => {
  const a = el(
      'article',
      'note built',
      `<div class="read" tabindex="-1">${s.title ? `<h3>${typography(s.title)}</h3>` : ''}</div>`,
    ),
    was = players.length;
  layOut(
    a.firstChild,
    s.blocks.map(b => [kindOf(b), buildBlock(b, article.data)]),
  );
  const mine = players.slice(was);
  return [a, () => letPlayersGo(mine)];
};
const letPlayersGo = L => {
  for (const p of L) {
    p.pause();
    players.splice(players.indexOf(p), 1);
    setTimeout(() => p.drop?.(), 600); /* after the window has closed */
  }
};
/* note: a sheet with what exactly the source says and a page cutout. It is as high as its text, a long one scrolls inside. The line to the source stands under it, like under a photo */
const openNote = (s, from) => {
  if (s.blocks) {
    const [a, end] = builtNote(s);
    a.lang = article.language;
    fillViewer(a, sourceLine(s, s), from, end);
    centerViewer();
    return growOpen(a, from);
  }
  const n = noteFor(s, from.textContent) || { text: '' },
    [w, h] = article.data.photos[n.photo] || [],
    a = el(
      'article',
      'note',
      `<div class="read" tabindex="-1"><h3>${typography(s.title)}</h3>${n.text
        .split('\n')
        .filter(Boolean)
        .map(p =>
          p[0] === '>'
            ? `<blockquote><p>${typography(p.slice(1).split(' | ')[0].trim())}</p>${p.includes(' | ') ? `<p lang="en">${escapeHtml(p.split(' | ')[1].trim())}</p>` : ''}</blockquote>`
            : `<p>${typography(p)}</p>`,
        )
        .join(
          '',
        )}${n.photo ? `<img src="${photoUrl(n.photo)}" width="${w}" height="${h}" decoding="sync" alt="">` : ''}</div>`,
    );
  a.lang = article.language;
  fillViewer(a, sourceLine(s, n), from);
  centerViewer();
  const cutout = a.querySelector('img');
  if (!cutout || isDrawn(cutout)) return growOpen(a, from);
  stage.className = 'wait';
  whenDecoded([cutout], 1500).then(() => {
    if (a.isConnected && !closing) growOpen(a, from);
  });
};

const growOpen = (x, from) => {
  shadeTop(true);
  const L = flyOpen(x, from, false, closeButton);
  if (L) {
    startWhenDrawn(L);
    lendPhoto(from);
  }
  holdPressed(null);
  stage.className = L ? 'flown' : 'up';
};
/* photo from another site: the address of the picture itself is looked up once */
const photoAddresses = {},
  photoAddress = u =>
    (photoAddresses[u] ??= (async () => {
      if (u.includes('commons.')) return u.replace('/wiki/File:', '/wiki/Special:FilePath/') + '?width=1920';
      if (u.includes('images-assets')) return u.replace('~orig', '~large');
      const L = (
        await (await fetch('https://images-api.nasa.gov/asset/' + u.split('/details/')[1])).json()
      ).collection.items.map(x => x.href);
      return (
        L.find(x => /~large\.jpg/i.test(x)) ||
        L.find(x => /~medium\.jpg/i.test(x)) ||
        L.find(x => /\.jpg/i.test(x))
      ).replace('http:', 'https:');
    })().catch(e => {
      delete photoAddresses[u];
      throw e;
    }));
async function openSource(k, from) {
  if (closing) return whenShut(() => openSource(k, from));
  const s = source(k),
    kind = sourceKind(s);
  if (kind === 'page') return openNote(s, from);
  if (kind === 'youtube') {
    const q = new URL(s.url).searchParams,
      f = youtubePlayer(
        { id: q.get('v'), from: parseInt(q.get('t')) || 0, to: 1e9, shape: s.shape },
        typography(s.title) + sourceLine(s),
      );
    fillViewer(f, '', from, () => {
      nearScreen.unobserve(f);
      letPlayersGo([f.me]);
    });
    growOpen(f, from);
    /* the player is heavy to load, so it starts after the window has opened */ return setTimeout(
      () => f.isConnected && f.seen(true),
      440,
    );
  }
  const i = keepTrying(new Image()),
    o = photoFrame(s.title, from, sourceLine(s), i);
  i.alt = s.title;
  i.decoding = 'sync';
  const ok = await photoAddress(s.url)
    .then(u => {
      i.src = u;
      return whenLoaded(i);
    })
    .catch(() => false);
  if (!o.isConnected || closing) return;
  if (!ok) return sayPhotoFailed(o);
  await Promise.race([i.decode().catch(() => {}), nap(600)]);
  setPhotoSize(o, i.naturalWidth, i.naturalHeight);
  revealPhoto(o, from);
}
