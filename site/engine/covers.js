/* the pictures of the covers. The one in front comes first and in full size, the ones beside it small, and when the page has all it needs, the large ones of those that stand near. So the page is there at once, also on a slow connection, and a site with a hundred articles loads only what is looked at */
import { fileUrl, keepTrying, loaded, nap } from './core.js';
import { isStill } from './home.js';
import { painter } from './painter.js';
export { loadCovers, loadNear, showPlain };

/* on each side of the front cover: how many are seen, how many get ready in full size, and how many are kept in the small one. A screen with small pixels shows the difference on all that are seen, except on a phone, where only a narrow piece of them is seen */
const BESIDE = 3,
  PHONE = 700,
  KEPT = 8;
let all = [],
  asked = [],
  have = [],
  place = () => 0,
  came = () => {};
/* a phone loses its connection for a moment all the time: it is asked again, each time after a longer pause */
const getPicture = async url => {
  for (let pause = 300; ; pause *= 2) {
    try {
      const r = await fetch(fileUrl(url));
      if (r.ok) return await createImageBitmap(await r.blob());
    } catch {}
    await nap(pause);
  }
};
/* asked and have = what was asked for and what the chip has of every cover: 0 nothing, 1 the small one, 2 the large one */
const get = async (i, size) => {
  const mine = asked;
  if (asked[i] >= size) return;
  asked[i] = size;
  const picture = await getPicture(size === 2 ? all[i].large : all[i].small);
  /* giving a picture to the chip takes a few milliseconds. A cover that is seen already can wait for a quiet moment: in the middle of a motion it was a stumble */
  while (have[i] && !isStill()) await nap(120);
  if (mine === asked && painter.works && have[i] < size) {
    painter.setCover(i, picture);
    have[i] = size;
    came(i);
  }
  picture.close();
};
const largeAhead = () => (devicePixelRatio > 1 && innerWidth > PHONE ? BESIDE : 1);
const byPlace = () => all.map((_, i) => i).sort((a, b) => place(a) - place(b));
/* L = the covers of the articles (entryOf in scripts/article.js), far = how far one stands from the front now, passes = it is seen for a moment at the start, f runs when one has come. Called again when the chip has lost everything. The answer: the front one and its neighbors are here */
function loadCovers(L, far, passes, f) {
  [all, asked, have, place, came] = [L, L.map(() => 0), L.map(() => 0), far, f];
  const [front, ...rest] = byPlace(),
    first = [get(front, 2), ...rest.filter(i => far(i) <= BESIDE || passes(i)).map(i => get(i, 1))];
  Promise.all(first)
    .then(() => loaded)
    .then(loadNear);
  return Promise.all(first);
}
/* what comes next, one after another: first every small one, then the large ones, both from the front to the sides */
let fetching = false;
async function loadNear() {
  if (fetching || !painter.works) return;
  fetching = true;
  const next = (far, size) => byPlace().find(i => place(i) <= far && asked[i] < size);
  for (;;) {
    const small = next(KEPT, 1),
      i = small ?? next(largeAhead(), 2);
    if (i === undefined) break;
    await get(i, small === undefined ? 2 : 1);
  }
  fetching = false;
}
/* without the chip: the pictures of the page itself */
const showPlain = (L, images) =>
  images.forEach((x, i) => {
    if (!x.src) keepTrying(x).src = fileUrl(L[i].large);
  });
