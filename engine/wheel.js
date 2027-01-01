'use strict';
/* the wheel of articles. home.js turns it (one number, flow.at), here is where every cover stands on it, the painter that draws the covers and their labels, and the retyping of the title.
   All lengths are in widths of the front cover. d = how many places a cover is from the front, x = to the side, y = down, z = toward the reader, a = turn, roll = lean on the page, bend = how much the cover itself is bent, o = how solid. eye = distance of the reader, step = how far a finger goes for one article, grow and turn = how much a side cover grows and turns to the reader under the mouse, blur = where the softness begins and where it is the strongest.
   One law for all: the front cover is flat, straight and the main one, the same as on the main site. Only it comes forward under the mouse. A side cover keeps its place, its form and its picture, and only turns a little toward the reader. half, up, down = from the middle of the front cover to the edges of the page */
const near01 = v => Math.max(0, Math.min(1, v)),
  RAD = Math.PI / 180,
  /* z at which a thing looks s times as large */
  zOf = (eye, s) => eye - eye / s,
  /* 1 for the front cover, 0 for its neighbors and all others */
  frontOf = d => (Math.abs(d) < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0),
  WHEELS = {
    /* covers stand with their edge to the reader, like records on a shelf that goes around the reader. The front one turns its face, as a door opens. Always five on each side up to the edge of the screen, each one a little larger and with a little more room */
    records(half) {
      const eye = 2.6,
        room = Math.max(1, Math.min(2.6, half - 0.5));
      return {
        eye,
        step: 0.72,
        grow: 0.1,
        turn: 0.22,
        blur: [0.5 + room * 0.3, half],
        at(d) {
          const far = Math.abs(d),
            a = 1.43 * (1 - (1 - Math.min(1, far)) ** 2.3),
            /* how large the outer edge looks, and where it stands on the screen */
            s = 1 - 0.14 * (1 - frontOf(d)) + 0.36 * (Math.max(0, far - 1) / 4) ** 1.3,
            X = 0.5 + room * (0.8 * (far / 5) + 0.2 * (far / 5) ** 2),
            z = zOf(eye, s);
          return {
            x: Math.sign(d) * (X / s - Math.cos(a) / 2),
            y: 0,
            z: z - Math.sin(a) / 2,
            a: -Math.sign(d) * a,
            roll: 0,
            bend: 0,
            o: near01(6 - far),
          };
        },
      };
    },
    /* the reader stands inside a ring: far ahead it is small, to the sides it comes closer and closer. S = how large it looks straight ahead, R = its radius. The distance of the reader belongs to the ring, so the edges of all covers together make one unbroken curve. The front cover has stepped out of it toward the reader.
       Between the covers the same distance is seen everywhere (GAP), so on the ring itself it gets smaller to the sides */
    toward(half) {
      const S = 0.45,
        R = 2.85,
        GAP = 0.028,
        eye = 2 * R * S,
        sizeAt = u => (S * 2) / (1 + Math.cos(u / R)),
        FINE = 50,
        ring = [0];
      for (let i = 0; i < 8 * FINE; i++)
        ring.push(Math.min(R * 2.6, ring[i] + (1 + GAP / sizeAt(Math.min(ring[i], R * 2.6))) / FINE));
      return {
        eye,
        step: 0.55,
        grow: 0.05,
        turn: 0.06,
        blur: [half * 0.45, half * 1.1],
        at(d) {
          const far = Math.min(7.9, Math.abs(d)) * FINE,
            no = Math.floor(far),
            u = Math.sign(d) * (ring[no] + (ring[no + 1] - ring[no]) * (far - no)),
            t = u / R,
            s = sizeAt(u),
            front = frontOf(d),
            k = s + (1 - s) * front;
          return {
            x: (R * Math.sin(t) * s) / k,
            y: 0,
            z: zOf(eye, k),
            a: -t * (1 - front),
            roll: 0,
            bend: (1 / R) * (1 - front),
            o: near01(7 - Math.abs(d)) * near01((2.3 - Math.abs(t)) * 4),
          };
        },
      };
    },
    /* the fan: one even arc over the whole page, from the upper left corner through the middle down to the lower right one, and the covers lean with it. The front cover stands where it stands in all wheels and is as large.
       Under the mouse a glass makes the covers larger, as in the Dock: the one the mouse points at the most, its neighbors less, and they move apart along the arc. glass = {d: over which place it is, g: how strong}. The point of the arc under the mouse stays where it is, and the other side of the arc doesn't move. Covers above the middle grow down and those below it grow up, there the page is free */
    fan(half, up) {
      const eye = 3,
        TURN = 0.07,
        MORE = 0.62,
        REACH = 1.9,
        X = half - 0.3,
        Y = up - 0.42,
        /* so steep in the middle that the upper end comes out in the corner */
        steep = Math.atan2(Y, X) + (TURN * Math.hypot(X, Y)) / 2,
        ring = far => 0.52 / (1 + 0.17 * (far - 1)),
        /* what the glass does t places away from its middle: how much larger it makes a cover, and how far it moves it along the arc. Toward the front cover it reaches only the next one, there is no room */
        reach = t => (t < 0 ? 1 : REACH),
        bell = t => (Math.abs(t) < reach(t) ? 0.5 + 0.5 * Math.cos((Math.PI * t) / reach(t)) : 0),
        move = (t, m) => {
          const r = reach(t),
            q = Math.max(-r, Math.min(r, t));
          return 1.09 * ring(m) * 0.5 * (q + (r / Math.PI) * Math.sin((Math.PI * q) / r));
        },
        /* the places on the arc without the glass */
        along1 = d => {
          const far = Math.abs(d);
          return (
            Math.sign(d) *
            ((1.09 * 0.52 * Math.log(1 + (0.17 * far) / 0.83)) / 0.17 + 0.05 * far + 0.23 * (1 - frontOf(d)))
          );
        };
      return {
        eye,
        step: 0.8,
        grow: 0,
        turn: 0,
        blur: [half * 0.6, half * 1.4],
        at(d, { d: m, g } = { d: 0, g: 0 }) {
          const far = Math.abs(d),
            front = frontOf(d),
            at0 = Math.abs(m),
            t = far - at0,
            /* only on the side of the mouse */
            more = d * m > 0 ? MORE * g * (1 - front) : 0,
            /* the first cover never goes under the front one: then all of this side moves outward */
            free = Math.max(0, bell(1 - at0) * 0.52 * 0.545 - move(1 - at0, at0)),
            s0 = ring(far) + (1 - ring(far)) * front,
            s = s0 * (1 + more * bell(t)),
            u = along1(d) + Math.sign(d) * more * (move(t, at0) + free),
            lean = steep + TURN * u,
            down = u => (Math.cos(steep) - Math.cos(steep + TURN * u)) / TURN,
            /* the outer edge of the cover under the glass keeps its height, below it is the title of the front one */
            y = down(u) + (down(along1(d)) - down(u)) * g * bell(t);
          return {
            x: (Math.sin(lean) - Math.sin(steep)) / TURN / s,
            y: (y - Math.sign(d) * (s - s0) * 0.625) / s,
            z: zOf(eye, s),
            a: 0,
            roll: TURN * u,
            bend: 0,
            /* the cover under the glass lies over its neighbors, but never over the front one */
            top: far < 0.5 ? far : Math.max(0.5, far - 2 * more * bell(t) ** 4),
            o: near01(6 - far),
          };
        },
        /* over which place the mouse is */
        find(x, y) {
          const u = (Math.atan2(x + Math.sin(steep) / TURN, Math.cos(steep) / TURN - y) - steep) / TURN;
          let a = 0,
            b = 8;
          for (let i = 0; i < 20; i++) {
            const m = (a + b) / 2;
            along1(m) < Math.abs(u) ? (a = m) : (b = m);
          }
          return Math.sign(u) * a;
        },
      };
    },
  };

