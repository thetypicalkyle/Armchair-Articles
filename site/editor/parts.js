/* the parts every tool of the editor is made of: a menu, a panel with fields, a short word at the lower edge. One look and one motion for all of them (edit.css) */
import { el } from '../engine/core.js';
import { escapeHtml } from '../engine/text.js';
export { openMenu, closeMenu, openPanel, fieldsOf, tell, working, askSure };

/* menu: a list of words beside what was pressed. items = { says, hint, run, off, line }, line = a thin line over it */
let menu = null;
const closeMenu = () => {
  if (!menu) return;
  const { box, from, out, back } = menu;
  menu = null;
  if (back && box.contains(document.activeElement)) back();
  removeEventListener('pointerdown', out, true);
  from.classList?.remove('using');
  box.classList.remove('in');
  setTimeout(() => box.remove(), 160);
};
/* filter = { says, left }: a line on top where a few letters find the thing. left() = Escape was pressed there, back() = the cursor returns to where it was */
const openMenu = (from, items, cls = '', filter) => {
  const again = menu?.from === from;
  closeMenu();
  if (again) return;
  const box = el('div', 'menu ' + cls),
    L = items.filter(Boolean);
  box.role = 'menu';
  for (const x of L) {
    const b = el(
      'button',
      x.line ? 'line' : '',
      `<span>${escapeHtml(x.says)}</span>${x.hint ? `<small>${escapeHtml(x.hint)}</small>` : ''}`,
    );
    b.type = 'button';
    b.role = 'menuitem';
    b.disabled = !!x.off;
    b.onclick = () => {
      closeMenu();
      x.run(from);
    };
    box.append(b);
  }
  const seen = () => [...box.querySelectorAll('button:not(:disabled)')].filter(b => !b.hidden);
  if (filter) {
    const line = el('input', 'find');
    line.placeholder = line.ariaLabel = filter.says;
    line.oninput = () => {
      const t = line.value.trim().toLowerCase();
      for (const b of box.querySelectorAll('button')) b.hidden = !b.textContent.toLowerCase().includes(t);
      box.classList.toggle('found', !!t);
      seen().forEach((b, i) => b.classList.toggle('first', !!t && !i));
    };
    box.prepend(line);
  }
  /* the text keeps its selection */
  box.onmousedown = e => e.preventDefault();
  box.onkeydown = e => {
    const B = seen(),
      d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d) {
      e.preventDefault();
      const i = B.indexOf(document.activeElement);
      B[i < 0 ? (d > 0 ? 0 : B.length - 1) : (i + d + B.length) % B.length]?.focus();
    }
    if (e.key === 'Enter' && e.target.matches('.find')) {
      e.preventDefault();
      B[0]?.click();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
      filter ? filter.left() : from.focus?.();
    }
  };
  document.body.append(box);
  /* under what was pressed, or over it when there is no room */
  const r = from.getBoundingClientRect(),
    w = box.offsetWidth,
    h = box.offsetHeight,
    under = innerHeight - r.bottom - 20,
    up = under < h && r.top > under;
  box.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left)) + 'px';
  box.style.maxHeight = Math.max(160, up ? r.top - 20 : under) + 'px';
  /* it keeps its edge beside what was pressed, also when it gets shorter */
  if (up) box.style.bottom = innerHeight - r.top + 8 + 'px';
  else box.style.top = r.bottom + 8 + 'px';
  box.classList.toggle('up', up);
  void box.offsetWidth;
  box.classList.add('in');
  const out = e => {
    if (!box.contains(e.target) && !from.contains?.(e.target)) closeMenu();
  };
  menu = { box, from, out, back: filter?.back, y: scrollY };
  from.classList?.add('using');
  addEventListener('pointerdown', out, true);
  box.querySelector(filter ? '.find' : 'button:not(:disabled)')?.focus({ preventScroll: true });
};
/* the page moves away under it. A scroll from before, that is only reported now, doesn't count */
addEventListener('scroll', () => menu && Math.abs(scrollY - menu.y) > 2 && closeMenu(), { passive: true });

