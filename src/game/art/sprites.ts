import { CREAM, INK, RAMPS, hex, type RGB } from "./palette";
import { img, Sculpt, type Img } from "./sculpt";

type Ramp = RGB[];
/** Digits 1-4 use ramp A, 5-8 ramp B, k outline, w white, e hot eye. Left half only; the right is mirrored. */
function half(rows: string[], a: Ramp, b: Ramp, eye: RGB = hex("#ff5a2a")): Img {
  const n = Math.max(...rows.map((r) => r.length)), o = img(n * 2, rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < n; x++) {
      const c = row[x] ?? ".";
      let col: RGB | null = null;
      if (c >= "1" && c <= "4") col = a[+c]; else if (c >= "5" && c <= "8") col = b[+c - 4];
      else if (c === "k") col = INK; else if (c === "w") col = [255, 255, 255]; else if (c === "e") col = eye;
      if (!col) continue;
      o.data.set([...col, 255], (y * o.w + x) * 4);
      o.data.set([...col, 255], (y * o.w + o.w - 1 - x) * 4);
    }
  });
  return o;
}

const R = RAMPS;

const MITE = [[
  "...k....", "....k..k", "..kkk.k3", ".k677kk3", "k6788k34", "k6788kew", "k5677kee", ".k566k23", "..kkk233", ".k.k2344", "k..k1233", "..k.k122", ".k...k12", "......kk"],
[ "....k...", "....k..k", "......k3", "...kkkk3", "..k67k34", ".k678kew", ".k678kee", ".k567k23", ".k56k233", "..kkk344", ".k.k1233", "k...k122", ".k...k12", "......kk"]];
const MOTH = [[
  "kk.......", "k7kk..k..", "k877kk.kk", "k8e877kk3", "k88777k34", ".k87776ew", ".k77766ee", "..k666k34", ".k6766k23", "k7766kk34", "k866k.k23", ".kkk..k12", ".......k1", "........k"],
[ ".........", "......k..", "..kkkk.kk", ".k7777kk3", "k8e877k34", "k877766ew", "k777666ee", ".k6666k34", "..k666k23", "..k76kk34", "..k76kk23", "...kk.k12", ".......k1", "........k"]];
const WASP = [[
  ".......k", "......k4", ".....k34", "kk...k3e", "k8kk.k3w", ".k77kk23", "..k677k3", "...k56k2", "....kkk6", ".....k78", ".....k22", ".....k78", "......k2", "......k7", ".......k", ".......k"],
[ ".......k", "......k4", ".....k34", ".....k3e", "...kkk3w", "..k77k23", ".k867kk3", "k886k.k2", "kkkk..k6", ".....k78", ".....k22", ".....k78", "......k2", "......k7", ".......k", ".......k"]];
const BEETLE = [[
  "...kk.......", "..k..k..kkkk", ".....kkk3344", "...kkk22eew3", "..k677kk2ee2", ".k67887kk222", "k6788877k566", "k6788777k567", "k5677776k567", "k5667766k566", ".k566666k556", ".k556665k555", "k.k55555k55k", "k..kk555k5k.", ".k...kkkkk..", "......k..k.."],
[ "....kk......", ".....k..kkkk", ".....kkk3344", "...kkk22eew3", "..k677kk2ee2", ".k67887kk222", "k6788877k566", "k6788777k567", "k5677776k567", "k5667766k566", ".k566666k556", "kk556665k555", "..k55555k55k", ".k.kk555k5k.", "k....kkkkk..", ".....k...k.."]];
const ROACH = [[
  "...k.....", "....k...k", ".....k.k3", "..kk..k34", ".k..kk3ew", "....k33ee", "..kkk6778", ".k..k6788", "...kk5677", "..k.k5667", ".k.kk5566", "...k.k556", "..k...k55", ".......k5", "........k"],
[ "..k......", "...kk...k", ".....k.k3", "......k34", "..kkkk3ew", ".k..k33ee", "....k6778", "..kkk6788", ".k..k5677", "...kk5667", "..k.k5566", ".k.k.k556", "..k...k55", ".......k5", "........k"]];
const HEISEN = [[
  ".....kkk", "...kk344", "..k33444", ".k334444", ".k23ww33", "k33we.33", "k23we.33", "k2233333", "k2k22k23", "k2wk2wk2", "k2222222", ".k2k22k2", "..k.kk.k"],
[ ".....kkk", "...kk344", "..k33444", ".k334444", ".k23ww33", "k33.ew33", "k23.ew33", "k2233333", "k2k22k23", "k2wk2wk2", "k2222222", "k22k2kk2", ".kk.k..k"]];
const LEAK = [["......kk", ".....k34", "....k344", "...k3444", "..k33444", ".k33kk44", "k233we33", "k233ww33", "k2233333", "k22k2222", "k122kkkk", ".k122222", "..kk1111", "....kkkk"]];
const CRATE = [["....kkkk", "..kk3444", "kk344333", "k4k33333", "k3kkkk33", "k3k56k22", "k3k77788", "k3k56k77", "k2kkkk22", "k2k22222", "k1kk2222", ".kkk1kk1", "....kkkk"]];