/* the painter of the wheel, on the graphics chip. Every cover is a strip of 32 parts that can bend. It is moved by the same matrix as its link on the page (home.js), so the link under the mouse or a finger always lies exactly on what is drawn. The outline and the shadow are drawn with the cover and bend with it.
   Covers toward the ends are soft, like behind a lens: a little at rest, more while the wheel turns. Each cover is soft or sharp as a whole, with its edges and its label, and under the mouse it gets sharp as a whole. The blur reads smaller copies of the picture, so a strong one costs no more than a weak one */
const COVER = `#version 300 es
precision highp float;
in vec2 p; uniform mat4 M; uniform vec2 size; uniform float W, bend; out vec2 at;
void main() {
  at = vec2(p.x * 1.24, p.y * 1.49);
  float k = bend * at.x;
  vec2 b = abs(bend) < 1e-4 ? vec2(at.x, 0.) : vec2(sin(k), 1. - cos(k)) / bend;
  vec4 q = M * vec4(b.x * W, at.y * W, b.y * W, 1.);
  gl_Position = vec4(q.x * 2. / size.x, -q.y * 2. / size.y, 0., q.w);
}`,
  /* r = how soft, in dots of the screen. A soft point is the middle of sixteen points around it, of eight when it is only a little soft */
  BLUR = `
uniform float r; out vec4 color;
void main() {
  vec2 dx = dFdx(at), dy = dFdy(at);
  if (r < .6) { color = look(at, dx, dy) * solid; return; }
  int n = r < 4. ? 8 : 16;
  vec4 sum = vec4(0.); float k = max(1., r * (n == 8 ? .7 : .5)), part = 1. / float(n);
  for (int i = 0; i < n; i++) {
    float q = r * sqrt((float(i) + .5) * part), f = float(i) * 2.39996;
    sum += look(at + q * (cos(f) * dx + sin(f) * dy), dx * k, dy * k);
  }
  color = sum * part * solid;
}`,
  COVER2 =
    `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 at; uniform sampler2DArray covers; uniform vec3 paper, ink; uniform vec2 bar; uniform float W, dot_, layer, dim, hot, solid;
float edge(float t, float d) { return clamp(t * dot_ - d + .5, 0., 1.); }
float soft(float x, float h) { return smoothstep(-28., 28., x + h) - smoothstep(-28., 28., x - h); }
vec4 look(vec2 at, vec2 dx, vec2 dy) {
  /* how many dots of the screen a point lies outside the picture */
  vec2 d = (abs(at) - vec2(.5, .625)) / max(vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))), vec2(1e-6)), c = at * W, one = vec2(1., .8);
  float out_ = max(d.x, d.y);
  if (out_ > 1. && hot == 0.) return vec4(0.);
  float pic = edge(0., out_), gap = edge(2.5, out_), line = edge(4.4, out_);
  vec3 img = textureGrad(covers, vec3(at * one + .5, layer), dx * one * .7, dy * one * .7).rgb;
  /* how much is read: a bar along the lower edge, one part for every chapter. bar = how many chapters, how many of them are read */
  if (bar.x > 0.) {
    vec2 dots = d + vec2(.5, .625) / max(vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))), vec2(1e-6)), one_ = abs(at) / max(dots, vec2(1e-6));
    float x = at.x + .5, part = x * bar.x, cell = fract(part),
      wall = min(part < 1. ? 1. : cell, part > bar.x - 1. ? 1. : 1. - cell) / bar.x - min(1.5 / W, .1 / bar.x),
      on = clamp(wall / one_.x + .5, 0., 1.) * clamp((at.y - .625 + 10. / W) / one_.y + .5, 0., 1.),
      full = clamp((bar.y / bar.x - x) / one_.x + .5, 0., 1.);
    img = mix(img, mix(paper, mix(mix(paper, ink, .3), ink, full), on), clamp((at.y - .625 + 13. / W) / one_.y + .5, 0., 1.));
  }
  img *= dim;
  float shade = .42 * soft(c.x, W * .5 - 10.) * soft(c.y - 16., W * .625 - 10.) * hot * (1. - line);
  return vec4(img, 1.) * pic + (vec4(paper, 1.) * (gap - pic) + vec4(ink, 1.) * (line - gap) + vec4(0., 0., 0., shade)) * hot;
}` + BLUR,
  /* a label: in the middle of the lower edge, half over it. z = how far before the cover it lies: only on the front one, which tilts. On all others it lies on the cover itself */
  TAG = `#version 300 es
precision highp float;
in vec2 p; uniform mat4 M; uniform vec2 size; uniform float W, bend, z, side; out vec2 at;
void main() {
  at = vec2(p.x + .5, p.y + .5);
  float x = p.x * 128. / W, k = bend * x;
  vec2 b = abs(bend) < 1e-4 ? vec2(x, 0.) : vec2(sin(k), 1. - cos(k)) / bend;
  /* nearer, but not larger or lower: at rest it lies exactly on the edge, only a turn shows that it is in front */
  float near = (M * vec4(0., 0., z * W, 1.)).w / (M * vec4(0., 0., 0., 1.)).w;
  vec4 q = M * vec4((b.x * W + side * W) * near, (W * .625 + p.y * 48.) * near, b.y * W + z * W, 1.);
  gl_Position = vec4(q.x * 2. / size.x, -q.y * 2. / size.y, 0., q.w);
}`,
  TAG2 =
    `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 at; uniform sampler2DArray marks; uniform float layer, dim, solid;
vec4 look(vec2 at, vec2 dx, vec2 dy) { return textureGrad(marks, vec3(at, layer), dx * .7, dy * .7) * vec4(vec3(dim), 1.); }` +
    BLUR;
