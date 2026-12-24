import { updateBoss, spawnBoss, bossHitboxes, damageBoss } from "./bosses";
import { DIFFICULTIES, KINDS, UPGRADES, type Difficulty, type Upgrade } from "./data";
import { onPath, PATHS } from "./paths";
import { hashSeed, nextRandom, pick, range } from "./rng";
import {
  B_MEAT, B_ORB, B_PELLET, B_WOBBLE, BACC, BAGE, BAUX, BGRAZE, BKIND, BS, BTURN, BULLET_R, BVX, BVY, BX, BY,
  CRIT_TICKS, H, MAX_BULLETS, MAX_CELLS, MAX_SHOTS, REWIND_TICKS, SNAP_EVERY, SS, W,
  type Enemy, type GameEvent, type Input, type Player, type State, type UpgradeId,
} from "./types";
import { buildScript, type Beat } from "./waves";

export interface RunConfig { seed: string; difficulty: number; sector?: number; practice?: boolean }

interface Echo { path: Float32Array; i: number; passes: number; cool: number }

const tmp = { x: 0, y: 0 };
const PATH_STRIDE = 3; // x, y, firing

/**
 * The whole simulation. No DOM, no clock, no Math.random: feed it one Input per
 * tick and it plays out identically every time. That is what makes rollback,
 * the daily seed, the attract-mode pilot and the headless tests possible.
 */
export class World {
  s: State;
  readonly diff: Difficulty;
  readonly seed: number;
  readonly practice: boolean;
  sector: number;
  loop = 0;
  mods: Partial<Record<UpgradeId, number>> = {};
  events: GameEvent[] = [];
  rollbacks = 0;

  /** Rewind machinery lives outside State because rewinding must not undo it. */
  rewinding = false;
  echo: Echo | null = null;
  private snaps: State[] = [];
  private trail: number[] = [];
  private script: Beat[] = [];

  constructor(cfg: RunConfig) {
    this.diff = DIFFICULTIES[cfg.difficulty];
    this.seed = hashSeed(cfg.seed);
    this.practice = !!cfg.practice;
    this.sector = cfg.sector ?? 1;
    const sh = this.diff.shield;
    this.s = {
      tick: 0, rng: this.seed, mode: "intro", mt: 0, score: 0, chain: 0, chainT: 0, bestChain: 0,
      kills: 0, grazes: 0, hits: 0, beat: -1, beatT: 0, diveT: 160, nextId: 1,
      player: {
        x: W / 2, y: H + 30, vx: 0, vy: 0, shield: sh, maxShield: sh, power: 1, cells: 1, inv: 120, crit: 0,
        cool: 0, missile: 0, firing: false, focus: false, alive: true,
      },
      enemies: [], pickups: [], boss: null,
      bullets: new Float32Array(MAX_BULLETS * BS), nb: 0,
      shots: new Float32Array(MAX_SHOTS * SS), ns: 0,
    };
    if (this.sector > 1) this.s.player.power = Math.min(4, this.sector);
    this.beginSector(this.sector);
  }

  mod(id: UpgradeId): number { return this.mods[id] ?? 0; }
  get rank(): number { return (1 + (this.sector - 1) * 0.09 + this.loop * 0.3) * this.diff.rate; }
  get bulletSpeed(): number { return (0.94 + (this.sector - 1) * 0.045 + this.loop * 0.12) * this.diff.speed; }
  get mult(): number { return Math.min(16, 1 + Math.floor(this.s.chain / 10)); }
  get hitR(): number { return this.mod("strict") ? 1.5 : 2.3; }

  beginSector(n: number) {
    const s = this.s;
    this.sector = n;
    this.script = buildScript(this.seed, n, this.loop);
    s.mode = "intro"; s.mt = 0; s.beat = -1; s.beatT = 0;
    s.enemies = []; s.boss = null; s.nb = 0; s.ns = 0; s.pickups = [];
    s.player.inv = 120; s.player.crit = 0;
    this.echo = null;
    this.forget();
  }

