'use strict';
/* the wheel of articles. home.js turns it (one number, flow.at), here is where every cover stands on it, the round band itself, the mark on the front cover and the retyping of the caption.
   All lengths are in widths of the front cover. d = how many places a cover is from the front, x = to the side, z = toward the reader, a = turn in degrees, o = how solid, dim = how bright, eye = distance of the reader, step = how far a finger goes for one article, size = the front cover against the one of the main site */
const RAD = Math.PI / 180,
  near01 = v => Math.max(0, Math.min(1, v)),
  WHEELS = {
    /* covers stand with their edge to the reader, like records on a shelf. The front one turns its face, as a door opens. Always five on each side, from the front one to the edge of the screen */
    records(half) {
      /* the same step between all of them, and the fifth one ends at the edge of the screen */
      const gap = Math.max(0.2, Math.min(0.5, (half - 0.5) / 5));
      return {
        size: 1,
        eye: 2.6,
        step: 0.72,
        most: 6,
        at(d) {
          const far = Math.abs(d),
            m = Math.min(1, far),
            a = 82 * (1 - (1 - m) ** 2.3),
            edge = 0.5 + far * gap,
            sin = Math.sin(a * RAD);
          return {
            x: Math.sign(d) * (edge - Math.cos(a * RAD) / 2),
            z: -(Math.sqrt(sin * sin + 0.04) - 0.2) / 2,
            a: -Math.sign(d) * a,
            o: near01(6 - far),
            dim: 1 - 0.26 * m,
          };
        },
      };
    },
    /* a ring around the reader: the sides come closer and grow */
    toward(half, tall) {
      const size = tall ? Math.min(0.8, half / 1.12) : 0.7,
        R = 1.085 / ((tall ? 38 : 33) * RAD),
        eye = R * 1.1;
      /* where the look of a reader, standing a tenth behind the middle, meets the ring */
      const near = X =>
        (X * X + eye * eye) /
        (eye * (eye - R) + Math.sqrt((eye * (eye - R)) ** 2 - (X * X + eye * eye) * ((eye - R) ** 2 - R * R)));
      return bent({ size, eye, gap: 1.085, h: (half / size) * 1.3, edge: half / size, near });
    },
    /* a ring seen from outside. Its upper and lower edge are even curves that close at the edges of the screen, so each farther cover is turned more and gets smaller */
    away(half, tall) {
      const size = tall ? Math.min(0.9, half / 1.02) : 0.86,
        h = (half / size) * (tall ? 1.16 : 0.985),
        end = 0.18;
      return bent({
        size,
        eye: 3,
        gap: tall ? 1.1 : 1.2,
        h,
        edge: Math.min(h, half / size),
        near: X => end + (1 - end) * Math.max(0, 1 - (X / h) ** 2) ** 0.68,
      });
    },
  };
/* a bent band, made from how it looks: near(X) = how large it is X to the side of the middle of the screen (1 = the front one, less = farther away). One table, for the page and for the graphics chip, says which point u of the band is seen at X. The steps are close together at the end h, where the band turns away fastest */
const BENDS = 512;
function bent(w) {
  const { eye, h, gap, near } = w,
    table = new Float32Array(2 * BENDS + 2);
  let u = 0,
    x0 = 0,
    z0 = eye;
  for (let i = 0; i <= BENDS; i++) {
    const X = h * Math.sin((i / BENDS) * (Math.PI / 2)),
      s = near(X),
      x = X / s,
      z = eye / s;
    u += Math.hypot(x - x0, z - z0);
    table[2 * i] = u;
    table[2 * i + 1] = s;
    x0 = x;
    z0 = z;
  }
  /* what stands at the point u: X, s and how far it is turned */
  const look = u => {
    const far = Math.abs(u);
    let a = 0,
      b = BENDS;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      table[2 * m] > far ? (b = m) : (a = m);
    }
    const k = (far - table[2 * a]) / (table[2 * b] - table[2 * a]),
      X = i => h * Math.sin((i / BENDS) * (Math.PI / 2)),
      s = table[2 * a + 1] + (table[2 * b + 1] - table[2 * a + 1]) * k;
    return {
      X: Math.sign(u) * (X(a) + (X(b) - X(a)) * k),
      s,
      a:
        Math.sign(u) *
        Math.atan2(eye / table[2 * b + 1] - eye / table[2 * a + 1], X(b) / table[2 * b + 1] - X(a) / table[2 * a + 1]),
    };
  };
  return {
    ...w,
    arc: true,
    step: gap,
    most: 5,
    table,
    look,
    at(d) {
      const { X, s, a } = look(d * gap);
      return { x: X / s, z: eye - eye / s, a: a / RAD, o: +(Math.abs(d * gap) < u), dim: 1 };
    },
  };
}

