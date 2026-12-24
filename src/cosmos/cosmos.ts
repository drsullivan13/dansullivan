import { hex, RAMPS, type RampName } from "../game/art/palette";
import { FULL_VS, SPACE_FS, SPRITE_FS, SPRITE_VS, STAR_FS, STAR_VS, TAPE_FS, WORLD_FS, WORLD_VS } from "./shaders";
import { centre, ease, FOV, GAP, lerp, radius, WORLDS, type Pose, type Stop, type Vec, type World } from "./universe";

interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
interface Drifter extends Vec { home?: number; tex: string; size: number; rot: number; spin: number; orbit?: number }

const RAMP_ORDER: RampName[] = ["blue", "maroon", "cream", "fire", "teal", "purple", "green", "steel", "gold", "pasta"];
const MOOD: Record<World, [string, string]> = {
  arcade: ["#24407c", "#8c2038"], ocean: ["#0b4c55", "#148a84"], eye: ["#432068", "#b5241a"], paper: ["#571427", "#c4a985"], pasta: ["#7e2a0d", "#c9851a"],
  words: ["#24407c", "#3b68b0"], star: ["#8c2038", "#f0561d"], moon: ["#2c2f42", "#24407c"], city: ["#432068", "#3b68b0"],
};
const RING: Partial<Record<World, number>> = { pasta: 1, paper: 2, arcade: 3 };
/** Sauce, chunks and swirl, as palette ramps, for each flavour of food planet. */
const SAUCE: [RampName, RampName, RampName][] = [["fire", "maroon", "pasta"], ["green", "teal", "cream"], ["maroon", "purple", "cream"], ["pasta", "gold", "cream"], ["gold", "fire", "green"], ["maroon", "fire", "gold"]];
const STARS = 1100;
const BUGS = ["mite1_0", "moth2_0", "wasp3_0", "beetle5_0", "mite4_0", "moth4_0", "wasp4_0", "beetle4_0", "roach0"];

/**
 * The universe behind every page. One low-resolution WebGL2 canvas that outlives
 * navigations, and a camera that whatever page you are on can steer.
 */
export class Cosmos {
  private gl!: WebGL2RenderingContext;
  private progs!: Record<"space" | "star" | "world" | "sprite" | "tape", Prog>;
  private quad!: WebGLVertexArrayObject; private stars!: WebGLVertexArrayObject;
  private fb!: WebGLFramebuffer; private field!: WebGLTexture;
  private tex = new Map<string, { t: WebGLTexture; w: number; h: number }>();
  private pal: Float32Array;
  private drift: Drifter[] = [];
  private from: Pose | null = null; private blend = 1; private span = 1.4;
  private pilot: () => Pose = () => ({ x: 0, y: 0, z: 90, roll: 0 });
  private vel = 0; private lost = false; private blinkAt = 4; private lid = 1;
  private w = 0; private h = 0; private px = 3;
  cam: Pose = { x: 0, y: 0, z: 90, roll: 0 };
  /** Pointer, -1..1 from the middle of the screen. */
  look = { x: 0, y: 0 }; private eye = { x: 0, y: 0 };
  /** The planet you are parked at. Its guardian is on the page, so it is not also in orbit. */
  host = -1;
  t = 0; aspect = 1.6; tape = 0;

