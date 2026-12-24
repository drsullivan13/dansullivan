import type { Pen } from "../game/gfx/boss";
import type { Draw } from "../game/gfx/renderer";

/** The game's sprites on a plain 2D canvas. Loads the PNGs the build made, tints and flashes them on demand. */
const images = new Map<string, HTMLImageElement>(), tints = new Map<string, HTMLCanvasElement>();
export function sprite(name: string): HTMLImageElement | null {
  let i = images.get(name);
  if (!i) { i = new Image(); i.src = `/sprites/${name}.png`; images.set(name, i); }
  return i.complete && i.naturalWidth ? i : null;
}
function dyed(name: string, i: HTMLImageElement, css: string, mode: "multiply" | "source-atop") {
  const key = name + css + mode; let c = tints.get(key);
  if (!c) {
    c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight;
    const g = c.getContext("2d")!; g.drawImage(i, 0, 0); g.globalCompositeOperation = mode; g.fillStyle = css; g.fillRect(0, 0, c.width, c.height);
    if (mode === "multiply") { g.globalCompositeOperation = "destination-in"; g.drawImage(i, 0, 0); }
    tints.set(key, c);
  }
  return c;
}
export class Canvas2DPen implements Pen {
  constructor(readonly g: CanvasRenderingContext2D) { g.imageSmoothingEnabled = false; }
  clear() { this.g.clearRect(0, 0, this.g.canvas.width, this.g.canvas.height); }
  spr(name: string, x: number, y: number, o: Draw = {}) {
    const i = sprite(name); if (!i) return;
    const g = this.g, w = i.naturalWidth * (o.sx ?? 1), h = i.naturalHeight * (o.sy ?? o.sx ?? 1);
    const dye = o.r !== undefined && (o.r < 1 || o.g! < 1 || o.b! < 1);
    const src = dye ? dyed(name, i, `rgb(${o.r! * 255 | 0} ${o.g! * 255 | 0} ${o.b! * 255 | 0})`, "multiply") : i;
    g.globalAlpha = o.a ?? 1;
    const put = (s: CanvasImageSource) => { if (o.rot) { g.save(); g.translate(x, y); g.rotate(o.rot); g.drawImage(s, -w / 2, -h / 2, w, h); g.restore(); } else g.drawImage(s, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h)); };
    put(src);
    if (o.flash) { g.globalAlpha = o.flash; put(dyed(name, i, "#fff6e0", "source-atop")); }
    g.globalAlpha = 1;
  }
  rect(x: number, y: number, w: number, h: number, o: Draw = {}) {
    this.g.fillStyle = `rgb(${(o.r ?? 1) * 255 | 0} ${(o.g ?? 1) * 255 | 0} ${(o.b ?? 1) * 255 | 0} / ${o.a ?? 1})`; this.g.fillRect(x, y, w, h);
  }
  // Halos are for the tube. On a page the planet behind does that job.
  glow() {}
}
/** Square sparks, shared by everything that pops. */
export class Sparks {
  private p: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [];
  burst(x: number, y: number, n: number, v: number, cols = ["#fff0a0", "#ffa02c", "#f0561d", "#b5241a"]) {
    for (let i = 0; i < n && this.p.length < 400; i++) { const a = Math.random() * 6.283, s = v * (0.3 + Math.random()); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0.35 + Math.random() * 0.5, c: cols[Math.random() * cols.length | 0] }); }
  }
  draw(g: CanvasRenderingContext2D, dt: number) {
    this.p = this.p.filter((q) => (q.t -= dt) > 0);
    for (const q of this.p) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - dt * 2.5; q.vy *= 1 - dt * 2.5; const s = q.t > 0.35 ? 2 : 1; g.fillStyle = q.c; g.fillRect(Math.round(q.x), Math.round(q.y), s, s); }
  }
  get busy() { return this.p.length > 0; }
}