/* the band of covers as an even arc. Two small programs on the graphics chip. The first asks for every point of the screen which point of the band is seen there, so the covers bend exactly and evenly. The second makes the picture soft like a lens: the farther a point is from the front cover in depth, the softer, a little at rest and more while the wheel turns. It reads smaller copies of the picture, so a strong blur costs no more than a weak one */
const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`,
  /* the table of bent(): x = the point of the band, y = how large */
  BEND = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DArray;
uniform sampler2D bend; uniform vec2 size; uniform float W, h;
out vec4 color;
vec2 seen(float X) {
  float k = asin(min(1., abs(X) / h)) / 1.5707963 * ${BENDS}.; int i = min(int(k), ${BENDS - 1});
  return mix(texelFetch(bend, ivec2(i, 0), 0).xy, texelFetch(bend, ivec2(i + 1, 0), 0).xy, k - float(i));
}`,
  FRAG = `${BEND}
uniform sampler2DArray covers; uniform float at, count, gap, dusk, off[16];
void main() {
  vec2 s = (gl_FragCoord.xy - size / 2.) / W, b = seen(s.x);
  float u = sign(s.x) * b.x / gap + at, n = floor(u + .5), v = .5 - s.y / b.y / 1.25;
  /* how much of a point is covered: the edges are smooth without any other help */
  vec2 q = vec2((u - n) * gap + .5, v), w = max(vec2(fwidth(u) * gap, fwidth(v)), vec2(1e-5)), e = (.5 - abs(q - .5)) / w;
  float i = mod(n, count);
  color = vec4(textureLod(covers, vec3(q, i), max(0., .5 * log2(w.x * 800. * w.y * 1000.))).rgb * mix(1., dusk, smoothstep(0., 1., abs(n - at))), 1.)
    * clamp(min(e.x, e.y) + .5, 0., 1.) * (1. - off[int(i + .5) % int(count + .5)]) * step(abs(s.x), h);
}`,
  BLUR = `${BEND}
uniform sampler2D drawn; uniform float edge, rush;
void main() {
  float X = (gl_FragCoord.x - size.x / 2.) / W, deep = clamp(abs(1. - seen(X).y) / abs(1. - seen(edge).y), 0., 1.),
    r = W * deep * sqrt(deep) * mix(.045, .17, rush), clear = 1. - smoothstep(.84, 1., abs(X) / edge);
  if (r < .7) { color = texelFetch(drawn, ivec2(gl_FragCoord.xy), 0) * clear; return; }
  vec4 sum = vec4(0.); float lod = log2(max(1., r * .5));
  for (int i = 0; i < 16; i++) { float k = r * sqrt((float(i) + .5) / 16.), f = float(i) * 2.39996; sum += textureLod(drawn, (gl_FragCoord.xy + k * vec2(cos(f), sin(f))) / size, lod); }
  color = sum / 16. * clear;
}`;
const band = { el: null, draw: null, dpr: 1 };
band.make = images => {
  if (!band.el) {
    band.el = el('canvas', 'band');
    /* a phone may take the chip away while the page lies in the background. Until it comes back, the covers of the page stand on the same arc, only flat */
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
  const program = (code, names) => {
    const pr = gl.createProgram();
    for (const [t, x] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, code],
    ]) {
      const s = gl.createShader(t);
      gl.shaderSource(s, x);
      gl.compileShader(s);
      gl.attachShader(pr, s);
    }
    gl.bindAttribLocation(pr, 0, 'p');
    gl.linkProgram(pr);
    return gl.getProgramParameter(pr, gl.LINK_STATUS)
      ? { pr, at: Object.fromEntries(names.map(n => [n, gl.getUniformLocation(pr, n)])) }
      : null;
  };
  const one = program(FRAG, ['size', 'W', 'h', 'bend', 'at', 'count', 'gap', 'dusk', 'off', 'covers']),
    two = program(BLUR, ['size', 'W', 'h', 'bend', 'edge', 'rush', 'drawn']);
  if (!one || !two) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  /* each picture has a place of its own on the chip. Place 0 stays free: the engine of Safari on Linux uses it itself and gives back an empty picture */
  gl.useProgram(one.pr);
  gl.uniform1i(one.at.covers, 1);
  gl.uniform1i(one.at.bend, 3);
  gl.useProgram(two.pr);
  gl.uniform1i(two.at.drawn, 2);
  gl.uniform1i(two.at.bend, 3);
  gl.activeTexture(gl.TEXTURE1);
  /* the covers, cut to the same part as on the page */
  const pen = Object.assign(document.createElement('canvas'), { width: 800, height: 1000 }).getContext('2d');
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 800, 1000, images.length);
  images.forEach((im, i) => {
    const w = im.naturalWidth,
      h = im.naturalHeight,
      cw = Math.min(w, h * 0.8),
      ch = cw / 0.8,
      part = parseFloat(im.parentNode.style.getPropertyValue('--at')) / 100;
    if (!w) return;
    pen.drawImage(im, (w - cw) * part, (h - ch) / 2, cw, ch, 0, 0, 800, 1000);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 800, 1000, 1, gl.RGBA, gl.UNSIGNED_BYTE, pen.canvas);
  });
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  gl.activeTexture(gl.TEXTURE2);
  const paper = gl.createFramebuffer();
  let drawn = null,
    was = '',
    table = null;
  /* the first picture is as large as the canvas */
  const sheet = () => {
    const now = c.width + ' ' + c.height;
    if (now === was) return;
    was = now;
    gl.deleteTexture(drawn);
    gl.bindTexture(gl.TEXTURE_2D, (drawn = gl.createTexture()));
    gl.texStorage2D(gl.TEXTURE_2D, 7, gl.RGBA8, c.width, c.height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, paper);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, drawn, 0);
  };
  band.draw = (w, W, place, off, rush) => {
    sheet();
    if (table !== w.table) {
      table = w.table;
      gl.activeTexture(gl.TEXTURE3);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, BENDS + 1, 1, 0, gl.RG, gl.FLOAT, table);
      gl.activeTexture(gl.TEXTURE2);
    }
    const use = o => {
      gl.useProgram(o.pr);
      gl.uniform2f(o.at.size, c.width, c.height);
      gl.uniform1f(o.at.W, W * band.dpr);
      gl.uniform1f(o.at.h, w.h);
    };
    gl.viewport(0, 0, c.width, c.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, paper);
    use(one);
    gl.uniform1f(one.at.at, place);
    gl.uniform1f(one.at.count, images.length);
    gl.uniform1f(one.at.gap, w.gap);
    gl.uniform1f(one.at.dusk, 0.74);
    gl.uniform1fv(one.at.off, off);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    use(two);
    gl.uniform1f(two.at.edge, w.edge);
    gl.uniform1f(two.at.rush, rush);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
};
/* the front cover at rest is the real picture of the page with all its answers. So that it doesn't change when it takes the place of the drawn one, it is cut along the same arc. b = how much of the bend is left: under the mouse the cover rises and gets flat */
const bowed = (w, b) => {
  const s = u => w.look(u).s,
    x = u => w.look(u).X,
    X = x(0.5) * 2,
    Y = Math.max(s(0), s(0.5)),
    up = [],
    low = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12 - 0.5,
      l = ((x(u) / X + 0.5) * 100).toFixed(2) + '%',
      t = 50 * (1 - s(u) / Y) * b;
    up.push(`${l} ${t.toFixed(2)}%`);
    low.unshift(`${l} ${(100 - t).toFixed(2)}%`);
  }
  return [`scale(${(1 + (X - 1) * b).toFixed(4)},${(1 + (Y - 1) * b).toFixed(4)})`, `polygon(${up.concat(low)})`];
};

