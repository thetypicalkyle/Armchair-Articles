/* Three wheels to compare. The place on the wheel is one number, at: 0 = the first article, 1 = the next one. Everything seen is calculated from it */
const L = [
  ['visor', '#919395', 'Have Americans Been to the Moon?', 'Reading', '31 December 2026, 9 chapters'],
  ['bridge', '#a4b1c8', 'Why Bridges Fall', 'New', '20 December 2026, 5 chapters'],
  ['pole1911', '#d3d5d7', 'Race to the South Pole', 'Read', '8 November 2026, 6 chapters'],
  ['teapot', '#8a6f58', 'Tea', '', '2 October 2026, 1 chapter'],
  ['keys', '#d8cdae', 'An Alphabet of Everyday Things', 'Read', '14 September 2026, 26 chapters'],
  ['light', '#2b6a80', 'The Light on the Rock', '', '2 July 2026, 1 chapter'],
  ['rover', '#b9b2a6', 'Ten Films from the Moon', '', '19 May 2026, 5 chapters'],
  ['marble', '#3f516c', 'Tall, Wide and Tiny', 'Read', '5 March 2026, 4 chapters'],
  ['calc', '#95959a', 'Numbers', '', '23 January 2026, 3 chapters'],
  ['tram', '#a33a34', 'What a Long Title Looks Like', '', '11 November 2025, 4 chapters'],
  ['dsn', '#2d5393', 'Try It Yourself', '', '4 October 2025, 3 chapters'],
  ['library', '#6b5a43', 'Everything Is Connected', 'Read', '16 August 2025, 3 chapters'],
];
const N = L.length, ROUNDS = 41, START = 20 * N; /* long enough both ways that nobody meets its end */
const $ = s => document.querySelector(s), rail = $('#rail'), long = $('#long'), ring = $('#ring'), about = $('#about'), says = $('#says'), words = [...says.querySelectorAll('b')];
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const cards = L.map(([f, tone, h], i) => {
  const c = document.createElement('div'), p = new Image(); c.className = 'card';
  p.src = f + '.webp'; p.alt = h; p.draggable = false; c.append(p);
  c.back = document.createElement('s'); c.back.style.background = tone;
  ring.append(c, c.back); return c;
});
const snaps = Array.from({ length: N * ROUNDS }, () => { const u = document.createElement('u'); long.append(u); return u; });

/* the wheels. d = how many places from the front, in widths of the cover: x to the side, z toward the reader, a = turn in degrees, s = how bright. eye = distance of the reader, step = how far the finger goes for one article */
const rad = Math.PI / 180, circle = (turn, gap) => gap / 2 / Math.tan(turn / 2 * rad);
const WHEELS = {
  records: { eye: 2.6, step: .75, most: 7, at(d) {
    const m = Math.min(1, Math.abs(d)), far = Math.max(0, Math.abs(d) - 1), way = Math.sign(d);
    const a = 83 * (1 - (1 - m) ** 2.3), edge = .5 + .28 * m + far * .37, sin = Math.sin(a * rad);
    return { x: way * (edge - Math.cos(a * rad) / 2), z: -(Math.sqrt(sin * sin + .04) - .2) / 2, a: -way * a, s: 1 - .28 * m };
  } },
  toward: { eye: 2.5, step: 1.12, most: 3, at(d) {
    const turn = tall ? 33 : 26, r = circle(turn, 1.1), t = d * turn;
    return { x: r * Math.sin(t * rad), z: r * (1 - Math.cos(t * rad)), a: -t, s: 1 - .3 * Math.min(1, Math.abs(d)) - .12 * Math.max(0, Math.min(1, Math.abs(d) - 1)) };
  } },
  /* the front one stands before the others, they are stepped back behind it and turned a little inward. The wave in x moves two neighbors apart in the middle of a turn, so they never go through each other */
  away: { eye: 3, step: .85, most: 3, at(d) {
    const far = Math.abs(d);
    return { x: .75 * d + .17 * Math.sin(Math.PI * d), z: -.78 * far ** 1.3, a: -20 * Math.max(-1, Math.min(1, d)), s: 1 - .3 * Math.min(1, far) - .2 * Math.max(0, Math.min(1, far - 1)), o: Math.min(1, 3 - far) };
  } },
};
let wheel, W, S, tall, at = START, now = -1, asked = 0, coming = false;
const mod = i => ((i % N) + N) % N;

