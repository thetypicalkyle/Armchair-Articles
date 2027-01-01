/* what runs on the graphics chip: how a cover and its label are drawn (painter.js). A cover is a strip of 32 parts that can bend. It and its label are moved by the same matrix as the link of the cover on the page.
   Everything that is soft is soft as a whole, with its edges, its outline and its label */
export { COVER, LABEL };

const HEAD = `#version 300 es
precision highp float;
`,
  /* r = how soft, in dots of the screen. A soft point is the middle of sixteen points around it, of eight when it is only a little soft. They are read from smaller copies of the picture, so a strong blur costs no more than a weak one */
  SOFTLY = `
uniform float r, solid; out vec4 color;
void main() {
  vec2 dx = dFdx(at), dy = dFdy(at);
  if (r < .6) { color = look(at, dx, dy) * solid; return; }
  int n = r < 4. ? 8 : 16;
  float k = max(1., r * (n == 8 ? .7 : .5)), part = 1. / float(n);
  vec4 sum = vec4(0.);
  for (int i = 0; i < n; i++) {
    float q = r * sqrt((float(i) + .5) * part), f = float(i) * 2.39996;
    sum += look(at + q * (cos(f) * dx + sin(f) * dy), dx * k, dy * k);
  }
  color = sum * part * solid;
}`,
  /* how many dots of the screen a point lies outside a box */
  OUTSIDE = `
float outside(vec2 at, vec2 half_, vec2 dx, vec2 dy) {
  vec2 d = (abs(at) - half_) / max(vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))), vec2(1e-6));
  return max(d.x, d.y);
}
float shade(float x, float h, float s) { return smoothstep(-s, s, x + h) - smoothstep(-s, s, x - h); }`,
  BEND = `vec2 bent(float x) { float k = bend * x; return abs(bend) < 1e-4 ? vec2(x, 0.) : vec2(sin(k), 1. - cos(k)) / bend; }`;
/* W = the width of a cover. Its middle is 0, 0. There is room around it for the outline and the shadow.
   clear = 1 for the front cover, less for the ones farther back: they are a little darker. hot = the answer to the mouse or a finger */
const COVER = [
  `${HEAD}in vec2 p; uniform mat4 M; uniform vec2 size; uniform float W, bend; out vec2 at;
${BEND}
void main() {
  at = vec2(p.x * 1.24, p.y * 1.49);
  vec2 b = bent(at.x);
  vec4 q = M * vec4(b.x * W, at.y * W, b.y * W, 1.);
  gl_Position = vec4(q.x * 2. / size.x, -q.y * 2. / size.y, 0., q.w);
}`,
  `${HEAD}in vec2 at; uniform sampler2D picture; uniform vec3 paper, ink; uniform float W, dots, clear, hot;${OUTSIDE}
float edge(float t, float d) { return clamp(t * dots - d + .5, 0., 1.); }
vec4 look(vec2 at, vec2 dx, vec2 dy) {
  float d = outside(at, vec2(.5, .625), dx, dy);
  vec2 c = at * W, one = vec2(1., .8);
  vec4 img = vec4(0.);
  if (d < 1.) img = vec4(textureGrad(picture, at * one + .5, dx * one * .7, dy * one * .7).rgb * clear, 1.);
  float pic = edge(0., d);
  /* most points lie inside a cover that nobody touches */
  if (hot == 0. || d < -1.) return img * pic;
  float gap = edge(2.5, d), line = edge(4.4, d);
  float under = .42 * shade(c.x, W * .5 - 10., 28.) * shade(c.y - 16., W * .625 - 10., 28.) * hot * (1. - line);
  return img * pic + (vec4(paper, 1.) * (gap - pic) + vec4(ink, 1.) * (line - gap) + vec4(0., 0., 0., under)) * hot;
}${SOFTLY}`,
];
/* a label: in the middle of the lower edge, half over it, 144 by 56 pixels with the room around its plate, big times larger. lift = how far before the cover it lies: only on the front one, which tilts. On all others it lies on the cover itself.
   wide = half of the plate. Under the mouse the words change: now = 0 to 1, the old ones go, then the new ones come, and the plate fills from the left up to the part that is read.
   tone = plate and letters, full = plate and letters where it is filled */
const LABEL = [
  `${HEAD}in vec2 p; uniform mat4 M; uniform vec2 size; uniform float W, bend, lift, side, big; out vec2 at;
${BEND}
void main() {
  at = p * vec2(144., 56.);
  vec2 b = bent(at.x * big / W);
  /* nearer, but not larger or lower: at rest it lies exactly on the edge, only a turn shows that it is in front */
  float near = (M * vec4(0., 0., lift * W, 1.)).w / (M * vec4(0., 0., 0., 1.)).w;
  vec4 q = M * vec4((b.x + side) * W * near, (W * .625 + at.y * big) * near, (b.y + lift) * W, 1.);
  gl_Position = vec4(q.x * 2. / size.x, -q.y * 2. / size.y, 0., q.w);
}`,
  `${HEAD}in vec2 at; uniform sampler2D words, others; uniform vec2 tone, full; uniform float wide, now, part, clear, shadow;${OUTSIDE}
float letters(sampler2D s, vec2 at, vec2 dx, vec2 dy) { vec2 k = 1. / vec2(144., 56.); return textureGrad(s, at * k + .5, dx * k * .7, dy * k * .7).a; }
vec4 look(vec2 at, vec2 dx, vec2 dy) {
  float plate = clamp(.5 - outside(at, vec2(wide, 16.), dx, dy), 0., 1.),
    a = now < .5 ? letters(words, at, dx, dy) * (1. - now * 2.) : letters(others, at, dx, dy) * (now * 2. - 1.),
    filled = clamp((wide * (2. * part * now - 1.) - at.x) / max(length(vec2(dx.x, dy.x)), 1e-6) + .5, 0., 1.) * step(.01, now);
  float c = mix(mix(tone.x, tone.y, a), mix(full.x, full.y, a), filled) * clear;
  return vec4(c, c, c, 1.) * plate + vec4(0., 0., 0., shadow * (1. - plate) * shade(at.x, wide, 7.) * shade(at.y - 2., 15., 7.));
}${SOFTLY}`,
];