  /** Three upgrades to choose from, seeded so a daily run offers everyone the same ones. */
  offers(): Upgrade[] {
    const r = { rng: (this.seed ^ Math.imul(this.sector + this.loop * 5, 40503)) | 0 };
    const bag = UPGRADES.filter((u) => this.mod(u.id) < u.max);
    const out: Upgrade[] = [];
    while (out.length < 3 && bag.length) out.push(bag.splice(Math.floor(nextRandom(r) * bag.length), 1)[0]);
    return out;
  }

  install(id: UpgradeId) {
    this.mods[id] = this.mod(id) + 1;
    if (id === "retry") { this.s.player.maxShield++; this.s.player.shield = this.s.player.maxShield; }
  }

  nextSector() {
    if (this.sector === 5) { this.loop++; this.beginSector(1); } else this.beginSector(this.sector + 1);
  }

  // ------------------------------------------------------------- rollback

  private forget() { this.snaps = []; this.trail = []; }

  private remember() {
    const p = this.s.player;
    this.trail.push(p.x, p.y, p.firing ? 1 : 0);
    if (this.trail.length > REWIND_TICKS * PATH_STRIDE) this.trail.splice(0, PATH_STRIDE);
    if (this.s.tick % SNAP_EVERY) return;
    this.snaps.push(clone(this.s));
    if (this.snaps.length > REWIND_TICKS / SNAP_EVERY) this.snaps.shift();
  }

  canRoll(): boolean {
    const m = this.s.mode;
    return !this.rewinding && this.s.player.alive && this.s.player.cells >= 1 && this.snaps.length > 6 && m !== "clear" && m !== "over";
  }

  private roll() {
    this.rewinding = true;
    this.rollbacks++;
    const cells = this.s.player.cells - 1;
    const path = new Float32Array(this.trail);
    this.echo = { path, i: 0, passes: this.mod("fork") ? 2 : 1, cool: 0 };
    this.cellsAfter = cells;
    this.events.push({ e: "rewind" });
  }
  private cellsAfter = 0;

  /** One frame of tape running backwards. */
  private rewindStep() {
    const snap = this.snaps.pop();
    if (snap) { this.s = snap; if (this.snaps.length > 1 && this.snaps.length % 2) this.s = this.snaps.pop()!; }
    if (this.snaps.length) return;
    this.rewinding = false;
    const p = this.s.player;
    p.cells = this.cellsAfter;
    p.crit = 0;
    p.inv = Math.max(p.inv, 50);
    this.trail = [];
    if (this.mod("loadShed")) this.wipe(true);
    this.events.push({ e: "rewindEnd", x: p.x, y: p.y });
  }

  // ----------------------------------------------------------------- tick

  step(input: Input) {
    if (this.rewinding) { this.rewindStep(); return; }
    const s = this.s, p = s.player;
    if (input.roll && this.canRoll()) { this.roll(); return; }

    // A pending hit freezes the world and gives you a beat to undo it.
    if (p.crit > 0) {
      if (--p.crit === 0) this.takeHit();
      return;
    }

    s.tick++; s.mt++;
    this.remember();
    this.flow();
    if (p.alive) this.movePlayer(input);
    this.runEcho();
    this.moveEnemies();
    if (s.boss) updateBoss(this, s.boss);
    this.moveShots();
    this.moveBullets();
    this.movePickups();
    if (s.chainT > 0 && --s.chainT === 0) s.chain = 0;
  }

  private flow() {
    const s = this.s;
    switch (s.mode) {
      case "intro":
        if (s.mt > 130) this.setMode("waves");
        break;
      case "waves": {
        s.beatT++;
        const cur = this.script[s.beat];
        if (!cur || s.beatT > cur.wait || (s.beatT > 90 && s.enemies.length <= cur.until)) {
          s.beat++; s.beatT = 0;
          if (s.beat < this.script.length) this.spawnBeat(this.script[s.beat]);
          else if (s.enemies.length === 0 || s.mt > 100000) this.setMode("warning");
          else { s.beat = this.script.length - 1; s.beatT = 100; this.hurry(); }
        }
        this.launchDivers();
        break;
      }
      case "warning":
        if (s.mt === 1) this.events.push({ e: "warning" });
        if (s.mt > 140) { s.boss = spawnBoss(this); this.setMode("boss"); }
        break;
      case "boss":
        this.launchDivers();
        break;
      case "over": case "clear": break;
    }
  }

