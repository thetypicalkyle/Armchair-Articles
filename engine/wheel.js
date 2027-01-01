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
    /* the reader stands inside a ring: far ahead it is small, to the sides it comes closer and closer. R = its radius, S = how large it looks straight ahead. The front cover has stepped out of it toward the reader, the others make room for it */
    toward(half) {
      const eye = 2.6,
        R = 2.5,
        S = 0.37;
      return {
        eye,
        step: 0.62,
        grow: 0.06,
        turn: 0.06,
        blur: [half * 0.45, half * 1.1],
        at(d) {
          const t = (d * 1.02 + (0.42 * d) / (Math.abs(d) + 0.12)) / R,
            s = (S * 2) / (1 + Math.cos(t)),
            front = frontOf(d),
            /* all in the size of the ring: it is moved away from the reader as a whole, and looks the same as when it is made smaller */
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
    fan: (...page) => fanOf(1, ...page),
    fan2: (...page) => fanOf(-1, ...page),
  };
/* the fan: one even arc over the whole page, from the upper corner through the middle down to the other side. way = 1 from the left to the right, -1 from the right to the left. The covers stand as close as their size allows and lean with the arc, the front one is straight */
function fanOf(way, half, up) {
  const eye = 3,
    TURN = 0.085,
    LESS = 0.4,
    ROOM = 1.3,
    /* so steep in the middle that the upper end comes out in the corner */
    X = half - 0.3,
    Y = up - 0.3,
    steep = Math.atan2(Y, X) + (TURN * Math.hypot(X, Y)) / 2;
  return {
    eye,
    step: 1.05,
    grow: 0.07,
    turn: 0,
    blur: [half * 0.5, half * 1.3],
    at(d) {
      const far = Math.abs(d),
        s = 1 / (1 + LESS * far),
        u = (Math.sign(d) * ROOM * Math.log(1 + LESS * far)) / LESS,
        lean = steep + TURN * u;
      return {
        x: (way * (Math.sin(lean) - Math.sin(steep))) / TURN / s,
        y: (Math.cos(steep) - Math.cos(lean)) / TURN / s,
        z: zOf(eye, s),
        a: 0,
        roll: way * TURN * u,
        bend: 0,
        o: near01(6 - far),
      };
    },
  };
}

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
in vec2 at; uniform sampler2DArray covers; uniform vec3 paper, ink; uniform float W, dot_, layer, dim, hot, solid;
float edge(float t, float d) { return clamp(t * dot_ - d + .5, 0., 1.); }
float soft(float x, float h) { return smoothstep(-28., 28., x + h) - smoothstep(-28., 28., x - h); }
vec4 look(vec2 at, vec2 dx, vec2 dy) {
  /* how many dots of the screen a point lies outside the picture */
  vec2 d = (abs(at) - vec2(.5, .625)) / max(vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))), vec2(1e-6)), c = at * W, one = vec2(1., .8);
  float out_ = max(d.x, d.y);
  if (out_ > 1. && hot == 0.) return vec4(0.);
  float pic = edge(0., out_), gap = edge(2.5, out_), line = edge(4.4, out_);
  vec3 img = textureGrad(covers, vec3(at * one + .5, layer), dx * one * .7, dy * one * .7).rgb * dim;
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

/* the labels say where the reader is with an article: New, then the chapter where the reading stopped, then Finished. They are a part of the cover: the painter draws both with the same matrix, so they tilt, bend, darken, blur and hide together. They fade like the news in them: New is the brightest thing on the page, a chapter is gray, Finished is hardly there */
const markOf = d => {
    const i = d.mark === undefined ? (stopped ? chapters.findIndex(c => c.id === stopped.id) + 1 : 'new') : d.mark;
    return { new: 'New', read: 'Finished' }[i] || (i ? 'Chapter ' + i : '');
  },
  lineOf1 = d => [d.date[1], d.more, d.lang],
  /* plate and letters: bright, gray, quiet */
  PLATES = {
    dark: [
      [236, 18],
      [104, 255],
      [50, 168],
    ],
    light: [
      [18, 255],
      [112, 255],
      [226, 104],
    ],
  };
/* a label as a picture, four times its size, with an empty edge all around for the blur */
const labelOf = (t, dark) => {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 192 }),
    g = c.getContext('2d'),
    [plate, letters] = PLATES[dark ? 'dark' : 'light'][t === 'New' ? 0 : t === 'Finished' ? 2 : 1].map(
      v => `rgb(${v},${v},${v})`,
    );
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
  fanned = () => shape.startsWith('fan');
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
  '<button data-w="records">Records</button><button data-w="toward">Toward you</button><button data-w="fan">Fan, left to right</button><button data-w="fan2">Fan, right to left</button>',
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
