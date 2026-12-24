import { img, type Img } from "./sculpt";
import { buildSprites } from "./sprites";

/** Static composites of the in-game art, used by the site build for PNGs. */
let cache: Record<string, Img> | null = null;
const S = () => (cache ??= buildSprites());

export function blit(to: Img, name: string, cx: number, cy: number, k = 1) {
  const s = S()[name], x0 = Math.round(cx - (s.w * k) / 2), y0 = Math.round(cy - (s.h * k) / 2);
  for (let y = 0; y < s.h * k; y++) for (let x = 0; x < s.w * k; x++) {
    const p = (Math.floor(y / k) * s.w + Math.floor(x / k)) * 4, tx = x0 + x, ty = y0 + y;
    if (s.data[p + 3] && tx >= 0 && ty >= 0 && tx < to.w && ty < to.h) to.data.set(s.data.subarray(p, p + 4), (ty * to.w + tx) * 4);
  }
}

export function boss(n: number): Img {
  const o = img(116, 116), c = 58;
  if (n === 1) {
    for (let i = 0; i < 6; i++) { const u = i - 2.5, n = i % 2 ? 8 : 7; let x = c + u * 9.5, y = 56; for (let k = 0; k < n; k++) { const a = Math.PI / 2 - u * 0.17 + Math.sin(k * 0.85 + i * 2.1) * 0.75 * (k / n); x += Math.cos(a) * 6.2; y += Math.sin(a) * 6.2; blit(o, k === n - 1 ? "tip" : "tentacle", x, y); } }
    blit(o, "jelly", c, 38); for (const d of [-1, 1]) blit(o, "pupil", c + d * 12 - 1, 43);
  } else if (n === 2) {
    for (let i = 1; i < 12; i++) blit(o, "noodle", 30 + (56 * i) / 12, 34 + (50 * i) / 12);
    blit(o, "eyeA", 30, 32); blit(o, "irisA", 33, 36); blit(o, "eyeB", 85, 82); blit(o, "irisB", 82, 78);
  } else if (n === 3) {
    const at = (t: number): [number, number] => [c + Math.sin(t * 0.62 + 0.2) * 38, 28 + t * 8];
    for (let i = 9; i >= 1; i--) blit(o, "page", ...at(i)); blit(o, "head8k", c + 4, 26);
  } else if (n === 4) {
    for (const d of [-1, 1]) { let x = c + d * 24, y = 52, a = Math.PI / 2 - d * 1.5; for (let k = 0; k < 11; k++) { a += d * 0.2; x += Math.cos(a) * 4.4; y += Math.sin(a) * 4.4; blit(o, "noodle", x, y); } }
    blit(o, "pot", c, 70); blit(o, "lid", c, 26); for (const d of [-1, 1]) blit(o, "pupil", c + d * 13, 73);
  } else {
    blit(o, "module", 18, 66); blit(o, "module", 98, 66); blit(o, "core", c, 56); blit(o, "heart", c, 57);
  }
  return o;
}
export const sprite = (n: string): Img => S()[n];
