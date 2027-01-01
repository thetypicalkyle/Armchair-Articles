'use strict';
/* video: nothing starts by itself, only one plays */
let serial = 0;
const players = [],
  hush = me => players.forEach(p => p !== me && p.pause());
/* a player is heavy to load, so it waits until the page stops moving. Before, scrolling stumbled at every video */
let moved = 0;
addEventListener('scroll', () => (moved = performance.now()), { passive: true });
const rest = f => {
  const left = 180 - (performance.now() - moved);
  left > 0 && moved ? setTimeout(rest, left, f) : f();
};
const near = new IntersectionObserver(
  L =>
    L.forEach(e => {
      e.target.near = e.isIntersecting;
      later(() => rest(() => later(() => e.target.seen?.(e.target.near && e.target.getClientRects().length > 0))));
    }),
  { rootMargin: '500px 0px' },
);
function local(b) {
  const f = el('figure'),
    v = el('video');
  v.src = `media/${b.video}.mp4`;
  v.dataset.poster = full('p_' + b.video);
  ahead.observe(v);
  v.preload = 'none';
  v.style.aspectRatio = DIM['p_' + b.video].join('/');
  v.controls = v.playsInline = true;
  if (b.from) v.addEventListener('loadedmetadata', () => (v.currentTime = b.from), { once: true });
  const me = { pause: () => v.pause(), b, v };
  players.push(me);
  v.onplay = () => hush(me);
  f.append(v);
  f.insertAdjacentHTML('beforeend', cap(b));
  return f;
}
/* YouTube: the player sends its time and state to the page as messages, so the separate YouTube script isn't needed */
const YTO = 'https://www.youtube.com',
  tubes = new Map();