function draw() {
  asked = 0;
  const eye = wheel.eye * W;
  cards.forEach((c, i) => {
    let d = mod(i - at); if (d > N / 2) d -= N;
    const p = Math.abs(d) <= wheel.most && wheel.at(d);
    const seen = p && eye - p.z * W > W * .2 && Math.abs(p.a) < 88;
    c.style.visibility = c.back.style.visibility = seen ? 'visible' : 'hidden';
    if (!seen) return;
    const place = `perspective(${eye}px) translate3d(${p.x * W}px, 0, ${p.z * W}px) rotateY(${p.a}deg)`;
    c.style.transform = place;
    c.back.style.transform = place + ` translateX(${Math.sign(d) * W / 2}px) rotateY(90deg)`;
    c.style.zIndex = c.back.style.zIndex = wheel === WHEELS.toward ? Math.round(Math.abs(d) * 100) : 1000 - Math.round(Math.abs(d) * 100);
    c.firstChild.style.opacity = p.s;
    c.style.opacity = p.o ?? 1;
  });
  const n = mod(Math.round(at)); if (n !== now && !coming) tell(n);
}
const redraw = () => { asked ||= requestAnimationFrame(draw); };

/* the caption and the bubble of the article in front */
let later;
const wide = words.map(() => 66);
function tell(n) {
  const first = now < 0; now = n;
  const [, , h, mark, line] = L[n], put = () => { about.firstChild.textContent = h; about.lastChild.textContent = line; about.className = ''; };
  clearTimeout(later);
  if (first) put(); else { about.className = 'off'; later = setTimeout(put, 160); }
  const k = words.findIndex(w => w.textContent === mark), was = says.classList.contains('on');
  if (k >= 0) {
    says.classList.toggle('shut', !was);
    says.style.setProperty('--w', wide[k] + 'px');
    if (!was) says.offsetWidth;
    words.forEach((w, j) => w.classList.toggle('now', j === k));
    says.classList.toggle('calm', mark === 'Read');
  }
  says.classList.toggle('on', k >= 0);
}

/* own movement, for a press, a key, a wheel of a mouse and the end of a pull with a mouse. It starts from the present place and speed */
let run = 0, goal = 0, speed = 0, last = 0, stiff = 170;
function tick(t) {
  let left = Math.min(.05, (t - last) / 1000); last = t;
  while (left > 0) { const h = Math.min(left, .004); speed += (-stiff * (at - goal) - 2 * Math.sqrt(stiff) * speed) * h; at += speed * h; left -= h; }
  if (Math.abs(at - goal) < .0008 && Math.abs(speed) < .01) return land();
  if (coming && Math.abs(at - goal) < .06) coming = false; /* the bubble comes up when the wheel is almost still */
  rail.scrollLeft = at * S; draw(); run = requestAnimationFrame(tick);
}
function land() { stop(); at = goal; rail.scrollLeft = at * S; draw(); rail.classList.remove('free'); }
function stop() { coming = false; cancelAnimationFrame(run); run = 0; speed = 0; }
function turnTo(to, v = run ? speed : 0, k = 170) {
  cancelAnimationFrame(run); goal = to; speed = v; stiff = k; rail.classList.add('free');
  if (quiet.matches) return land();
  last = performance.now(); run = requestAnimationFrame(tick);
}
rail.addEventListener('scroll', () => { if (!run && !hold) { at = rail.scrollLeft / S; redraw(); if (rail.classList.contains('free')) settle(); } }, { passive: true });
/* a finger caught the wheel while it moved by itself: it stops there, and after the finger it comes to the nearest article */
let rest;
const settle = () => { clearTimeout(rest); rest = setTimeout(() => touching ? settle() : turnTo(Math.round(at)), 90); };
let touching = false;
rail.addEventListener('touchstart', () => { touching = true; if (run) { stop(); settle(); } }, { passive: true });
for (const e of ['touchend', 'touchcancel']) rail.addEventListener(e, () => { touching = false; }, { passive: true });

