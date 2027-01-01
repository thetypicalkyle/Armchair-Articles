'use strict';
/* the wheel of articles. home.js turns it (one number, flow.at), here is where every cover stands on it, the painter that draws the covers and their labels, and the retyping of the title.
   All lengths are in widths of the front cover. d = how many places a cover is from the front, x = to the side, y = down, z = toward the reader, a = turn, roll = lean on the page, bend = how much the cover itself is bent, o = how solid. eye = distance of the reader, step = how far a finger goes for one article, grow and turn = how much a side cover grows and turns to the reader under the mouse, blur = where the softness begins and where it is the strongest.
   One law for all: the front cover is flat, straight and the main one, the same as on the main site. Only it comes forward under the mouse. A side cover keeps its place, its form and its picture, and only turns a little toward the reader. half, up, low = from the middle of the front cover to the edges of the page, px = one point of the screen */
const near01 = v => Math.max(0, Math.min(1, v)),
  RAD = Math.PI / 180,
  /* z at which a thing looks s times as large */
  zOf = (eye, s) => eye - eye / s,
  /* 1 for the front cover, 0 for its neighbors and all others */
  frontOf = d => (Math.abs(d) < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0),
  WHEELS = {
    /* the reader stands inside a large ring: ahead it is small, to the sides it comes closer. S = how large it looks straight ahead, R = its radius. The distance of the reader belongs to the ring, so the edges of all covers together make one unbroken curve. The front cover has stepped out of it toward the reader.
       On every screen there are three covers on each side: the first one looks out from behind the front cover by SEEN, the second one is whole, the third one goes off the screen and is seen by SEEN too. Between them the same distance is seen everywhere (GAP) */
    toward(half) {
      const SEEN = 0.67,
        GAP = 0.022,
        S = (0.72 * (half - 0.5)) / 2.36,
        sizeAt = (u, R) => (S * 2) / (1 + Math.cos(u / R)),
        /* where the third cover leaves the screen, when the first one stands as it should */
        try1 = R => {
          const first = 2 * R * Math.atan(0.25 / (R * S)) - (1 - SEEN);
          let u = first;
          for (let i = 0; i < 2; i++) u += 1 + GAP / sizeAt(Math.min(u + 1, 2.4 * R), R);
          return [first, 2 * R * S * Math.tan(Math.min(1.5, (u + SEEN) / (2 * R)))];
        };
      let R = 0,
        a0 = 1,
        b0 = 30;
      for (let i = 0; i < 40; i++) {
        R = (a0 + b0) / 2;
        try1(R)[1] > half ? (a0 = R) : (b0 = R);
      }
      const eye = 2 * R * S,
        END = R * 2.6,
        FINE = 50,
        first = try1(R)[0] + 0.5,
        ring = [];
      /* the first cover stands at first, the others one width and one gap farther each */
      for (let i = 0; i <= FINE; i++) ring.push((first * i) / FINE);
      for (let i = FINE; i < 8 * FINE; i++) ring.push(Math.min(END, ring[i] + (1 + GAP / sizeAt(ring[i], R)) / FINE));
      return {
        eye,
        step: 0.55,
        main: 0.07,
        grow: 0.05,
        turn: 0.06,
        /* the cover under the mouse lies over its neighbors, only not over the front one */
        rise: 1,
        blur: [half * 0.6, half * 1.3],
        at(d) {
          const far = Math.min(7.9, Math.abs(d)) * FINE,
            no = Math.floor(far),
            u = Math.sign(d) * (ring[no] + (ring[no + 1] - ring[no]) * (far - no)),
            t = u / R,
            s = sizeAt(u, R),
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
    /* the fan: the covers come from the upper left corner, pass the middle and go down before the search button. To both ends they get smaller in even steps, and they lean with the arc.
       The arc is cut into places, one for each cover. Every place has the size of its cover, so covers never lie over each other.
       The mouse works as in the chapter list and in the Dock, by one law for all covers, the front one too. glass = {t: the place under the mouse, a: how strong, off: how far from the middle of the cover it is up and down}. Size, place, light, outline and tilt all follow from these three numbers, so nothing can move with another speed than the rest */
    fan(half, up, low) {
      const eye = 3,
        MAIN = 0.9,
        /* the distance between covers is a part of their width */
        WIDE = 1.1,
        /* the front cover is a little smaller here, and the whole arc stands a little higher, so the title below has room */
        LIFT = 0.03,
        /* even steps: each cover is about two thirds of the one before. Round at the top, so that the front one is not a peak */
        thick = t => Math.exp(-0.53 * (Math.hypot(t, 0.3) - 0.3)),
        FINE = 40,
        LAST = 14,
        sum = [0];
      /* a little past the last place, so that the last one has a size too */
      for (let i = 0; i < (LAST + 2) * FINE; i++) sum.push(sum[i] + thick((i + 0.5) / FINE) / FINE);
      const read = (T, v) => {
          const i = Math.max(0, Math.min(T.length - 1.001, v)),
            n = Math.floor(i);
          return T[n] + (T[n + 1] - T[n]) * (i - n);
        },
        unit = (MAIN * WIDE) / (2 * sum[FINE / 2]),
        /* where a place ends on the arc, and the other way around */
        edge = t => Math.sign(t) * unit * read(sum, Math.abs(t) * FINE),
        placeAt = u => {
          let a = 0,
            b = LAST;
          for (let i = 0; i < 24; i++) {
            const m = (a + b) / 2;
            edge(m) < Math.abs(u) ? (a = m) : (b = m);
          }
          return Math.sign(u) * a;
        },
        sizeOf = t => (edge(t + 0.5) - edge(t - 0.5)) / WIDE,
        /* the arc: nearly flat around the front cover, where the title stands below and the logo above, and steeper and steeper to both ends. Two points are given: where it comes in at the upper left, and where it leaves at the bottom before the search button */
        SLOPE = 0.24,
        IN = [0.92 * half, up - 0.14],
        OUT = [0.72 * half, low + 0.05],
        curve = ([x, y]) => Math.max(0.01, (y - SLOPE * x) / x ** 3),
        bow = { '1': curve(OUT), '-1': curve(IN) },
        DOTS = 50,
        LONG = 5,
        /* points of the arc from the middle to both ends: x, y and how much a cover leans there. A cover leans with the arc, but less, and the front one is straight. One step is measured along the lower edge of a cover and not along the arc: so covers never touch, whether the arc is flat or steep */
        LEAN = 0.42,
        from = Math.atan(SLOPE),
        walk = side => {
          const P = [[0, 0, 0]];
          for (let i = 0; i < LONG * DOTS; i++) {
            const [x, y, roll] = P[i],
              r = from + roll / LEAN,
              go = side / DOTS / Math.cos(r - roll),
              x1 = x + go * Math.cos(r);
            P.push([x1, y + go * Math.sin(r), LEAN * (Math.atan(SLOPE + 3 * bow[side] * x1 * x1) - from)]);
          }
          return P;
        },
        ARC = { '1': walk(1), '-1': walk(-1) },
        point = u => {
          const P = ARC[u < 0 ? -1 : 1],
            i = Math.min(P.length - 1.001, Math.abs(u) * DOTS),
            n = Math.floor(i);
          return P[n].map((v, k) => v + (P[n + 1][k] - v) * (i - n));
        },
        round = v => near01(v) ** 2 * (3 - 2 * near01(v)),
        bell = t => Math.exp(-((t / 1.1) ** 2)),
        /* how much length the glass adds between the mouse and t */
        more = (t, m) => {
          const h = (t - m) / 8;
          let q = 0;
          for (let i = 0; i < 8; i++) {
            const v = m + (i + 0.5) * h;
            q += thick(v) * bell(v - m);
          }
          return q * h * unit;
        },
        /* the end of a place under the glass. What is under the mouse stays there and the middle of the arc stays too: between the two the covers share the room, outward they move apart */
        seen = (t, { t: m, a: g }) => {
          if (!g) return edge(t);
          const K = g * (0.12 + 0.28 * round(Math.abs(m))),
            side = Math.sign(m) || 1,
            inner = Math.abs(m) < 1e-4 || t * side >= Math.abs(m) ? 0 : t * side <= 0 ? 1 : 1 - edge(t) / edge(m);
          return edge(t) + K * (more(t, m) - inner * more(0, m));
        };
      return {
        eye,
        step: 0.62,
        main: 0,
        grow: 0,
        turn: 0,
        blur: [half * 0.75, half * 1.6],
        at(d, glass) {
          const a1 = seen(d - 0.5, glass),
            b1 = seen(d + 0.5, glass),
            s = (b1 - a1) / WIDE,
            [x, y, roll] = point((a1 + b1) / 2),
            /* a larger cover grows to the side where the page is free: down on the left, up on the right */
            out = Math.sign(d) * round(Math.abs(d)) * (s - sizeOf(d)) * 0.7;
          return {
            x: (x + Math.sin(roll) * out) / s,
            y: (y - LIFT - Math.cos(roll) * out) / s,
            z: zOf(eye, s),
            a: 0,
            roll,
            bend: 0,
            o: near01((s - 0.06) * 25),
          };
        },
        /* which place a point of the page belongs to (t), how far up or down it lies on the cover there (off, -1 to 1), and how far it is from the nearest cover (out, 1 = at its edge). at = how far the wheel has turned. Covers lean less than the arc, so their corners reach out of its strip: that's why off and out are measured on the covers themselves and not along the arc */
        find(x, y, at) {
          let a = -LONG + 0.1,
            b = LONG - 0.1;
          const on = u => {
            const [X, Y, q] = point(u),
              dx = x - X,
              dy = y + LIFT - Y;
            return [dx * Math.cos(q) + dy * Math.sin(q), dy * Math.cos(q) - dx * Math.sin(q)];
          };
          for (let i = 0; i < 24; i++) {
            const m = (a + b) / 2;
            on(m)[0] > 0 ? (a = m) : (b = m);
          }
          const t = placeAt(a);
          let off = 0,
            out = Infinity;
          for (const k of [-1, 0, 1]) {
            const d = Math.round(t + at) - at + k,
              [u, v] = on((edge(d - 0.5) + edge(d + 0.5)) / 2).map((w, j) => w / sizeOf(d) / (j ? 0.625 : WIDE / 2));
            out = Math.min(out, Math.max(Math.abs(u), Math.abs(v)));
            off += v * round((0.68 - Math.abs(d - t)) / 0.36);
          }
          return { t, off, out };
        },
        /* how much the cover d places away is meant: 1 in its middle, and at the border of two places both are half meant */
        meant: (d, { t, a: g }) => g * round((0.68 - Math.abs(d - t)) / 0.36),
        light: (d, { t, a: g }) => g * bell((d - t) * 1.3),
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
in vec2 at; uniform sampler2DArray covers; uniform vec3 paper, ink; uniform float W, dot_, layer, dim, hot, solid;
float edge(float t, float d) { return clamp(t * dot_ - d + .5, 0., 1.); }
float soft(float x, float h) { return smoothstep(-28., 28., x + h) - smoothstep(-28., 28., x - h); }
vec4 look(vec2 at, vec2 dx, vec2 dy) {
  /* how many dots of the screen a point lies outside the picture */
  vec2 d = (abs(at) - vec2(.5, .625)) / max(vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))), vec2(1e-6)), c = at * W, one = vec2(1., .8);
  float out_ = max(d.x, d.y);
  if (out_ > 1. && hot == 0.) return vec4(0.);
  float pic = edge(0., out_), gap = edge(2.5, out_), line = edge(4.4, out_);
  vec3 img = textureGrad(covers, vec3(at * one + .5, layer), dx * one * .7, dy * one * .7).rgb;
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
  /* wide = half of its plate. Under the mouse a label may change its words: now = 0 to 1, the old words go, then the new ones come, and the plate takes their width */
  TAG2 =
    `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 at; uniform sampler2DArray marks; uniform vec2 layers, wide; uniform vec2 tone; uniform float now, dim, solid;
vec4 look(vec2 at, vec2 dx, vec2 dy) {
  vec2 d = (abs(at - .5) - vec2(mix(wide.x, wide.y, smoothstep(0., 1., now)), 1. / 3.)) / max(vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))), vec2(1e-6));
  float plate = clamp(.5 - max(d.x, d.y), 0., 1.),
    a = textureGrad(marks, vec3(at, layers.x), dx * .7, dy * .7).a * clamp(1. - now * 2., 0., 1.);
  if (now > .5) a = textureGrad(marks, vec3(at, layers.y), dx * .7, dy * .7).a * (now * 2. - 1.);
  return vec4(vec3(mix(tone.x, tone.y, a) * dim), 1.) * plate;
}` + BLUR;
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
    words = [];
  /* the words of the labels, letters only: the plate is drawn by the painter. They are written anew with their font and when a label says something new */
  const write = L => {
    const all = [...new Set(L.flatMap(q => q.mark || []))].sort(),
      now = [band.letters, ...all].join();
    if (now === look) return;
    look = now;
    const made = all.map(wordOf);
    words = Object.fromEntries(all.map((t, i) => [t, { no: i, wide: made[i].wide }]));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage3D(A, 0, gl.RGBA8, 512, 192, Math.max(1, all.length), 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    made.forEach((w, i) => gl.texSubImage3D(A, 0, 0, 0, i, 512, 192, 1, gl.RGBA, gl.UNSIGNED_BYTE, w.c));
    gl.generateMipmap(A);
    gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(A, k, gl.CLAMP_TO_EDGE);
    if (fine) gl.texParameterf(A, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };
  /* L = the covers from the farthest to the front one: {M, bend, i, dim, hot, o, soft, mark (its words, and the words under the mouse), side, lift} */
  band.draw = (W, L) => {
    write(L);
    const px = band.dpr,
      dark = !!root.dataset.theme,
      [paper, ink] = (dark ? [18, 236] : [255, 18]).map(v => [v / 255, v / 255, v / 255]),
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
      const [w, w2] = [q.mark[0], q.mark[1] || q.mark[0]].map(t => words[t]);
      gl.uniform2f(tag.at.layers, w.no, w2.no);
      gl.uniform2f(tag.at.wide, w.wide, w2.wide);
      gl.uniform2fv(tag.at.tone, PLATES[q.mark[0]][dark ? 0 : 1]);
      gl.uniform1f(tag.at.now, w === w2 ? 0 : near01(q.hot));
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

const timeLeft = m => {
  const all = Math.max(1, Math.round(m)),
    h = Math.floor(all / 60);
  return (h ? h + ' h ' : '') + (all % 60 || !h ? (all % 60) + ' min ' : '') + 'left';
};
/* where the reader is with an article: the words of its label, and for an article in progress the words under the mouse, how long it still takes. It is the same for an article of one chapter and of many. In this prototype the time is an estimate, six minutes for a chapter.
   The label is a part of the cover: the painter draws it with the same matrix, so it tilts, bends, darkens, blurs and hides with the cover */
const markOf = ({ mark, more }) => {
    if (mark === 'new' || (mark === undefined && !stopped)) return ['New'];
    if (mark === 'read') return ['Finished'];
    const n = parseInt(more),
      c = mark === undefined && chapters.find(c => c.id === stopped.id),
      done = mark ?? (n > 1 ? c?.no : stopped.i / c?.a.children.length);
    return done ? ['In progress', timeLeft(n > 1 ? (n - done + 0.5) * 6 : (1 - done) * 12)] : null;
  },
  /* plate and letters in the dark and in the light theme. New is bright, In progress has a quiet plate and bright letters, Finished is quiet */
  PLATES = Object.fromEntries(
    Object.entries({
      'New': [
        [236, 18],
        [18, 255],
      ],
      'In progress': [
        [58, 255],
        [222, 0],
      ],
      'Finished': [
        [50, 168],
        [226, 104],
      ],
    }).map(([k, v]) => [k, v.map(x => x.map(y => y / 255))]),
  );
/* the words of a label as a picture, four times their size, and half the width of their plate as a part of it */
const wordOf = t => {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 192 }),
    g = c.getContext('2d');
  g.font = `560 68px ${getComputedStyle(root).getPropertyValue('--show')}`;
  g.letterSpacing = '1px';
  g.lineWidth = 1.4;
  g.textAlign = 'center';
  g.fillText(t, 256, 119);
  g.strokeText(t, 256, 119);
  return { c, wide: (g.measureText(t).width + 88) / 1024 };
};

/* which wheel: only for the test, to compare them */
const SHAPES = Object.keys(WHEELS),
  fanned = () => shape === 'fan';
let wheel = null,
  shape = 'toward';
try {
  shape = SHAPES.includes(localStorage.wheel) ? localStorage.wheel : shape;
} catch {}
{
  const m = /[?&]wheel=(\w+)/.exec(location.search)?.[1];
  if (SHAPES.includes(m)) shape = m;
}
const choice = el('div', '', '<button data-w="toward">Toward you</button><button data-w="fan">Fan</button>');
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
  if (fanned()) leaveHome(false, true);
  else {
    flow.slow = true;
    flow.at = flow.to - 3;
    flow.vat = 0;
  }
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
