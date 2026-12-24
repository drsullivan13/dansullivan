import { Canvas2DPen, Sparks, sprite } from "./pen";
import { sfx } from "./sound";

interface Bug { x: number; y: number; vx: number; vy: number; k: string; t: number; hp: number }
const KINDS = ["mite1_0", "moth2_0", "wasp3_0", "beetle5_0", "moth4_0", "roach0"];

/** Your ship. It follows the pointer behind every page's words, and it is armed. */
export class Companion {
  private g: CanvasRenderingContext2D; private pen: Canvas2DPen; private sparks = new Sparks();
  private s = 3; private w = 0; private h = 0;
  private x = -30; private y = 60; private vx = 0; private vy = 0; private a = 0;
  private aim: { x: number; y: number } | null = null; private idle = 9;
  private bugs: Bug[] = []; private shots: { x: number; y: number; vx: number; vy: number; t: number }[] = []; private next = 2;
  private pops: { x: number; y: number; t: number; s: string }[] = [];
  squashed = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext("2d")!; this.pen = new Canvas2DPen(this.g);
    try { this.squashed = +(localStorage.getItem("squashed") ?? 0) || 0; } catch { /* fine */ }
    addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { this.aim = { x: e.clientX, y: e.clientY }; this.idle = 0; } }, { passive: true });
    addEventListener("pointerdown", (e) => {
      const t = e.target as Element;
      if (t.closest?.("a, button, input, label, summary, dialog, .paper, .cab:not(.docked), [data-solid]") || canvas.hidden) return;
      this.aim = { x: e.clientX, y: e.clientY }; this.idle = 0; this.fire(e.clientX / this.s, e.clientY / this.s, e.pointerType !== "mouse");
    });
    this.count();
  }
  count() { document.querySelectorAll("[data-bugs]").forEach((e) => { e.textContent = this.squashed ? `${this.squashed.toLocaleString("en-US")} ${this.squashed === 1 ? "bug" : "bugs"} squashed on this site` : "Click empty space to shoot"; }); }
  private fire(tx: number, ty: number, assist: boolean) {
    // A fingertip covers the bug, so help it a little
    if (assist) for (const b of this.bugs) if (Math.hypot(b.x - tx, b.y - ty) < 26) { tx = b.x + b.vx * 0.15; ty = b.y + b.vy * 0.15; break; }
    const a = Math.atan2(ty - this.y, tx - this.x); this.a = a; this.vx -= Math.cos(a) * 40; this.vy -= Math.sin(a) * 40; sfx("shot");
    for (const d of [-3, 3]) this.shots.push({ x: this.x + Math.cos(a) * 10 - Math.sin(a) * d, y: this.y + Math.sin(a) * 10 + Math.cos(a) * d, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, t: 1.4 });
  }
  frame(dt: number, now: number) {
    this.s = innerWidth < 700 ? 2 : 3;
    const w = Math.ceil(innerWidth / this.s), h = Math.ceil(innerHeight / this.s), g = this.g;
    if (w !== this.w || h !== this.h) { this.w = this.canvas.width = w; this.h = this.canvas.height = h; this.canvas.style.width = `${w * this.s}px`; this.canvas.style.height = `${h * this.s}px`; g.imageSmoothingEnabled = false; }
    this.idle += dt;
    // Left alone, it patrols the edge of the page
    const rest = this.idle > 5 || !this.aim, tx = rest ? w * (0.5 + 0.44 * Math.sin(now * 0.23)) : this.aim!.x / this.s, ty = rest ? h * (0.84 + 0.08 * Math.sin(now * 0.41)) : this.aim!.y / this.s;
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1, gap = rest ? 0 : 26, pull = Math.max(0, d - gap) * 5;
    this.vx += ((dx / d) * pull - this.vx) * Math.min(1, dt * 5); this.vy += ((dy / d) * pull - this.vy) * Math.min(1, dt * 5);
    this.x += this.vx * dt; this.y += this.vy * dt;
    const want = Math.hypot(this.vx, this.vy) > 12 ? Math.atan2(this.vy, this.vx) : d > gap && !rest ? Math.atan2(dy, dx) : this.a;
    let da = want - this.a; da = Math.atan2(Math.sin(da), Math.cos(da)); this.a += da * Math.min(1, dt * 8);

    if ((this.next -= dt) < 0 && this.bugs.length < 4) {
      const l = Math.random() < 0.5, k = KINDS[Math.random() * KINDS.length | 0]; this.next = 2.5 + Math.random() * 4;
      this.bugs.push({ x: l ? -14 : w + 14, y: h * (0.12 + Math.random() * 0.7), vx: (l ? 1 : -1) * (12 + Math.random() * 20), vy: (Math.random() - 0.5) * 10, k, t: Math.random() * 9, hp: 1 });
    }
    g.clearRect(0, 0, w, h);
    for (const b of this.bugs) { b.t += dt; b.x += b.vx * dt; b.y += (b.vy + Math.sin(b.t * 2.2) * 14) * dt; const flap = (b.t * 7 | 0) & 1; this.pen.spr(b.k, b.x, b.y, { sy: flap ? 0.92 : 1, sx: 1, rot: Math.round(Math.sin(b.t * 1.3) * 2) * 0.2 }); }
    for (const s of this.shots) {
      s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
      for (const b of this.bugs) if (b.hp && Math.hypot(b.x - s.x, b.y - s.y) < 12) {
        b.hp = 0; s.t = 0; this.squashed++; this.sparks.burst(b.x, b.y, 34, 90); sfx("kill"); this.count();
        this.pops.push({ x: b.x, y: b.y, t: 0.7, s: "bigboom" }); try { localStorage.setItem("squashed", String(this.squashed)); } catch { /* fine */ }
      }
      const l = 5; for (let i = 0; i < l; i++) this.pen.rect(Math.round(s.x - (s.vx / 420) * i), Math.round(s.y - (s.vy / 420) * i), 2, 2, i < 2 ? { r: 1, g: 0.96, b: 0.8 } : { r: 1, g: 0.55, b: 0.15 });
    }
    this.shots = this.shots.filter((s) => s.t > 0 && s.x > -9 && s.x < w + 9 && s.y > -9 && s.y < h + 9);
    this.bugs = this.bugs.filter((b) => b.hp && b.x > -30 && b.x < w + 30);
    for (const p of this.pops) { p.t -= dt; this.pen.spr("bigboom" + Math.min(7, ((0.7 - p.t) * 13) | 0), p.x, p.y, { sx: 0.8 }); }
    this.pops = this.pops.filter((p) => p.t > 0.1);
    this.sparks.draw(g, dt);
    const c = Math.cos(this.a), s = Math.sin(this.a), burn = 5 + Math.hypot(this.vx, this.vy) * 0.05 + ((now * 30) & 1) * 2;
    for (let i = 0; i < burn; i++) this.pen.rect(Math.round(this.x - c * (9 + i)) - 1, Math.round(this.y - s * (9 + i)) - 1, i < 3 ? 3 : 2, i < 3 ? 3 : 2, i < burn / 2 ? { r: 1, g: 0.95, b: 0.7 } : { r: 1, g: 0.42, b: 0.12 });
    const bank = Math.max(-1, Math.min(1, da * 1.6)), name = bank < -0.45 ? "shipL2" : bank < -0.15 ? "shipL1" : bank > 0.45 ? "shipR2" : bank > 0.15 ? "shipR1" : "ship";
    if (sprite(name)) this.pen.spr(name, this.x, this.y, { rot: Math.round((this.a + Math.PI / 2) / 0.3927) * 0.3927 || 0.0001 }); else sprite("ship");
  }
}
