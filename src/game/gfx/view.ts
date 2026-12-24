import { SECTORS } from "../sim/data";
import {
  B_NEEDLE, B_PAPER, BAGE, BKIND, BS, BVX, BVY, BX, BY, CRIT_TICKS, H, MAX_CELLS, SS, W, type Boss, type GameEvent,
} from "../sim/types";
import type { World } from "../sim/world";
import type { Post, Renderer } from "./renderer";

const P = 9; // x y vx vy life max r g b
const MAXP = 700;
interface Burst { x: number; y: number; t: number; big: boolean; k: number }
interface Pop { x: number; y: number; t: number; text: string; big: boolean }

export interface ViewOptions { crt: boolean; flashes: boolean; shake: boolean }

/**
 * Everything you see that the simulation doesn't care about: sparks, shake,
 * shockwaves, squash, HUD. Uses Math.random freely because none of it can
 * affect a run.
 */
export class View {
  private parts = new Float32Array(MAXP * P); private np = 0;
  private bursts: Burst[] = []; private pops: Pop[] = [];
  private waves: { x: number; y: number; r: number; a: number }[] = [];
  private shake = 0; private hit = 0; private flash = 0; private tape = 0; private danger = 0;
  private bg = 0; private bgPrev = 0; private bgBlend = 1;
  private shown = 0; private multPop = 0; private cellPop = 0; private bossShown = 1;
  private lastShield = -1; private shieldPop = 0;
  scroll = 0; warp = 0; fade = 1; t = 0;
  /** Ticks to hold the picture still. The app honours this. */
  hitstop = 0;
  /** 1 is real time. The app honours this too. */
  slow = 1;

  constructor(private r: Renderer, readonly opt: ViewOptions) {}

  reset() { this.np = 0; this.bursts = []; this.pops = []; this.waves = []; this.shown = 0; this.bossShown = 1; this.slow = 1; this.hitstop = 0; this.lastShield = -1; }

  backdrop(n: number) { if (n !== this.bg) { this.bgPrev = this.bg; this.bg = n; this.bgBlend = 0; } }

