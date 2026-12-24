import { bossHitboxes } from "./bosses";
import { KINDS } from "./data";
import { BKIND, BS, BULLET_R, BVX, BVY, BX, BY, H, W, idle, type Input } from "./types";
import type { World } from "./world";

const DIRS: [number, number][] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
const LOOK = [4, 9, 15, 23];

/** A competent robot. Flies the attract mode and playtests every build. */
export function pilot(w: World, reflex = 1): Input {
  const inp = idle(), s = w.s, p = s.player;
  inp.fire = true;
  if (p.crit > 0) { inp.roll = p.crit < 20; return inp; }
  let tx = W / 2, best = 1e9;
  for (const e of s.enemies) {
    if (e.y < 0 || e.y > p.y - 20 || (e.kind === "heisen" && w.hidden(e))) continue;
    const c = Math.abs(e.x - p.x) - e.y * 0.2;
    if (c < best) { best = c; tx = e.x; }
  }
  const boxes = s.boss ? bossHitboxes(s.boss) : [];
  if (s.boss) { const t = boxes.find((h) => h.part >= 0 && s.boss!.kind === 5) ?? s.boss; tx = t.x; }
  for (const k of s.pickups) if (k.kind !== "bit" && k.y > 120) tx = k.x;
  // After a rollback, try something other than the thing that just failed
  if (w.echo && w.rollbacks % 2) tx = W - tx;
  const ty = H - 62 - (w.echo ? 40 * (w.rollbacks % 3) : 0);

  let choice = DIRS[0], low = Infinity;
  for (const d of DIRS) {
    let cost = 0;
    for (const t of LOOK) {
      const x = Math.max(9, Math.min(W - 9, p.x + d[0] * 2.7 * t)), y = Math.max(40, Math.min(H - 14, p.y + d[1] * 2.7 * t));
      const wgt = reflex * (30 / (t + 4));
      for (let i = 0; i < s.nb; i++) {
        const o = i * BS, b = s.bullets;
        const dx = b[o + BX] + b[o + BVX] * t - x, dy = b[o + BY] + b[o + BVY] * t - y, r = BULLET_R[b[o + BKIND]] + 5;
        const q = dx * dx + dy * dy;
        if (q < (r + 11) ** 2) cost += q < r * r ? 60 * wgt : 5 * wgt;
      }
      for (const e of s.enemies) {
        if (e.t < 0 && e.phase === 0) continue;
        const dx = e.x + (e.x - e.px) * t - x, dy = e.y + (e.y - e.py) * t - y, r = KINDS[e.kind].r * e.size + 7;
        if (dx * dx + dy * dy < r * r) cost += 60 * wgt;
      }
      for (const h of boxes) if (Math.hypot(h.x - x, h.y - y) < h.r + 12) cost += 60 * wgt;
      if (s.boss && s.boss.beam) {
        // The beam turns, so judge where it will be, not where it is
        const [a, c] = s.boss.parts, spin = s.boss.phase * 0.0012 * t;
        const ang = Math.atan2(c.y - a.y, c.x - a.x) + spin;
        const off = Math.abs(Math.sin(ang) * (x - s.boss.x) - Math.cos(ang) * (y - s.boss.y));
        if (off < 24) cost += (off < 13 ? 45 : 8) * wgt;
      }
      if (t === 15) cost += Math.abs(x - tx) * 0.12 + Math.abs(y - ty) * 0.1 + (x < 20 || x > W - 20 ? 4 : 0);
    }
    if (cost < low) { low = cost; choice = d; }
  }
  inp.mx = choice[0]; inp.my = choice[1];
  return inp;
}