  setMode(m: State["mode"]) { this.s.mode = m; this.s.mt = 0; }

  /** Last wave: everything still in formation comes for you, so a sector can't stall. */
  private hurry() {
    if (this.s.diveT > 24) this.s.diveT = 24;
  }

  private spawnBeat(b: Beat) {
    const s = this.s;
    for (const g of b.groups) {
      const settled = g.row < 0 ? 0 : s.enemies.filter((e) => e.sy === 44 + g.row * 22).length;
      for (let i = 0; i < g.n; i++) {
        const col = i + settled;
        const spread = Math.min(24, 190 / Math.max(1, g.n - 1));
        const sx = g.row < 0 ? -1 : 120 + (((col % 9) - (Math.min(9, g.n) - 1) / 2) * spread);
        this.addEnemy(g.kind, {
          t: -(g.delay + i * g.gap), path: g.path, mirror: g.mirror, speed: g.speed * (0.9 + 0.1 * this.diff.speed),
          sx: g.row < 0 ? -1 : Math.max(16, Math.min(W - 16, sx)), sy: 44 + Math.max(0, g.row) * 22,
        });
      }
    }
  }

  addEnemy(kind: Enemy["kind"], o: Partial<Enemy>): Enemy {
    const k = KINDS[kind];
    const e: Enemy = {
      id: this.s.nextId++, kind, x: -99, y: -99, px: -99, py: -99,
      hp: Math.ceil(k.hp * (1 + (this.sector - 1) * 0.16 + this.loop * 0.5) * this.diff.hp),
      phase: 0, t: 0, path: 0, mirror: false, speed: 2, sx: -1, sy: 0, ax: 0, ay: 0,
      cool: 60 + Math.floor(nextRandom(this.s) * 120), flash: 0, size: 1, ...o,
    };
    this.s.enemies.push(e);
    return e;
  }

  private launchDivers() {
    const s = this.s;
    if (--s.diveT > 0) return;
    s.diveT = Math.max(16, range(s, 70, 120) / this.rank);
    const ready = s.enemies.filter((e) => e.phase === 2 && e.kind !== "leak");
    if (!ready.length) return;
    const lead = pick(s, ready);
    lead.phase = 3; lead.t = 0; lead.ax = lead.x; lead.ay = lead.y;
    // Wingmen
    if (this.sector > 1 && nextRandom(s) < 0.45) {
      for (const w of ready) if (w !== lead && w.sy === lead.sy && Math.abs(w.sx - lead.sx) < 28) { w.phase = 3; w.t = -8; w.ax = w.x; w.ay = w.y; }
    }
  }

  // --------------------------------------------------------------- player

  private movePlayer(inp: Input) {
    const s = this.s, p = s.player;
    p.focus = inp.focus;
    if (s.mode === "intro" && s.mt < 50 && p.y > H - 60) { p.y -= 2.4; p.vy = -2.4; return; }
    const top = inp.focus ? 1.25 : 2.7;
    const len = Math.hypot(inp.mx, inp.my) || 1;
    const k = len > 1 ? 1 / len : 1;
    const tx = inp.mx * k * top, ty = inp.my * k * top;
    p.vx += (tx - p.vx) * 0.55; p.vy += (ty - p.vy) * 0.55;
    const lim = 7;
    const ox = p.x;
    p.x += p.vx + Math.max(-lim, Math.min(lim, inp.dx));
    p.y += p.vy + Math.max(-lim, Math.min(lim, inp.dy));
    p.x = Math.max(9, Math.min(W - 9, p.x)); p.y = Math.max(40, Math.min(H - 14, p.y));
    if (inp.dx) p.vx = Math.max(-2.7, Math.min(2.7, p.x - ox)) * 0.6;
    if (p.inv > 0) p.inv--;

    p.firing = inp.fire && s.mode !== "clear";
    if (p.cool > 0) p.cool--;
    if (p.firing && p.cool <= 0) {
      p.cool = 6 * Math.pow(0.8, this.mod("hotReload"));
      this.volley(p.x, p.y, p.focus, false, 1);
    }
    const cron = this.mod("cron");
    if (cron && p.firing && --p.missile <= 0) {
      p.missile = 80;
      for (let i = 0; i < cron; i++) this.shoot(p.x, p.y, (i % 2 ? 1 : -1) * (1.2 + i * 0.3), 0.6, 3, 5, 0);
      this.events.push({ e: "missile", x: p.x, y: p.y });
    }
  }

