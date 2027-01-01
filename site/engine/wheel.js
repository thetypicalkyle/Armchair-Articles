'use strict';
/* the wheel of articles. home.js turns it (one number, flow.at), here is where every cover stands on it, the painter that draws the covers, their marks and the retyping of the title.
   All lengths are in widths of the front cover. d = how many places a cover is from the front, x = to the side, z = toward the reader, a = turn, bend = how much the cover itself is bent, o = how solid. eye = distance of the reader, step = how far a finger goes for one article, grow and turn = how much a side cover grows and turns to the reader under the mouse, blur = where the softness begins and where it is the strongest, fade = the ends melt into the page.
   One law for all wheels: the front cover is flat, straight and the largest, the same as on the main site. Only it comes forward under the mouse. A side cover keeps its place, its form and its picture, and only turns a little toward the reader */
const near01 = v => Math.max(0, Math.min(1, v)),
  RAD = Math.PI / 180,
  WHEELS = {
    /* covers stand with their edge to the reader, like records on a shelf. The front one turns its face, as a door opens. Always five on each side up to the edge of the screen, each one a little smaller */
    records(half) {
      const eye = 2.6,
        gap = Math.max(0.2, Math.min(0.5, (half - 0.5) / 5));
      return {
        eye,
        step: 0.72,
        grow: 0.1,
        turn: 0.22,
        blur: [0.5 + gap, half],
        at(d) {
          const far = Math.abs(d),
            a = 1.43 * (1 - (1 - Math.min(1, far)) ** 2.3),
            z = -(Math.sqrt(Math.sin(a) ** 2 + 0.04) - 0.2) / 2 - 0.12 * far,
            /* the outer edges stand at equal steps on the screen */
            outer = (0.5 + far * gap) * (1 - (z + Math.sin(a) / 2) / eye);
          return { x: Math.sign(d) * (outer - Math.cos(a) / 2), z, a: -Math.sign(d) * a, bend: 0, o: near01(6 - far) };
        },
      };
    },
    /* a ring around the reader: to the sides it comes closer, but never closer than the front cover */
    toward(half, tall) {
      const eye = 2.6,
        D = eye / 0.74,
        d1 = D - eye / 1.02,
        R = Math.max(1.9, ((half / 1.02) ** 2 + d1 * d1) / (2 * d1)),
        c = D - R,
        near = X => {
          const m = X / eye;
          return (eye * (1 + m * m)) / (c + Math.sqrt(R * R * (1 + m * m) - c * c * m * m));
        };
      return bent({ eye, gap: tall ? 1.14 : 1.16, h: half * 3, near, blur: [0.6, half] });
    },
    /* a ring seen from outside. Its upper and lower edge are even curves that close at the edges of the screen, so each farther cover is turned more and gets smaller */
    away(half, tall) {
      const h = half * (tall ? 1.16 : 1);
      return bent({
        eye: 3,
        gap: tall ? 1.14 : 1.32,
        h,
        near: X => 0.86 * (0.18 + 0.82 * Math.max(0, 1 - (X / h) ** 2) ** 0.68),
        blur: [0.6, half],
        fade: true,
      });
    },
  };