/* a text is typed anew: a wave goes from left to right, the old letters leave in front of it, each new one runs through a few others and stops. The real text is in its place at once, only unseen, so nothing moves and nothing jumps at the end. list = [box, what changes its text], middle = what has to be placed after that */
const WAVE = 300,
  RUN = 130,
  typing = new Map();
const glyphs = box => {
  const L = [],
    walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT),
    r = document.createRange();
  for (let n; (n = walk.nextNode());)
    for (let i = 0; i < n.data.length; i++) {
      if (/\s/.test(n.data[i])) continue;
      r.setStart(n, i);
      r.setEnd(n, i + 1);
      const b = r.getBoundingClientRect();
      if (b.width) L.push([n.data[i], b.left + b.width / 2, b.top]);
    }
  return L;
};
function retypeAll(list, middle) {
  const quick = calm.matches || document.hidden || move || !list[0][0].offsetWidth,
    old = list.map(([box]) => {
      const busy = typing.get(box);
      busy?.();
      /* the text that was still being typed goes at once */
      return quick || busy ? [] : glyphs(box);
    });
  for (const [, change] of list) change();
  middle?.();
  if (quick) return;
  const now = list.map(([box]) => glyphs(box)),
    X = [...old.flat(), ...now.flat()].map(l => l[1]),
    x0 = Math.min(...X),
    wide = Math.max(1, Math.max(...X) - x0);
  list.forEach(([box], n) => {
    const home = box.getBoundingClientRect(),
      k = box.offsetWidth / home.width || 1,
      layer = el('span', 'type');
    layer.setAttribute('aria-hidden', 'true');
    box.append(layer);
    /* how far a letter stands from the top of its line */
    const probe = layer.appendChild(el('i', '', 'x')),
      r = document.createRange();
    r.selectNodeContents(probe);
    const drop = r.getBoundingClientRect().top - probe.getBoundingClientRect().top;
    probe.remove();
    const put = ([c, x, y], fresh) => {
        const i = el('i');
        i.textContent = c;
        i.style.cssText = `left:${(x - home.left) * k}px;top:${(y - home.top - drop) * k}px;opacity:${fresh ? 0 : 1}`;
        layer.append(i);
        const run = /\d/.test(c) ? '0123456789' : /[A-ZА-Я]/.test(c) ? 'ABCDEHKNORSTX' : 'aceghnorsuvxz';
        return { i, c, t: ((x - x0) / wide) * WAVE, fresh, run };
      },
      P = [...old[n].map(l => put(l, false)), ...now[n].map(l => put(l, true))],
      t0 = performance.now();
    let id = 0;
    const end = () => {
        cancelAnimationFrame(id);
        typing.delete(box);
        layer.remove();
        box.classList.remove('typing');
      },
      step = t => {
        for (const p of P) {
          const f = t - t0 - p.t,
            g = (f - 70) / RUN;
          if (!p.fresh) p.i.style.opacity = near01(1 - (f + 30) / 70);
          else if (p.done || g <= 0) continue;
          else if (g >= 1) {
            p.done = true;
            p.i.textContent = p.c;
            p.i.style.opacity = 1;
          } else {
            const no = Math.floor(g * 3);
            if (no !== p.no) p.i.textContent = p.run[Math.floor(Math.random() * p.run.length)];
            p.no = no;
            p.i.style.opacity = 0.25 + 0.55 * g;
          }
        }
        t - t0 > WAVE + RUN + 90 ? end() : (id = requestAnimationFrame(step));
      };
    box.classList.add('typing');
    typing.set(box, end);
    id = requestAnimationFrame(step);
  });
}

