const HEAD = `#version 300 es
precision highp float; precision highp int;`;

/** Ordered dithering is what makes smooth shading read as pixel art. */
const COMMON = `
float bayer(vec2 f) {
  ivec2 p = ivec2(f) & 3;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[p.y * 4 + p.x]) + 0.5) / 16.0;
}
float h1(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }`;

export const FULL_VS = `${HEAD}
in vec2 p; void main() { gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

export const SPACE_FS = `${HEAD}
uniform vec2 res; uniform vec3 cam, moodA, moodB; uniform float roll, warp;
out vec4 o;
${COMMON}
void main() {
  vec2 q = (gl_FragCoord.xy / res * 2.0 - 1.0) * vec2(res.x / res.y, 1.0);
  float c = cos(roll), s = sin(roll); q = mat2(c, -s, s, c) * q;
  vec3 p = vec3(q * 1.15 + cam.xy * 0.012, cam.z * 0.011);
  float a = fbm(p + 3.0), b = fbm(p * 1.7 + vec3(9.0, a * 2.4, 4.0));
  float v = smoothstep(0.42, 0.82, a * 0.55 + b * 0.55), w = smoothstep(0.5, 0.8, b);
  float d = bayer(gl_FragCoord.xy) - 0.5;
  v = floor(v * 6.0 + d) / 6.0; w = floor(w * 5.0 + d) / 5.0;
  vec3 night = vec3(0.051, 0.039, 0.086);
  vec3 col = night + max(v, 0.0) * moodA * 0.62 + max(w, 0.0) * max(v, 0.0) * moodB * 0.6;
  col += warp * moodB * 0.25 * floor(max(0.0, 1.0 - length(q) * 0.8) * 5.0 + d) / 5.0;
  o = vec4(col, 1.0);
}`;

export const STAR_VS = `${HEAD}
in vec2 p; in vec4 a;
uniform vec2 res; uniform vec3 cam; uniform float f, roll, streak;
out vec3 vc; out float va;
const vec3 BOX = vec3(170.0, 110.0, 190.0);
vec2 proj(vec3 v) { vec2 q = v.xy / max(0.6, -v.z) * f; float c = cos(roll), s = sin(roll); return mat2(c, s, -s, c) * q / vec2(res.x / res.y, 1.0); }
void main() {
  vec3 v = mod(a.xyz * BOX - cam, BOX);
  v = vec3(v.xy - BOX.xy * 0.5, v.z - BOX.z);
  vec2 n = proj(v), t = proj(v - vec3(0.0, 0.0, streak));
  vec2 px = 2.0 / res, d = (t - n) / px; float l = length(d); d = l > 0.01 ? d / l : vec2(1.0, 0.0);
  float near = 1.0 - (-v.z) / BOX.z, w = near > 0.86 ? 2.0 : 1.0;
  // Snap resting stars to whole pixels so they twinkle rather than shimmer
  vec2 base = l < 1.5 ? (floor(n / px) + 0.5) * px : n;
  gl_Position = vec4(base + (d * p.x * max(l, w) + vec2(-d.y, d.x) * (p.y - 0.5) * w) * px, 0.0, 1.0);
  vc = a.w < 0.6 ? vec3(0.965, 0.918, 0.816) : a.w < 0.85 ? vec3(0.725, 0.863, 1.0) : vec3(1.0, 0.77, 0.24);
  va = smoothstep(0.0, 0.25, near) * (0.35 + 0.65 * near) * smoothstep(0.0, 0.04, 1.0 - near);
}`;
export const STAR_FS = `${HEAD}
in vec3 vc; in float va; out vec4 o;
void main() { o = vec4(vc * va, va); }`;

export const WORLD_VS = `${HEAD}
in vec2 p; uniform vec4 rect; void main() { gl_Position = vec4(mix(rect.xy, rect.zw, p), 0.0, 1.0); }`;

/**
 * One planet per draw: an analytic sphere, an optional ring, a dithered halo.
 * Surfaces return a palette ramp and a tone, never a colour, so every world is
 * drawn with the same inks as the game.
 */
export const WORLD_FS = `${HEAD}
uniform vec2 res; uniform float f, roll, t, r, seed, open, fog; uniform vec3 c, look; uniform int kind, ring; uniform ivec3 sauce;
uniform vec3 pal[50];
out vec4 o;
${COMMON}
const int BLUE = 0, MAROON = 1, CREAM = 2, FIRE = 3, TEAL = 4, PURPLE = 5, GREEN = 6, STEEL = 7, GOLD = 8, PASTA = 9;
int R; float T; float glow;