const SHIP = [
  ".........k", "........k8", "........k8", ".......k78", ".......k78", ".......k73", ".......k34", "k.....k734", "3k....k724", "3k...k7821", "2k..k77811", "2k.k677766", "2kk6677766", "2k66677723", "2566677234", "2556672234", "k255k11233", ".k2kkkk122", "..k.k33k11", "....kkk.kk"];

const KITCHEN = {
  // Same behaviours as the regulars, dressed for the dinner rush
  mite: [["......k.", "..k..k7k", "..k7k77k", "...k788k", ".kkk6777", "k3344433", "k34w4333", "k344eek3", "k334we33", "k2333333", "k2233333", ".k222222", "..kk2222", "....kkkk"], ["....k...", "...k7k.k", "..k77k7k", "...k788k", ".kkk6777", "k3344433", "k34w4333", "k344kkk3", "k334ee33", "k2333333", "k2233333", ".k222222", "..kk2222", "....kkkk"]],
  moth: [["kkk......", "k43kk....", "k4433kk..", "k34443kkk", ".k344433k", "k3344kew2", "k3444kee2", "k3344332k", ".k34433kk", "k33433kk.", "k3333k...", "kk2kk....", "..k......"], [".........", "..kkk....", ".k433kk..", ".k4443kkk", ".k344433k", ".k344kew2", ".k344kee2", ".k344332k", ".k33433kk", ".k3333k..", "..k33k...", "...kk....", "........."]],
  wasp: [["..k..k..", "..k7k7k.", "...k77k7", "...k7788", "....k677", "...kkkkk", "..k33444", "..k3ew44", "..k23333", "..k2k333", "...k2333", "...k2233", "....k2k3", "....k223", ".....k22", ".....k23", "......k2", ".......k"], [".k...k..", ".k7k.k7.", "..k77k77", "...k7788", "....k677", "...kkkkk", "..k33444", "..k3ew44", "..k23333", "..k2k333", "...k2333", "...k2233", "....k2k3", "....k223", ".....k22", ".....k23", "......k2", ".......k"]],
};

const beetleFood = () => { // an onion with opinions
  const s = new Sculpt(26, 26);
  s.tube([[13, 6], [12, 2]], 1.6, "green").tube([[14, 6], [17, 2]], 1.4, "green");
  s.ell(13, 15, 11, 9.5, "cream");
  for (const dx of [-7, -3.4, 3.4, 7]) for (let v = -7; v < 8; v++) s.px(13 + dx * Math.sqrt(Math.max(0, 1 - (v / 9.5) ** 2)), 15 + v, R.cream[1]);
  s.flat(7, 14, 4, 3, INK).flat(15, 14, 4, 3, INK).flat(9, 14, 2, 2, hex("#ff5a2a")).flat(15, 14, 2, 2, hex("#ff5a2a"));
  s.flat(10, 20, 6, 1, INK);
  return s.done();
};

/** Squeeze one side of a sprite to fake a roll. */
function bank(src: Img, dir: number, k: number): Img {
  const o = img(src.w, src.h), c = src.w / 2;
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const d = x + 0.5 - c, side = Math.sign(d) === dir ? k : 1 - (1 - k) * 0.35;
    const sx = Math.floor(c + d / side);
    if (sx < 0 || sx >= src.w) continue;
    const p = (y * src.w + sx) * 4;
    if (src.data[p + 3]) o.data.set(src.data.subarray(p, p + 4), (y * src.w + x) * 4);
  }
  return o;
}