/* letters = counts up when the fonts have come, then the labels are written anew */
/* view = where the picture stands: how far its lower edge lies from the lower edge of the canvas, and its height */
const band = { el: null, draw: null, dpr: 1, letters: 0, view: [0, 1] };
/* the files themselves: a picture of the page says another size than it has (srcset), and every cover was drawn too close */
band.load = names =>
  Promise.all(
    names.map(f => {
      const i = new Image();
      i.src = dim(f)[0] > 900 ? `media/web/${f}-900.webp?${START}` : full(f);
      return i.decode().then(
        () => i,
        () => null,
      );
    }),
  );
band.make = images => {
  if (!band.el) {
    band.el = el('canvas', 'band');
    /* a phone may take the chip away while the page lies in the background. Until it comes back, the page shows the covers itself, only flat */
    band.el.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      band.draw = null;
      place();
    });
    band.el.addEventListener('webglcontextrestored', () => {
      band.make(images);
      place();
    });
  }
  const c = band.el,
    gl = c.getContext('webgl2', { alpha: true, antialias: false, depth: false });
  if (!gl) return;
  const program = (vertex, code) => {
    const pr = gl.createProgram();
    for (const [t, x] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, code],
    ]) {
      const s = gl.createShader(t);
      gl.shaderSource(s, x);
      gl.compileShader(s);
      gl.attachShader(pr, s);
    }
    gl.bindAttribLocation(pr, 0, 'p');
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    const at = {};
    for (let i = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i--;) {
      const { name } = gl.getActiveUniform(pr, i);
      at[name] = gl.getUniformLocation(pr, name);
    }
    return { pr, at };
  };
  const one = program(COVER, COVER2),
    tag = program(TAG, TAG2);
  if (!one || !tag) return;
  /* 32 parts of a strip, a little larger than the cover: there is room for the outline and the shadow */
  const strip = [];
  for (let i = 0; i <= 32; i++) strip.push(i / 32 - 0.5, -0.5, i / 32 - 0.5, 0.5);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  /* each picture has a place of its own on the chip. Place 0 stays free: the engine of Safari on Linux uses it itself and gives back an empty picture */
  gl.useProgram(one.pr);
  gl.uniform1i(one.at.covers, 1);
  gl.useProgram(tag.pr);
  gl.uniform1i(tag.at.marks, 2);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
  gl.activeTexture(gl.TEXTURE1);
  /* the covers, cut to the same part as on the page */
  const pen = Object.assign(document.createElement('canvas'), { width: 800, height: 1000 }).getContext('2d'),
    A = gl.TEXTURE_2D_ARRAY;
  pen.imageSmoothingQuality = 'high';
  gl.bindTexture(A, gl.createTexture());
  gl.texStorage3D(A, 10, gl.RGBA8, 800, 1000, images.length);
  images.forEach((im, i) => {
    if (!im) return;
    const w = im.naturalWidth,
      h = im.naturalHeight,
      cw = Math.min(w, h * 0.8),
      ch = cw / 0.8;
    pen.drawImage(im, ((w - cw) * parseFloat(PICS[i].d.css.slice(5))) / 100, (h - ch) / 2, cw, ch, 0, 0, 800, 1000);
    gl.texSubImage3D(A, 0, 0, 0, i, 800, 1000, 1, gl.RGBA, gl.UNSIGNED_BYTE, pen.canvas);
  });
  gl.generateMipmap(A);
  gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  /* without this the chip repeats the picture, and its other side shines through at the edge as a thin line */
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(A, k, gl.CLAMP_TO_EDGE);
  const fine = gl.getExtension('EXT_texture_filter_anisotropic');
  if (fine) gl.texParameterf(A, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  gl.activeTexture(gl.TEXTURE2);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let look = null,
    paper = null,
    ink = null,
    words = [];
  /* the colors of the page and the labels in them. They are drawn anew with the theme, with their font and when a label says something new */
  const colors = L => {
    const dark = !!root.dataset.theme,
      now = [dark, band.letters, ...new Set(L.map(q => q.mark).filter(Boolean))].sort().join();
    if (now === look) return;
    look = now;
    [paper, ink] = (dark ? [18, 236] : [255, 18]).map(v => [v / 255, v / 255, v / 255]);
    words = [...new Set(L.map(q => q.mark).filter(Boolean))];
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage3D(A, 0, gl.RGBA8, 512, 192, Math.max(1, words.length), 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    words.forEach((t, i) => gl.texSubImage3D(A, 0, 0, 0, i, 512, 192, 1, gl.RGBA, gl.UNSIGNED_BYTE, labelOf(t, dark)));
    gl.generateMipmap(A);
    gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(A, k, gl.CLAMP_TO_EDGE);
    if (fine) gl.texParameterf(A, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };
  /* L = the covers from the farthest to the front one: {M, bend, i, dim, hot, o, soft, mark, side, lift} */
  band.draw = (W, L) => {
    colors(L);
    const px = band.dpr,
      [low, high] = band.view;
    /* the middle of the picture is the middle of the front cover, not of the page */
    gl.viewport(0, low * px, c.width, high * px);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const put = (g, q) => {
      gl.useProgram(g.pr);
      gl.uniformMatrix4fv(g.at.M, false, q.M.toFloat32Array());
      gl.uniform1f(g.at.bend, q.bend);
      gl.uniform1f(g.at.dim, q.dim);
      gl.uniform1f(g.at.solid, q.o);
      gl.uniform1f(g.at.r, q.soft * px);
    };
    for (const g of [tag, one]) {
      gl.useProgram(g.pr);
      gl.uniform2f(g.at.size, c.width / px, high);
      gl.uniform1f(g.at.W, W);
    }
    gl.uniform1f(one.at.dot_, px);
    gl.uniform3fv(one.at.paper, paper);
    gl.uniform3fv(one.at.ink, ink);
    for (const q of L) {
      put(one, q);
      gl.uniform1f(one.at.layer, q.i);
      gl.uniform1f(one.at.hot, q.hot);
      gl.uniform2fv(one.at.bar, q.read);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 66);
      if (!q.mark) continue;
      put(tag, q);
      gl.uniform1f(tag.at.z, q.lift);
      gl.uniform1f(tag.at.side, q.side);
      gl.uniform1f(tag.at.layer, words.indexOf(q.mark));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 66);
    }
  };
};