/* a player that is not needed any more is taken off the page. Each one is a whole website inside the page and keeps its memory, and an iPhone reloads a page that takes too much. What stays: the players near the screen, those the reader has played, and the last few others, so that scrolling back a little doesn't load them again */
const SPARE = 2;
const sweep = () => {
  const L = players.filter(p => p.spare?.()),
    far = L.filter(p => p.open()).sort((a, z) => z.used - a.used);
  for (const p of L) if (!p.open() || far.indexOf(p) >= SPARE) p.drop();
};
addEventListener('message', e => {
  if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
  let d = e.data;
  try {
    if (typeof d === 'string') d = JSON.parse(d);
  } catch {
    return;
  }
  tubes.get(d?.id)?.(d);
});
addEventListener('blur', () => setTimeout(() => players.forEach(p => p.touched?.()), 1500));
/* the player is set to the right frame in advance without sound. If the browser doesn't allow it, the cover stays and it starts from the same second */
function tube(b) {
  const f = el('figure'),
    w = el('div', 'yt'),
    hold = el('div', 'hold'),
    cover = el('div', 'cover', 'Loading video');
  const back = el(
    'button',
    'back',
    '<svg class="i" viewBox="0 0 32 32" aria-hidden="true"><path d="M18 28A12 12 0 1 0 6 16v6.2l-3.6-3.6L1 20l6 6l6-6l-1.4-1.4L8 22.2V16a10 10 0 1 1 10 10Z"/></svg>',
  );
  back.type = 'button';
  back.title = 'Back to the start of the clip';
  back.setAttribute('aria-label', 'Back to the start of the clip');
  if (FOUR3.has(b.yt)) f.style.setProperty('--ar', '4/3');
  w.append(hold, cover);
  f.append(w);
  f.insertAdjacentHTML('beforeend', cap(b));
  f.querySelector('figcaption').append(back);
  const id = 'yt' + serial++;
  let fr = null,
    st = 'none',
    alive = false,
    state = -1,
    now = b.from,
    ended = false,
    quiet = false,
    played = false,
    hello = 0,
    guard = 0;
  const cmd = (func, ...args) =>
    fr?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args, id, channel: 'widget' }), YTO);
  const wide = on => back.classList.toggle('on', on);
  const fail = t => {
    st = 'fail';
    clearTimeout(guard);
    clearInterval(hello);
    cover.hidden = false;
    cover.innerHTML = `<span>${t}</span><a href="https://www.youtube.com/watch?v=${b.yt}&t=${b.from}s" target="_blank" rel="noopener">Open on YouTube</a>`;
  };
  const ready = () => {
    if (st === 'ready' || st === 'fail') return;
    st = 'ready';
    clearTimeout(guard);
    cmd('unMute');
    cmd('setVolume', 50);
    cover.hidden = true;
  };
  const got = d => {
    if (d.event === 'onError') return fail('This video is unavailable');
    if (!alive && (d.event === 'onReady' || d.info?.playerState != null)) {
      alive = true;
      clearInterval(hello);
      cmd('addEventListener', 'onError');
      cmd('addEventListener', 'onStateChange');
      if (st === 'wait') {
        st = 'warm';
        clearTimeout(guard);
        cmd('mute');
        cmd('playVideo');
        guard = setTimeout(ready, 5000);
      }
    }
    const s = d.event === 'onStateChange' ? d.info : d.info?.playerState;
    if (d.info?.currentTime != null) now = d.info.currentTime;
    if (typeof s === 'number') {
      const was = state;
      state = s;
      if (s === 1 && st === 'warm') {
        st = 'stop';
        clearTimeout(guard);
        cmd('pauseVideo');
        cmd('seekTo', b.from, true);
        guard = setTimeout(() => {
          cmd('pauseVideo');
          ready();
        }, 400);
      } else if (s === 1 && was !== 1 && st === 'ready') hush(me);
    }
    if (st !== 'ready' || state !== 1) return;
    played = true;
    if (!quiet) {
      quiet = true;
      cmd('setOption', 'captions', 'track', {});
      cmd('unloadModule', 'captions');
    }
    wide(true);
    if (!ended && now >= b.to && now < b.to + 3) {
      ended = true;
      cmd('pauseVideo');
    }
  };
  const warm = () => {
    if (st !== 'none') return;
    if (!online) return fail('Video plays when the site is opened through Open site.bat');
    st = 'wait';
    guard = setTimeout(ready, 12000);
    fr = el('iframe');
    fr.title = 'Video';
    fr.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    fr.allowFullscreen = true;
    fr.referrerPolicy = 'strict-origin-when-cross-origin';
    fr.onload = () => {
      tubes.set(id, got);
      clearInterval(hello);
      let n = 0;
      const hi = () => {
        if (alive || n++ > 240 || !fr.contentWindow) return clearInterval(hello);
        fr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id, channel: 'widget' }), YTO);
      };
      hi();
      hello = setInterval(hi, 250);
    };
    fr.src = `${YTO}/embed/${b.yt}?start=${b.from}&playsinline=1&rel=0&hl=en&iv_load_policy=3&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
    hold.append(fr);
  };
  /* back to the state before the player was loaded: it can be loaded again */
  const drop = () => {
    clearTimeout(guard);
    clearInterval(hello);
    tubes.delete(id);
    fr?.remove();
    fr = null;
    st = 'none';
    alive = ended = quiet = played = false;
    state = -1;
    now = b.from;
    cover.textContent = 'Loading video';
    cover.hidden = false;
    wide(false);
  };
  const me = {
    pause: () => cmd('pauseVideo'),
    b,
    state: () => st,
    info: () => ({ alive, state, now }),
    cmd,
    used: 0,
    drop,
    open: () => f.getClientRects().length > 0,
    spare: () => fr && !played && !(f.near && me.open()),
    /* the player was started but doesn't report its state: the back button is needed anyway */
    touched: () => {
      if (alive || !fr || document.activeElement !== fr) return;
      played = true;
      wide(true);
    },
  };
  players.push(me);
  back.onclick = () => {
    ended = false;
    cmd('pauseVideo');
    cmd('seekTo', b.from, true);
    setTimeout(() => cmd('pauseVideo'), 250);
    wide(false);
  };
  f.seen = on => {
    me.used = performance.now();
    if (on) warm();
    sweep();
  };
  near.observe(f);
  f.me = me;
  return f;
}
