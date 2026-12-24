import { H, W, type Boss } from "../sim/types";
import type { Draw } from "./renderer";

/** Anything that can draw a sprite: the WebGL renderer in the game, a small 2D canvas on the pages. */
export interface Pen {
  spr(name: string, x: number, y: number, o?: Draw): void;
  rect(x: number, y: number, w: number, h: number, o?: Draw): void;
  glow(x: number, y: number, size: number, r: number, g: number, b: number, a?: number): void;
}

/** `p` is what the boss is looking at, `t` is seconds. */
export function drawBoss(r: Pen, b: Boss, al: number, t: number, p: { x: number; y: number }) {
  const chain = (sprite: string, tip: string, x: number, y: number, n: number, ang: number, amp: number, seed: number, step: number) => {
    for (let i = 0; i < n; i++) {
      const a = ang + Math.sin(t * 2.4 + seed - i * 0.45) * amp * (i / n);
      x += Math.cos(a) * step; y += Math.sin(a) * step;
      r.spr(i === n - 1 ? tip : sprite, x, y, { sx: 1 - (i / n) * 0.35 });
    }
  };
  const fl = b.flash > 0 && b.age % 4 < 2 ? 0.3 : 0;
  const j = b.dying ? (Math.random() - 0.5) * 4 : 0;
  const x = b.x + (b.x - b.px) * al + j, y = b.y + (b.y - b.py) * al;
  const look = (cx: number, cy: number, d: number) => { const a = Math.atan2(p.y - cy, p.x - cx); return [cx + Math.cos(a) * d, cy + Math.sin(a) * d] as const; };
  switch (b.kind) {
    case 1: {
      r.glow(x, y, 190, 0.1, 0.6, 0.55, 0.4);
      for (let i = 0; i < 6; i++) chain("tentacle", "tip", x - 25 + i * 10, y + 12, 8, Math.PI / 2 + (i - 2.5) * 0.16, 0.95, i * 1.1, 6.5);
      const q = 1 + Math.sin(b.age * 0.09) * 0.035;
      r.spr("jelly", x, y - 4, { sx: q, sy: 2 - q, flash: fl });
      for (const d of [-1, 1]) { const [ex, ey] = look(x + d * 12, y - 2, 3); r.spr("pupil", ex, ey); }
      break;
    }
    case 2: {
      const [a, c] = b.parts;
      if (b.beam) {
        const dx = c.x - a.x, dy = c.y - a.y, l = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), live = b.beam > 45;
        for (let d = -300; d < 300; d += 10) {
          const px = b.x + (dx / l) * d, py = b.y + (dy / l) * d;
          if (px < -10 || px > W + 10 || py < -10 || py > H + 10) continue;
          if (live) { r.glow(px, py, 30, 1, 0.4, 0.2, 0.55); r.spr("px", px, py, { rot: ang, sx: 2.6, sy: 1.5 + Math.random() * 0.4, r: 1, g: 0.55, b: 0.25 }); r.spr("px", px, py, { rot: ang, sx: 2.6, sy: 0.6 }); }
          else if ((Math.floor(d / 10) + (b.beam >> 2)) % 2) r.spr("px", px, py, { rot: ang, sx: 1.3, sy: 0.25, r: 1, g: 0.5, b: 0.3, a: 0.4 + b.beam / 80 });
        }
      }
      for (let i = 1; i < 9; i++) { const k = i / 9; r.spr("noodle", a.x + (c.x - a.x) * k, a.y + (c.y - a.y) * k + Math.sin(k * Math.PI * 3 + t * 8) * 4, { r: 0.7, g: 0.75, b: 1, sx: 0.8 }); }
      b.parts.forEach((q, i) => {
        r.glow(q.x, q.y, 100, i ? 0.2 : 1, 0.4, i ? 1 : 0.15, 0.3);
        r.spr(i ? "eyeB" : "eyeA", q.x + j, q.y, { flash: fl, rot: Math.round(b.age * 0.02 * (i ? -1 : 1) / 0.2618) * 0.2618 });
        const [ex, ey] = look(q.x, q.y, 6); r.spr(i ? "irisB" : "irisA", ex + j, ey);
      });
      break;
    }
    case 3: {
      for (let i = b.parts.length - 1; i >= 0; i--) { const q = b.parts[i]; if (q.hp > 0) r.spr("page", q.x + j, q.y, { flash: q.flash > 0 && b.age % 4 < 2 ? 0.4 : 0, rot: Math.round(Math.sin(b.age * 0.05 - i * 0.6) * 2) * 0.13 }); else r.rect(q.x - 1, q.y - 1, 3, 3, { r: 0.55, g: 0.13, b: 0.22 }); }
      r.glow(x, y, 120, 0.9, 0.5, 0.25, 0.3);
      r.spr("head8k", x, y + Math.sin(b.age * 0.12) * 1.5, { flash: fl, rot: Math.round(Math.sin(b.age * 0.04) * 2) * 0.09 });
      break;
    }
    case 4: {
      r.glow(x, y - 10, 200, 1, 0.35, 0.1, 0.4);
      for (const d of [-1, 1]) chain("noodle", "noodle", x + d * 26, y - 10, 11, Math.PI / 2 - d * 0.9, 1.3, d * 2, 4.6);
      r.spr("pot", x, y, { flash: fl });
      const pop = b.t > 0 ? Math.abs(Math.sin(b.age * 0.13)) * (4 + b.phase * 5) : 12;
      r.spr("lid", x + Math.sin(b.age * 0.09) * 2, y - 30 - pop, { rot: Math.sin(b.age * 0.21) * 0.05 * (1 + b.phase), flash: fl });
      for (const d of [-1, 1]) { const [ex, ey] = look(x + d * 13, y + 1, 3); r.spr("pupil", ex, ey); }
      break;
    }
    case 5: {
      r.glow(x, y, 220, 0.25 + b.phase * 0.35, 0.3, 0.8 - b.phase * 0.3, 0.42);
      b.parts.forEach((q, i) => {
        for (let k = 1; k < 5; k++) r.spr("noodle", x + (q.x - x) * (k / 5), y + (q.y - y) * (k / 5) + Math.sin(k + t * 3) * 2, { r: 0.5, g: 0.55, b: 0.7 });
        if (q.hp > 0) r.spr("module", q.x + j, q.y, { flash: q.flash > 0 && b.age % 4 < 2 ? 0.4 : 0 });
        else if ((b.age + i * 9) % 20 < 3) r.glow(q.x, q.y, 24, 1, 0.6, 0.2, 0.8);
      });
      r.spr("core", x, y, { flash: fl });
      const shut = b.parts.some((q) => q.hp > 0);
      if (!shut || b.phase > 0) { const [ex, ey] = look(x, y, 4); r.glow(x, y, 70 + Math.sin(b.age * 0.15) * 12, 1, 0.4, 0.1, 0.55); r.spr("heart", ex, ey, { sx: 1 + Math.sin(b.age * 0.15) * 0.06 }); }
      else for (let i = 0; i < 4; i++) r.rect(x - 13, y - 11 + i * 6, 27, 4, { r: 0.33, g: 0.36, b: 0.45 });
      break;
    }
  }
}