/* a text that can be typed anew. Every letter stands in a box of its own, as wide as in the plain text, so the text has one size, one weight and one place, at rest and in motion, and nothing is replaced at the end */
const TYPE = { glide: 380, wave: 340, run: 150 };
function setText(box, text) {
  box.textContent = text;
  box.setAttribute('aria-label', text);
  const size = parseFloat(getComputedStyle(box).fontSize),
    n = box.firstChild,
    r = document.createRange(),
    edge = [...text].map((c, i) => {
      r.setStart(n, i);
      r.setEnd(n, i + 1);
      return r.getBoundingClientRect();
    });
  box.letters = [];
  /* the page is not shown yet: it is written again when it is */
  if (!edge[0]?.width) return box.removeAttribute('aria-label');
  box.textContent = '';
  let word = null;
  [...text].forEach((c, i) => {
    if (/\s/.test(c)) {
      box.append(c);
      word = null;
      return;
    }
    if (!word) box.append((word = el('span', 'syl')));
    const next = /\S/.test(text[i + 1] || ' ') ? edge[i + 1].left : edge[i].right,
      b = el('i');
    b.textContent = b.c = c;
    b.style.width = (next - edge[i].left) / size + 'em';
    word.append(b);
    box.letters.push(b);
  });
}
/* while it runs, a letter is replaced by others of about the same width */
const LIKE = ['0123456789', 'ijltfr', 'mw', 'ABCDEGHKNORSTUVX', 'aceghknopsuvxyz'],
  other = c => {
    if (!/[\p{L}\d]/u.test(c)) return c;
    const L = LIKE.find(x => x.includes(c)) || (c === c.toLowerCase() ? LIKE[4] : LIKE[3]);
    return L[Math.floor(Math.random() * L.length)];
  },
  middleOf = b => {
    const q = b.getBoundingClientRect();
    return q.left + q.width / 2;
  };