/* the mark of the front article: New, Reading, Read. A label at the upper right edge of the cover, like a tab in a book. It moves and tilts with its cover, and gets small as the cover leaves the front. Reading shows how far the reader is, and under the mouse the label gets wider and says what a press does */
const tag = { el: null, was: null, said: null };
const RING = 2 * Math.PI * 6;
const markOf = d => {
  if (d.mark === undefined) {
    const i = stopped ? chapters.findIndex(c => c.id === stopped.id) : -1;
    return i < 0
      ? { k: 'new', word: 'New', more: 'New' }
      : { k: 'reading', word: 'Reading', more: 'Continue, chapter ' + (i + 1), part: (i + 0.5) / chapters.length };
  }
  return (
    { new: { k: 'new', word: 'New', more: 'New' }, read: { k: 'read', word: 'Read', more: 'Read again' } }[d.mark] ||
    null
  );
};
function tellMark(d, over) {
  if (!tag.el) {
    tag.el = el(
      'div',
      '',
      `<div><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="6" stroke-dasharray="0 99"/><path d="M3.2 8.4l3.3 3.3 6.3-6.9"/></svg><b></b></div>`,
    );
    tag.el.id = 'mark';
    rowEl.append(tag.el);
    tag.pen = document.createElement('canvas').getContext('2d');
  }
  const m = d && !flow.slow ? markOf(d) : null,
    box = tag.el.firstChild,
    word = box.lastChild,
    says = m && (over ? m.more : m.word),
    key = m ? m.k + says + (m.part || '') : '';
  if (key === tag.was) return;
  tag.was = key;
  if (!m) return box.classList.remove('on');
  const shut = !box.classList.contains('on'),
    s = getComputedStyle(word);
  tag.pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  tag.pen.letterSpacing = s.letterSpacing;
  const w =
    Math.ceil(tag.pen.measureText(says).width) +
    2 * parseFloat(getComputedStyle(box).paddingLeft) +
    (m.k === 'new' ? 1 : 24) +
    'px';
  if (shut) box.style.transition = 'none';
  box.style.width = w;
  box.className = m.k + (shut ? '' : ' on');
  box.querySelectorAll('circle')[1].setAttribute('stroke-dasharray', `${(m.part || 0) * RING} 99`);
  if (shut) {
    word.textContent = says;
    void box.offsetWidth;
    box.style.transition = '';
    box.classList.add('on');
  } else retypeAll([[word, () => (word.textContent = says)]]);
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
  decoded(
    PICS.map(p => p.a.firstChild),
    4000,
  ).then(() => {
    band.make(PICS.map(p => p.a.firstChild));
    fit();
  });
function turnIn() {
  if (calm.matches || cur) return;
  flow.slow = true;
  flow.at = flow.to - 3;
  flow.vat = 0;
  const t = { duration: 1000, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards' };
  big.animate(
    [
      { translate: '0 -90px', opacity: 0 },
      { translate: 'none', opacity: 1 },
    ],
    t,
  );
  about.animate(
    [
      { translate: '0 90px', opacity: 0 },
      { translate: 'none', opacity: 1 },
    ],
    t,
  );
  stir();
}
