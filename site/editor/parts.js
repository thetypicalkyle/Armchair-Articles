/* the fields of the windows of the editor */
import { el } from '../engine/core.js';
import { escapeHtml } from '../engine/text.js';
import { openMenu } from './menus.js';
export { fieldsOf, wordsOf };

/* a choice as words: the chosen one is black, the others are gray, like in the list of chapters. When there are many, only the chosen one is seen and the others come in a menu */
const wordsOf = (options, now, set, says = '') => {
  const few = options.length < 6,
    w = el('div', 'choice'),
    show = v => {
      now = v;
      if (!few) return (w.firstChild.textContent = options.find(o => o[0] === v)?.[1] ?? v);
      for (const b of w.children) b.setAttribute('aria-checked', b.value === v);
    };
  w.role = few ? 'radiogroup' : 'group';
  w.ariaLabel = says;
  const word = (v, t, run) => {
    const b = el('button', '', escapeHtml(t));
    b.type = 'button';
    b.value = v;
    if (few) b.role = 'radio';
    b.onclick = () => run(b);
    w.append(b);
  };
  if (few)
    for (const [v, t] of options)
      word(v, t, () => {
        show(v);
        set(v);
      });
  else
    word('', '', b =>
      openMenu(
        b,
        options.map(([v, t]) => ({
          says: t,
          on: v === now,
          run: () => {
            show(v);
            set(v);
          },
        })),
      ),
    );
  w.show = show;
  show(now);
  return w;
};

/* fields: F = [{ k, says, hint, kind, most, options }], from = the values now. The answer: { node, values, set }.
   kinds: line (as it is without a kind), text, pick, photo, rows, photos */
const fieldsOf = (F, from = {}) => {
  const node = el('div', 'fields'),
    now = { ...from },
    parts = {};
  for (const f of F) {
    const w = el(f.make || f.kind === 'pick' ? 'div' : 'label', 'field ' + (f.kind || 'line'), f.says ? `<span>${escapeHtml(f.says)}</span>` : ''),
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
      now[f.k] ??= f.options[0][0];
      part = wordsOf(f.options, now[f.k], set, f.says);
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