  private volley(x: number, y: number, focus: boolean, echo: boolean, dmg: number) {
    const p = this.s.player, pw = p.power, pierce = this.mod("regex"), k = echo ? 1 : 0;
    const v = -7.5;
    const w = focus ? 2.5 : 4;
    this.shoot(x - w, y - 9, 0, v, k, dmg, pierce);
    this.shoot(x + w, y - 9, 0, v, k, dmg, pierce);
    const a = focus ? 0.25 : 0.95;
    if (pw >= 2) this.shoot(x, y - 12, 0, v, k, dmg * 0.8, pierce);
    if (pw >= 3) { this.shoot(x - 7, y - 4, -a, v, k, dmg * 0.7, pierce); this.shoot(x + 7, y - 4, a, v, k, dmg * 0.7, pierce); }
    if (pw >= 4) { this.shoot(x - 9, y - 1, -a * 2.1, v * 0.96, k, dmg * 0.6, pierce); this.shoot(x + 9, y - 1, a * 2.1, v * 0.96, k, dmg * 0.6, pierce); }
    if (pw >= 5) { this.shoot(x - 5, y - 24, 0, v, k, dmg * 0.7, pierce); this.shoot(x + 5, y - 24, 0, v, k, dmg * 0.7, pierce); }
    const lb = this.mod("loadBalancer");
    if (lb && !echo) for (const d of this.drones()) this.shoot(d.x, d.y - 5, focus ? (x - d.x) * 0.012 : 0, v, 2, 0.6 * lb, pierce);
    this.events.push({ e: "shot", x, y: y - 10, echo });
  }

  drones(): { x: number; y: number }[] {
    if (!this.mod("loadBalancer")) return [];
    const p = this.s.player, b = Math.sin(this.s.tick * 0.07) * 2, r = p.focus ? 13 : 21;
    return [{ x: p.x - r, y: p.y + 5 + b }, { x: p.x + r, y: p.y + 5 - b }];
  }

  private shoot(x: number, y: number, vx: number, vy: number, kind: number, dmg: number, pierce: number) {
    const s = this.s;
    if (s.ns >= MAX_SHOTS) return;
    const o = s.ns++ * SS, a = s.shots;
    a[o] = x; a[o + 1] = y; a[o + 2] = vx; a[o + 3] = vy; a[o + 4] = kind; a[o + 5] = dmg; a[o + 6] = pierce; a[o + 7] = 0;
  }

  echoPos(): { x: number; y: number } | null {
    const e = this.echo;
    if (!e || this.rewinding || e.i * PATH_STRIDE >= e.path.length) return null;
    return { x: e.path[e.i * PATH_STRIDE], y: e.path[e.i * PATH_STRIDE + 1] };
  }

  /** The timeline you erased keeps flying beside you, guns and all. */
  private runEcho() {
    const e = this.echo;
    if (!e) return;
    const o = e.i * PATH_STRIDE;
    if (o >= e.path.length) {
      if (--e.passes > 0 && e.path.length) { e.i = 0; return; }
      if (e.path.length) this.events.push({ e: "echoEnd", x: e.path[e.path.length - 3], y: e.path[e.path.length - 2] });
      this.echo = null;
      return;
    }
    if (e.cool > 0) e.cool--;
    if (e.cool <= 0 && this.s.mode !== "clear") {
      e.cool = 6 * Math.pow(0.8, this.mod("hotReload"));
      this.volley(e.path[o], e.path[o + 1], false, true, this.mod("fork") ? 2 : 1);
    }
    e.i++;
  }

  hitPlayer() {
    const p = this.s.player;
    if (p.inv > 0 || p.crit > 0 || !p.alive || this.s.mode === "clear") return;
    p.crit = this.canRoll() ? CRIT_TICKS : 8;
    this.events.push({ e: "crit", x: p.x, y: p.y });
  }

