'use strict';
/* links: source type and what opens over the page */
/* what the address doesn't tell */
const ODD = {
  landing: 'video',
  flare: 'video',
  tv11: 'video',
  senate: 'photo',
  u2ph: 'photo',
  flags: 'photo',
  bootph: 'photo',
  e192: 'photo',
  e193: 'photo',
  a12ph: 'data',
  a15ph: 'data',
  a17ph: 'data',
  shph: 'data',
  img11: 'data',
  rijks: 'data',
};
const host = u => new URL(u).hostname.replace(/^www\./, '');
const kind = k => {
  const u = S[k][1];
  return (
    ODD[k] ||
    (/youtube\.com|youtu\.be/.test(u)
      ? 'yt'
      : /vimeo\.com|\.mp4/.test(u)
        ? 'video'
        : /wikipedia\.org/.test(u)
          ? 'wiki'
          : /commons\.wikimedia|images\.nasa\.gov|images-assets/.test(u)
            ? 'photo'
            : /\.pdf|ntrs\.nasa|govinfo|historicaldocuments/.test(u)
              ? 'doc'
              : /github\.com|mendeley|nmc\/spacecraft|curator\.jsc/.test(u)
                ? 'data'
                : 'article')
  );
};
const here = k => kind(k) === 'yt' || /commons\.wikimedia|images\.nasa\.gov\/details|images-assets/.test(S[k][1]);

/* what the window says about a source. If it is used in several places, the one the phrase is about is chosen */
const note = (k, w = '') => {
  const L = NOTE[k];
  if (!L) return null;
  w = w.replace(/\u00a0/g, ' ').replace(/\u2060/g, '');
  return L.find(n => n.w && w.includes(n.w)) || L.find(n => !n.w) || L[0];
};
/* the address goes straight to the right place: to words on the page or to a page of the file */
const deep = (k, n) => {
  const u = S[k][1],
    at = n?.p ? 'page=' + n.p : n?.f ? ':~:text=' + encodeURIComponent(n.f).replace(/-/g, '%2D') : '';
  return at ? u.split('#')[0] + '#' + at : u;
};
