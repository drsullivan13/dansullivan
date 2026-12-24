import { GLYPHS, glyph } from "../art/font";
import type { Img } from "../art/sculpt";
import { buildSprites } from "../art/sprites";
import { H, W } from "../sim/types";
import { BG_FS, BLUR_FS, BRIGHT_FS, CRT_FS, QUAD_VS, SPRITE_FS, SPRITE_VS } from "./shaders";

const ATLAS = 1024, FLOATS = 16, MAX = 3000;
interface Rect { x: number; y: number; w: number; h: number }
interface Target { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }
interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }

export interface Draw { rot?: number; sx?: number; sy?: number; a?: number; flash?: number; add?: number; dis?: number; r?: number; g?: number; b?: number }
const NONE: Draw = {};

export interface Post {
  t: number; scroll: number; danger: number; warp: number; mode: number; prev: number; blend: number;
  crt: number; tape: number; hit: number; flash: number; fade: number; shakeX: number; shakeY: number; waves: Float32Array;
}

export class Renderer {
  private gl: WebGL2RenderingContext;
  private rects = new Map<string, Rect>();
  private inst = new Float32Array(MAX * FLOATS);
  private n = 0;
  private ibo!: WebGLBuffer;
  private quadVao!: WebGLVertexArrayObject; private spriteVao!: WebGLVertexArrayObject;
  private sprite!: Prog; private bg!: Prog; private bright!: Prog; private blur!: Prog; private crt!: Prog;
  private atlas!: WebGLTexture;
  private field!: Target; private g1!: Target; private g2!: Target;
  private sprites: Record<string, Img>;
  lost = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;
    this.sprites = buildSprites();
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener("webglcontextrestored", () => { this.setup(); this.lost = false; });
    this.setup();
  }

  private setup() {
    const gl = this.gl;
    this.sprite = this.prog(SPRITE_VS, SPRITE_FS, ["res", "atlas"]);
    this.bg = this.prog(QUAD_VS, BG_FS, ["t", "scroll", "danger", "warp", "mode", "prev", "blend"]);
    this.bright = this.prog(QUAD_VS, BRIGHT_FS, ["src"]);
    this.blur = this.prog(QUAD_VS, BLUR_FS, ["src", "dir"]);
    this.crt = this.prog(QUAD_VS, CRT_FS, ["src", "glow", "outRes", "shake", "t", "crt", "tape", "hit", "flash", "fade", "wave"]);

    const quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.quadVao = gl.createVertexArray()!; gl.bindVertexArray(this.quadVao);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.spriteVao = gl.createVertexArray()!; gl.bindVertexArray(this.spriteVao);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ibo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ARRAY_BUFFER, this.inst.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
    gl.bindVertexArray(null);

    this.field = this.target(W, H, gl.LINEAR);
    this.g1 = this.target(W / 2, H / 2, gl.LINEAR); this.g2 = this.target(W / 2, H / 2, gl.LINEAR);
    this.atlas = this.pack();
  }

  private prog(vs: string, fs: string, names: string[]): Prog {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s);
    }
    ["p", "a", "b", "c", "d"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    return { p, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) };
  }

  private target(w: number, h: number, filter: number): Target {
    const gl = this.gl, tex = gl.createTexture()!, fb = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fb, tex, w, h };
  }

  private pack(): WebGLTexture {
    const gl = this.gl, px = new Uint8Array(ATLAS * ATLAS * 4);
    const all: [string, Img][] = [...Object.entries(this.sprites), ...GLYPHS.map((c): [string, Img] => ["$" + c, glyph(c)])];
    all.sort((a, b) => b[1].h - a[1].h);
    let x = 1, y = 1, row = 0;
    for (const [name, im] of all) {
      if (x + im.w + 1 > ATLAS) { x = 1; y += row + 1; row = 0; }
      for (let r = 0; r < im.h; r++) px.set(im.data.subarray(r * im.w * 4, (r + 1) * im.w * 4), ((y + r) * ATLAS + x) * 4);
      this.rects.set(name, { x, y, w: im.w, h: im.h });
      x += im.w + 1; row = Math.max(row, im.h);
    }
    if (y + row > ATLAS) throw new Error("sprite atlas overflow");
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ATLAS, ATLAS, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    return tex;
  }

  /** Browsers only allow so many live contexts, so hand this one back. */
  close() { this.lost = true; this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }

  begin() { this.n = 0; }

  /** Queue a sprite centred on x, y. Unrotated sprites snap to the pixel grid. */
  spr(name: string, x: number, y: number, o: Draw = NONE) {
    const r = this.rects.get(name);
    if (!r || this.n >= MAX) return;
    const w = r.w * (o.sx ?? 1), h = r.h * (o.sy ?? o.sx ?? 1);
    if (!o.rot) { x = Math.round(x - w / 2) + w / 2; y = Math.round(y - h / 2) + h / 2; }
    const i = this.n++ * FLOATS, f = this.inst;
    f[i] = x; f[i + 1] = y; f[i + 2] = w; f[i + 3] = h;
    f[i + 4] = r.x; f[i + 5] = r.y; f[i + 6] = r.w; f[i + 7] = r.h;
    f[i + 8] = o.r ?? 1; f[i + 9] = o.g ?? 1; f[i + 10] = o.b ?? 1; f[i + 11] = o.a ?? 1;
    f[i + 12] = o.rot ?? 0; f[i + 13] = o.flash ?? 0; f[i + 14] = o.add ?? 0; f[i + 15] = o.dis ?? 0;
  }
  rect(x: number, y: number, w: number, h: number, o: Draw = NONE) {
    this.spr("px", x + w / 2, y + h / 2, { ...o, sx: w / 4, sy: h / 4 });
  }
  glow(x: number, y: number, size: number, r: number, g: number, b: number, a = 1) {
    this.spr("glow", x, y, { sx: size / 32, r, g, b, a, add: 1 });
  }
  textWidth(s: string, k = 1) { return s.length * 7 * k; }
  text(s: string, x: number, y: number, o: Draw & { k?: number; align?: 0 | 0.5 | 1; shadow?: boolean } = {}) {
    s = s.toUpperCase();
    const k = o.k ?? 1, x0 = Math.round(x - this.textWidth(s, k) * (o.align ?? 0));
    if (o.shadow !== false) for (let i = 0; i < s.length; i++) if (s[i] !== " ") this.spr("$" + s[i], x0 + (i * 7 + 4.5) * k, y + 5 * k, { sx: k, r: 0.05, g: 0.03, b: 0.08, a: o.a });
    for (let i = 0; i < s.length; i++) if (s[i] !== " ") this.spr("$" + s[i], x0 + (i * 7 + 3.5) * k, y + 4 * k, { ...o, sx: k });
  }

  resize(cssW: number, cssH: number) {
    const d = Math.min(3, window.devicePixelRatio || 1), w = Math.round(cssW * d), h = Math.round(cssH * d);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  private pass(p: Prog, to: Target | null, tex?: WebGLTexture) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null);
    gl.viewport(0, 0, to ? to.w : this.canvas.width, to ? to.h : this.canvas.height);
    gl.useProgram(p.p);
    if (tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(p.u.src, 0); }
  }

  end(o: Post) {
    if (this.lost) return;
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.quadVao);
    this.pass(this.bg, this.field);
    for (const k of ["t", "scroll", "danger", "warp", "blend"] as const) gl.uniform1f(this.bg.u[k], o[k]);
    gl.uniform1i(this.bg.u.mode, o.mode); gl.uniform1i(this.bg.u.prev, o.prev);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.sprite.p);
    gl.bindVertexArray(this.spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.inst, 0, this.n * FLOATS);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.uniform1i(this.sprite.u.atlas, 0); gl.uniform2f(this.sprite.u.res, W, H);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.disable(gl.BLEND);

    gl.bindVertexArray(this.quadVao);
    this.pass(this.bright, this.g1, this.field.tex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    for (let i = 0; i < 2; i++) {
      this.pass(this.blur, this.g2, this.g1.tex); gl.uniform2f(this.blur.u.dir, (1 + i) / this.g1.w, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      this.pass(this.blur, this.g1, this.g2.tex); gl.uniform2f(this.blur.u.dir, 0, (1 + i) / this.g1.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const u = this.crt.u;
    this.pass(this.crt, null, this.field.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.g1.tex); gl.uniform1i(u.glow, 1);
    gl.uniform2f(u.outRes, this.canvas.width, this.canvas.height); gl.uniform2f(u.shake, o.shakeX, o.shakeY);
    gl.uniform1f(u.t, o.t % 100); for (const k of ["crt", "tape", "hit", "flash", "fade"] as const) gl.uniform1f(u[k], o[k]);
    gl.uniform4fv(u.wave, o.waves);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
