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
const band = { el: null, draw: null, dpr: 1 };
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
    two = program(FULL, SOFT2);
  if (!one || !two) return;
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
    const now = root.dataset.theme || 'light';
    if (now === look) return;
    look = now;
    [paper, ink] =
      now === 'dark'
        ? [
            [18, 18, 18],
            [236, 236, 236],
          ]
        : [
            [255, 255, 255],
            [18, 18, 18],
          ];
  };
  /* L = the covers from the farthest to the front one: {M, bend, i, dim, hot, o}, clear = the cover under the mouse: from, to, how much */
  band.draw = (w, W, L, rush, clear) => {
    sized();
    colors();
    const { at } = one,
      px = band.dpr;
    gl.viewport(0, 0, c.width, c.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.useProgram(one.pr);
    gl.uniform2f(at.size, c.width / px, c.height / px);
    gl.uniform1f(at.W, W);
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

/* the title is typed anew when another article comes to the front: a wave goes from left to right, in front of it is the old title, behind it the new one, and in the wave a few letters run. The new title is the real text from the first moment, only uncovered letter by letter, so nothing can jump at the end. The line with the date only changes over softly */
const WAVE = 380,
  LEAD = 70;
/* the lines of a text and the middle of every letter in them, from the left upper corner of its box */
const linesOf = box => {
  const home = box.getBoundingClientRect(),
    n = box.firstChild,
    r = document.createRange(),
    L = [];
  for (let i = 0; i < n.data.length; i++) {
    r.setStart(n, i);
    r.setEnd(n, i + 1);
    const b = r.getBoundingClientRect();
    if (!b.width || /\s/.test(n.data[i])) continue;
    let line = L.at(-1);
    if (!line || b.left - home.left < line.at(-1).x) L.push((line = []));
    line.push({ c: n.data[i], x: b.left - home.left + b.width / 2, l: b.left - home.left, r: b.right - home.left });
  }
  return { L, h: home.height / Math.max(1, L.length), w: home.width };
};
/* only the part of every line before the wave (left) or after it */
const partOf = ({ L, h, w }, x, left) => {
  const P = [];
  L.forEach((line, i) => {
    const on = line.filter(c => (left ? c.x <= x : c.x > x)),
      e = left ? (on.length ? on.at(-1).r + (on.length === line.length ? 20 : 0) : -20) : on.length ? on[0].l : w + 20;
    P.push(
      `${e.toFixed(1)}px ${(i * h - (i ? 0 : 20)).toFixed(1)}px`,
      `${e.toFixed(1)}px ${((i + 1) * h + (i === L.length - 1 ? 20 : 0)).toFixed(1)}px`,
    );
  });
  const side = left ? '-40px' : w + 40 + 'px';
  return `polygon(${side} -20px,${P},${side} ${(L.length * h + 20).toFixed(1)}px)`;
};
let typed = null;
function retype(change) {
  const [title, line] = about.children,
    quick = calm.matches || document.hidden || move || !title.offsetWidth;
  typed?.();
  if (quick) return change();
  /* the old title stays at its place as a copy */
  const copy = x => {
      const b = x.getBoundingClientRect(),
        k = x.cloneNode(true);
      k.setAttribute('aria-hidden', 'true');
      return { b, k };
    },
    gone = [copy(title), copy(line)],
    old = linesOf(title),
    was = old.L.length && title.getBoundingClientRect().left;
  change();
  const home = about.getBoundingClientRect(),
    now = linesOf(title),
    left = title.getBoundingClientRect().left;
  for (const { b, k } of gone) {
    k.style.cssText = `position:absolute;margin:0;left:${b.left - home.left}px;top:${b.top - home.top}px;width:${b.width}px;pointer-events:none`;
    about.append(k);
  }
  const top = title.offsetTop,
    runners = el('span', 'runners');
  runners.setAttribute('aria-hidden', 'true');
  about.append(runners);
  const from = Math.min(was, left) - LEAD,
    to = Math.max(was + old.w, left + now.w) + 4,
    A = { duration: 150, easing: 'linear', fill: 'both' },
    fades = [
      gone[1].k.animate([{ opacity: 1 }, { opacity: 0 }], A),
      line.animate([{ opacity: 0 }, { opacity: 1 }], { ...A, delay: 130, duration: 200 }),
    ],
    t0 = performance.now();
  let id = 0,
    turn = 0;
  const end = () => {
      cancelAnimationFrame(id);
      typed = null;
      title.style.clipPath = '';
      for (const f of fades) f.cancel();
      for (const { k } of gone) k.remove();
      runners.remove();
    },
    step = t => {
      const g = near01((t - t0) / WAVE),
        x = from + (to - from) * g;
      if (g >= 1) return end();
      title.style.clipPath = partOf(now, x - left, true);
      gone[0].k.style.clipPath = partOf(old, x + LEAD - was, false);
      /* the letters in the wave change a few times, not on every frame */
      if (t - turn > 45) {
        turn = t;
        runners.replaceChildren(
          ...now.L.flatMap((l, i) =>
            l
              .filter(c => c.x > x - left && c.x < x - left + LEAD)
              .map(c => {
                const run = /\d/.test(c.c) ? '0123456789' : /[A-ZА-Я]/.test(c.c) ? 'ABCDEHKNORSTX' : 'aceghnorsuvxz',
                  s = el('i');
                s.textContent = run[Math.floor(Math.random() * run.length)];
                s.style.cssText = `left:${(c.x + left - home.left).toFixed(1)}px;top:${(top + i * now.h).toFixed(1)}px;opacity:${(0.8 * (1 - (c.x - x + left) / LEAD)).toFixed(2)}`;
                return s;
              }),
          ),
        );
      }
      id = requestAnimationFrame(step);
    };
  typed = end;
  title.style.clipPath = partOf(now, from - left, true);
  id = requestAnimationFrame(step);
}

/* the marks: New, Reading, Finished. A square tab in the look of the chapter list, half out of the lower edge of its cover, on every cover that has something to say. It belongs to its cover and goes wherever that goes. Reading has a line that shows how far. When the mouse rests on a cover, the tab says a little more: where the reading goes on, or the name of a side article */
const markOf = d => {
  if (d.mark === undefined) {
    const i = stopped ? chapters.findIndex(c => c.id === stopped.id) : -1;
    return i < 0
      ? ['fresh', 'New']
      : ['going', 'Reading', 'Continue from Chapter ' + (i + 1), (i + 0.5) / chapters.length];
  }
  return { new: ['fresh', 'New'], read: ['done', 'Finished'] }[d.mark] || ['', ''];
};
const tabs = el('div');
tabs.id = 'tabs';
by('row').append(tabs);
/* more = the mouse rests on it */
function tell(p, more) {
  const [kind, word, extra, part] = markOf(p.d),
    says = more ? (p.i === mid() ? extra || word : p.d.h) : word,
    key = kind + says + (part || '');
  if (!p.tab) {
    p.tab = el('div', 'tab', '<b></b>');
    tabs.append(p.tab);
  }
  if (p.tab.key === key) return;
  const b = p.tab.firstChild,
    first = !p.tab.key;
  p.tab.key = key;
  p.tab.className = 'tab ' + (kind || 'plain') + (says ? '' : ' mute') + (says === word ? '' : ' told');
  p.tab.style.setProperty('--part', part || 0);
  const wide = t => {
    b.textContent = t;
    b.style.position = 'absolute';
    const w = Math.ceil(b.offsetWidth);
    b.style.position = '';
    return w;
  };
  if (word) p.wide = wide(word) + 22;
  if (says) p.tab.style.width = (p.room = wide(says) + 22) + 'px';
  if (!first && says && !calm.matches)
    b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
}

/* x, y = the middle of the lower edge, span = how much of the cover is seen, lean = how the edge slopes. A tab that has no room between its neighbors is not shown, only the ones right beside the front always are */
function seatTab(p, x, y, far, span, lean, c) {
  if (!p.tab) tell(p);
  const front = Math.max(0, 1 - far),
    k = 0.8 + 0.2 * front,
    open = p.i === talk,
    w = (p.room || 0) * k,
    room = near01((span - (p.wide || 0) * k + 26) / 8),
    S = p.tab.style;
  /* a long name stays on the screen */
  if (open) x = Math.max(-c + w / 2 + 12, Math.min(c - w / 2 - 12, x));
  S.opacity = flow.slow ? 0 : open ? 1 : near01(p.q.o * 1.5 - 0.5) * Math.max(room, near01((1.9 - far) * 2));
  S.zIndex = open ? 300 : 200 - Math.round(far * 10);
  /* it lies a little over the cover, so a tilt moves it more */
  S.transform = `translate(${(x + c + p.ry * 0.7).toFixed(2)}px,${(y + PH / 2 - p.rx * 0.5).toFixed(2)}px) translate(-50%,-50%) skewY(${(open ? 0 : Math.atan(lean) * Math.min(1, far)).toFixed(4)}rad) scale(${k.toFixed(3)}) perspective(300px) rotateX(${p.rx.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg)`;
}
/* the tab opens when the mouse has stayed on a cover for a moment. A mouse that only passes by changes nothing */
let talk = -1,
  tabTimer = 0,
  lastOn = -1;
function rested(i) {
  if (flow.finger || flow.drag?.moved) i = -1;
  if (i === lastOn) return;
  lastOn = i;
  clearTimeout(tabTimer);
  if (talk >= 0 && talk !== i) {
    const was = PICS[talk];
    talk = -1;
    tell(was);
  }
  if (i >= 0)
    tabTimer = setTimeout(() => {
      talk = i;
      tell(PICS[i], true);
      place();
    }, 320);
}

/* which wheel: only for the test, to compare them */
let wheel = null,
  shape = 'records';
try {
  shape = WHEELS[localStorage.wheel] ? localStorage.wheel : shape;
} catch {}
{
  const m = /[?&]wheel=(\w+)/.exec(location.search)?.[1];
  if (WHEELS[m]) shape = m;
}
const choice = el(
  'div',
  '',
  '<button data-w="records">Records</button><button data-w="toward">Toward you</button><button data-w="away">Away from you</button>',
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
  if (!calm.matches) rowEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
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