  private takeHit() {
    const s = this.s, p = s.player;
    s.hits++; s.chain = 0; s.chainT = 0;
    p.shield--;
    this.wipe(false);
    if (p.shield < 0) {
      p.alive = false; p.shield = 0;
      this.setMode("over");
      this.events.push({ e: "death", x: p.x, y: p.y });
    } else {
      p.inv = 130;
      if (p.power > 1) { p.power--; this.drop(p.x, p.y - 60, "power"); }
      this.events.push({ e: "hurt", x: p.x, y: p.y });
    }
  }

  /** Clears the screen of bullets, optionally paying out bits for them. */
  wipe(pay: boolean) {
    const s = this.s;
    this.events.push({ e: "wipe", x: s.player.x, y: s.player.y });
    if (pay) for (let i = 0; i < s.nb && s.pickups.length < 90; i += 2) this.drop(s.bullets[i * BS], s.bullets[i * BS + 1], "bit");
    s.nb = 0;
  }

  charge(n: number) {
    const p = this.s.player, before = Math.floor(p.cells);
    p.cells = Math.min(MAX_CELLS, p.cells + n * (1 + this.mod("cache") * 0.5));
    if (Math.floor(p.cells) > before) this.events.push({ e: "cell" });
  }

  link() {
    const s = this.s, before = this.mult;
    s.chain++; s.chainT = 170;
    if (s.chain > s.bestChain) s.bestChain = s.chain;
    if (this.mult > before) this.events.push({ e: "chain", mult: this.mult });
  }

  award(n: number): number {
    const v = Math.round((n * this.mult * this.diff.score) / 5) * 5;
    this.s.score += v;
    return v;
  }

  // -------------------------------------------------------------- enemies