  constructor(readonly canvas: HTMLCanvasElement, readonly stops: Stop[], readonly calm: boolean) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;
    this.pal = new Float32Array(RAMP_ORDER.flatMap((r) => RAMPS[r].flat()).map((v) => v / 255));
    this.populate();
    this.setup();
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener("webglcontextrestored", () => { this.tex.clear(); this.setup(); this.lost = false; });
  }

  private populate() {
    let s = 41; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    this.stops.forEach((stop, i) => {
      if (stop.boss) this.drift.push({ ...centre(i), home: i, tex: `boss${stop.boss}`, size: 7, rot: 0, spin: 0, orbit: radius(stop) * 1.75 });
      // A loose swarm fills the gap to the next stop
      for (let k = 0; k < 5; k++) this.drift.push({ x: (r() - 0.5) * 34, y: (r() - 0.5) * 24, z: -GAP * (i + 0.35 + r() * 0.5), tex: BUGS[Math.floor(r() * BUGS.length)], size: 1.5 + r() * 1.2, rot: r() * 6, spin: (r() - 0.5) * 0.8 });
    });
  }

  private prog(vs: string, fs: string, names: string): Prog {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    }
    gl.bindAttribLocation(p, 0, "p"); gl.bindAttribLocation(p, 1, "a"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    return { p, u: Object.fromEntries(names.split(" ").map((n) => [n, gl.getUniformLocation(p, n)])) };
  }
  private setup() {
    const gl = this.gl;
    this.progs = {
      space: this.prog(FULL_VS, SPACE_FS, "res cam moodA moodB roll warp"),
      star: this.prog(STAR_VS, STAR_FS, "res cam f roll streak"),
      world: this.prog(WORLD_VS, WORLD_FS, "rect res f roll t r seed open fog c look kind ring sauce pal"),
      sprite: this.prog(SPRITE_VS, SPRITE_FS, "res at size rot tex dim"),
      tape: this.prog(FULL_VS, TAPE_FS, "tex res tape t"),
    };
    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = () => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return v; };
    this.quad = vao(); this.stars = vao();
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()!); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: STARS * 4 }, r), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    this.field = gl.createTexture()!; this.fb = gl.createFramebuffer()!; this.w = 0;
    this.resize();
  }
  resize() {
    const gl = this.gl, W = innerWidth, H = innerHeight;
    this.px = Math.max(2, Math.min(4, Math.round(Math.min(W, H) / 260)));
    const w = Math.ceil(W / this.px), h = Math.ceil(H / this.px);
    this.aspect = w / h;
    if (w === this.w && h === this.h) return;
    this.w = this.canvas.width = w; this.h = this.canvas.height = h;
    this.canvas.style.width = `${w * this.px}px`; this.canvas.style.height = `${h * this.px}px`;
    gl.bindTexture(gl.TEXTURE_2D, this.field); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.sampling();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.field, 0);
  }
  private sampling() { const gl = this.gl; for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); }
  private sprite(name: string) {
    const got = this.tex.get(name); if (got) return got.w ? got : null;
    const gl = this.gl, slot = { t: gl.createTexture()!, w: 0, h: 0 }, im = new Image();
    this.tex.set(name, slot);
    im.onload = () => { if (this.tex.get(name) !== slot) return; gl.bindTexture(gl.TEXTURE_2D, slot.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); this.sampling(); slot.w = im.naturalWidth; slot.h = im.naturalHeight; };
    im.src = `/sprites/${name}.png`;
    return null;
  }

  /** Hand the camera to a new pilot. It glides there from wherever it is now. */
  steer(pilot: () => Pose, seconds = 1.5) {
    this.pilot = pilot;
    if (this.calm || seconds <= 0) { this.blend = 1; return; }
    this.from = { ...this.cam }; this.blend = 0; this.span = seconds;
  }
  /** Same destination, new owner: keep the flight that is already under way. */
  handover(pilot: () => Pose) { this.pilot = pilot; }
  /** World units a second along the timeline. Negative is into the past. */
  get speed() { return this.vel; }
  /** Pixel offset of a planet from the middle of the screen. */
  screen(i: number) { const q = this.project(centre(i), this.cam) ?? { x: 0, y: 0 }; return { x: (q.x * innerWidth) / 2, y: (-q.y * innerHeight) / 2 }; }
  get flying() { return this.blend < 1 || Math.abs(this.vel) > 1; }

  frame(dt: number) {
    this.t += dt;
    const want = this.pilot(), was = this.cam.z;
    if (this.blend < 1 && this.from) { this.blend = Math.min(1, this.blend + dt / this.span); this.cam = lerp(this.from, want, ease(this.blend)); } else this.cam = want;
    // Never fly through a planet: slide around it
    this.stops.forEach((s, i) => {
      const c = centre(i), r = radius(s) * 1.3, dx = this.cam.x - c.x, dy = this.cam.y - c.y, dz = this.cam.z - c.z, d = Math.hypot(dx, dy, dz);
      if (d < r) { const need = Math.sqrt(Math.max(0, r * r - dz * dz)), l = Math.hypot(dx, dy) || 1; this.cam = { ...this.cam, x: c.x + (dx / l) * need, y: c.y + (dy / l) * need }; }
    });
    const v = (this.cam.z - was) / Math.max(dt, 0.001);
    this.vel += (v - this.vel) * Math.min(1, dt * 9);
    this.tape = this.calm ? 0 : Math.max(0, Math.min(1, (Math.abs(this.vel) - 55) / 170));
    this.eye.x += (this.look.x - this.eye.x) * Math.min(1, dt * 7); this.eye.y += (this.look.y - this.eye.y) * Math.min(1, dt * 7);
    if (this.t > this.blinkAt + 0.22) this.blinkAt = this.t + 2.5 + Math.random() * 5;
    this.lid = this.t > this.blinkAt ? Math.abs((this.t - this.blinkAt) / 0.11 - 1) : 1;
    this.draw();
  }

  /** Where a point in space lands on screen: -1..1 both ways, plus depth. */
  private project(p: Vec, cam: Pose) {
    const z = cam.z - p.z; if (z < 0.5) return null;
    const x = ((p.x - cam.x) / z) * FOV, y = ((p.y - cam.y) / z) * FOV, c = Math.cos(cam.roll), s = Math.sin(cam.roll);
    return { x: (c * x - s * y) / this.aspect, y: s * x + c * y, z };
  }

  private draw() {
    if (this.lost) return;
    const gl = this.gl, P = this.progs, idle = this.calm ? 0 : 1;
    const cam: Pose = { ...this.cam, x: this.cam.x + this.eye.x * 0.9 * idle, y: this.cam.y + (this.eye.y * 0.6 + Math.sin(this.t * 0.5) * 0.25) * idle, roll: this.cam.roll + Math.max(-0.12, Math.min(0.12, this.vel * 0.0004)) };
    // Mood is whatever you are nearest to
    const at = Math.max(0, Math.min(this.stops.length - 1, (GAP * 0.4 - cam.z) / GAP)), a = Math.floor(at), k = ease(at - a);
    const mood = (n: 0 | 1) => { const p = hex(MOOD[this.stops[a].world][n]), q = hex(MOOD[this.stops[Math.min(a + 1, this.stops.length - 1)].world][n]); return p.map((v, i) => (v + (q[i] - v) * k) / 255) as [number, number, number]; };
    const common = (p: Prog) => { gl.useProgram(p.p); gl.uniform2f(p.u.res, this.w, this.h); if (p.u.roll) gl.uniform1f(p.u.roll, cam.roll); if (p.u.cam) gl.uniform3f(p.u.cam, cam.x, cam.y, cam.z); if (p.u.f) gl.uniform1f(p.u.f, FOV); };

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.w, this.h); gl.disable(gl.BLEND);
    gl.bindVertexArray(this.quad);
    common(P.space); gl.uniform3fv(P.space.u.moodA, mood(0)); gl.uniform3fv(P.space.u.moodB, mood(1)); gl.uniform1f(P.space.u.warp, this.tape);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.stars);
    common(P.star); gl.uniform1f(P.star.u.streak, this.calm ? 0 : Math.max(-26, Math.min(26, this.vel * 0.085)));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, STARS);

    // Far to near, so nothing needs a depth buffer
    gl.bindVertexArray(this.quad);
    const list: { z: number; go: () => void }[] = [];
    this.stops.forEach((s, i) => { const c = centre(i), z = cam.z - c.z; if (z > -radius(s) && z < 330) list.push({ z, go: () => this.world(s, i, c, cam, common) }); });
    for (const d of this.drift) {
      if (d.home === this.host) continue;
      const an = this.t * 0.35 * idle + d.z, p = d.orbit ? { x: d.x + Math.cos(an) * d.orbit, y: d.y + Math.sin(an * 0.7) * d.orbit * 0.3, z: d.z + Math.sin(an) * d.orbit } : { x: d.x + Math.sin(this.t * 0.3 + d.rot) * 1.5 * idle, y: d.y + Math.cos(this.t * 0.24 + d.rot) * idle, z: d.z };
      const q = this.project(p, cam); if (!q || q.z > 190 || Math.abs(q.x) > 1.5 || Math.abs(q.y) > 1.6) continue;
      list.push({ z: q.z, go: () => {
        const tx = this.sprite(d.tex); if (!tx) return;
        common(P.sprite); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx.t); gl.uniform1i(P.sprite.u.tex, 0);
        const hpx = ((d.size * FOV) / q.z) * this.h * 0.5; gl.uniform2f(P.sprite.u.size, (hpx * tx.w) / tx.h, hpx); gl.uniform2f(P.sprite.u.at, q.x, q.y);
        gl.uniform1f(P.sprite.u.rot, d.orbit ? Math.sin(this.t) * 0.08 * idle : d.rot + this.t * d.spin * idle); gl.uniform1f(P.sprite.u.dim, Math.max(0.3, Math.min(1, 1.35 - q.z / 110)));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } });
    }
    list.sort((p, q) => q.z - p.z).forEach((l) => l.go());

    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    common(P.tape); gl.uniform1f(P.tape.u.tape, this.tape); gl.uniform1f(P.tape.u.t, this.t % 100);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.field); gl.uniform1i(P.tape.u.tex, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private world(s: Stop, i: number, c: Vec, cam: Pose, common: (p: Prog) => void) {
    const gl = this.gl, p = this.progs.world, r = radius(s), z = cam.z - c.z, ring = s.flavour ? 0 : RING[s.world] ?? 0, reach = r * (ring ? 2.2 : s.world === "star" ? 1.9 : 1.25);
    let x0 = -1, y0 = -1, x1 = 1, y1 = 1;
    if (z > reach * 1.4) {
      const q = this.project(c, cam)!, e = (reach / (z - reach)) * FOV * 1.05;
      x0 = Math.max(-1, q.x - e / this.aspect); x1 = Math.min(1, q.x + e / this.aspect); y0 = Math.max(-1, q.y - e); y1 = Math.min(1, q.y + e);
      if (x0 >= x1 || y0 >= y1) return;
    }
    common(p);
    gl.uniform4f(p.u.rect, x0, y0, x1, y1); gl.uniform3f(p.u.c, c.x - cam.x, c.y - cam.y, -z); gl.uniform1f(p.u.r, r); gl.uniform1f(p.u.fog, Math.max(0, Math.min(0.72, (z - (this.aspect > 1.05 ? 62 : 118)) / 90))); gl.uniform1f(p.u.t, this.calm ? 3 : this.t);
    gl.uniform1f(p.u.seed, (i * 1.37) % 3); gl.uniform1i(p.u.kind, WORLDS.indexOf(s.world)); gl.uniform1i(p.u.ring, ring); const [a, b, d] = SAUCE[s.flavour ?? 0].map((n) => RAMP_ORDER.indexOf(n)); gl.uniform3i(p.u.sauce, a, b, d); gl.uniform3fv(p.u.pal, this.pal);
    if (s.world === "eye") {
      const q = this.project(c, cam), lx = (this.eye.x - (q?.x ?? 0)) * this.aspect, ly = this.eye.y - (q?.y ?? 0), l = Math.hypot(lx, ly, 1.1);
      gl.uniform3f(p.u.look, lx / l, ly / l, 1.1 / l); gl.uniform1f(p.u.open, 0.08 + 0.7 * this.lid);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
