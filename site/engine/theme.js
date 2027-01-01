/* theme: the same as on the device, and it follows the device when that changes. The button sets it for the whole site and it is remembered. Choosing what the device has now means following the device again */
import { byId, root } from './core.js';
import { moveShelf } from './home.js';

const night = matchMedia('(prefers-color-scheme:dark)'),
  paint = dark => {
    if (dark) root.dataset.theme = 'dark';
    else delete root.dataset.theme;
    /* the painter of the covers changes its colors too */
    moveShelf();
  };
let turnT = 0;
const repaint = dark => {
  root.classList.add('turning');
  void root.offsetWidth;
  paint(dark);
  clearTimeout(turnT);
  turnT = setTimeout(() => {
    root.classList.remove('turning');
  }, 340);
};
/* the search field keeps the focus, so the keyboard stays and nothing around it moves */
byId('theme').onmousedown = e => e.preventDefault();
byId('theme').onclick = () => {
  const dark = root.dataset.theme !== 'dark';
  repaint(dark);
  try {
    if (dark === night.matches) localStorage.removeItem('look');
    else localStorage.look = dark ? 'dark' : 'light';
  } catch {}
};
night.addEventListener('change', () => {
  let look;
  try {
    look = localStorage.look;
  } catch {}
  if (!look) repaint(night.matches);
});
try {
  localStorage.removeItem('theme');
} catch {} /* the key of the old button. It could hold a theme nobody chose on purpose */
