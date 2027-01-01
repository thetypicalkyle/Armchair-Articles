/* the login of the editor. It keeps guests out of the page, no more: the site has no server, and everything a page knows can be read by who knows how. What really protects the site is the key of GitHub (github.js), without it nothing can be published.
   The name and the password are not written here, only what comes out when they are mixed 600 000 times. A visit is remembered for a week, every new one begins the week anew */
import { bodyClass, el } from '../engine/core.js';
export { askLogin, signOut };

/* two spellings of the password are right, and capital letters don't matter */
const MIXES = [
    'efffac5fa1f9dfce579aace8ff6e445254f7125dfdcff46cc312efc2d9047de2',
    '12268affb84c79cdf490c3f52038e6dda4d0cfebec16251e20fcca068040e6ff',
  ],
  WEEK = 7 * 864e5;
const mixed = async (name, password) => {
  const bytes = t => new TextEncoder().encode(t),
    key = await crypto.subtle.importKey(
      'raw',
      bytes((name.trim() + '\n' + password.trim()).toLowerCase()),
      'PBKDF2',
      false,
      ['deriveBits'],
    ),
    out = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: bytes('armchair-articles-editor'), iterations: 600000 },
      key,
      256,
    );
  return [...new Uint8Array(out)].map(b => b.toString(16).padStart(2, '0')).join('');
};
const remember = () => {
  try {
    localStorage.editor = Date.now();
  } catch {}
};
const known = () => {
  try {
    return Date.now() - localStorage.editor < WEEK;
  } catch {
    return false;
  }
};
const signOut = () => {
  try {
    localStorage.removeItem('editor');
  } catch {}
  location.reload();
};
const askLogin = () =>
  new Promise(done => {
    if (known()) {
      remember();
      return done();
    }
    bodyClass.add('locked-out');
    const f = el(
      'form',
      'login',
      `<h1>Editor</h1>
      <label><span>Name</span><input name="username" autocomplete="username" autocapitalize="words" spellcheck="false" required></label>
      <label><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
      <p role="alert"></p>
      <button class="do">Open</button>`,
    );
    document.body.append(f);
    f.username.focus();
    f.oninput = () => (f.querySelector('p').textContent = '');
    f.onsubmit = async e => {
      e.preventDefault();
      const button = f.querySelector('button');
      button.disabled = true;
      const right = MIXES.includes(await mixed(f.username.value, f.password.value));
      button.disabled = false;
      if (!right) {
        f.querySelector('p').textContent = 'The name or the password is wrong.';
        f.password.select();
        return;
      }
      remember();
      bodyClass.remove('locked-out');
      f.classList.add('leaves');
      setTimeout(() => f.remove(), 400);
      done();
    };
  });