/* panel: a sheet in the middle. body = a node or fields, buttons = { says, run, main }. run may answer false: the panel stays. The answer: { box, close, say } */
const panels = [];
const openPanel = ({ title, body, buttons = [], closed, wide }) => {
  closeMenu();
  const back = document.activeElement,
    wrap = el('div', 'panel-wrap'),
    box = el(
      'form',
      'sheet-panel' + (wide ? ' wide' : '') + (wide === 'widest' ? ' widest' : ''),
      `<h2>${escapeHtml(title)}</h2><div class="body"></div><p class="says-wrong" role="alert"></p><div class="ends"></div>`,
    ),
    wrong = box.querySelector('.says-wrong'),
    say = t => (wrong.textContent = t || ''),
    close = () => {
      if (!panels.includes(me)) return;
      panels.splice(panels.indexOf(me), 1);
      wrap.classList.remove('in');
      setTimeout(() => wrap.remove(), 220);
      back?.isConnected && back.focus?.({ preventScroll: true });
      closed?.();
    },
    me = { box, close, say };
  box.noValidate = true;
  box.querySelector('.body').append(body);
  const press = async (b, x) => {
    say('');
    b.disabled = true;
    try {
      if ((await x.run(me)) !== false) close();
    } catch (e) {
      say(e.message);
    }
    b.disabled = false;
  };
  for (const x of [{ says: buttons.length ? 'Cancel' : 'Close', run: () => {} }, ...buttons]) {
    const b = el('button', x.main ? 'do' : 'quiet', escapeHtml(x.says));
    b.type = 'button';
    b.onclick = () => press(b, x);
    x.node = b;
    box.querySelector('.ends').append(b);
  }
  box.onsubmit = e => {
    e.preventDefault();
    const m = buttons.find(x => x.main);
    if (m && !m.node.disabled) press(m.node, m);
  };
  wrap.onpointerdown = e => (me.out = e.target === wrap);
  wrap.onclick = e => e.target === wrap && me.out && close();
  wrap.tabIndex = -1;
  wrap.onkeydown = e => panelKeys(e, me);
  wrap.append(box);
  document.body.append(wrap);
  panels.push(me);
  void wrap.offsetWidth;
  wrap.classList.add('in');
  (box.querySelector('input:not([type=file]),textarea,[contenteditable]') || box.querySelector('button.do'))?.focus({
    preventScroll: true,
  });
  return me;
};
/* the keys inside a panel: the site under it gets none of them */
const panelKeys = (e, me) => {
  e.stopPropagation();
  if (e.key === 'Escape') {
    e.preventDefault();
    me.close();
  } else if (e.key === 'Enter' && e.target.matches('input')) {
    e.preventDefault();
    me.box.requestSubmit();
  } else if (e.key === 'Tab') {
    const L = [...me.box.querySelectorAll('input:not([type=file]),textarea,select,button')].filter(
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

/* fields: F = [{ k, says, hint, kind, most, options }], from = the values now. The answer: { node, values, set }.
   kinds: line (as it is without a kind), text, pick, photo, rows, photos */
const fieldsOf = (F, from = {}) => {
  const node = el('div', 'fields'),
    now = { ...from },
    parts = {};
  for (const f of F) {
    const w = el('label', 'field ' + (f.kind || 'line'), `<span>${escapeHtml(f.says)}</span>`),
      hint = el('small', '', escapeHtml(f.hint || '')),
      tellHint = () => {
        const t = now[f.k] || '',
          more =
            f.most && typeof t === 'string' && t.length > f.most * 0.75
              ? `${t.length} of ${f.most} letters`
              : f.warn?.(t) || f.hint || '';
        hint.textContent = more;
        hint.classList.toggle('over', !!f.most && t.length > f.most);
      },
      set = v => {
        now[f.k] = v;
        tellHint();
        f.changed?.(v, api);
      };
    let part;
    if (f.kind === 'pick') {
      part = el(
        'select',
        '',
        f.options.map(([v, t]) => `<option value="${escapeHtml(v)}">${escapeHtml(t)}</option>`).join(''),
      );
      part.value = now[f.k] ?? f.options[0][0];
      now[f.k] = part.value;
      part.onchange = () => set(part.value);
    } else if (f.kind === 'text') {
      part = el('textarea');
      part.rows = f.rows || 3;
      part.value = now[f.k] || '';
      part.oninput = () => set(part.value);
    } else if (f.make) part = f.make(now, set, f);
    else {
      part = el('input');
      part.type = f.type || 'text';
      part.placeholder = f.place || '';
      part.value = now[f.k] ?? '';
      part.oninput = () => set(part.value);
    }
    parts[f.k] = part;
    w.append(part, hint);
    if (f.make) w.onclick = e => e.target === w && e.preventDefault();
    node.append(w);
    tellHint();
  }
  const api = {
    node,
    values: () => now,
    set: (k, v) => {
      now[k] = v;
      if (parts[k]?.show) parts[k].show(v);
      else if (parts[k]) parts[k].value = v ?? '';
    },
    row: k => parts[k].closest('.field'),
  };
  return api;
};

/* a short word at the lower edge. more = { says, run }, such as Undo */
let toldT = 0;
const tell = (t, more) => {
  document.querySelector('.told')?.remove();
  clearTimeout(toldT);
  const w = el('div', 'told', `<span>${escapeHtml(t)}</span>`);
  w.role = 'status';
  if (more) {
    const b = el('button', '', escapeHtml(more.says));
    b.type = 'button';
    b.onclick = () => {
      w.remove();
      more.run();
    };
    w.append(b);
  }
  document.body.append(w);
  void w.offsetWidth;
  w.classList.add('in');
  toldT = setTimeout(
    () => {
      w.classList.remove('in');
      setTimeout(() => w.remove(), 250);
    },
    more ? 9000 : 4500,
  );
};
/* something that takes time: a word that stays until it is done */
const working = t => {
  tell(t);
  clearTimeout(toldT);
  const w = document.querySelector('.told');
  return {
    say: x => w.isConnected && (w.firstChild.textContent = x),
    end: x => (x ? tell(x) : w.remove()),
  };
};
