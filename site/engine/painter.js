/* the painter of the wheel, on the graphics chip: one canvas behind the links of the covers. home.js tells it where every cover stands, with the same matrix the link has, so the link under the mouse or a finger always lies exactly on what is drawn.
   When there is no chip, or the device takes it away for a while, works = false and the page shows the covers itself, only flat (covers.js) */
import { el, nap } from './core.js';
import { COVER, LABEL } from './shaders.js';
export { painter };

const painter = {
    canvas: el('canvas', 'band'),
    works: false,
    /* the picture of a cover has come. Answers when it is ready to be drawn */
    setCover: null,
    draw: null,
    /* low, high = where the middle of the front cover lies in the canvas: the drawn area goes from low up, its height is high */
    setSize: null,
    /* 1, or less on a device that can't keep up */
    detail: 1,
  },
  { canvas } = painter;
/* a weak device draws the covers with fewer dots, never fewer than one for a pixel of the page. Told of every frame of a motion of the wheel: more than 24 milliseconds is slow. Answers true at the end of a motion that was mostly slow: then the canvas wants a new size. Only between two motions, so no change is seen */
let frames = 0,
  slow = 0;
painter.feel = (ms, ends) => {
  frames++;
  slow += ms > 24;
  if (!ends) return false;
  const weak = frames > 15 && slow > frames / 2 && painter.detail > 0.4;
  frames = slow = 0;
  if (weak) painter.detail *= 0.7;
  return weak;
};
/* f runs when the chip is ready, again when it has come back after it was gone, and with false when it went or never was there */
painter.start = async changed => {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'default' });
  const gone = () => {
    painter.works = false;
    changed(false);
  };
  if (!gl) return gone();
  const fail = async e => {
    e.preventDefault();
    gone();
  };
  canvas.addEventListener('webglcontextlost', fail);
  canvas.addEventListener('webglcontextrestored', () => make().then(changed));
  const make = async () => (painter.works = await prepare(gl));
  changed(await make());
};
/* the chip reads its programs beside the page. Asking too early would stop the page until they are ready, on Windows up to half a second */
const program = (gl, [vertex, code], names) => {
  const pr = gl.createProgram();
  for (const [type, text] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, code],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(pr, s);
  }
  gl.bindAttribLocation(pr, 0, 'p');
  gl.linkProgram(pr);
  const beside = gl.getExtension('KHR_parallel_shader_compile');
  return async () => {
    while (beside && !gl.isContextLost() && !gl.getProgramParameter(pr, beside.COMPLETION_STATUS_KHR)) await nap(8);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    return { pr, at: Object.fromEntries(names.split(' ').map(n => [n, gl.getUniformLocation(pr, n)])) };
  };
};
async function prepare(gl) {
  const ALL = 'M size W bend clear r solid ',
    L = [
      program(gl, COVER, ALL + 'picture paper ink dots hot'),
      program(gl, LABEL, ALL + 'words others tone full wide now part shadow lift side big'),
    ],
    [cover, label] = [await L[0](), await L[1]()];
  if (!cover || !label) return false;
  /* place 0 on the chip stays free: the engine of Safari on Linux uses it itself and gives back an empty picture */
  gl.useProgram(cover.pr);
  gl.uniform1i(cover.at.picture, 1);
  gl.useProgram(label.pr);
  gl.uniform1i(label.at.words, 1);
  gl.uniform1i(label.at.others, 2);
  const strip = [];
  for (let i = 0; i <= 32; i++) strip.push(i / 32 - 0.5, -0.5, i / 32 - 0.5, 0.5);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const fine = gl.getExtension('EXT_texture_filter_anisotropic'),
    T = gl.TEXTURE_2D,
    /* a picture with smaller copies of itself, for covers far away and soft ones. Without the clamp the chip repeats the picture, and its other side shines through at the edge as a thin line */
    give = (old, picture) => {
      const t = old || gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(T, t);
      gl.texImage2D(T, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(T);
      gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(T, k, gl.CLAMP_TO_EDGE);
      if (fine) gl.texParameterf(T, fine.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    },
    use = (place, t) => {
      gl.activeTexture(gl.TEXTURE0 + place);
      gl.bindTexture(T, t);
    },
    /* by the number of the article, and the words of the labels by themselves */
    covers = [],
    words = new Map();
  let dots = 1,
    low = 0,
    high = 1;
  painter.setCover = (i, picture) => (covers[i] = give(covers[i], picture));
  painter.hasCover = i => !!covers[i];
  /* L = the words that are needed now: [name, picture]. The ones nobody needs any longer go */
  painter.setWords = L => {
    for (const [name, t] of words) {
      if (L.some(w => w[0] === name)) continue;
      gl.deleteTexture(t);
      words.delete(name);
    }
    for (const [name, picture] of L) if (!words.has(name)) words.set(name, give(null, picture()));
  };
  /* a canvas that gets a size is made anew, also when it is the same size. That took a moment in the middle of a click */
  painter.setSize = (w, h, perPixel, place) => {
    [low, high] = place;
    dots = perPixel;
    const [x, y] = [Math.round(w * dots), Math.round(h * dots)];
    if (canvas.width !== x) canvas.width = x;
    if (canvas.height !== y) canvas.height = y;
  };
  /* L = the covers from the farthest to the front one (home.js). colors = of the page and of the outline */
  painter.draw = (W, L, { paper, ink }) => {
    gl.viewport(0, low * dots, canvas.width, high * dots);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const g of [label, cover]) {
      gl.useProgram(g.pr);
      gl.uniform2f(g.at.size, canvas.width / dots, high);
      gl.uniform1f(g.at.W, W);
    }
    gl.uniform1f(cover.at.dots, dots);
    gl.uniform3f(cover.at.paper, paper, paper, paper);
    gl.uniform3f(cover.at.ink, ink, ink, ink);
    const put = (g, q) => {
      gl.useProgram(g.pr);
      gl.uniformMatrix4fv(g.at.M, false, q.M.toFloat32Array());
      gl.uniform1f(g.at.bend, q.bend);
      gl.uniform1f(g.at.clear, q.clear);
      gl.uniform1f(g.at.solid, q.solid);
      gl.uniform1f(g.at.r, q.soft * dots);
    };
    for (const q of L) {
      if (!covers[q.i]) continue;
      put(cover, q);
      use(1, covers[q.i]);
      gl.uniform1f(cover.at.hot, q.hot);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 66);
      const m = q.label;
      if (!m || !words.has(m.says)) continue;
      put(label, q);
      use(1, words.get(m.says));
      use(2, words.get(m.more || m.says));
      for (const k of ['clear', 'wide', 'now', 'part', 'shadow', 'lift', 'side', 'big'])
        gl.uniform1f(label.at[k], m[k]);
      gl.uniform2f(label.at.tone, ...m.tone);
      gl.uniform2f(label.at.full, ...m.full);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 66);
    }
  };
  return !gl.isContextLost();
}