  private moveEnemies() {
    const s = this.s, p = s.player, list = s.enemies;
    const sway = Math.sin(s.tick * 0.021) * 11, bob = Math.sin(s.tick * 0.034) * 3;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      e.t++;
      if (e.flash > 0) e.flash--;
      if (e.t < 0 && e.phase === 0) continue;
      e.px = e.x; e.py = e.y;
      switch (e.phase) {
        case 0: {
          const more = onPath(e.path, e.t * e.speed, e.mirror, tmp);
          e.x = tmp.x; e.y = tmp.y;
          if (e.t === 0) { e.px = e.x; e.py = e.y; }
          if (!more) {
            if (e.sx < 0) { list.splice(i, 1); continue; }
            e.phase = 1;
          }
          break;
        }
        case 1: case 4: {
          const dx = e.sx + sway - e.x, dy = e.sy + bob - e.y, d = Math.hypot(dx, dy);
          if (d < 3) e.phase = 2;
          else { const v = Math.min(d, 2.4); e.x += (dx / d) * v; e.y += (dy / d) * v; }
          break;
        }
        case 2: e.x = e.sx + sway; e.y = e.sy + bob; break;
        case 3: {
          if (e.t < 0) { e.x += Math.sin(e.t) * 0.6; break; }
          // Peel off with a hook, then home gently on the player
          if (e.t < 26) {
            const a = (e.t / 26) * Math.PI, dir = e.ax < W / 2 ? -1 : 1;
            e.x = e.ax + dir * Math.sin(a) * 16; e.y = e.ay - Math.sin(a) * 14 + e.t * 0.5;
          } else {
            const v = (e.kind === "wasp" ? 3.1 : e.kind === "beetle" ? 1.7 : 2.3) * (0.85 + 0.15 * this.rank);
            const pull = e.kind === "wasp" ? 0.03 : 0.016;
            if (e.y < p.y - 20) e.x += Math.max(-1.5, Math.min(1.5, (p.x - e.x) * pull));
            if (e.kind === "moth" || e.kind === "heisen") e.x += Math.sin(e.t * 0.13) * 2.1;
            e.y += v;
          }
          if (e.t === 34 && e.y < p.y - 50) this.enemyFire(e, true);
          if (e.y > H + 16) { e.y = -16; e.x = e.sx < 0 ? 120 : e.sx; e.px = e.x; e.py = e.y; e.phase = 4; e.t = 0; }
          break;
        }
      }
      if (e.kind === "leak" && e.phase === 2 && e.size < 2.2) {
        e.size += 0.0022; if (s.tick % 20 === 0) e.hp++;
      }
      // Ordinary fire
      if (e.phase <= 2 && --e.cool <= 0 && e.y > 0 && e.y < H * 0.6) {
        e.cool = Math.floor(range(s, 130, 260) / this.rank);
        if (e.kind !== "crate") this.enemyFire(e, false);
      }
      const solid = !(e.kind === "heisen" && this.hidden(e));
      if (solid && Math.hypot(e.x - p.x, e.y - p.y) < KINDS[e.kind].r * e.size + this.hitR) this.hitPlayer();
    }
  }

  /** Heisenbugs are only there about half the time. */
  hidden(e: Enemy): boolean { return (this.s.tick + e.id * 37) % 190 > 105; }

  private enemyFire(e: Enemy, diving: boolean) {
    if (e.kind === "heisen" && this.hidden(e)) return;
    if (this.s.player.y - e.y < 34) return;
    this.events.push({ e: "enemyFire" });
    switch (e.kind) {
      case "beetle": this.fan(e.x, e.y + 6, this.sector > 3 ? 5 : 3, 0.62, 1.35, B_ORB); break;
      case "leak": this.ring(e.x, e.y, 7 + Math.floor(e.size * 4), 1, B_PELLET, nextRandom(this.s) * 6); break;
      case "heisen": this.fan(e.x, e.y, 2, 0.4, 1.7, B_WOBBLE); break;
      case "wasp": this.aim(e.x, e.y, 2.15, 2); break;
      case "moth": this.fan(e.x, e.y, diving ? 3 : 1, 0.5, 1.45, B_PELLET); break;
      default: this.aim(e.x, e.y, 1.5, B_PELLET);
    }
  }

  // ------------------------------------------------------- bullet helpers

  bullet(x: number, y: number, vx: number, vy: number, kind = B_PELLET, turn = 0, acc = 1) {
    const s = this.s;
    if (s.nb >= MAX_BULLETS) return;
    const o = s.nb++ * BS, b = s.bullets, k = this.bulletSpeed;
    b[o + BX] = x; b[o + BY] = y; b[o + BVX] = vx * k; b[o + BVY] = vy * k;
    b[o + BKIND] = kind; b[o + BAGE] = 0; b[o + BTURN] = turn; b[o + BACC] = acc; b[o + BGRAZE] = 0; b[o + BAUX] = 0;
  }
  polar(x: number, y: number, a: number, v: number, kind = B_PELLET, turn = 0, acc = 1) {
    this.bullet(x, y, Math.cos(a) * v, Math.sin(a) * v, kind, turn, acc);
  }
  angleTo(x: number, y: number): number { return Math.atan2(this.s.player.y - y, this.s.player.x - x); }
  aim(x: number, y: number, v: number, kind = B_PELLET) { this.polar(x, y, this.angleTo(x, y), v, kind); }
  fan(x: number, y: number, n: number, spread: number, v: number, kind = B_PELLET, base = this.angleTo(x, y)) {
    for (let i = 0; i < n; i++) this.polar(x, y, base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread), v, kind);
  }
  ring(x: number, y: number, n: number, v: number, kind = B_PELLET, off = 0, turn = 0, acc = 1) {
    for (let i = 0; i < n; i++) this.polar(x, y, off + (i / n) * Math.PI * 2, v, kind, turn, acc);
  }

  private moveBullets() {
    const s = this.s, b = s.bullets, p = s.player;
    const gr = 13 * (this.mod("linter") ? 1.5 : 1), hr = this.hitR;
    for (let i = s.nb - 1; i >= 0; i--) {
      const o = i * BS, kind = b[o + BKIND];
      const age = ++b[o + BAGE];
      const turn = b[o + BTURN], acc = b[o + BACC];
      if (turn) {
        const c = Math.cos(turn), n = Math.sin(turn), vx = b[o + BVX], vy = b[o + BVY];
        b[o + BVX] = vx * c - vy * n; b[o + BVY] = vx * n + vy * c;
      }
      if (acc !== 1) {
        const sp = Math.hypot(b[o + BVX], b[o + BVY]);
        if ((acc > 1 && sp < 2.3) || (acc < 1 && sp > 0.7)) { b[o + BVX] *= acc; b[o + BVY] *= acc; }
      }
      if (kind === B_MEAT) b[o + BVY] += 0.022;
      let x = (b[o + BX] += b[o + BVX]);
      const y = (b[o + BY] += b[o + BVY]);
      if (kind === B_WOBBLE) {
        const v = Math.hypot(b[o + BVX], b[o + BVY]) || 1, w = Math.cos(age * 0.14) * 1.1;
        x = b[o + BX] += (-b[o + BVY] / v) * w; b[o + BY] += (b[o + BVX] / v) * w;
      }
      if (kind === B_MEAT && b[o + BVY] > 0 && age > 62) {
        this.kill(i);
        this.ring(x, y, 9, 1.15, B_PELLET, age);
        continue;
      }
      if (x < -14 || x > W + 14 || y < -40 || y > H + 14 || age > 900) { this.kill(i); continue; }
      const d = Math.hypot(x - p.x, y - p.y) - BULLET_R[kind];
      if (d < hr && p.alive) { if (p.inv <= 0) { this.kill(i); this.hitPlayer(); } }
      else if (d < gr && !b[o + BGRAZE] && p.alive && p.inv <= 0) {
        b[o + BGRAZE] = 1; s.grazes++;
        if (s.chainT) s.chainT = Math.min(170, s.chainT + 14);
        this.charge(0.012 * (this.mod("linter") ? 2 : 1));
        this.award(5);
        this.events.push({ e: "graze", x, y });
      }
    }
  }
  private kill(i: number) {
    const s = this.s, l = --s.nb;
    if (i !== l) s.bullets.copyWithin(i * BS, l * BS, l * BS + BS);
  }

  // ---------------------------------------------------------------- shots

  private moveShots() {
    const s = this.s, a = s.shots;
    const boxes = s.boss && !s.boss.dying ? bossHitboxes(s.boss) : [];
    for (let i = s.ns - 1; i >= 0; i--) {
      const o = i * SS;
      a[o + 7]++;
      if (a[o + 4] === 3) this.home(o);
      const x = (a[o] += a[o + 2]), y = (a[o + 1] += a[o + 3]);
      let gone = y < -10 || y > H + 20 || x < -10 || x > W + 10;
      if (!gone) for (let j = s.enemies.length - 1; j >= 0; j--) {
        const e = s.enemies[j];
        if (e.t < 0 && e.phase === 0) continue;
        if (e.kind === "heisen" && this.hidden(e)) continue;
        const r = KINDS[e.kind].r * e.size + 2.5;
        if (Math.abs(e.x - x) > r || Math.abs(e.y - y) > r + 3) continue;
        e.hp -= a[o + 5]; e.flash = 4;
        this.events.push({ e: "spark", x, y: Math.max(y - 4, e.y) });
        if (e.hp <= 0) this.killEnemy(j);
        if (a[o + 6]-- <= 0) { gone = true; break; }
        a[o + 1] -= 8;
      }
      if (!gone) for (const h of boxes) {
        if ((x - h.x) ** 2 + (y - h.y) ** 2 > (h.r + 2) ** 2) continue;
        damageBoss(this, s.boss!, h.part, a[o + 5]);
        this.events.push({ e: "spark", x, y });
        gone = true;
        break;
      }
      if (gone) { const l = --s.ns; if (i !== l) a.copyWithin(o, l * SS, l * SS + SS); }
    }
  }

  private home(o: number) {
    const s = this.s, a = s.shots;
    let bx = 0, by = -1, best = 1e9;
    const see = (x: number, y: number) => {
      const d = (x - a[o]) ** 2 + (y - a[o + 1]) ** 2;
      if (d < best && y > 0) { best = d; bx = x - a[o]; by = y - a[o + 1]; }
    };
    for (const e of s.enemies) if (e.t >= 0 || e.phase) see(e.x, e.y);
    if (s.boss) see(s.boss.x, s.boss.y);
    const l = Math.hypot(bx, by) || 1, k = a[o + 7] < 14 ? 0.05 : 0.45;
    a[o + 2] += (bx / l) * k; a[o + 3] += (by / l) * k;
    const v = Math.hypot(a[o + 2], a[o + 3]), m = 4.6;
    if (v > m) { a[o + 2] *= m / v; a[o + 3] *= m / v; }
  }

  private killEnemy(j: number) {
    const s = this.s, e = s.enemies[j];
    s.enemies.splice(j, 1);
    s.kills++;
    this.link();
    const v = this.award(KINDS[e.kind].score * (e.phase === 3 ? 2 : 1));
    this.charge(e.kind === "beetle" || e.kind === "leak" ? 0.08 : 0.022);
    this.events.push({ e: "kill", x: e.x, y: e.y, kind: e.kind, size: e.size, score: v });
    const n = KINDS[e.kind].score >= 200 ? 4 : 1;
    for (let i = 0; i < n; i++) this.drop(e.x + range(s, -5, 5), e.y, "bit");
    if (e.kind === "crate") {
      const p = s.player;
      this.drop(e.x, e.y, p.shield < p.maxShield && nextRandom(s) < 0.45 ? "shield" : p.power < 5 ? "power" : "cell");
    }
    if (e.kind === "roach") for (const d of [-1, 1]) {
      this.addEnemy("mite", { x: e.x + d * 6, y: e.y, px: e.x, py: e.y, phase: 3, t: 0, ax: e.x + d * 10, ay: e.y, sx: e.sx < 0 ? 120 + d * 40 : e.sx, sy: e.sy || 44, hp: 1 });
    }
  }

  // -------------------------------------------------------------- pickups

  drop(x: number, y: number, kind: "bit" | "power" | "shield" | "cell") {
    const s = this.s;
    s.pickups.push({ x, y, vx: range(s, -0.7, 0.7), vy: kind === "bit" ? range(s, -1.4, -0.3) : -1.1, kind, t: 0 });
  }

  private movePickups() {
    const s = this.s, p = s.player;
    for (let i = s.pickups.length - 1; i >= 0; i--) {
      const k = s.pickups[i];
      k.t++;
      const d = Math.hypot(p.x - k.x, p.y - k.y);
      const reach = k.kind !== "bit" ? 34 : this.mod("garbage") || s.mode === "clear" ? 999 : p.focus ? 30 : 48;
      if (p.alive && d < reach && k.t > 14) {
        const v = Math.min(6, 1.5 + k.t * 0.05);
        k.vx = ((p.x - k.x) / d) * v; k.vy = ((p.y - k.y) / d) * v;
      } else { k.vx *= 0.98; k.vy = Math.min(k.kind === "bit" ? 1.3 : 0.75, k.vy + 0.035); }
      k.x = Math.max(8, Math.min(W - 8, k.x + k.vx)); k.y += k.vy;
      if (p.alive && d < 11) {
        s.pickups.splice(i, 1);
        this.collect(k.kind, k.x, k.y);
      } else if (k.y > H + 12) s.pickups.splice(i, 1);
    }
  }

  private collect(kind: string, x: number, y: number) {
    const s = this.s, p = s.player;
    if (kind === "bit") {
      this.award(this.mod("garbage") ? 20 : 10);
      if (s.chainT) s.chainT = Math.min(170, s.chainT + 25);
      this.charge(0.006);
      this.events.push({ e: "bit" });
      return;
    }
    if (kind === "power") { if (p.power < 5) p.power++; else this.award(1000); }
    if (kind === "shield") p.shield = Math.min(p.maxShield, p.shield + 1);
    if (kind === "cell") this.charge(1);
    this.events.push({ e: "power", kind, x, y });
  }

  /** Called by the boss once it has finished falling apart. */
  sectorClear() {
    this.s.nb = 0;
    this.s.boss = null;
    this.s.enemies = [];
    this.setMode("clear");
    this.events.push({ e: "clear" });
  }

  drain(): GameEvent[] { const e = this.events; this.events = []; return e; }
}

export function pathLength(i: number) { return PATHS[i].len; }

function clone(s: State): State {
  return {
    ...s,
    player: { ...s.player } as Player,
    enemies: s.enemies.map((e) => ({ ...e })),
    pickups: s.pickups.map((k) => ({ ...k })),
    boss: s.boss && { ...s.boss, parts: s.boss.parts.map((q) => ({ ...q })) },
    bullets: s.bullets.slice(),
    shots: s.shots.slice(),
  };
}
