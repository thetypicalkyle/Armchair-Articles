'use strict';
/* what opens from a link in the text: a note, a photo or a video of the source */
/* under everything that opens: a quiet underlined line to the source. It doesn't look like the links in the text and says what it does */
const out = (k, n) =>
  `<span class="credit"><a class="open" href="${deep(k, n)}" target="_blank" rel="noopener">Open ${host(S[k][1])}${n?.p ? ', page\u00a0' + n.p : ''}</a></span>`;
/* note: a sheet with what exactly the source says and a page cutout. It is as high as its text, a long one scrolls inside. The line to the source stands under it, like under a photo */
const sheet = (k, from) => {
  const n = note(k, from.textContent) || { t: '' },
    a = el(
      'article',
      'note',
      `<div class="read" tabindex="-1"><h3>${typo(S[k][0])}</h3>${n.t
        .split('\n')
        .filter(Boolean)
        .map(p =>
          p[0] === '>'
            ? `<blockquote><p>${typo(p.slice(1).split(' | ')[0].trim())}</p>${p.includes(' | ') ? `<p lang="en">${p.split(' | ')[1].trim()}</p>` : ''}</blockquote>`
            : `<p>${typo(p)}</p>`,
        )
        .join(
          '',
        )}${n.img ? `<img src="${full(n.img)}" width="${n.r[0]}" height="${n.r[1]}" decoding="sync" alt="">` : ''}</div>`,
    );
  a.lang = 'ru';
  show(a, out(k, n), from);
  seat();
  const cutout = a.querySelector('img');
  if (!cutout || drawn(cutout)) return grow(a, from);
  stage.className = 'wait';
  decoded([cutout], 1500).then(() => {
    if (a.isConnected && !gone) grow(a, from);
  });
};

const grow = (x, from) => {
  shadeTop(true);
  const L = fly(x, from, false, cross);
  if (L) {
    poised(L);
    lend(from);
  }
  hold(null);
  stage.className = L ? 'flown' : 'up';
};
/* photo from another site: the address of the picture itself is looked up once */
const found = {},
  locate = k =>
    (found[k] ??= (async () => {
      const u = S[k][1];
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
      delete found[k];
      throw e;
    }));
async function openRef(k, from) {
  if (gone) return whenShut(() => openRef(k, from));
  const [t, u] = S[k];
  if (!here(k)) return sheet(k, from);
  if (kind(k) === 'yt') {
    const q = new URL(u).searchParams,
      f = tube({ yt: q.get('v'), from: parseInt(q.get('t')) || 0, to: 1e9, raw: typo(t) + out(k) });
    show(f, '', from, () => {
      f.me.pause();
      near.unobserve(f);
      players.splice(players.indexOf(f.me), 1);
      setTimeout(f.me.drop, 600); /* after the window has closed */
    });
    grow(f, from);
    /* the player is heavy to load, so it starts after the window has opened */ return setTimeout(
      () => f.isConnected && f.seen(true),
      440,
    );
  }
  const i = frame(t, from, out(k)),
    fail = () => {
      if (!i.isConnected || gone) return;
      i.closest('.pic').remove();
      stage.className = 'up';
      stage.prepend(el('p', '', 'The photo did not load. It can be opened on the source website.'));
      seat();
    };
  try {
    i.src = await locate(k);
    await i.decode();
    size(i.closest('.pic'), i.naturalWidth, i.naturalHeight);
    reveal(i, from);
  } catch {
    fail();
  }
}
