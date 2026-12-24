import { INK, RAMPS, type RampName, type RGB } from "./palette";

export interface Img { w: number; h: number; data: Uint8ClampedArray }
export const img = (w: number, h: number): Img => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const L = [-0.46, -0.62, 0.64];

/**
 * A tiny pixel-art sculptor. Shapes are lit from the top left, quantised to a
 * five-step ramp with ordered dithering, then outlined: solid geometry in,
 * something that looks hand-shaded for a 1993 arcade board out.
 */
export class Sculpt {
  readonly out: Img;
  constructor(readonly w: number, readonly h: number) { this.out = img(w, h); }

  px(x: number, y: number, c: RGB, a = 255) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.out.data.set([c[0], c[1], c[2], a], (y * this.w + x) * 4);
  }
  private tone(x: number, y: number, v: number, ramp: RGB[]) {
    const d = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * 0.85;
    this.px(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(v * (ramp.length - 1) + d)))]);
  }
  /** Shaded ellipsoid. `cut` keeps only part of it, in unit coordinates. */
  ell(cx: number, cy: number, rx: number, ry: number, name: RampName, o: { rot?: number; lift?: number; cut?: (u: number, v: number) => boolean } = {}) {
    const r = RAMPS[name], m = Math.ceil(Math.max(rx, ry)) + 1, c = Math.cos(-(o.rot ?? 0)), s = Math.sin(-(o.rot ?? 0));
    for (let y = Math.floor(cy - m); y <= cy + m; y++) for (let x = Math.floor(cx - m); x <= cx + m; x++) {
      const dx = x - cx, dy = y - cy, u = (dx * c - dy * s) / rx, v = (dx * s + dy * c) / ry, q = u * u + v * v;
      if (q > 1 || (o.cut && !o.cut(u, v))) continue;
      const nz = Math.sqrt(1 - q), nx = u * c + v * s, ny = -u * s + v * c;
      const lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      this.tone(x, y, 0.1 + lit * 0.82 + Math.pow(lit, 14) * 0.35 + (o.lift ?? 0), r);
    }
    return this;
  }
  /** Bevelled slab with an optional vertical barrel curve. */
  box(x0: number, y0: number, w: number, h: number, name: RampName, o: { bevel?: number; v?: number; barrel?: number; chamfer?: number } = {}) {
    const r = RAMPS[name], b = o.bevel ?? 2, ch = o.chamfer ?? 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ex = Math.min(x, w - 1 - x), ey = Math.min(y, h - 1 - y);
      if (ex + ey < ch) continue;
      let v = o.v ?? 0.5;
      if (y < b || x < b) v += 0.26; if (h - 1 - y < b || w - 1 - x < b) v -= 0.26;
      if (o.barrel) { const u = (x / (w - 1)) * 2 - 1; v += (Math.max(0, -u * 0.55 + Math.sqrt(1 - u * u) * 0.75) - 0.5) * o.barrel; }
      this.tone(x0 + x, y0 + y, v, r);
    }
    return this;
  }
  flat(x0: number, y0: number, w: number, h: number, c: RGB) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) this.px(x0 + x, y0 + y, c);
    return this;
  }
  tube(pts: [number, number][], r: number, name: RampName) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = pts[i], [c, d] = pts[i + 1], n = Math.ceil(Math.hypot(c - a, d - b));
      for (let k = 0; k <= n; k++) this.ell(a + ((c - a) * k) / n, b + ((d - b) * k) / n, r, r, name);
    }
    return this;
  }
  done(outline: RGB | null = INK): Img {
    if (!outline) return this.out;
    const src = this.out.data.slice(), at = (x: number, y: number) => x >= 0 && y >= 0 && x < this.w && y < this.h && src[(y * this.w + x) * 4 + 3] > 0;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++)
      if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.px(x, y, outline);
    return this.out;
  }
}