/* a ring, made from how it looks: near(X) = how large it is X to the side of the middle of the screen, h = where it ends. A table says which point u of the ring is seen at X. The steps are close together at the end, where the ring turns away fastest */
function bent(w) {
  const { eye, h, gap, near } = w,
    /* the front cover is larger than its place in the ring, so the others make room for it */
    place = d => d * gap + (0.13 * d) / (Math.abs(d) + 0.25),
    N = 400,
    T = [];
  for (let i = 0; i <= N; i++) {
    const X = h * Math.sin((i / N) * (Math.PI / 2)),
      s = near(X),
      was = T[i - 1],
      x = X / s,
      z = eye - eye / s;
    T.push({
      x,
      z,
      u: was ? was.u + Math.hypot(x - was.x, z - was.z) : 0,
      a: was ? Math.atan2(was.z - z, x - was.x) : 0,
    });
  }
  const end = T[N].u,
    look = u => {
      const far = Math.min(Math.abs(u), end);
      let a = 0,
        b = N;
      while (b - a > 1) {
        const m = (a + b) >> 1;
        T[m].u > far ? (b = m) : (a = m);
      }
      const k = (far - T[a].u) / (T[b].u - T[a].u),
        mix = n => T[a][n] + (T[b][n] - T[a][n]) * k,
        side = u < 0 ? -1 : 1;
      return { x: side * mix('x'), z: mix('z'), a: side * mix('a') };
    };
  return {
    step: 1.1,
    grow: 0.05,
    turn: 0.06,
    ...w,
    at(d) {
      const u = place(d),
        q = look(u),
        far = Math.abs(d),
        /* the front cover steps out of the ring and gets flat */
        front = far < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * far) : 0;
      return {
        x: q.x,
        z: q.z * (1 - front),
        a: q.a * (1 - front),
        bend: (look(u - 0.05).a - look(u + 0.05).a) * 10 * (1 - front),
        o: near01(6 - far) * near01((end - Math.abs(u)) / 0.7),
      };
    },
  };
}

/* the painter of the wheel, on the graphics chip. Every cover is a strip of 32 parts that can bend. It is moved by the same matrix as its link on the page (home.js), so the link under the mouse or a finger always lies exactly on what is drawn. The outline and the shadow are drawn with the cover and bend with it.
   Then the whole picture gets soft toward the ends, like a lens: a little at rest, more while the wheel turns. The blur reads smaller copies of the picture, so a strong one costs no more than a weak one */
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
  COVER2 = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 at; uniform sampler2DArray covers; uniform vec3 paper, ink; uniform float W, dot_, layer, dim, hot, solid;
out vec4 color;
float edge(float t, float d) { return clamp(t * dot_ - d + .5, 0., 1.); }
float soft(float x, float h) { return smoothstep(-28., 28., x + h) - smoothstep(-28., 28., x - h); }
void main() {
  /* how many dots of the screen a point lies outside the picture */
  vec2 d = (abs(at) - vec2(.5, .625)) / max(vec2(fwidth(at.x), fwidth(at.y)), vec2(1e-6)), c = at * W;
  float out_ = max(d.x, d.y), pic = edge(0., out_), gap = edge(2.5, out_), line = edge(4.4, out_);
  vec3 img = texture(covers, vec3(at.x + .5, at.y / 1.25 + .5, layer), -.5).rgb * dim;
  float shade = .42 * soft(c.x, W * .5 - 10.) * soft(c.y - 16., W * .625 - 10.) * hot * (1. - line);
  color = vec4(img, 1.) * pic + (vec4(paper, 1.) * (gap - pic) + vec4(ink, 1.) * (line - gap) + vec4(0., 0., 0., shade)) * hot;
  color *= solid;
}`,
  /* a label: in the middle of the lower edge, half over it, z = how far before the cover */
  TAG = `#version 300 es
precision highp float;
in vec2 p; uniform mat4 M; uniform vec2 size; uniform float W, bend, z, side; out vec2 at;
void main() {
  at = vec2(p.x + .5, p.y + .5);
  float x = p.x * 128. / W, k = bend * x;
  vec2 b = abs(bend) < 1e-4 ? vec2(x, 0.) : vec2(sin(k), 1. - cos(k)) / bend;
  /* nearer, but not larger or lower: at rest it lies exactly on the edge, only a turn shows that it is in front */
  float near = (M * vec4(0., 0., z * W, 1.)).w / (M * vec4(0., 0., 0., 1.)).w;
  vec4 q = M * vec4((b.x * W + side * W) * near, (W * .625 + p.y * 40.) * near, b.y * W + z * W, 1.);
  gl_Position = vec4(q.x * 2. / size.x, -q.y * 2. / size.y, 0., q.w);
}`,
  TAG2 = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 at; uniform sampler2DArray marks; uniform float layer, solid; out vec4 color;
void main() { color = texture(marks, vec3(at, layer), -.5) * solid; }`,
  FULL = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p * 2., 0., 1.); }`,
  SOFT2 = `#version 300 es