void words(vec2 ll, float rows, int ink, int paper, float base) {
  float sd = floor(seed * 10.0) + 3.0, y = ll.y * rows, row = floor(y), fy = fract(y), k = cos(ll.y);
  float x = (ll.x + seed) * 5.5 * k, cell = floor(x * 2.6), indent = h1(vec3(row + 31.0, sd, 2.0));
  float word = step(0.24, h1(vec3(cell + 57.0, row + 31.0, sd))), para = step(0.2, h1(vec3(row + 31.0, sd, 9.0))), edge = 1.0 - step(3.0, abs(ll.x) + indent * 0.6);
  R = paper; T = base;
  if (fy > 0.42 && fy < 0.8 && word * para * edge > 0.5 && fract(x * 2.6) > 0.12) { R = ink; T = 0.86; }
}

void surface(vec3 n, vec3 s) {
  vec2 ll = vec2(atan(s.z, s.x), asin(clamp(s.y, -1.0, 1.0)));
  glow = 0.0;
  if (kind == 0) { // Hotfix: cabinet stripes and craters
    float y = ll.y + sin(ll.x * 2.0) * 0.18, b = fract(y * 1.1 + 0.62);
    R = BLUE; T = 0.5;
    if (b < 0.3) { R = BLUE; T = 0.5; } else if (b < 0.58) { R = MAROON; T = 0.55; } else if (b < 0.8) { R = FIRE; T = 0.62; } else { R = GOLD; T = 0.72; }
    if (fract(b * 1.0) < 0.05 || abs(b - 0.3) < 0.022 || abs(b - 0.58) < 0.022 || abs(b - 0.8) < 0.022) { R = STEEL; T = 0.02; }
    T += (noise(s * 9.0) - 0.5) * 0.35;
  } else if (kind == 1) { // ReguTrade: an ocean with a ledger under it
    float h = fbm(s * 2.6 + vec3(fbm(s * 3.0 + t * 0.05) * 1.6, t * 0.03, seed));
    R = TEAL; T = 0.2 + h * 0.75;
    if (abs(sin(h * 26.0 + t * 0.4)) < 0.13) T += 0.28;
    vec2 g = vec2(ll.x * 3.2, ll.y * 4.0), i = floor(g), q = fract(g) - 0.5; float on = step(0.72, h1(vec3(i, 4.0)));
    if (on > 0.5 && max(abs(q.x), abs(q.y)) < 0.17) { R = CREAM; T = 0.95; glow = 0.7 * step(0.5, fract(t * 0.5 + h1(vec3(i, 7.0)))); }
    else if (abs(q.y) < 0.035 && h1(vec3(i.y, 1.0, 1.0)) > 0.4) { R = TEAL; T = 0.95; }
  } else if (kind == 2) { // Financial Intelligence: it watches the data. And you.
    float a = acos(clamp(dot(n, look), -1.0, 1.0));
    vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), look)), v = cross(look, u); float th = atan(dot(n, v), dot(n, u));
    float vein = abs(fbm(s * 4.0) - 0.5);
    R = CREAM; T = 0.72;
    if (vein < 0.022 + (a - 0.9) * 0.02) { R = MAROON; T = 0.7; }
    if (a < 0.74) { R = STEEL; T = 0.03; }
    if (a < 0.68) { R = PURPLE; T = 0.45 + 0.35 * noise(vec3(th * 7.0, a * 5.0, 1.0)) + 0.2 * step(0.55, a); if (a < 0.5) { R = FIRE; T = 0.6 + 0.4 * noise(vec3(th * 9.0, a * 3.0, 5.0)); } }
    if (a < 0.3) { R = STEEL; T = 0.0; }
    if (distance(n, normalize(look + vec3(-0.28, 0.34, 0.0))) < 0.13) { R = CREAM; T = 1.0; glow = 1.0; }
    if (abs(n.y) > open) { R = PURPLE; T = 0.42 + noise(s * 7.0) * 0.2; if (abs(n.y) < open + 0.06) T = 0.1; }
  } else if (kind == 3) { // Portfolio agent: paperwork, stamped
    words(ll, 6.2, STEEL, CREAM, 0.7 + noise(s * 6.0) * 0.14); if (R == STEEL) T = 0.3;
    vec2 g = vec2(ll.x * 1.4 + 0.3, ll.y * 2.0 + 0.4), i = floor(g), q = fract(g) - 0.5; float on = step(0.6, h1(vec3(i, 3.0)));
    float d = length(q * vec2(1.0, 0.75));
    if (on > 0.5 && ((d < 0.3 && d > 0.22) || max(abs(q.x) * 0.6, abs(q.y)) < 0.05 && d < 0.2)) { R = MAROON; T = 0.62; }
    if (abs(fract(ll.x * 1.2) - 0.5) < 0.012) T -= 0.2;
  } else if (kind == 4) { // Bolognese: tomato sauce, noodles, a checked tablecloth at the poles
    float h = fbm(s * 3.0 + seed); R = sauce.x; T = 0.2 + h * 0.75; if (h > 0.6) { R = sauce.y; T = 0.6; }
    float sw = fbm(s * 1.7 + 4.0), ln = abs(sin((sw * 9.0 + s.y * 2.0 + s.x) * 5.0));
    if (sw > 0.42 && ln < 0.62) { R = sauce.z; T = 0.95 - ln * 0.8; }
    if (abs(ll.y) > 1.02) { float k = mod(floor(ll.x * 2.546) + floor(abs(ll.y) * 8.0), 2.0); R = k > 0.5 ? CREAM : sauce.y; T = 0.72; }
  } else if (kind == 5) { // Writing: a world made of sentences
    float h = fbm(s * 2.2 + seed); words(ll, 7.0, CREAM, h > 0.55 ? (seed > 2.0 ? TEAL : seed > 1.0 ? PURPLE : MAROON) : BLUE, 0.3 + h * 0.5);
  } else if (kind == 6) { // The origin star
    float g = fbm(s * 5.0 + vec3(0.0, t * 0.12, t * 0.07)); R = FIRE; T = 0.45 + g * 0.6; if (g > 0.52) { R = GOLD; T = 0.55 + g * 0.6; } glow = 1.0;
  } else if (kind == 7) { // A moment: a small moon with a flag on it somewhere
    R = STEEL; T = 0.5 + (fbm(s * 4.0 + seed) - 0.5) * 0.7;
    vec3 g = s * 2.4 + seed, i = floor(g); float m = 9.0; vec3 mc = vec3(0.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 q = i + vec3(x, y, z); vec3 cc = q + vec3(h1(q), h1(q + 5.0), h1(q + 9.0)); float dd = distance(cc, g); if (dd < m) { m = dd; mc = cc; } }
    if (m < 0.3) T -= 0.3; else if (m < 0.37) T += 0.28;
  } else { // Anything new: a lit city grid, coloured by its seed
    R = PURPLE; float h = fbm(s * 3.0 + seed); T = 0.25 + h * 0.5;
    vec2 q = abs(fract(vec2(ll.x * 4.0, ll.y * 5.0) + seed) - 0.5);
    if (min(q.x, q.y) < 0.05) { R = GOLD; T = 0.75; } else if (h > 0.55) R = BLUE;
  }
}