/* mouse: pull with the button down, or press a cover */
let hold = null;
rail.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button) return;
  hold = { x: e.clientX, from: at, moved: false, past: [[e.timeStamp, e.clientX]], card: e.target.closest('.card') };
  if (run) stop();
  rail.setPointerCapture(e.pointerId);
});
rail.addEventListener('pointermove', e => {
  if (!hold) return;
  const x = e.clientX - hold.x;
  if (!hold.moved && Math.abs(x) < 4) return;
  if (!hold.moved) { hold.moved = true; rail.classList.add('free', 'held'); }
  hold.past.push([e.timeStamp, e.clientX]); if (hold.past.length > 6) hold.past.shift();
  at = hold.from - x / S; rail.scrollLeft = at * S; redraw();
});
function drop(e) {
  if (!hold) return;
  const { moved, card, past, from } = hold; hold = null; rail.classList.remove('held');
  if (!moved) return card ? come(cards.indexOf(card)) : turnTo(Math.round(at));
  const [t0, x0] = past[0], ms = e.timeStamp - past.at(-1)[0] > 60 ? 0 : e.timeStamp - t0, v = ms > 0 ? -(e.clientX - x0) / ms * 1000 / S : 0;
  let to = Math.round(at + v * .16);
  if (Math.abs(v) > .8 && to === Math.round(from)) to += Math.sign(v);
  turnTo(to, v);
}
rail.addEventListener('pointerup', drop); rail.addEventListener('pointercancel', drop);
function come(i) { let d = mod(i - Math.round(at)); if (d > N / 2) d -= N; if (d || run) turnTo(Math.round(at) + d); }
rail.addEventListener('click', e => { const c = e.target.closest('.card'); if (c && e.pointerType !== 'mouse') come(cards.indexOf(c)); });

/* wheel of a mouse: one notch, one article. Sideways on a trackpad is the device's own scrolling */
let sum = 0, quietAt = 0;
rail.addEventListener('wheel', e => {
  if (e.ctrlKey) return;
  if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) { if (run) { stop(); settle(); } return; }
  e.preventDefault();
  if (e.timeStamp - quietAt > 200) sum = 0;
  quietAt = e.timeStamp; sum += e.deltaY * (e.deltaMode ? 33 : 1);
  if (Math.abs(sum) < 60) return;
  turnTo((run ? goal : Math.round(at)) + Math.sign(sum)); sum = 0;
}, { passive: false });
addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && !hold) { e.preventDefault(); turnTo((run ? goal : Math.round(at)) + d); } });

function measure() {
  const keep = run ? goal : Math.round(at); stop();
  tall = innerWidth < innerHeight; W = ring.offsetWidth; S = Math.round(W * wheel.step);
  ring.style.setProperty('--t', W * .05 + 'px');
  long.style.width = (N * ROUNDS - 1) * S + innerWidth + 'px';
  snaps.forEach((u, i) => u.style.left = i * S + 'px');
  goal = keep; land();
}
function choose(v) {
  wheel = WHEELS[v]; document.body.classList.remove(...Object.keys(WHEELS)); document.body.classList.add(v);
  document.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  history.replaceState(null, '', '#' + v); measure();
}
$('nav').onclick = e => { const v = e.target.dataset.v; if (v) choose(v); };
addEventListener('resize', measure);

document.body.classList.add('wait');
Promise.all([document.fonts.load('500 17px Sans', 'Reading'), document.fonts.load('450 40px Show', 'Armchair'), ...cards.map(c => c.firstChild.decode().catch(() => {}))]).then(() => {
  const pen = document.createElement('canvas').getContext('2d'); pen.font = '500 17px Sans';
  words.forEach((w, k) => { wide[k] = Math.ceil(pen.measureText(w.textContent).width) + 34; });
  coming = !quiet.matches;
  choose(WHEELS[location.hash.slice(1)] ? location.hash.slice(1) : 'toward');
  if (!quiet.matches) { says.classList.remove('on'); now = -1; coming = true; at = START - 4; rail.classList.add('free'); rail.scrollLeft = at * S; draw(); turnTo(START, 0, 32); }
  requestAnimationFrame(() => document.body.classList.remove('wait'));
});
