/* one line for every frame while the chapter list is open: time, place of the scroll, give at the end, top of the first and the last chapter */
(() => {
  const pan = document.getElementById('pan'),
    leaves = document.getElementById('leaves');
  let log = [],
    last = 0;
  const send = () => log.length && navigator.sendBeacon('/eyes', log.splice(0).join(' '));
  for (const k of ['touchstart', 'touchend', 'touchcancel'])
    addEventListener(k, e => log.push(k + '@' + Math.round(e.timeStamp)), { passive: true, capture: true });
  const look = t => {
    requestAnimationFrame(look);
    if (document.body.classList.contains('fanned')) {
      const L = leaves.children,
        y = e => Math.round(e.getBoundingClientRect().top),
        s = [Math.round(pan.scrollTop), Math.round(parseFloat(getComputedStyle(leaves).translate.split(' ')[1]) || 0), y(L[0]), y(L[L.length - 1])].join();
      if (s !== last) log.push(Math.round(t) + ':' + (last = s));
    }
  };
  requestAnimationFrame(look);
  setInterval(send, 1000);
  log.push('start', navigator.userAgent.replace(/ /g, '_'), innerWidth + 'x' + innerHeight);
  addEventListener('error', e => log.push('ERROR_' + e.message.replace(/ /g, '_')));
})();
