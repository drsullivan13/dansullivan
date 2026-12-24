import { blit, boss } from "../game/art/portraits";
import { img } from "../game/art/sculpt";
import { png } from "../lib/png";

/** Social card, 300x158 upscaled 4x to about 1200x630. */
export const GET = () => {
  const o = img(300, 158);
  for (let i = 0; i < o.data.length; i += 4) o.data.set([20, 14, 38, 255], i);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) { const p = (Math.floor(r() * 158) * 300 + Math.floor(r() * 300)) * 4, v = 90 + r() * 165; o.data.set([v, v * 0.92, v * 0.85, 255], p); }
  const put = (n: number, x: number, y: number) => { const b = boss(n); for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const p = (j * b.w + i) * 4, tx = x + i, ty = y + j; if (b.data[p + 3] && tx >= 0 && ty >= 0 && tx < 300 && ty < 158) o.data.set(b.data.subarray(p, p + 4), (ty * 300 + tx) * 4); } };
  put(1, -18, 62); put(4, 206, 56);
  blit(o, "logo", 150, 48);
  for (let k = 0; k < 4; k++) { blit(o, "s0", 145, 118 - k * 13); blit(o, "s0", 155, 118 - k * 13); }
  blit(o, "ship", 150, 138);
  return png(o, 4);
};
