/* the law of the wheel: where every cover stands. Only numbers, nothing of the page, so home.js, painter.js and a test can all ask it.
   All lengths are in widths of the front cover. d = how many places a cover is from the front, x = to the side, z = toward the reader, turn = how far it is turned around, bend = how much the cover itself is bent, solid = 0 to 1, how much of it is seen */
export { near01, wheelOf, lens, seenAt, pointUnder };

const near01 = v => Math.max(0, Math.min(1, v)),
  /* z at which a thing looks s times as large. eye = distance of the reader */
  zOf = (eye, s) => eye - eye / s,
  /* 1 for the front cover, 0 for its neighbors and all others */
  frontOf = d => (Math.abs(d) < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0);
/* SHOWN = this part of the first cover looks out from behind the front one, and of the third one from the edge of the page, GAP = what is seen between two covers.
   WINDOW = the narrowest page the ring is counted for, from the middle of the front cover to its edge. A phone is narrower: it shows the middle of the same ring */
const SHOWN = 0.67,
  GAP = 0.022,
  WINDOW = 2,
  FINE = 50;
/* the reader stands inside a large ring: ahead it is small, to the sides it comes closer. small = how large it looks straight ahead, R = its radius. The distance of the reader belongs to the ring, so the edges of all covers together make one unbroken curve. The front cover has stepped out of it toward the reader.
   There are three covers on each side: the first one looks out from behind the front cover, the second one is whole, the third one goes off the page. half = from the middle of the front cover to the edge of the page */
const wheelOf = half => {
  half = Math.max(WINDOW, half);
  const small = (0.72 * (half - 0.5)) / 2.36,
    sizeAt = (u, R) => (small * 2) / (1 + Math.cos(u / R)),
    /* the way along the ring to the first cover, and where the third one leaves the page then */
    lay = R => {
      const first = 2 * R * Math.atan(0.25 / (R * small)) - (1 - SHOWN);
      let u = first;
      for (let i = 0; i < 2; i++) u += 1 + GAP / sizeAt(Math.min(u + 1, 2.4 * R), R);
      return [first, 2 * R * small * Math.tan(Math.min(1.5, (u + SHOWN) / (2 * R)))];
    };
  /* the radius is found by halves: a larger ring is flatter, and its third cover stands nearer */
  let R = 0;
  for (let i = 0, a = 1, b = 30; i < 40; i++) {
    R = (a + b) / 2;
    lay(R)[1] > half ? (a = R) : (b = R);
  }
  const eye = 2 * R * small,
    first = lay(R)[0] + 0.5,
    way = [];
  /* halfway between two articles their covers change places: the other one lies on top from there. At that moment they only touch. Before, they overlapped, and on a slow turn a part of the picture changed in one frame. apart = the place on the ring where a cover stands then */
  let apart = first / 2;
  for (let i = 0, a = 0, b = first; i < 30; i++) {
    apart = (a + b) / 2;
    const s = sizeAt(apart, R);
    R * Math.sin(apart / R) * s < (s + 1) / 4 + GAP / 2 ? (a = apart) : (b = apart);
  }
  /* the first cover stands at first, the others one width and one gap farther each */
  for (let i = 0; i <= FINE; i++)
    way.push((first * i) / FINE + (apart - first / 2) * Math.sin((Math.PI * i) / FINE) ** 2);
  for (let i = FINE; i < 8 * FINE; i++) way.push(Math.min(R * 2.6, way[i] + (1 + GAP / sizeAt(way[i], R)) / FINE));
  return {
    eye,
    /* covers get soft from here to there, counted from the middle of the page */
    soft: [half * 0.6, half * 1.3],
    at(d) {
      const far = Math.min(7.9, Math.abs(d)) * FINE,
        no = Math.floor(far),
        u = Math.sign(d) * (way[no] + (way[no + 1] - way[no]) * (far - no)),
        angle = u / R,
        s = sizeAt(u, R),
        front = frontOf(d),
        k = s + (1 - s) * front;
      return {
        x: (R * Math.sin(angle) * s) / k,
        z: zOf(eye, k),
        turn: -angle * (1 - front),
        bend: (1 - front) / R,
        solid: near01(7 - Math.abs(d)) * near01((2.3 - Math.abs(angle)) * 4),
      };
    },
  };
};
/* the eye of the reader, far from the page */
const lens = far => {
    const m = new DOMMatrix();
    m.m34 = -1 / far;
    return m;
  },
  /* where a point of a cover is seen, x and y from its middle */
  seenAt = (M, x, y) => {
    const q = M.transformPoint({ x, y });
    return [q.x / q.w, q.y / q.w];
  },
  /* and the other way: which point of the cover is seen at X, Y */
  pointUnder = (M, X, Y) => {
    const a = M.m11 - X * M.m14,
      b = M.m21 - X * M.m24,
      c = X * M.m44 - M.m41,
      d = M.m12 - Y * M.m14,
      e = M.m22 - Y * M.m24,
      f = Y * M.m44 - M.m42,
      D = a * e - b * d;
    return [(c * e - b * f) / D, (a * f - c * d) / D];
  };