/* the old letters turn into the new ones, from left to right, each through a few others, and on the way they move to their new places. What is too much is deleted from the end, what is missing is typed */
function retype(box, text) {
  if (box.getAttribute('aria-label') === text) return;
  box.stop?.();
  const old = (box.letters || []).filter(b => b.style.opacity !== '0').map(b => ({ c: b.textContent, x: middleOf(b) }));
  setText(box, text);
  const L = box.letters;
  if (calm.matches || document.hidden || move || !old.length || !L.length) return;
  const home = box.getBoundingClientRect(),
    beat = TYPE.wave / Math.max(L.length, old.length),
    /* what has no pair goes along with the last letter that has one, so letters never run over each other */
    last = Math.min(L.length, old.length) - 1,
    shift = old[last].x - middleOf(L[last]),
    all = L.map((b, i) => ({
      b,
      c: b.c,
      old: old[i]?.c,
      dx: old[i] ? old[i].x - middleOf(b) : shift,
      from: i * beat,
      no: -1,
    })),
    more = old.slice(L.length).map(({ c, x }, i, A) => {
      const b = el('i', 'extra');
      b.textContent = c;
      b.style.left = x - home.left + 'px';
      box.append(b);
      return { b, till: ((A.length - i) * TYPE.glide * 0.5) / A.length };
    }),
    t0 = performance.now();
  let id = 0;
  const step = t => {
    t = Math.max(0, t - t0);
    const way = 1 - softly(near01(t / TYPE.glide));
    for (const q of all) {
      const no = Math.floor(((t - q.from) / TYPE.run) * 3),
        now = no < 0 ? -1 : Math.min(3, no);
      if (now !== q.no) {
        q.no = now;
        q.b.textContent = now === 3 ? q.c : other(q.c);
        q.b.style.opacity = '';
      }
      if (q.no < 0) q.old ? (q.b.textContent = q.old) : (q.b.style.opacity = 0);
      q.b.style.transform = way && q.dx ? `translateX(${(q.dx * way).toFixed(2)}px)` : '';
    }
    for (const q of more) {
      if (t > q.till) q.b.remove();
      else q.b.style.translate = `${(shift * (way - 1)).toFixed(2)}px`;
    }
    if (t < Math.max(TYPE.glide, TYPE.wave + TYPE.run)) id = requestAnimationFrame(step);
    else box.stop = null;
  };
  box.stop = () => {
    cancelAnimationFrame(id);
    box.stop = null;
  };
  step(t0);
}

