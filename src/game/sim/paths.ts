import { W } from "./types";

type Pt = [number, number];
/** Control points for a Catmull-Rom spline, authored from the left; mirrored at runtime. */
const RAW: Pt[][] = [
  // 0 swoop in from top left, loop at centre
  [[60, -20], [70, 60], [120, 150], [175, 130], [160, 80], [115, 90], [110, 140], [70, 120]],
  // 1 in from the side, S-curve up
  [[-20, 210], [50, 200], [110, 160], [80, 110], [130, 80]],
  // 2 long cross: sweeps through and leaves
  [[-20, 50], [60, 70], [150, 120], [200, 180], [150, 220], [60, 180], [-24, 130]],
  // 3 column drop, leaves at the bottom
  [[48, -20], [48, 60], [62, 140], [40, 220], [60, 300], [60, 390]],
  // 4 spiral
  [[120, -20], [190, 60], [150, 130], [70, 110], [90, 50], [150, 60], [140, 100]],
  // 5 wide arch, exits top on the far side
  [[20, -20], [30, 110], [90, 170], [150, 170], [210, 110], [222, -24]],
  // 6 low flank: rises from the lower side and hooks to the top
  [[-20, 290], [30, 250], [40, 150], [80, 60], [150, 50]],
  // 7 slow drift straight down the middle (carriers)
  [[120, -20], [90, 60], [150, 130], [90, 200], [150, 280], [120, 390]],
];

interface Lut { pts: Float32Array; len: number }
const STEP = 2;

function bake(p: Pt[]): Lut {
  const out: number[] = [];
  let lx = p[0][0], ly = p[0][1], acc = 0;
  out.push(lx, ly);
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 1; k <= 60; k++) {
      const t = k / 60, t2 = t * t, t3 = t2 * t;
      const f = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t2 + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t3);
      const x = f(0), y = f(1);
      acc += Math.hypot(x - lx, y - ly);
      lx = x; ly = y;
      while (acc >= STEP) { out.push(x, y); acc -= STEP; }
    }
  }
  return { pts: new Float32Array(out), len: (out.length / 2 - 1) * STEP };
}

export const PATHS: Lut[] = RAW.map(bake);

/** Position at arc length `d` along path `i`; returns false when past the end. */
export function onPath(i: number, d: number, mirror: boolean, out: { x: number; y: number }): boolean {
  const p = PATHS[i];
  const done = d >= p.len;
  const f = Math.min(p.len - 0.001, Math.max(0, d)) / STEP;
  const k = Math.floor(f), u = f - k, n = k * 2;
  const x = p.pts[n] + (p.pts[n + 2] - p.pts[n]) * u;
  out.x = mirror ? W - x : x;
  out.y = p.pts[n + 1] + (p.pts[n + 3] - p.pts[n + 1]) * u;
  return !done;
}