  private spark(x: number, y: number, vx: number, vy: number, life: number, r: number, g: number, b: number) {
    if (this.np >= MAXP) return;
    this.parts.set([x, y, vx, vy, life, life, r, g, b], this.np++ * P);
  }
  private spray(x: number, y: number, n: number, v: number, life: number, cols: number[][]) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = v * (0.3 + Math.random()), c = cols[(Math.random() * cols.length) | 0];
      this.spark(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.5 + Math.random() * 0.7), c[0], c[1], c[2]);
    }
  }
  private wave(x: number, y: number, a: number) { this.waves.push({ x, y, r: 4, a }); if (this.waves.length > 4) this.waves.shift(); }

  on(ev: GameEvent, w: World) {
    const FIRE = [[1, 0.95, 0.7], [1, 0.7, 0.2], [1, 0.38, 0.12], [0.75, 0.15, 0.2]], COOL = [[1, 1, 1], [0.72, 0.86, 1], [0.35, 0.6, 1]], MINT = [[0.76, 1, 0.88], [0.24, 0.8, 0.68]];
    switch (ev.e) {
      case "spark": this.spray(ev.x, ev.y, 2, 1.4, 9, COOL); break;
      case "kill":
        this.bursts.push({ x: ev.x, y: ev.y, t: 0, big: ev.size > 1.5 || ev.kind === "beetle", k: 1 });
        this.spray(ev.x, ev.y, 12, 2.4, 26, FIRE);
        if (ev.score >= 400) this.pops.push({ x: ev.x, y: ev.y - 6, t: 0, text: String(ev.score), big: false });
        if (ev.kind === "beetle" || ev.kind === "crate" || ev.kind === "leak") { this.wave(ev.x, ev.y, 0.5); this.shake += 2; this.hitstop = 2; }
        break;
      case "graze": this.spray(ev.x, ev.y, 2, 0.9, 12, MINT); break;
      case "power": this.pops.push({ x: ev.x, y: ev.y - 10, t: 0, text: ev.kind === "power" ? "POWER UP" : ev.kind === "shield" ? "SHIELD +1" : "ROLLBACK +1", big: false }); this.spray(ev.x, ev.y, 14, 2, 24, MINT); this.wave(ev.x, ev.y, 0.35); break;
      case "crit": this.hit = 1; this.shake += 4; this.wave(ev.x, ev.y, 0.8); break;
      case "hurt": this.bursts.push({ x: ev.x, y: ev.y, t: 0, big: true, k: 0.8 }); this.spray(ev.x, ev.y, 34, 3.4, 40, FIRE); this.shake += 9; this.flash = 0.35; this.wave(ev.x, ev.y, 1.2); break;
      case "death":
        for (let i = 0; i < 5; i++) this.bursts.push({ x: ev.x + (Math.random() - 0.5) * 30, y: ev.y + (Math.random() - 0.5) * 30, t: -i * 6, big: true, k: 1 });
        this.spray(ev.x, ev.y, 90, 4, 70, FIRE.concat(COOL)); this.shake += 14; this.flash = 0.7; this.wave(ev.x, ev.y, 1.8); this.slow = 0.25; break;
      case "chain": this.multPop = 1; break;
      case "cell": this.cellPop = 1; break;
      case "rewind": this.tape = 1; this.pops = []; this.np = 0; this.bursts = []; break;
      case "rewindEnd": this.flash = 0.25; this.wave(ev.x, ev.y, 1.3); this.spray(ev.x, ev.y, 26, 2.6, 30, COOL); this.pops.push({ x: ev.x, y: ev.y - 20, t: 0, text: "ROLLED BACK", big: false }); break;
      case "echoEnd": this.spray(ev.x, ev.y, 22, 1.8, 26, COOL); break;
      case "wipe": this.wave(ev.x, ev.y, 1); break;
      case "partDown": this.bursts.push({ x: ev.x, y: ev.y, t: 0, big: true, k: 0.7 }); this.spray(ev.x, ev.y, 26, 3, 34, FIRE); this.shake += 4; this.hitstop = 3; break;
      case "bossPhase": this.shake += 8; this.flash = 0.3; this.wave(ev.x, ev.y, 1.5); this.spray(ev.x, ev.y, 50, 3.6, 44, FIRE); this.hitstop = 8; break;
      case "bossDying": this.shake += 10; this.flash = 0.6; this.hitstop = 16; this.slow = 0.35; this.wave(ev.x, ev.y, 1.8); break;
      case "bossDead":
        for (let i = 0; i < 9; i++) this.bursts.push({ x: ev.x + (Math.random() - 0.5) * 80, y: ev.y + (Math.random() - 0.5) * 60, t: -i * 3, big: true, k: 1 });
        this.spray(ev.x, ev.y, 200, 5, 90, FIRE); this.shake += 18; this.flash = 0.9; this.wave(ev.x, ev.y, 2.6);
        this.pops.push({ x: ev.x, y: ev.y, t: 0, text: String(ev.score), big: true }); break;
      case "shot": if (!ev.echo) this.spark(ev.x + (Math.random() - 0.5) * 6, ev.y, (Math.random() - 0.5) * 0.6, -1, 5, 1, 0.9, 0.6); break;
    }
    void w;
  }

  /** Advance cosmetics by one 60 Hz tick. */
  tick(w: World | null) {
    this.t += 1 / 60;
    const pace = w?.rewinding ? -5 : w?.s.player.crit ? 0.1 : 1;
    this.scroll += pace * (1 + this.warp * 10);
    this.bgBlend = Math.min(1, this.bgBlend + 0.02);
    this.shake *= 0.86; if (this.shake < 0.3) this.shake = 0;
    this.hit *= 0.93; this.flash *= 0.86; this.multPop *= 0.88; this.cellPop *= 0.94; this.shieldPop *= 0.95;
    if (!w?.rewinding) this.tape *= 0.86; if (this.tape < 0.02) this.tape = 0;
    if (this.slow < 1) this.slow = Math.min(1, this.slow + 0.008);
    const hot = w?.s.mode === "warning" || (w?.s.boss?.phase === 2 && !w.s.boss.dying);
    this.danger += ((hot ? 1 : 0) - this.danger) * 0.04;
    const a = this.parts;
    for (let i = this.np - 1; i >= 0; i--) {
      const o = i * P;
      a[o] += a[o + 2]; a[o + 1] += a[o + 3]; a[o + 2] *= 0.95; a[o + 3] = a[o + 3] * 0.95 + 0.02;
      if (--a[o + 4] <= 0) { this.np--; a.copyWithin(o, this.np * P, this.np * P + P); }
    }
    for (const b of this.bursts) b.t++;
    this.bursts = this.bursts.filter((b) => b.t < 26);
    for (const p of this.pops) { p.t++; p.y -= 0.35 * Math.max(0, 1 - p.t / 40); }
    this.pops = this.pops.filter((p) => p.t < (p.big ? 100 : 46));
    for (const v of this.waves) { v.r += 5; v.a *= 0.93; }
    this.waves = this.waves.filter((v) => v.a > 0.04);
    if (w) {
      this.shown += (w.s.score - this.shown) * 0.2; if (Math.abs(w.s.score - this.shown) < 3) this.shown = w.s.score;
      const b = w.s.boss; if (b) { const f = Math.min(b.hp / b.maxHp, b.age / 80); this.bossShown += (f - this.bossShown) * 0.12; } else this.bossShown = 0;
      if (this.lastShield !== w.s.player.shield) { this.lastShield = w.s.player.shield; this.shieldPop = 1; }
      if (b?.dying && b.dying % 7 === 0) { this.bursts.push({ x: b.x + (Math.random() - 0.5) * 60, y: b.y + (Math.random() - 0.5) * 44, t: 0, big: Math.random() < 0.4, k: 1 }); this.shake += 1.6; }
      const p = w.s.player;
      if (p.alive && !w.rewinding && !p.crit) this.spark(p.x + (Math.random() - 0.5) * 3, p.y + 11, (Math.random() - 0.5) * 0.4, 1.6, 8, 1, 0.5 + Math.random() * 0.3, 0.15);
    }
  }

  /** `alpha` is how far we are between ticks; movers are extrapolated so 120 Hz screens get 120 Hz motion. */
  draw(w: World | null, alpha: number, o: { hud: boolean; logo?: number; hint?: boolean }) {
    const r = this.r;
    r.begin();
    if (w) this.world(w, w.rewinding || w.s.player.crit ? 0 : alpha);
    for (const b of this.bursts) if (b.t >= 0) {
      const f = Math.min(7, Math.floor(b.t / 3.2));
      r.glow(b.x, b.y, (b.big ? 110 : 56) * b.k, 1, 0.5, 0.18, Math.max(0, 0.7 - b.t / 26));
      r.spr((b.big ? "bigboom" : "boom") + f, b.x, b.y, { sx: b.k === 1 ? 1 : b.k });
    }
    const a = this.parts;
    for (let i = 0; i < this.np; i++) {
      const q = i * P, l = a[q + 4] / a[q + 5], s = l > 0.5 ? 2 : 1;
      r.rect(Math.round(a[q]), Math.round(a[q + 1]), s, s, { r: a[q + 6], g: a[q + 7], b: a[q + 8], a: Math.min(1, l * 2) });
    }
    for (const p of this.pops) r.text(p.text, p.x < 40 ? 40 : p.x > W - 40 ? W - 40 : p.x, p.y, { align: 0.5, k: p.big ? 2 : 1, a: Math.min(1, (p.big ? 100 : 46) / 12 - p.t / 12), r: 1, g: 0.92, b: 0.6 });
    if (w && o.hud) this.hud(w);
    if (o.logo) this.logo(o.logo);

    const s = this.opt.shake ? Math.min(9, this.shake) : 0, wv = new Float32Array(16);
    this.waves.forEach((v, i) => wv.set([v.x / W, v.y / H, v.r, v.a], i * 4));
    const k = this.opt.flashes ? 1 : 0.15;
    const post: Post = {
      t: this.t, scroll: this.scroll, danger: this.danger, warp: this.warp, mode: this.bg, prev: this.bgPrev, blend: this.bgBlend,
      crt: this.opt.crt ? 1 : 0, tape: this.tape * (this.opt.flashes ? 1 : 0.35), hit: this.hit * k, flash: this.flash * k, fade: this.fade,
      shakeX: Math.round((Math.random() - 0.5) * s), shakeY: Math.round((Math.random() - 0.5) * s), waves: wv,
    };
    r.end(post);
  }

  private logo(k: number) {
    const r = this.r, y = 84 + Math.sin(this.t * 1.4) * 3 - (1 - k) * 120;
    r.glow(W / 2, y, 250, 0.9, 0.3, 0.1, 0.34);
    r.spr("logo", W / 2, y);
    // A glint crossing the chrome
    const g = (this.t * 0.34) % 1.6;
    if (g < 1) for (let i = 0; i < 5; i++) r.glow(18 + g * 210, y - 18 + i * 9, 20, 1, 1, 0.9, 0.28 * Math.sin(g * Math.PI));
  }

  private world(w: World, al: number) {
    const r = this.r, s = w.s, p = s.player, tk = s.tick, sec = w.sector;
    // Pickups sit under everything
    for (const k of s.pickups) {
      const x = k.x + k.vx * al, y = k.y + k.vy * al;
      if (k.kind === "bit") { r.glow(x, y, 14, 0.15, 0.7, 0.5, 0.5); r.spr("bit", x, y, { flash: (k.t >> 2) % 6 === 0 ? 1 : 0 }); }
      else { r.glow(x, y, 44, 0.9, 0.6, 0.3, 0.35 + Math.sin(k.t * 0.15) * 0.15); r.spr(k.kind, x, y + Math.sin(k.t * 0.1) * 1.5); }
    }
    const b = s.boss;
    if (b) this.boss(w, b, al);

    for (const e of s.enemies) {
      if (e.t < 0 && e.phase === 0) continue;
      const vx = e.x - e.px, vy = e.y - e.py, jump = Math.abs(vx) + Math.abs(vy) > 20;
      const x = e.x + (jump ? 0 : vx * al), y = e.y + (jump ? 0 : vy * al), f = ((tk + e.id * 5) >> 3) & 1;
      const fl = e.flash > 2 ? 0.8 : 0;
      const turning = e.phase === 0 || e.phase === 1 || e.phase === 3 || e.phase === 4;
      // Insects point where they fly, snapped to sixteen headings like the old hardware
      let rot = 0;
      if (turning && !jump && Math.hypot(vx, vy) > 0.6 && sec !== 4 && (e.kind === "mite" || e.kind === "moth" || e.kind === "wasp" || e.kind === "roach"))
        rot = Math.round((Math.atan2(vy, vx) - Math.PI / 2) / 0.3927) * 0.3927;
      switch (e.kind) {
        case "mite": case "moth": case "wasp": case "beetle": r.spr(`${e.kind}${sec}_${f}`, x, y, { rot, flash: fl }); break;
        case "roach": r.spr(`roach${f}`, x, y, { rot, flash: fl }); break;
        case "heisen": { const h = w.hidden(e); r.spr(`heisen${f}`, x, y, { flash: fl, dis: h ? 0.88 : 0, a: h ? 0.7 : 1 }); break; }
        case "leak": { const q = e.size * (1 + Math.sin(tk * 0.12 + e.id) * 0.05); r.glow(x, y, 40 * e.size, 0.3, 0.8, 0.2, 0.25); r.spr("leak0", x, y, { sx: q, sy: e.size * 2 - q, flash: fl }); break; }
        case "crate": r.glow(x, y, 50, 1, 0.65, 0.15, 0.3 + Math.sin(tk * 0.2) * 0.2); r.spr("crate0", x, y, { flash: fl }); break;
      }
    }

    // Player shots
    const a = s.shots;
    for (let i = 0; i < s.ns; i++) {
      const q = i * SS, k = a[q + 4], x = a[q] + a[q + 2] * al, y = a[q + 1] + a[q + 3] * al;
      if (k === 3) { r.glow(x, y, 16, 1, 0.4, 0.15, 0.6); r.spr("s3", x, y, { rot: Math.atan2(a[q + 3], a[q + 2]) + Math.PI / 2 }); }
      else r.spr("s" + k, x, y, { rot: Math.abs(a[q + 2]) > 0.3 ? Math.atan2(a[q + 3], a[q + 2]) + Math.PI / 2 : 0 });
    }

    const echo = w.echoPos();
    if (echo) {
      r.glow(echo.x, echo.y, 48, 1, 0.55, 0.2, 0.35);
      r.spr("ship", echo.x, echo.y, { r: 1, g: 0.72, b: 0.42, a: 0.85, dis: 0.32 + Math.sin(tk * 0.5) * 0.12 });
    }
    if (p.alive) this.ship(w, al);

    // Bullets on top, always
    const u = s.bullets;
    for (let i = 0; i < s.nb; i++) {
      const q = i * BS, k = u[q + BKIND], x = u[q + BX] + u[q + BVX] * al, y = u[q + BY] + u[q + BVY] * al;
      const born = u[q + BAGE] < 4 ? 1.5 - u[q + BAGE] * 0.12 : 1;
      const rot = k === B_NEEDLE ? Math.atan2(u[q + BVY], u[q + BVX]) + Math.PI / 2 : k === B_PAPER ? Math.sin(u[q + BAGE] * 0.09) * 0.7 : 0;
      r.spr("b" + k, x, y, { rot, sx: born });
    }
    if (p.alive && (p.focus || p.crit)) { r.rect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4, { r: 1, g: 0.25, b: 0.35 }); r.rect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2); }
  }

  private ship(w: World, al: number) {
    const r = this.r, s = w.s, p = s.player;
    const x = p.x + p.vx * al, y = p.y + p.vy * al;
    if (p.inv > 0 && s.mode !== "intro" && (s.tick >> 2) & 1 && !w.rewinding) return;
    const v = p.vx, name = v < -2 ? "shipL2" : v < -0.7 ? "shipL1" : v > 2 ? "shipR2" : v > 0.7 ? "shipR1" : "ship";
    const f = 5 + (s.tick % 4 < 2 ? 2 : 0) - p.vy * 1.4;
    r.glow(x, y + 13, 26, 1, 0.45, 0.12, 0.8);
    r.rect(Math.round(x) - 2, Math.round(y) + 9, 4, Math.max(2, f), { r: 1, g: 0.5, b: 0.14 });
    r.rect(Math.round(x) - 1, Math.round(y) + 9, 2, Math.max(1, f - 2), { r: 1, g: 0.95, b: 0.7 });
    if (p.firing && s.tick % 6 < 2) r.glow(x, y - 11, 22, 1, 0.9, 0.6, 0.8);
    r.spr(name, x, y, { flash: p.crit ? 0.8 : 0 });
    for (const d of w.drones()) { r.glow(d.x, d.y + 4, 14, 0.2, 0.7, 0.6, 0.6); r.spr("drone", d.x, d.y); }
  }

  private chain(sprite: string, tip: string, x: number, y: number, n: number, ang: number, amp: number, seed: number, step: number) {
    for (let i = 0; i < n; i++) {
      const a = ang + Math.sin(this.t * 2.4 + seed - i * 0.45) * amp * (i / n);
      x += Math.cos(a) * step; y += Math.sin(a) * step;
      this.r.spr(i === n - 1 ? tip : sprite, x, y, { sx: 1 - (i / n) * 0.35 });
    }
  }

  private boss(w: World, b: Boss, al: number) {
    const r = this.r, p = w.s.player, fl = b.flash > 0 && b.age % 4 < 2 ? 0.3 : 0;
    const j = b.dying ? (Math.random() - 0.5) * 4 : 0;
    const x = b.x + (b.x - b.px) * al + j, y = b.y + (b.y - b.py) * al;
    const look = (cx: number, cy: number, d: number) => { const a = Math.atan2(p.y - cy, p.x - cx); return [cx + Math.cos(a) * d, cy + Math.sin(a) * d] as const; };
    switch (b.kind) {
      case 1: {
        r.glow(x, y, 190, 0.1, 0.6, 0.55, 0.4);
        for (let i = 0; i < 6; i++) this.chain("tentacle", "tip", x - 25 + i * 10, y + 12, 8, Math.PI / 2 + (i - 2.5) * 0.16, 0.95, i * 1.1, 6.5);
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
        for (let i = 1; i < 9; i++) { const k = i / 9; r.spr("noodle", a.x + (c.x - a.x) * k, a.y + (c.y - a.y) * k + Math.sin(k * Math.PI * 3 + this.t * 8) * 4, { r: 0.7, g: 0.75, b: 1, sx: 0.8 }); }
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
        for (const d of [-1, 1]) this.chain("noodle", "noodle", x + d * 26, y - 10, 11, Math.PI / 2 - d * 0.9, 1.3, d * 2, 4.6);
        r.spr("pot", x, y, { flash: fl });
        const pop = b.t > 0 ? Math.abs(Math.sin(b.age * 0.13)) * (4 + b.phase * 5) : 12;
        r.spr("lid", x + Math.sin(b.age * 0.09) * 2, y - 30 - pop, { rot: Math.sin(b.age * 0.21) * 0.05 * (1 + b.phase), flash: fl });
        for (const d of [-1, 1]) { const [ex, ey] = look(x + d * 13, y + 1, 3); r.spr("pupil", ex, ey); }
        break;
      }
      case 5: {
        r.glow(x, y, 220, 0.25 + b.phase * 0.35, 0.3, 0.8 - b.phase * 0.3, 0.42);
        b.parts.forEach((q, i) => {
          for (let k = 1; k < 5; k++) r.spr("noodle", x + (q.x - x) * (k / 5), y + (q.y - y) * (k / 5) + Math.sin(k + this.t * 3) * 2, { r: 0.5, g: 0.55, b: 0.7 });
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

  private hud(w: World) {
    const r = this.r, s = w.s, p = s.player, dim = p.y < 60 ? 0.45 : 1;
    r.text(String(Math.round(this.shown)).padStart(7, "0"), 6, 6, { a: dim });
    if (w.mult > 1 || this.multPop > 0.05) {
      const k = this.multPop > 0.4 ? 2 : 1;
      r.text(`*${w.mult}`, W - 6, 6, { align: 1, k, r: 1, g: 0.77, b: 0.24, a: dim });
      r.rect(W - 40, 17 + (k - 1) * 8, 34, 2, { r: 0.2, g: 0.15, b: 0.2, a: 0.7 * dim }); r.rect(W - 40, 17 + (k - 1) * 8, 34 * (s.chainT / 170), 2, { r: 1, g: 0.77, b: 0.24, a: dim });
    }
    const b = s.boss;
    if (b && !b.dying) {
      const x = 30, y = 24, l = W - 60;
      r.rect(x - 1, y - 1, l + 2, 5, { r: 0.05, g: 0.03, b: 0.08, a: 0.9 }); r.rect(x, y, l * this.bossShown, 3, { r: 1, g: 0.32, b: 0.25 }); r.rect(x, y, l * this.bossShown, 1, { r: 1, g: 0.75, b: 0.6 });
      for (const g of [0.33, 0.66]) r.rect(x + l * g, y - 1, 1, 5, { r: 0.05, g: 0.03, b: 0.08 });
      r.text(SECTORS[w.sector - 1].boss, W / 2, 6, { align: 0.5, a: dim });
    }
    // Bottom row: shields left, tapes right
    const low = p.y > H - 34 ? 0.5 : 1;
    for (let i = 0; i < p.maxShield; i++) { const on = i < p.shield; r.spr("icoShield", 10 + i * 10, H - 9, on ? { r: 0.43, g: 0.65, b: 0.95, a: low, flash: this.shieldPop > 0.5 ? 0.8 : 0 } : { r: 0.3, g: 0.3, b: 0.36, a: 0.7 * low }); }
    for (let i = 0; i < MAX_CELLS; i++) {
      const x = W - 12 - (MAX_CELLS - 1 - i) * 17, fill = Math.max(0, Math.min(1, p.cells - i)), on = fill >= 1;
      r.spr(on ? "icoTapeOn" : "icoTape", x, H - 9, { a: (on ? 1 : 0.55) * low, flash: on && this.cellPop > 0.6 ? 0.9 : 0 });
      if (!on && fill > 0) r.rect(x - 6, H - 4, 13 * fill, 2, { r: 1, g: 0.7, b: 0.2, a: low });
    }
    this.banner(w);
  }

  private banner(w: World) {
    const r = this.r, s = w.s, sec = SECTORS[w.sector - 1], m = s.mt;
    if (s.mode === "intro" && m > 14) {
      const k = Math.min(1, (m - 14) / 14) * Math.min(1, (130 - m) / 12), y = 130;
      r.rect(0, y - 6 + 28 * (1 - k), W, 56 * k, { r: 0.05, g: 0.03, b: 0.08, a: 0.78 });
      if (k > 0.6) {
        r.text(`SECTOR ${w.sector}${w.loop ? ` LOOP ${w.loop + 1}` : ""}`, W / 2, y + 2, { align: 0.5, r: 1, g: 0.7, b: 0.25 });
        r.text(sec.name.slice(0, Math.floor((m - 22) / 2)), W / 2, y + 18, { align: 0.5, k: 2 });
      }
    }
    if (s.mode === "warning") {
      const on = Math.floor(m / 14) % 2 === 0, y = 128;
      r.rect(0, y - 8, W, 58, { r: 0.05, g: 0.03, b: 0.08, a: 0.8 });
      for (let i = -1; i < 16; i++) for (const yy of [y - 8, y + 46]) r.spr("px", i * 18 + ((this.t * 40) % 18), yy + 2, { sx: 2.2, sy: 1, r: 1, g: 0.62, b: 0.1 });
      r.text("INCIDENT DETECTED", W / 2, y + 4, { align: 0.5, r: 1, g: on ? 0.3 : 0.75, b: on ? 0.25 : 0.4 });
      r.text(sec.boss, W / 2, y + 20, { align: 0.5, k: 2 });
    }
    const p = s.player;
    if (p.crit && w.canRoll()) {
      const y = p.y > 240 ? 170 : p.y + 60;
      r.rect(20, y, 200, 26, { r: 0.05, g: 0.03, b: 0.08, a: 0.85 });
      r.text("HIT! ROLL IT BACK", W / 2, y + 4, { align: 0.5, r: 1, g: 0.85, b: 0.4 });
      r.rect(30, y + 18, 180 * (p.crit / CRIT_TICKS), 3, { r: 1, g: 0.45, b: 0.2 });
    }
    if (w.rewinding && Math.floor(this.t * 8) % 2) { r.text("<< REWIND", 8, 40, { k: 2 }); }
  }
}
