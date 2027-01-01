/* the windows of the editor: the white sheet on the dark page that opens from a link for the reader, with the same cross, the same colors and the same flight. It comes out of what was pressed and goes back there (flight.js does it for the reader, here the sheet can lie over another one) */
import { el, root } from '../engine/core.js';
import { rectOf } from '../engine/flight.js';
import { calm, EASE, SOFT } from '../engine/motion.js';
import { escapeHtml } from '../engine/text.js';
import { tell } from './menus.js';
export { openPanel, askSure, cameFrom };

/* what was pressed last, outside of the menus and the sheets. A press on the words of a menu counts for the thing the menu belongs to */
let origin = null;
const cameFrom = x => (origin = x);
addEventListener(
  'pointerdown',
  e => {
    const x = e.target.closest?.('button,.flap,figure > img,.reel,.holder,.ref');
    if (!x?.closest('.menu,.fan-menu')) origin = x;
  },
  true,
);
const COMES = 380,
  GOES = 320;
/* where the sheet starts and ends: the place of the pressed thing, if it is still there to be seen */
const placeOf = from => {
  if (!from?.isConnected || from.closest('.panel-wrap:not(.in)')) return null;
  const r = rectOf(from);
  return r[2] && r[1] + r[3] > 0 && r[1] < innerHeight ? r : null;
};
/* a cover of its own color lies on the sheet while it is small: letters that are squeezed are never seen */
const fly = (me, home) => {
  const { box, cross, skin, from } = me,
    now = rectOf(box),
    worn = +getComputedStyle(skin).opacity,
    bright = +getComputedStyle(cross).opacity,
    seen = +getComputedStyle(box).opacity;
  for (const x of [box, cross, skin]) x.getAnimations().forEach(a => a instanceof window.CSSTransition || a.cancel());
  const at = rectOf(box),
    there = calm.matches ? null : placeOf(from),
    pose = r =>
      `translate(${(r[0] - at[0]).toFixed(2)}px,${(r[1] - at[1]).toFixed(2)}px) scale(${(r[2] / at[2]).toFixed(5)},${(r[3] / at[3]).toFixed(5)})`,
    ride = r => ({
      transform: `translate(${(r[0] + r[2] - at[0] - at[2]).toFixed(2)}px,${(r[1] - at[1]).toFixed(2)}px)`,
    }),
    t = { duration: home ? GOES : COMES, easing: SOFT, fill: home ? 'both' : 'backwards' },
    dim = (x, a, z, duration, delay = 0) =>
      x.animate([{ opacity: a }, { opacity: z }], {
        duration,
        delay,
        easing: 'linear',
        /* nothing stays on the open sheet, or Chrome keeps it as a picture of its own and lets a line of the page through at its edge */
        fill: home ? 'both' : 'backwards',
      });
  if (!there) {
    const low = calm.matches ? 'none' : 'translateY(14px)';
    for (const x of [box, cross])
      x.animate(home ? [{}, { opacity: 0, transform: low }] : [{ opacity: 0, transform: low }, {}], {
        duration: home ? 220 : 360,
        easing: home ? EASE : SOFT,
        fill: home ? 'both' : 'backwards',
      });
    return home ? 220 : 360;
  }
  const [A, Z] = home ? [now, there] : [there, at];
  box.animate([{ transform: pose(A) }, { transform: pose(Z) }], t);
  cross.animate([ride(A), ride(Z)], t);
  if (home) {
    dim(skin, worn, 1, GOES * 0.3);
    dim(box, seen, 0, GOES * 0.35, GOES * 0.4);
    dim(cross, bright, 0, 60);
  } else {
    dim(skin, 1, 0, 150, 90);
    dim(box, 0, 1, 60);
    dim(cross, 0, 1, 110);
  }
  return t.duration;
};
/* body = a node, under = a quiet line under the sheet, buttons = { says, run, main }: run may answer false, then the sheet stays. live = there is nothing to confirm: what was changed counts, and closing runs that function. The answer: { box, close, say } */
const panels = [];
const openPanel = ({ title, body, buttons = [], closed, wide, live, under, from = origin }) => {
  const back = document.activeElement,
    wrap = el('div', 'panel-wrap', '<div class="dark"></div><div class="stand"></div>'),
    stand = wrap.lastChild,
    box = el(
      'form',
      'sheet-panel note' + (wide ? ' ' + wide : ''),
      `<div class="body">${title ? `<h3>${escapeHtml(title)}</h3>` : ''}</div><p class="says-wrong" role="alert"></p><i class="skin"></i>`,
    ),
    cross = el(
      'button',
      'shut',
      '<svg class="i" viewBox="0 0 32 32" aria-hidden="true"><path d="M17.414 16L26 7.414L24.586 6L16 14.586L7.414 6L6 7.414L14.586 16L6 24.586L7.414 26L16 17.414L24.586 26L26 24.586z"/></svg>',
    ),
    wrong = box.querySelector('.says-wrong'),
    say = t => {
      wrong.textContent = t || '';
      if (t) wrong.scrollIntoView({ block: 'nearest' });
    },
    me = { box, cross, skin: box.lastChild, say, from },
    /* done = the work of the sheet is done. Otherwise it was only closed, and a live one takes what was written */
    close = async done => {
      if (me.gone) return;
      if (live && done !== true)
        try {
          if ((await live()) === false) return;
        } catch (e) {
          tell(e.message + ' Nothing was changed.');
        }
      if (me.gone) return;
      me.gone = true;
      panels.splice(panels.indexOf(me), 1);
      wrap.classList.remove('in');
      if (!panels.length) root.classList.remove('stopped');
      setTimeout(() => wrap.remove(), fly(me, true) + 40);
      if (back?.isConnected) back.focus?.({ preventScroll: true });
      closed?.();
    };
  me.close = close;
  box.noValidate = true;
  box.querySelector('.body').append(body);
  cross.type = 'button';
  cross.title = 'Close (Esc)';
  cross.ariaLabel = 'Close';
  cross.onclick = close;
  let busy = false;
  const press = async x => {
    if (busy) return;
    busy = true;
    say('');
    try {
      if ((await x.run(me)) !== false) close(true);
    } catch (e) {
      say(e.message);
    }
    busy = false;
  };
  if (buttons.length) {
    const ends = el('div', 'ends');
    for (const x of buttons) {
      const b = el('button', x.main ? 'do' : 'quiet', escapeHtml(x.says));
      b.type = 'button';
      b.onclick = () => press(x);
      x.node = b;
      ends.append(b);
    }
    wrong.after(ends);
  }
  box.onsubmit = e => {
    e.preventDefault();
    const m = buttons.find(x => x.main);
    if (m ? !m.node.hidden : live) m ? press(m) : close();
  };
  wrap.onpointerdown = e => (me.out = !e.target.closest('.sheet-panel,.shut,.under'));
  wrap.onclick = e => me.out && !e.target.closest('.sheet-panel,.shut,.under') && close();
  wrap.tabIndex = -1;
  wrap.onkeydown = e => panelKeys(e, me);
  stand.append(box, cross);
  if (under) {
    under.classList.add('under');
    stand.append(under);
  }
  document.body.append(wrap);
  root.classList.add('stopped');
  panels.push(me);
  void wrap.offsetWidth;
  wrap.classList.add('in');
  fly(me);
  const first = box.querySelector('[data-first],input:not([type=file],[type=date]),textarea');
  (first || wrap).focus({ preventScroll: true });
  return me;
};
/* a press on a word or a picture can leave the focus on the page under the sheet. The keys belong to the sheet all the same */
addEventListener(
  'keydown',
  e => {
    const me = panels.at(-1);
    if (me && !e.target.closest?.('.panel-wrap,.menu')) panelKeys(e, me);
  },
  true,
);
/* the keys inside a sheet: the site under it gets none of them */
const panelKeys = (e, me) => {
  e.stopPropagation();
  if (e.key === 'Escape') {
    e.preventDefault();
    me.close();
  } else if (e.key === 'Enter' && e.target.matches('input')) {
    e.preventDefault();
    me.box.requestSubmit();
  } else if (e.key === 'Tab') {
    const L = [...me.box.querySelectorAll('input:not([type=file]),textarea,button'), me.cross].filter(
        x => !x.disabled && x.offsetParent,
      ),
      i = L.indexOf(document.activeElement);
    if (i === (e.shiftKey ? 0 : L.length - 1) || i < 0) {
      e.preventDefault();
      L.at(e.shiftKey ? -1 : 0)?.focus();
    }
  }
};
const askSure = (title, text, says, run) =>
  openPanel({ title, body: el('p', 'plain', escapeHtml(text)), buttons: [{ says, main: true, run }] });