function noise(x: number, y: number, s: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** The blocky starburst from the portrait's background, in eight frames. */
function boom(f: number, size: number): Img {
  const o = img(size, size), c = size / 2 - 0.5, t = f / 7, r = c * (0.35 + 0.65 * Math.sqrt(t));
  const cols = [[255, 255, 255] as RGB, hex("#fff0a0"), hex("#ffb52e"), hex("#ff6a1e"), hex("#d12a1c"), hex("#571427")];
  const q = size > 40 ? 3 : 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const bx = Math.floor(x / q), by = Math.floor(y / q), dx = bx * q + q / 2 - c, dy = by * q + q / 2 - c;
    const d = Math.hypot(dx, dy) / r, a = Math.atan2(dy, dx);
    const spike = 0.72 + 0.28 * Math.abs(Math.cos(a * 4 + f * 0.2)) + (noise(bx, by, 1) - 0.5) * 0.4;
    if (d > spike || d < (t - 0.4) * 1.5 * (0.6 + noise(bx, by, 2) * 0.7)) continue;
    const k = Math.min(5, Math.floor((d / spike) * 3.2 + t * 3.4));
    o.data.set([...cols[k], 255], (y * size + x) * 4);
  }
  return o;
}

function orb(size: number, core: RGB, mid: RGB, edge: RGB): Img {
  const o = img(size, size), c = size / 2 - 0.5, r = size / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x - c, y - c) / r;
    if (d > 1.02) continue;
    o.data.set([...(d < 0.5 ? core : d < 0.76 ? mid : edge), 255], (y * size + x) * 4);
  }
  return o;
}
function rows(list: string[], map: Record<string, RGB>): Img {
  const w = Math.max(...list.map((r) => r.length)), o = img(w, list.length);
  list.forEach((r, y) => [...r].forEach((c, x) => { if (map[c]) o.data.set([...map[c], 255], (y * w + x) * 4); }));
  return o;
}

/** Soft white disc used, additively, for every glow in the game. */
function glow(size: number): Img {
  const o = img(size, size), c = size / 2 - 0.5;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.min(1, Math.hypot(x - c, y - c) / c), v = Math.pow(1 - d, 2) * 255;
    o.data.set([v, v, v, 255], (y * size + x) * 4);
  }
  return o;
}

const WHITE: RGB = [255, 255, 255];

