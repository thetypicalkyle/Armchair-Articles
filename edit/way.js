/* the page 404.html: /edit after any address is the editor at the same place */
{
  const base = '/Armchair-Articles-Test/',
    m = /^(?:(.*)\/)?edit\/?$/.exec(location.pathname.slice(base.length));
  if (m && location.pathname.startsWith(base)) {
    const at = (m[1] || '').replace(/index\.html$/, '').replace(/\/?$/, '/');
    location.replace(base + 'edit/?at=' + encodeURIComponent((at === '/' ? '' : at) + location.hash));
  }
}
