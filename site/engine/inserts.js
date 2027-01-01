/* blocks an author puts between the text: a quote, a list, a sound, a card of a book, a film or a page, a card of another article, a PDF */
import { chapterCount } from './content.js';
import { el, fileUrl, ROOT, setPhoto } from './core.js';
import { articleAt } from './library.js';
import { siteName } from './links.js';
import { loadAhead } from './photos.js';
import { escapeHtml, figure, markup, typography } from './text.js';
import { pauseVideos, players } from './video.js';
export { quote, list, sound, card, articleCard, pdf };

const ARROW = '<svg class="out" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 9.5l7-7M4 2.5h5.5V8"/></svg>';
/* a line that leads out of the site */
const outward = t => `<span class="foot">${escapeHtml(t)}${ARROW}</span>`;
const picture = (name, data) => {
  const [w, h] = data.photos[name],
    i = el('img');
  setPhoto(i, name, w, '(max-width:700px) 60vw, 400px');
  i.alt = '';
  i.width = w;
  i.height = h;
  i.loading = 'lazy';
  i.decoding = 'async';
  loadAhead.observe(i);
  return i;
};

const quote = (b, data) =>
  el('blockquote', 'quote', `<p>${markup(b.text, data)}</p>${b.by ? `<p class="by">${markup(b.by, data)}</p>` : ''}`);
const list = (b, data) =>
  el(b.numbered ? 'ol' : 'ul', 'points', b.items.map(x => `<li>${markup(x, data)}</li>`).join(''));

/* a recording: one line with a button, the way it has gone and the time */
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function sound(b, data) {
  const w = el(
      'div',
      'sound',
      '<button type="button" aria-label="Play"><svg viewBox="0 0 20 20" aria-hidden="true"><path class="go" d="M5 3l12 7l-12 7z"/><path class="stay" d="M5 3h3.5v14H5zM11.5 3H15v14h-3.5z"/></svg></button><input type="range" min="0" max="1" step="any" value="0" aria-label="Place in the recording"><span></span>',
    ),
    [button, way, time] = w.children,
    a = new window.Audio(),
    full = b.long || 0;
  a.preload = 'none';
  a.src = fileUrl('media/' + b.file);
  const me = { pause: () => a.pause(), b, v: a },
    show = () => {
      const all = a.duration || full;
      way.value = all ? a.currentTime / all : 0;
      way.style.setProperty('--p', way.value * 100 + '%');
      time.textContent = a.currentTime ? `${clock(a.currentTime)} / ${clock(all)}` : clock(all);
    };
  players.push(me);
  button.onclick = () => (a.paused ? a.play().catch(() => {}) : a.pause());
  a.onplay = () => pauseVideos(me);
  for (const k of ['play', 'pause'])
    a.addEventListener(k, () => {
      w.classList.toggle('on', !a.paused);
      button.setAttribute('aria-label', a.paused ? 'Play' : 'Pause');
    });
  for (const k of ['timeupdate', 'loadedmetadata', 'ended']) a.addEventListener(k, show);
  way.oninput = () => {
    const to = way.value * (a.duration || full);
    a.currentTime = to;
    show();
  };
  show();
  return figure(w, b, data);
}

/* a thing that lies somewhere else. film = its picture is as wide as a video, book = an upright cover beside the words, page = a small wide picture beside the words. Nothing of it plays here, so it has no play button */
const PLACES_OF_FILMS = {
  'netflix.com': 'Netflix',
  'tv.apple.com': 'Apple TV',
  'primevideo.com': 'Prime Video',
  'disneyplus.com': 'Disney+',
  'max.com': 'Max',
  'hbomax.com': 'Max',
  'mubi.com': 'MUBI',
};
const footOf = b => {
  const site = siteName(b.url);
  return b.form === 'film' ? 'Watch on ' + (PLACES_OF_FILMS[site] || site) : site;
};
const cardWords = (title, by, text, foot) =>
  `<span class="words-of"><b>${typography(title)}</b>${by ? `<small>${typography(by)}</small>` : ''}${text ? `<span>${typography(text)}</span>` : ''}${foot}</span>`;
const card = (b, data) => {
  const a = el('a', 'card ' + b.form, cardWords(b.title, b.by, b.text, b.url ? outward(footOf(b)) : ''));
  if (b.url) {
    a.href = b.url;
    a.target = '_blank';
    a.rel = 'noopener';
  }
  if (b.photo) a.prepend(picture(b.photo, data));
  else if (b.form !== 'page') a.prepend(el('span', 'blank', typography(b.title)));
  return a;
};
/* another article of this site. Its title, cover and date are the ones it has now */
const articleCard = b => {
  const d = articleAt(b.to.split('/#')[0].replace(/\/$/, ''));
  if (!d) return el('div', 'card gone');
  const a = el(
      'a',
      'card book article',
      cardWords(d.title, '', '', `<span class="foot">${d.date[1]}, ${chapterCount(d)}</span>`),
    ),
    i = el('img');
  a.href = ROOT + b.to;
  i.src = fileUrl(d.cover.small);
  i.alt = '';
  i.loading = 'lazy';
  a.prepend(i);
  return a;
};

/* a PDF: its pages as pictures in a small window of their own that can be scrolled, a press opens the file itself in a new tab. An iPhone shows only the first page of a file that stands in another page, and a program that reads PDF files weighs more than the whole site. Pictures are the same everywhere */
function pdf(b, data) {
  const w = el('div', 'pdf'),
    pages = el('div', 'pages'),
    a = el('a', 'lab r', 'Open' + ARROW),
    no = el('div', 'lab l'),
    url = fileUrl(`media/${b.file}.pdf`);
  for (let k = 1; k <= b.shown; k++) pages.append(picture(`${b.file}-${k}`, data));
  if (b.shown < b.pages) pages.append(el('p', '', `${b.pages - b.shown} more pages are in the file`));
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  const [x, y] = data.photos[b.file + '-1'];
  w.style.setProperty('--page', x / y);
  const count = () => {
    const mid = pages.scrollTop + pages.clientHeight / 2,
      now = [...pages.querySelectorAll('img')].filter(i => i.offsetTop <= mid).length;
    no.textContent = `${Math.max(1, now)} of ${b.pages}`;
  };
  pages.tabIndex = 0;
  pages.onscroll = count;
  pages.onclick = () => window.open(url, '_blank', 'noopener');
  count();
  w.append(pages, no, a);
  return figure(w, b, data);
}