const bossArt = {
  jelly() {
    const s = new Sculpt(72, 52);
    s.ell(36, 34, 33, 32, "teal", { cut: (_, v) => v < 0.1 });
    for (let i = 0; i < 7; i++) s.ell(8 + i * 9.3, 37, 5.2, 5, "teal", { lift: -0.12 });
    s.ell(36, 38, 21, 9, "purple", { lift: -0.1 });
    for (const [x, y, r] of [[20, 14, 4], [31, 8, 3], [47, 12, 4.5], [57, 22, 3], [12, 25, 3]]) s.ell(x, y, r, r * 0.8, "green", { lift: 0.15 });
    for (const d of [-1, 1]) {
      s.ell(36 + d * 12, 27, 7.5, 6.5, "cream", { lift: 0.2 });
      for (let i = 0; i < 9; i++) { s.px(36 + d * (5 + i), 21 + i * -0.45, INK); s.px(36 + d * (5 + i), 22 + i * -0.45, INK); }
    }
    s.flat(28, 36, 17, 5, INK);
    for (let i = 0; i < 4; i++) { s.flat(29 + i * 4, 36, 2, 2, CREAM); s.flat(31 + i * 4, 39, 2, 2, CREAM); }
    return s.done();
  },
  tentacle() { return new Sculpt(11, 11).ell(5, 5, 4, 4, "teal").done(); },
  tip() { return new Sculpt(9, 9).ell(4, 4, 3, 3, "purple", { lift: 0.15 }).done(); },
  eye(name: "fire" | "blue") {
    const s = new Sculpt(44, 44);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; s.box(21 + Math.cos(a) * 18 - 2, 21 + Math.sin(a) * 18 - 2, 5, 5, "steel", { bevel: 1 }); }
    s.ell(21.5, 21.5, 18, 18, "steel").ell(21.5, 21.5, 14.5, 14.5, name, { lift: -0.3 }).ell(21.5, 21.5, 12.5, 12.5, "cream", { lift: 0.16 });
    return s.done();
  },
  iris(name: "fire" | "blue") {
    const s = new Sculpt(16, 16);
    s.ell(7.5, 7.5, 6.8, 6.8, name, { lift: 0.12 }).ell(7.5, 7.5, 3.4, 3.4, "steel", { lift: -0.7 }).flat(5, 4, 2, 2, WHITE);
    return s.done();
  },
  head8k() {
    const s = new Sculpt(46, 46);
    s.box(7, 3, 32, 38, "cream", { bevel: 2, v: 0.82 });
    s.box(7, 3, 32, 9, "maroon", { bevel: 1, v: 0.55 });
    const t = ["###.....#..#", "#.#.....#.#.", "###.###.##..", "#.#.....#.#.", "###.....#..#"];
    t.forEach((r, y) => [...r].forEach((c, x) => { if (c === "#") s.px(17 + x, 5 + y, CREAM); }));
    for (const d of [-1, 1]) {
      s.ell(23 + d * 8, 20, 5.6, 5, "gold", { lift: 0.1 }).flat(23 + d * 7 - 1, 19, 3, 4, INK);
      for (let i = 0; i < 8; i++) s.flat(23 + d * (3 + i) - 1, Math.round(17 - i * 0.6), 2, 2, INK);
      s.tube([[23 + d * 14, 34], [23 + d * 19, 39], [23 + d * 13, 43]], 2.4, "maroon");
    }
    for (let i = 0; i < 8; i++) { const h = i % 2 ? 3 : 5; s.flat(10 + i * 3.4, 29, 3, h, INK); }
    s.flat(10, 28, 27, 2, INK);
    for (let y = 0; y < 2; y++) s.flat(12, 36 + y * 2, 22 - y * 7, 1, R.cream[1]);
    return s.done();
  },
  page() {
    const s = new Sculpt(28, 28);
    for (const d of [-1, 1]) s.tube([[14 + d * 8, 14], [14 + d * 12, 18]], 1.3, "maroon");
    s.box(5, 5, 18, 19, "gold", { bevel: 2, v: 0.6 }).box(5, 3, 8, 4, "gold", { bevel: 1, v: 0.65 }).box(7, 8, 14, 13, "cream", { bevel: 1, v: 0.86 });
    for (let i = 0; i < 4; i++) s.flat(9, 10 + i * 3, i % 2 ? 7 : 10, 1, R.cream[1]);
    return s.done();
  },
  pot() {
    const s = new Sculpt(84, 60);
    for (const d of [-1, 1]) s.tube([[42 + d * 31, 24], [42 + d * 38, 25], [42 + d * 38, 34], [42 + d * 31, 36]], 2.6, "steel");
    s.box(11, 14, 62, 41, "maroon", { barrel: 1.05, bevel: 1, v: 0.52, chamfer: 9 });
    s.ell(42, 15, 32, 7.5, "steel", { lift: 0.1 }).ell(42, 15, 28.5, 5.2, "fire", { lift: -0.12 });
    for (let i = 0; i < 9; i++) s.ell(18 + i * 6, 15 + Math.sin(i * 2.4) * 2.2, 3.6, 2.2, i % 3 ? "pasta" : "fire");
    for (const d of [-1, 1]) {
      s.ell(42 + d * 13, 30, 8, 7.5, "cream", { lift: 0.2 });
      for (let i = 0; i < 12; i++) s.flat(42 + d * (4 + i) - 1, Math.round(26 - i * 0.55), 2, 3, INK);
    }
    s.ell(42, 45, 15, 6, "steel", { lift: -0.8, cut: (_, v) => v > -0.45 });
    for (let i = 0; i < 6; i++) s.flat(31 + i * 4, 43, 3, 3, CREAM);
    return s.done();
  },
  lid() {
    const s = new Sculpt(72, 26);
    s.ell(36, 22, 32, 14, "steel", { cut: (_, v) => v < 0.05 }).box(3, 21, 66, 3, "steel", { bevel: 1, v: 0.7 }).ell(36, 6, 5, 4, "maroon", { lift: 0.1 });
    return s.done();
  },
  pupil() { return new Sculpt(9, 9).ell(4, 4, 3.6, 3.6, "steel", { lift: -0.8 }).flat(2, 2, 2, 2, WHITE).done(null); },
  noodle() { return new Sculpt(8, 8).ell(3.5, 3.5, 2.8, 2.8, "pasta", { lift: 0.05 }).done(); },
  core() {
    const s = new Sculpt(76, 76);
    s.box(6, 6, 64, 64, "steel", { bevel: 3, v: 0.36, chamfer: 12 });
    s.box(12, 12, 52, 52, "blue", { bevel: 2, v: 0.22, chamfer: 9 });
    for (let i = 0; i < 6; i++) {
      s.box(15, 20 + i * 6, 8, 4, "steel", { bevel: 1, v: 0.5 }).box(53, 20 + i * 6, 8, 4, "steel", { bevel: 1, v: 0.5 });
      s.px(17, 22 + i * 6, i % 2 ? R.fire[3] : R.green[3]); s.px(58, 22 + i * 6, i % 3 ? R.green[3] : R.fire[3]);
    }
    for (const [x, y] of [[13, 13], [62, 13], [13, 62], [62, 62]]) s.ell(x, y, 2.4, 2.4, "gold");
    s.ell(37.5, 37.5, 18, 18, "steel").ell(37.5, 37.5, 14.5, 14.5, "maroon", { lift: -0.25 });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; s.px(37.5 + Math.cos(a) * 16.4, 37.5 + Math.sin(a) * 16.4, INK); }
    return s.done();
  },
  heart() { const s = new Sculpt(24, 24); s.ell(11.5, 11.5, 10, 10, "fire", { lift: 0.14 }).ell(11.5, 11.5, 4, 5.5, "steel", { lift: -0.8 }).flat(9, 7, 2, 3, WHITE); return s.done(); },
  module() {
    const s = new Sculpt(34, 40);
    s.box(4, 3, 26, 32, "steel", { bevel: 2, v: 0.5, chamfer: 4 });
    for (let i = 0; i < 4; i++) { s.box(8, 7 + i * 5, 18, 4, "blue", { bevel: 1, v: 0.35 }); s.px(10, 9 + i * 5, R.green[3]); s.px(12, 9 + i * 5, i % 2 ? R.fire[3] : R.green[3]); s.flat(17, 9 + i * 5, 7, 1, R.blue[3]); }
    s.box(11, 28, 12, 10, "maroon", { bevel: 2, v: 0.55 }).flat(15, 34, 4, 4, INK);
    return s.done();
  },
  meat() { const s = new Sculpt(16, 16); s.ell(7.5, 7.5, 6.5, 6.5, "maroon", { lift: 0.05 }).ell(5, 5, 2, 1.6, "fire", { lift: 0.1 }).px(10, 9, R.maroon[4]); s.px(8, 11, R.maroon[4]); return s.done(hex("#ffb52e")); },
};