precision highp float;
uniform sampler2D drawn; uniform vec2 size, blur; uniform vec3 clear_; uniform float W, rush, fade;
out vec4 color;
void main() {
  float X = abs(gl_FragCoord.x - size.x / 2.) / W, t = clamp((X - blur.x) / (blur.y - blur.x), 0., 1.),
    /* the cover under the mouse is always sharp */
    sharp = smoothstep(clear_.x - 6., clear_.x, gl_FragCoord.x) * smoothstep(clear_.y + 6., clear_.y, gl_FragCoord.x) * clear_.z,
    r = W * t * sqrt(t) * mix(.011, .032, rush) * (1. - sharp), a = 1. - fade * smoothstep(.9, 1., X / blur.y);
  if (r < .6) { color = texelFetch(drawn, ivec2(gl_FragCoord.xy), 0) * a; return; }
  vec4 sum = vec4(0.); float lod = log2(max(1., r * .5));
  for (int i = 0; i < 16; i++) { float k = r * sqrt((float(i) + .5) / 16.), f = float(i) * 2.39996; sum += textureLod(drawn, (gl_FragCoord.xy + k * vec2(cos(f), sin(f))) / size, lod); }
  color = sum / 16. * a;
}`;
/* letters = counts up when the fonts have come, then the labels are written anew */
const band = { el: null, draw: null, dpr: 1, letters: 0 };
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
    two = program(FULL, SOFT2),
    tag = program(TAG, TAG2);
  if (!one || !two || !tag) return;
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
  gl.useProgram(two.pr);
  gl.uniform1i(two.at.drawn, 2);
  gl.useProgram(tag.pr);
  gl.uniform1i(tag.at.marks, 3);
  gl.activeTexture(gl.TEXTURE3);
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
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const sheet = gl.createFramebuffer();
  let drawn = null,
    was = '',
    look = null,
    paper = null,
    ink = null;
  /* the first picture is as large as the canvas */
  const sized = () => {
    const now = c.width + ' ' + c.height;
    if (now === was) return;
    was = now;
    gl.deleteTexture(drawn);
    gl.bindTexture(gl.TEXTURE_2D, (drawn = gl.createTexture()));
    gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, c.width, c.height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, drawn, 0);
  };
  const colors = () => {
    const now = (root.dataset.theme || 'light') + band.letters;
    if (now === look) return;
    look = now;
    [paper, ink] = root.dataset.theme
      ? [
          [18, 18, 18],
          [236, 236, 236],
        ]
      : [
          [255, 255, 255],
          [18, 18, 18],
        ];
    const A = gl.TEXTURE_2D_ARRAY;
    gl.activeTexture(gl.TEXTURE3);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage3D(A, 0, gl.RGBA8, 512, 160, 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    marksDrawn(`rgb(${paper})`, `rgb(${ink})`).forEach((m, i) =>
      gl.texSubImage3D(A, 0, 0, 0, i, 512, 160, 1, gl.RGBA, gl.UNSIGNED_BYTE, m),
    );
    gl.generateMipmap(A);
    gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(A, k, gl.CLAMP_TO_EDGE);
    if (fine) gl.texParameterf(A, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.activeTexture(gl.TEXTURE2);
  };
  /* L = the covers from the farthest to the front one: {M, bend, i, dim, hot, o, mark, side}, clear = the cover under the mouse: from, to, how much */
  band.draw = (w, W, L, rush, clear) => {
    sized();
    colors();
    const { at } = one,
      px = band.dpr;
    gl.viewport(0, 0, c.width, c.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    for (const g of [tag, one]) {
      gl.useProgram(g.pr);
      gl.uniform2f(g.at.size, c.width / px, c.height / px);
      gl.uniform1f(g.at.W, W);
    }
    gl.uniform1f(at.dot_, px);
    gl.uniform3fv(
      at.paper,
      paper.map(v => v / 255),
    );
    gl.uniform3fv(
      at.ink,
      ink.map(v => v / 255),
    );
    for (const q of L) {
      gl.uniformMatrix4fv(at.M, false, q.M.toFloat32Array());
      gl.uniform1f(at.bend, q.bend);
      gl.uniform1f(at.layer, q.i);
      gl.uniform1f(at.dim, q.dim);
      gl.uniform1f(at.hot, q.hot);
      gl.uniform1f(at.solid, q.o);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 66);
      if (q.mark < 0) continue;
      gl.useProgram(tag.pr);
      gl.uniformMatrix4fv(tag.at.M, false, q.M.toFloat32Array());
      gl.uniform1f(tag.at.bend, q.bend);
      gl.uniform1f(tag.at.z, 0.085);
      gl.uniform1f(tag.at.side, q.side);
      gl.uniform1f(tag.at.layer, q.mark);
      gl.uniform1f(tag.at.solid, q.o);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 66);
      gl.useProgram(one.pr);
    }
    gl.disable(gl.BLEND);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(two.pr);
    gl.uniform2f(two.at.size, c.width, c.height);
    gl.uniform1f(two.at.W, W * px);
    gl.uniform2fv(two.at.blur, w.blur);
    gl.uniform1f(two.at.fade, +!!w.fade);
    gl.uniform1f(two.at.rush, rush);
    gl.uniform3f(two.at.clear_, clear[0] * px + c.width / 2, clear[1] * px + c.width / 2, clear[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 66);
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

/* the marks: New, Reading, Finished. A square label in the look of the chapter list. It is a part of its cover: the painter draws both with the same matrix, the label a little nearer to the reader. So it tilts, bends, blurs and hides with its cover, and a tilt moves it a little more than the picture behind it */
const MARKS = ['New', 'Reading', 'Finished'],
  markOf = d => (d.mark === undefined ? +!!stopped : ({ new: 0, read: 2 }[d.mark] ?? -1)),
  /* the line under the title. Where the reader has stopped stands there at once */
  lineOf1 = d => {
    const i = d.mark === undefined && stopped ? chapters.findIndex(c => c.id === stopped.id) : -1;
    return [d.date[1], i < 0 ? d.more : `Chapter ${i + 1} of ${chapters.length}`, d.lang];
  };
/* the three labels as pictures, four times their size, with an empty edge all around that keeps them smooth when they tilt */
const marksDrawn = (paper, ink) =>
  MARKS.map((t, i) => {
    const c = Object.assign(document.createElement('canvas'), { width: 512, height: 160 }),
      g = c.getContext('2d');
    g.font = `560 68px ${getComputedStyle(root).getPropertyValue('--show')}`;
    g.letterSpacing = '1px';
    const w = Math.round(g.measureText(t).width) + 88;
    g.fillStyle = i < 2 ? ink : paper;
    g.fillRect(256 - w / 2, 16, w, 128);
    g.fillStyle = g.strokeStyle = i < 2 ? paper : ink;
    g.globalAlpha = i < 2 ? 1 : 0.65;
    g.lineWidth = 1.4;
    g.textAlign = 'center';
    g.fillText(t, 256, 103);
    g.strokeText(t, 256, 103);
    return c;
  });

/* which wheel: only for the test, to compare them */
const SHAPES = [...Object.keys(WHEELS), 'fan', 'fan2'];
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
  '<button data-w="records">Records</button><button data-w="toward">Toward you</button><button data-w="away">Away from you</button><button data-w="fan">Fan, left to right</button><button data-w="fan2">Fan, right to left</button>',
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
    for (const x of [slats, rowEl, about])
      x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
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
