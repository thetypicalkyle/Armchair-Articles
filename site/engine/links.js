/* links: what kind a source is and where its link leads. s = a source as it is written in the article: title, url, notes */
import { escapeHtml } from './text.js';
export { siteName, sourceKind, noteFor, deepLink };

const siteName = u => u && new URL(u).hostname.replace(/^www\./, '');
/* a video and a photo open here, over the page. Of everything else a note is shown */
const sourceKind = s =>
  s.blocks
    ? 'page'
    : /youtube\.com|youtu\.be/.test(s.url)
      ? 'youtube'
      : /commons\.wikimedia|images\.nasa\.gov\/details|images-assets/.test(s.url)
        ? 'photo'
        : 'page';

/* what the window says about a source. If it is used in several places, the note about the words of the link is chosen */
const noteFor = (s, w = '') => {
  const L = s.notes;
  if (!L) return null;
  w = w.replace(/\u00a0/g, ' ').replace(/\u2060/g, '');
  return L.find(n => n.word && (w.includes(n.word) || w.includes(escapeHtml(n.word)))) || L.find(n => !n.word) || L[0];
};
/* the address goes straight to the right place: to words on the page or to a page of the file */
const deepLink = (s, n) => {
  if (s.blocks) n = s;
  const at = n?.page ? 'page=' + n.page : n?.find ? ':~:text=' + encodeURIComponent(n.find).replace(/-/g, '%2D') : '';
  return escapeHtml(at ? s.url.split('#')[0] + '#' + at : s.url);
};