const LOGO: Record<string, string[]> = {
  H: ["##..##", "##..##", "##..##", "######", "######", "##..##", "##..##", "##..##"],
  O: [".####.", "######", "##..##", "##..##", "##..##", "##..##", "######", ".####."],
  T: ["######", "######", "..##..", "..##..", "..##..", "..##..", "..##..", "..##.."],
  F: ["######", "######", "##....", "#####.", "#####.", "##....", "##....", "##...."],
  I: ["##", "##", "##", "##", "##", "##", "##", "##"],
  X: ["##..##", "##..##", ".####.", ".####.", ".####.", ".####.", "##..##", "##..##"],
};

/** The marquee: slanted slabs, sunset bands, a chrome horizon and a deep extrusion. */
export function logo(word = "HOTFIX", cw = 6, chh = 6): Img {
  const slant = 0.22, depth = 6, gh = 8 * chh;
  let tw = 0;
  for (const c of word) tw += LOGO[c][0].length * cw + 5;
  const w = Math.ceil(tw + gh * slant + depth + 6), h = gh + depth + 6, mask = new Uint8Array(w * h);
  let ox = 2;
  for (const c of word) {
    const g = LOGO[c], gw = g[0].length;
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw * cw; x++) {
      const gx = Math.floor(x / cw), gy = Math.floor(y / chh);
      if (g[gy][gx] !== "#") continue;
      // Chamfer outward corners so the blocks read as letters, not bricks
      const fx = x % cw, fy = y % chh, e = (a: number, b: number) => g[gy + b]?.[gx + a] === "#";
      const cut = 3;
      if (!e(-1, 0) && !e(0, -1) && fx + fy < cut) continue;
      if (!e(1, 0) && !e(0, -1) && cw - 1 - fx + fy < cut) continue;
      if (!e(-1, 0) && !e(0, 1) && fx + chh - 1 - fy < cut) continue;
      if (!e(1, 0) && !e(0, 1) && cw - 1 - fx + chh - 1 - fy < cut) continue;
      mask[(y + 2) * w + ox + x + Math.floor((gh - y) * slant)] = 1;
    }
    ox += gw * cw + 5;
  }
  const s = new Sculpt(w, h), m = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];
  const bands = [hex("#fff6d0"), hex("#ffe07a"), hex("#ffb52e"), hex("#ff8420"), hex("#f0501d"), hex("#c32a3a"), hex("#ffd9a0"), hex("#e0483a"), hex("#a81f45")];
  for (let d = depth; d > 0; d--) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (m(x - d, y - d)) s.px(x, y, d > 3 ? R.blue[1] : R.blue[2]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m(x, y)) {
    const v = ((y - 2) / gh) * bands.length, i = Math.floor(v), f = v - i;
    const dither = f > 0.62 && (x + y) % 2 === 0 ? 1 : 0;
    let c = bands[Math.min(bands.length - 1, i + dither)];
    if (!m(x, y - 1) || !m(x - 1, y)) c = WHITE; else if (!m(x + 1, y) || !m(x, y + 1)) c = R.maroon[1];
    s.px(x, y, c);
  }
  return s.done();
}

