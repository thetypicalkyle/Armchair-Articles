/* the title and the line under the covers. They always name the article in front */
import { chapterCount } from './content.js';
import { byId, el } from './core.js';
import { flow, keepInRow, middle, PICS, wrapNo } from './home.js';
import { askAhead } from './ready.js';
import { retype, setText } from './retype.js';
export { drawCaption };

const about = byId('about'),
  lines = [about.firstChild, ...['time', 'span', 'span'].map(t => about.lastChild.appendChild(el(t)))];
let captionNo = -1,
  writtenFor = 0;
/* while a hand turns the wheel fast, or on a longer way, they wait until the wheel comes near its stop, so they change once and not at every cover that passes. anew = everything is measured again, also when the page has another width */
function drawCaption(anew) {
  anew ||= lines[0].says === null || writtenFor !== innerWidth;
  const byHand = flow.drag?.moved,
    i = byHand ? wrapNo(keepInRow(Math.round(flow.at))) : middle();
  if (i === captionNo && !anew) return;
  if (captionNo >= 0 && !anew && (byHand ? flow.rush > 0.2 : Math.abs(flow.to - flow.at) > 1.3)) return;
  captionNo = i;
  writtenFor = innerWidth;
  askAhead(i);
  const { d } = PICS[i];
  lines[1].dateTime = d.date[0];
  [d.title, d.date[1], chapterCount(d), `(${d.language.toUpperCase()})`].forEach((t, k) =>
    anew ? setText(lines[k], t) : retype(lines[k], t),
  );
}
