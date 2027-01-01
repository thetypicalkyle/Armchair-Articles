/* the label of a cover: where the reader is with the article. New = it came out less than a month ago and nothing of it was read yet. In progress = the reader went on from its very start, under the mouse it says how much is read. Finished = read to the end. The label is a part of the cover: the painter draws it with the same matrix, so it tilts, bends, gets soft and hides with the cover */
import { root } from './core.js';
import { guest } from './guest.js';
import { isStill, middle, moveShelf, PICS } from './home.js';
import { painter } from './painter.js';
import { progressOf } from './place.js';
import { chapter } from './state.js';
export { isNew, readLabels, writeLabels, toneOf, wordsOf, noMouse, tells, tellLater, forgetTold };

const MONTH = 30 * 864e5;
const isNew = a => !progressOf(a).opened && Date.now() - new Date(a.date[0]) < MONTH;
/* part = 0 to 1, how much is read, more = the words under the mouse */
const labelOf = a => {
  if (guest.label) return guest.label(a);
  const { part, finished } = progressOf(a);
  if (finished) return { says: 'Finished' };
  if (part) return { says: 'In progress', part, more: Math.max(1, Math.min(99, Math.round(part * 100))) + '%' };
  return isNew(a) ? { says: 'New' } : null;
};
/* plate, letters, and the same two for the part of the plate that is filled, 0 = black, 255 = white. First for the light theme, then for the dark one. New is the strongest. The others are white paper on a light page and have a shadow there, so they don't melt into it */
const TONES = {
  'New': [
    [18, 255, 18, 255],
    [236, 18, 236, 18],
  ],
  'In progress': [
    [255, 18, 18, 255],
    [58, 255, 236, 18],
  ],
  'Finished': [
    [255, 108, 255, 108],
    [50, 168, 50, 168],
  ],
};
/* dark = 0 to 1, between the two themes */
/* like = a label with the look of another one */
const toneOf = ({ says, like }, dark) => {
  const [day, night] = TONES[like || says],
    t = day.map((v, i) => (v + (night[i] - v) * dark) / 255);
  return { tone: t.slice(0, 2), full: t.slice(2), shadow: 0.34 * (1 - dark) };
};
/* the words as a picture, letters only, four times their size. wide = half of the plate they need. The thin lines of the letters are drawn a little thicker, the ones of the percent sign even more: it is small, and on a screen with large pixels its line was one pale pixel */
const made = new Map();
const wordsOf = text => {
  if (!made.has(text)) {
    const c = Object.assign(document.createElement('canvas'), { width: 576, height: 224 }),
      g = c.getContext('2d', { willReadFrequently: true }),
      percent = text.endsWith('%'),
      draw = (t, x, line) => {
        g.lineWidth = line;
        g.fillText(t, x, 135);
        g.strokeText(t, x, 135);
      };
    g.font = `560 68px ${getComputedStyle(root).getPropertyValue('--show')}`;
    g.letterSpacing = '1px';
    g.lineJoin = 'round';
    const w = g.measureText(text).width,
      x = 288 - w / 2;
    if (percent) {
      const n = text.slice(0, -1);
      draw(n, x - 2, 2.6);
      draw('%', x + 2 + g.measureText(n).width, 4.2);
    } else draw(text, x, 1.4);
    made.set(text, { picture: c, wide: w / 8 + 11 });
  }
  return made.get(text);
};
/* what the labels say now. It changes only when somebody was reading, so they are asked when the home page comes and not in every frame */
const readLabels = () => {
  for (const p of PICS) p.label = labelOf(p.d);
  if (!painter.works) return;
  const all = new Set(PICS.flatMap(({ label: m }) => (m ? [m.says, m.more].filter(Boolean) : [])));
  painter.setWords([...all].map(t => [t, () => wordsOf(t).picture]));
};
/* the letters have their own font now */
const writeLabels = () => {
  made.clear();
  if (painter.works) painter.setWords([]);
  readLabels();
};
/* a mouse asks a label how much is read. Where there is no mouse, the label of the front cover says it by itself, a moment after the wheel has stopped */
const noMouse = matchMedia('(hover:none)');
let telling = null,
  tellT = 0;
const tells = p => p === telling,
  forgetTold = () => (telling = null),
  tellLater = p => {
    if (!noMouse.matches || tells(p) || !p.label?.more) return;
    clearTimeout(tellT);
    tellT = setTimeout(() => {
      if (!isStill() || chapter || PICS[middle()] !== p) return;
      telling = p;
      moveShelf();
    }, 1300);
  };