const icon = (list: string[]) => rows(list, { "#": WHITE, "+": hex("#9aa4b8"), o: hex("#ffb52e") });

/** Every sprite in the game, by name. Pure data, so the site build renders the same art to PNG. */
export function buildSprites(): Record<string, Img> {
  const o: Record<string, Img> = {};
  const add = (n: string, i: Img) => { o[n] = i; };
  const anim = (n: string, f: string[][], a: Ramp, b: Ramp, e?: RGB) => f.forEach((r, i) => add(`${n}${i}`, half(r, a, b, e)));
  const ship = half(SHIP, R.maroon, R.cream);
  // Hull cream, wing roots cap blue, tips maroon
  for (let y = 0; y < ship.h; y++) for (let x = 0; x < ship.w; x++) {
    const p = (y * ship.w + x) * 4, side = Math.min(x, ship.w - 1 - x);
    if (!ship.data[p + 3]) continue;
    const c = SHIP[y][side];
    if (side >= 2 && side < 7 && c >= "5" && c <= "8" && y > 10) ship.data.set(R.blue[+c - 4], p);
    if (side >= 7 && c >= "1" && c <= "4" && y < 12) ship.data.set(R.fire[+c], p);
    if (side >= 6 && c >= "1" && c <= "4" && y >= 12) ship.data.set(R.cream[+c], p);
  }
  add("ship", ship);
  add("shipL1", bank(ship, -1, 0.86)); add("shipL2", bank(ship, -1, 0.66));
  add("shipR1", bank(ship, 1, 0.86)); add("shipR2", bank(ship, 1, 0.66));

  const skins: [number, Ramp, Ramp, Ramp, Ramp, Ramp, Ramp][] = [
    // sector, mite A/B, moth A/B, wasp A/B
    [1, R.teal, R.blue, R.purple, R.teal, R.gold, R.blue],
    [2, R.purple, R.fire, R.fire, R.purple, R.gold, R.fire],
    [3, R.maroon, R.cream, R.gold, R.maroon, R.steel, R.cream],
    [5, R.green, R.steel, R.blue, R.maroon, R.fire, R.steel],
  ];
  for (const [n, a, b, c, d, e, f] of skins) { anim(`mite${n}_`, MITE, a, b); anim(`moth${n}_`, MOTH, c, d); anim(`wasp${n}_`, WASP, e, f); }
  anim("mite4_", KITCHEN.mite, R.fire, R.green, INK); anim("moth4_", KITCHEN.moth, R.pasta, R.fire, INK); anim("wasp4_", KITCHEN.wasp, R.gold, R.green, INK);
  for (const n of [1, 2, 3, 5]) anim(`beetle${n}_`, BEETLE, R.gold, n === 5 ? R.blue : R.maroon);
  const onion = beetleFood(); add("beetle4_0", onion); add("beetle4_1", onion);
  anim("roach", ROACH, R.gold, R.maroon); anim("heisen", HEISEN, R.blue, R.blue, INK); anim("leak", LEAK, R.green, R.green, INK); anim("crate", CRATE, R.gold, R.fire);

  add("jelly", bossArt.jelly()); add("tentacle", bossArt.tentacle()); add("tip", bossArt.tip());
  add("eyeA", bossArt.eye("fire")); add("eyeB", bossArt.eye("blue")); add("irisA", bossArt.iris("fire")); add("irisB", bossArt.iris("blue"));
  add("head8k", bossArt.head8k()); add("page", bossArt.page());
  add("pot", bossArt.pot()); add("lid", bossArt.lid()); add("pupil", bossArt.pupil()); add("noodle", bossArt.noodle());
  add("core", bossArt.core()); add("heart", bossArt.heart()); add("module", bossArt.module());

  for (let i = 0; i < 8; i++) { add(`boom${i}`, boom(i, 30)); add(`bigboom${i}`, boom(i, 66)); }

  const pink = hex("#ff4d6d"), rose = hex("#ffc2b0"), edge = hex("#7a1030"), amber = hex("#ff9d1e");
  add("b0", orb(7, WHITE, pink, edge));
  add("b1", orb(10, hex("#fff4c8"), amber, hex("#a02c10")));
  add("b2", rows(["..a..", ".aba.", ".aba.", "abwba", "abwba", "abwba", "abwba", "abwba", ".aba.", ".aba.", "..a.."], { a: edge, b: rose, w: WHITE }));
  add("b3", bossArt.meat());
  add("b4", orb(8, WHITE, hex("#d98bff"), hex("#5a1f8a")));
  add("b5", rows(["aaaaaaa.", "awwwwaba", "awcccwba", "awwwwwwa", "awcccwwa", "awwwwwwa", "awccwwwa", "aaaaaaaa"], { a: hex("#c02440"), w: hex("#fff6e0"), c: hex("#d99a9a"), b: rose }));
  add("s0", rows(["ww", "ww", "ww", "ww", "cc", "cc", "cc", "bb", "bb", "bb"], { w: WHITE, c: hex("#b9dcff"), b: hex("#4d86d8") }));
  add("s1", rows(["ww", "ww", "ww", "cc", "cc", "cc", "bb", "bb", "bb"], { w: WHITE, c: hex("#ffd98a"), b: hex("#ff7a1e") }));
  add("s2", rows(["w", "w", "c", "c", "c", "b"], { w: WHITE, c: hex("#aaf5cf"), b: hex("#148a84") }));
  add("s3", rows([".w.", "www", "wcw", "wcw", "rcr", "r.r"], { w: hex("#f6ead0"), c: hex("#c33f55"), r: hex("#ff7a1e") }));
  add("drone", half([".kk..", "k78k.", "k77kk", "k7733", "k6734", "k66k3", ".kkkk", "..k7k"].map((r) => r.slice(0, 5)), R.fire, R.blue));

  add("bit", rows(["..a..", ".aba.", "abwba", ".aba.", "..a.."], { a: hex("#148a84"), b: hex("#3ecfae"), w: WHITE }));
  const cap = (n: "fire" | "blue" | "green", g: string[]) => { const s = new Sculpt(17, 17); s.box(1, 1, 15, 15, n, { chamfer: 3, bevel: 2, v: 0.5 }); g.forEach((r, y) => [...r].forEach((c, x) => { if (c === "#") s.px(5 + x, 5 + y, WHITE); })); return s.done(CREAM); };
  add("power", cap("fire", ["..##...", ".####..", "######.", "..##...", "..##...", "..##...", "..##..."]));
  add("shield", cap("blue", ["#######", "#######", "#######", "#######", ".#####.", "..###..", "...#..."]));
  add("cell", cap("green", ["...#..#", "..##.##", ".######", "#######", ".######", "..##.##", "...#..#"]));
  add("icoShield", icon(["#######", "#+++++#", "#+++++#", "#+++++#", ".#+++#.", "..#+#..", "...#..."]));
  add("icoTape", icon(["#############", "#...........#", "#..##...##..#", "#.#..#.#..#.#", "#..##...##..#", "#...........#", "#..#######..#", "#############"]));
  add("icoTapeOn", icon(["#############", "#ooooooooooo#", "#oo##ooo##oo#", "#o#..#o#..#o#", "#oo##ooo##oo#", "#ooooooooooo#", "#oo#######oo#", "#############"]));
  add("glow", glow(32));
  add("ringfx", (() => { const g = img(48, 48); for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const d = Math.hypot(x - 23.5, y - 23.5); if (d < 23.5 && d > 20.5) g.data.set([255, 255, 255, 255], (y * 48 + x) * 4); } return g; })());
  add("logo", logo());
  const px = img(4, 4); px.data.fill(255); add("px", px);
  return o;
}