/* where the reader is with an article. New and Finished have a label with the word, an article in progress has a bar along the lower edge of its cover instead, one part for every chapter, filled as far as it is read. All of it is a part of the cover: the painter draws it with the same matrix, so it tilts, bends, darkens, blurs and hides with the cover */
const markOf = d => ({ new: 'New', read: 'Finished' })[d.mark === undefined && !stopped ? 'new' : d.mark] || '',
  /* how many chapters, how many of them are read. The part of the open chapter is filled as a whole, a bit of a part would look like a mistake. Only an article of one chapter shows how far it is */
  readOf = d => {
    const n = parseInt(d.more);
    if (typeof d.mark === 'number') return [n, d.mark];
    const c = d.mark === undefined && stopped && chapters.find(c => c.id === stopped.id);
    return c ? [n, n > 1 ? c.no : Math.max(0.2, Math.min(0.95, stopped.i / c.a.children.length))] : [0, 0];
  },
  /* the line under the title: an article in progress says what a press does */
  lineOf1 = d => {
    const [n, read] = readOf(d);
    return [d.date[1], !n ? d.more : n > 1 ? 'Continue from chapter ' + Math.ceil(read) : 'Continue reading', d.lang];
  },
  /* plate and letters: New is bright, Finished is quiet */
  PLATES = {
    dark: [
      [236, 18],
      [50, 168],
    ],
    light: [
      [18, 255],
      [226, 104],
    ],
  };