void main() {
  vec2 q = (gl_FragCoord.xy / res * 2.0 - 1.0) * vec2(res.x / res.y, 1.0);
  float cr = cos(roll), sr = sin(roll); q = mat2(cr, -sr, sr, cr) * q;
  vec3 rd = normalize(vec3(q / f, -1.0)), L = normalize(vec3(-0.55, 0.62, 0.62));
  float d = bayer(gl_FragCoord.xy), b = dot(rd, c), m2 = dot(c, c) - b * b, far = 1e6;
  o = vec4(0.0);
  float limb = sqrt(max(m2, 0.0)) / r;
  if (b > 0.0 && m2 < r * r) {
    far = b - sqrt(r * r - m2);
    vec3 n = (rd * far - c) / r;
    float tilt = 0.32, ct = cos(tilt), st = sin(tilt); vec3 e = vec3(ct * n.x + st * n.y, -st * n.x + ct * n.y, n.z);
    float sp = t * (kind == 2 ? 0.02 : 0.09) + seed * 2.0, cs = cos(sp), ss = sin(sp);
    vec3 s = vec3(cs * e.x + ss * e.z, e.y, -ss * e.x + cs * e.z);
    surface(n, s);
    float lit = smoothstep(-0.35, 0.95, dot(n, L)), v = mix(T * (0.18 + lit * 1.0) - 0.03, T, glow);
    int k = clamp(int(floor(clamp(v, 0.0, 0.999) * 5.0 + (d - 0.5) * 0.9)), 0, 4);
    vec3 col = pal[R * 5 + k];
    if (v < 0.09 + d * 0.1) col = mix(col, vec3(0.051, 0.039, 0.086), 0.72);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.6) * lit; if (rim > 0.32 + d * 0.3) col = pal[R * 5 + 4];
    o = vec4(col, 1.0);
  } else if (b > 0.0) {
    float hw = kind == 6 ? 0.85 : 0.17, h = 1.0 - (limb - 1.0) / hw;
    int g = kind == 1 ? TEAL : kind == 2 ? PURPLE : kind == 3 ? CREAM : kind == 4 ? sauce.x : kind == 6 ? FIRE : kind == 7 ? STEEL : BLUE;
    if (h > 0.0 && h * h * (kind == 6 ? 0.9 + 0.2 * noise(vec3(normalize(rd * b - c).xy * 5.0, t * 0.4)) : 0.75) > d) o = vec4(pal[g * 5 + (h > 0.6 ? 2 : 1)], 1.0) * 0.8;
  }
  if (ring > 0) {
    vec3 N = normalize(vec3(-0.28, 0.93, 0.32)); float td = dot(c, N) / dot(rd, N); vec3 h = rd * td - c; float rr = length(h) / r;
    if (td > 0.0 && td < far && rr > 1.32 && rr < 2.12) {
      vec3 X = normalize(cross(N, vec3(0.0, 0.0, 1.0))), Y = cross(N, X); float an = atan(dot(h, Y), dot(h, X)) + t * 0.05;
      int k = 2; int rm = BLUE; float a = 0.0;
      if (ring == 1) { float ln = sin(rr * 34.0 + sin(an * 9.0) * 1.8 + sin(an * 4.0)); if (ln > -0.15) { a = 1.0; rm = PASTA; k = ln > 0.65 ? 4 : ln > 0.2 ? 3 : 2; } }
      else if (ring == 2) { vec2 g = vec2(an * 7.0, rr * 7.0), i = floor(g), u = fract(g); if (h1(vec3(i, 2.0)) > 0.42 && u.x > 0.16 && u.x < 0.84 && u.y > 0.12 && u.y < 0.88) { a = 1.0; rm = CREAM; k = fract(u.y * 4.0) < 0.35 && u.x > 0.26 && u.x < 0.72 ? 1 : 3; } }
      else { float z = (rr - 1.32) / 0.8; a = step(0.05, abs(fract(z * 4.0) - 0.5) - 0.02); rm = z < 0.25 ? BLUE : z < 0.5 ? MAROON : z < 0.75 ? FIRE : GOLD; k = 2 + int(step(0.5, noise(vec3(an * 20.0, rr * 9.0, 1.0)))); }
      // The planet's shadow falls across its ring
      vec3 toL = h - L * dot(h, L); if (dot(h, L) < 0.0 && length(toL) < r) k = 0;
      if (a > 0.5) o = vec4(pal[rm * 5 + k], 1.0);
    }
  }
  o.rgb = mix(o.rgb, vec3(0.051, 0.039, 0.086) * o.a, fog);
}`;

export const SPRITE_VS = `${HEAD}
in vec2 p; uniform vec2 res, at, size; uniform float rot; out vec2 uv;
void main() { uv = vec2(p.x, 1.0 - p.y); vec2 q = (p - 0.5) * size; float c = cos(rot), s = sin(rot); q = mat2(c, s, -s, c) * q; gl_Position = vec4(at + q * 2.0 / res, 0.0, 1.0); }`;
export const SPRITE_FS = `${HEAD}
in vec2 uv; uniform sampler2D tex; uniform float dim; out vec4 o;
void main() { vec4 c = texture(tex, uv); if (c.a < 0.5) discard; o = vec4(mix(vec3(0.051, 0.039, 0.086), c.rgb, dim), 1.0); }`;

/** The tape: tears, colour split and scanlines, only while time is moving fast. */
export const TAPE_FS = `${HEAD}
uniform sampler2D tex; uniform vec2 res; uniform float tape, t; out vec4 o;
float h(float n) { return fract(sin(n * 91.7) * 43758.5); }
void main() {
  vec2 q = gl_FragCoord.xy; float row = floor(q.y / 3.0);
  float tear = step(1.0 - tape * 0.22, h(row + floor(t * 24.0) * 7.0)) * (h(row * 3.0 + floor(t * 24.0)) - 0.5) * 26.0 * tape;
  float band = smoothstep(0.08, 0.0, abs(fract(q.y / res.y + t * 0.55) - 0.5)) * tape;
  q.x += floor(tear + band * 9.0 * (h(q.y + t) - 0.5));
  float s = floor(1.0 + tape * 3.0) * step(0.03, tape);
  ivec2 m = ivec2(res) - 1, p = clamp(ivec2(q), ivec2(0), m);
  vec3 c = vec3(texelFetch(tex, clamp(p + ivec2(s, 0), ivec2(0), m), 0).r, texelFetch(tex, p, 0).g, texelFetch(tex, clamp(p - ivec2(s, 0), ivec2(0), m), 0).b);
  c += band * 0.1 * step(0.5, h(q.x * 0.37 + q.y * 1.7 + t));
  o = vec4(c, 1.0);
}`;
