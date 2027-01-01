/* addresses somebody types or pastes: what they are */
import { siteName } from '../engine/links.js';
export { cleanUrl, videoOf, seconds, clockOf, freshName, sourceFields, withSource };

/* an address as a person writes it. The answer: a whole one, or nothing when it is none */
const cleanUrl = t => {
  t = (t || '').trim();
  if (!t) return '';
  try {
    const u = new URL(/^[a-z][a-z+.-]*:/i.test(t) ? t : 'https://' + t);
    return /^https?:$/.test(u.protocol) && /\.[a-z\d-]{2,}$/i.test(u.hostname) ? u.href : '';
  } catch {
    return '';
  }
};
/* 75, 1:15, 1:02:03 or 1m15s, as seconds */
const seconds = t => {
  t = String(t ?? '').trim();
  const h = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);
  if (/^\d+(:\d\d?){1,2}$/.test(t)) return t.split(':').reduce((a, x) => a * 60 + +x, 0);
  return h ? (+h[1] || 0) * 3600 + (+h[2] || 0) * 60 + (+h[3] || 0) : 0;
};
const clockOf = s =>
  !s
    ? ''
    : [...(s >= 3600 ? [Math.floor(s / 3600)] : []), Math.floor(s / 60) % 60, s % 60]
        .map((x, i) => (i ? String(x).padStart(2, '0') : x))
        .join(':');
/* a video another site lets play here. Nothing for all others */
const videoOf = url => {
  const u = cleanUrl(url) && new URL(cleanUrl(url));
  if (!u) return null;
  const site = siteName(u.href).replace(/^m\./, ''),
    path = u.pathname.split('/').filter(Boolean),
    from = seconds(u.searchParams.get('t') || u.searchParams.get('start'));
  if (site === 'youtu.be' || /^(music\.)?youtube(-nocookie)?\.com$/.test(site)) {
    const id =
      site === 'youtu.be' ? path[0] : /^(shorts|embed|live)$/.test(path[0]) ? path[1] : u.searchParams.get('v');
    return /^[\w-]{11}$/.test(id || '')
      ? { kind: 'youtube', id, from, to: 1e9, ...(path[0] === 'shorts' && { shape: '9:16' }) }
      : null;
  }
  if (site === 'vimeo.com' || site === 'player.vimeo.com') {
    const i = path.findIndex(x => /^\d+$/.test(x)),
      key = u.searchParams.get('h') || (/^[\da-f]{6,}$/.test(path[i + 1] || '') && path[i + 1]);
    return i < 0 ? null : { kind: 'vimeo', id: path[i], ...(key && { key }), ...(from && { from }) };
  }
  return null;
};
/* a name for something new in the file of an article */
const freshName = (taken, start) => {
  let n = 1;
  while (taken[start + n]) n++;
  return start + n;
};
/* where a block comes from: two fields, and the way back into the list of sources */
const sourceFields = [
  {
    k: 'url',
    says: 'Source link',
    hint: 'Where it is from. Can stay empty',
    place: 'https://',
    warn: t => (t && !cleanUrl(t) ? 'This is not an address yet' : ''),
  },
  { k: 'named', says: 'Name of the source', hint: 'Without it the name of the site is shown' },
];
const withSource = (b, { url, named }, data) => {
  const { source, ...rest } = b,
    now = data.sources[source],
    clean = cleanUrl(url);
  if (!clean) return rest;
  const title = named?.trim() || siteName(clean);
  if (now && now.url === clean && now.title === title) return b;
  const k = freshName(data.sources, 's');
  data.sources[k] = { title, url: clean };
  return { ...rest, source: k };
};