/* a label as a picture, four times its size, with an empty edge all around for the blur */
const labelOf = (t, dark) => {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 192 }),
    g = c.getContext('2d'),
    [plate, letters] = PLATES[dark ? 'dark' : 'light'][t === 'New' ? 0 : 1].map(v => `rgb(${v},${v},${v})`);
  g.font = `560 68px ${getComputedStyle(root).getPropertyValue('--show')}`;
  g.letterSpacing = '1px';
  const w = Math.round(g.measureText(t).width) + 88;
  g.fillStyle = plate;
  g.fillRect(256 - w / 2, 32, w, 128);
  g.fillStyle = g.strokeStyle = letters;
  g.lineWidth = 1.4;
  g.textAlign = 'center';
  g.fillText(t, 256, 119);
  g.strokeText(t, 256, 119);
  return c;
};

/* which wheel: only for the test, to compare them */
const SHAPES = Object.keys(WHEELS),
  fanned = () => shape === 'fan';
let wheel = null,
  shape = 'records';
try {
  shape = SHAPES.includes(localStorage.wheel) ? localStorage.wheel : shape;
} catch {}
{
  const m = /[?&]wheel=(\w+)/.exec(location.search)?.[1];
  if (SHAPES.includes(m)) shape = m;
}
const choice = el(
  'div',
  '',
  '<button data-w="records">Records</button><button data-w="toward">Toward you</button><button data-w="fan">Fan</button>',
);
choice.id = 'pick';
by('cover').append(choice);
choice.addEventListener('click', e => {
  const k = e.target.dataset.w;
  if (!k || k === shape) return;
  shape = k;
  try {
    localStorage.wheel = k;
  } catch {}
  fit();
  if (!calm.matches)
    for (const x of [rowEl, about]) x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
});

/* the first moment on the site: the title comes from above, the caption from below, the wheel turns in and stops at the article */
const coverReady = () =>
  Promise.race([band.load(PICS.map(p => p.d.img)), nap(8000)]).then(L => {
    if (L) band.make(L);
    fit();
  });
function turnIn() {
  if (calm.matches || cur) return;
  flow.slow = true;
  flow.at = flow.to - 3;
  flow.vat = 0;
  const t = { duration: 1000, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards' },
    come = (x, y) =>
      x.animate(
        [
          { translate: `0 ${y}px`, opacity: 0 },
          { translate: 'none', opacity: 1 },
        ],
        t,
      );
  come(big, -90);
  come(about, 90);
  stir();
}
