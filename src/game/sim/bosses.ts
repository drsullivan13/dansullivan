import { SECTORS } from "./data";
import { nextRandom, range } from "./rng";
import { B_MEAT, B_NEEDLE, B_ORB, B_PAPER, B_PELLET, B_WOBBLE, W, type Boss, type Part } from "./types";
import type { World } from "./world";

export interface Hitbox { x: number; y: number; r: number; part: number }
const TAU = Math.PI * 2;
/** Boss phase changes at these fractions of health. */
const GATES = [1, 0.66, 0.33];

export function spawnBoss(w: World): Boss {
  const def = SECTORS[w.sector - 1];
  const hp = def.bossHp * w.diff.hp * (1 + w.loop * 0.6);
  const parts: Part[] = [];
  const part = (r: number, h: number) => parts.push({ x: W / 2, y: -50, r, hp: h, flash: 0 });
  if (w.sector === 2) { part(17, 1); part(17, 1); }
  if (w.sector === 3) for (let i = 0; i < 12; i++) part(10, 34 * w.diff.hp);
  if (w.sector === 5) { part(13, 260 * w.diff.hp); part(13, 260 * w.diff.hp); }
  return { kind: w.sector, x: W / 2, y: -60, px: W / 2, py: -60, hp, maxHp: hp, phase: 0, t: 0, age: 0, flash: 0, dying: 0, parts, beam: 0, spin: 0 };
}

export function bossHitboxes(b: Boss): Hitbox[] {
  if (b.age < 60) return [];
  const out: Hitbox[] = [];
  switch (b.kind) {
    case 1: out.push({ x: b.x, y: b.y - 2, r: 24, part: -1 }); break;
    case 2: for (const p of b.parts) out.push({ x: p.x, y: p.y, r: p.r, part: -1 }); break;
    case 3:
      out.push({ x: b.x, y: b.y, r: 15, part: -1 });
      b.parts.forEach((p, i) => { if (p.hp > 0) out.push({ x: p.x, y: p.y, r: p.r, part: i }); });
      break;
    case 4: out.push({ x: b.x, y: b.y, r: 28, part: -1 }); break;
    case 5: {
      b.parts.forEach((p, i) => { if (p.hp > 0) out.push({ x: p.x, y: p.y, r: p.r, part: i }); });
      out.push({ x: b.x, y: b.y, r: 24, part: -1 });
      break;
    }
  }
  return out;
}

const shielded = (b: Boss) => b.kind === 5 && b.parts.some((p) => p.hp > 0);

export function damageBoss(w: World, b: Boss, part: number, dmg: number) {
  if (part >= 0) {
    const p = b.parts[part];
    p.hp -= dmg; p.flash = 4;
    if (b.kind === 3) b.hp -= dmg * 0.5;
    if (p.hp <= 0) {
      w.events.push({ e: "partDown", x: p.x, y: p.y });
      w.award(500); w.link(); w.charge(0.1);
      for (let i = 0; i < 5; i++) w.drop(p.x + range(w.s, -8, 8), p.y, "bit");
    }
  } else {
    b.hp -= shielded(b) ? dmg * 0.12 : dmg;
    b.flash = 3;
  }
  if (b.hp <= 0 && !b.dying) {
    b.hp = 0; b.dying = 1; b.beam = 0;
    w.wipe(true);
    for (const e of w.s.enemies) e.hp = 0;
    w.s.enemies = [];
    w.events.push({ e: "bossDying", x: b.x, y: b.y });
    return;
  }
  const gate = GATES[b.phase + 1];
  if (gate !== undefined && b.hp < b.maxHp * gate) {
    b.phase++; b.t = -70; b.beam = 0;
    w.wipe(true);
    w.events.push({ e: "bossPhase", x: b.x, y: b.y, phase: b.phase });
    if (b.phase === 1) w.drop(b.x, b.y, "power");
  }
}

export function updateBoss(w: World, b: Boss) {
  const s = w.s, p = s.player;
  b.age++; b.t++;
  if (b.flash > 0) b.flash--;
  for (const q of b.parts) if (q.flash > 0) q.flash--;
  b.px = b.x; b.py = b.y;
  if (b.dying) {
    b.dying++;
    b.y += 0.12;
    if (b.dying > 150) {
      const v = w.award(10000 * w.sector);
      w.events.push({ e: "bossDead", x: b.x, y: b.y, score: v });
      w.sectorClear();
    }
    return;
  }
  ROUTINES[b.kind](w, b);
  if (b.age > 60 && p.alive) for (const h of bossHitboxes(b)) if (Math.hypot(h.x - p.x, h.y - p.y) < h.r * 0.85 + w.hitR) w.hitPlayer();
}

/** True every `n` ticks once the phase has started, sped up by difficulty. */
const every = (w: World, b: Boss, n: number, off = 0) => {
  if (b.t < 0 || b.age < 80) return false;
  const k = Math.max(2, Math.round(n / Math.sqrt(w.rank)));
  return (b.t + off) % k === 0;
};
const ease = (b: Boss, tx: number, ty: number, k = 0.03) => { b.x += (tx - b.x) * k; b.y += (ty - b.y) * k; };

const ROUTINES: Record<number, (w: World, b: Boss) => void> = {
  // SLIPPAGE: a jellyfish. Rotating arms, drifting rain, then rings that brake in front of you.
  1(w, b) {
    ease(b, W / 2 + Math.sin(b.age * 0.013) * 62, 84 + Math.sin(b.age * 0.023) * 18);
    if (b.phase === 0) {
      if (every(w, b, 9)) for (let i = 0; i < 4; i++) w.polar(b.x, b.y + 8, b.t * 0.021 + (i * TAU) / 4, 1.25, B_PELLET);
      if (every(w, b, 100, 50)) w.fan(b.x, b.y + 10, 5, 0.9, 1.7, B_ORB);
    } else if (b.phase === 1) {
      if (every(w, b, 15)) w.bullet(range(w.s, 10, W - 10), b.y - 10, 0, 1.15, B_WOBBLE);
      if (every(w, b, 76)) w.fan(b.x, b.y + 10, 7, 1.3, 1.55, B_ORB);
    } else {
      if (every(w, b, 58)) w.ring(b.x, b.y, 22, 2.4, B_ORB, b.t * 0.1, 0, 0.965);
      if (every(w, b, 11)) for (const d of [1, -1]) w.polar(b.x, b.y + 8, d * b.t * 0.03 + (d > 0 ? 0 : Math.PI), 1.5, B_PELLET);
    }
    if (every(w, b, 420, 210)) for (let i = 0; i < 4; i++) w.addEnemy("mite", { path: 5, mirror: i % 2 === 0, t: -i * 14, speed: 2 });
  },

  // THE CORRELATOR: two eyes on an axis, joined by a beam once per turn.
  2(w, b) {
    ease(b, W / 2 + Math.sin(b.age * 0.011) * 26, 98 + Math.sin(b.age * 0.017) * 16);
    // It holds nearly still while the line is up, so the shot is always readable
    b.spin += (b.beam ? b.phase * 0.0012 : 0.0075 + b.phase * 0.0035);
    const spin = b.spin, r = 50 + Math.sin(b.age * 0.02) * 16;
    b.parts.forEach((q, i) => { q.x = b.x + Math.cos(spin + i * Math.PI) * r * 1.25; q.y = b.y + Math.sin(spin + i * Math.PI) * r * 0.62; });
    const [a, c] = b.parts;
    // The line of best fit extends right across the field
    const cyc = b.t % 260;
    b.beam = b.t > 60 && cyc > 130 && cyc < 215 ? cyc - 130 : 0;
    if (b.beam === 1) w.events.push({ e: "beam" });
    if (b.beam > 45) {
      const dx = c.x - a.x, dy = c.y - a.y, l = Math.hypot(dx, dy), p = w.s.player;
      if (Math.abs(dy * (p.x - a.x) - dx * (p.y - a.y)) / l < 3.4 + w.hitR) w.hitPlayer();
    }
    if (b.phase === 0) {
      if (every(w, b, 44)) { w.fan(a.x, a.y, 3, 0.5, 1.6); w.fan(c.x, c.y, 3, 0.5, 1.6); }
      if (every(w, b, 150, 70)) scatter(w, b, 11);
    } else if (b.phase === 1) {
      if (every(w, b, 8)) b.parts.forEach((q, i) => w.polar(q.x, q.y, (i ? 1 : -1) * b.t * 0.043, 1.3, i ? B_PELLET : B_ORB));
      if (every(w, b, 120)) scatter(w, b, 13);
    } else {
      if (every(w, b, 46)) { w.ring(a.x, a.y, 14, 1.25, B_PELLET, b.t, 0.006); w.ring(c.x, c.y, 14, 1.25, B_ORB, b.t, -0.006); }
      if (every(w, b, 90, 40)) scatter(w, b, 15);
    }
  },

  // FORM 8-K: a paper centipede. The attachments shoot; the head is the filing.
  3(w, b) {
    const f = 0.0115 + b.phase * 0.0035;
    if (b.age === 1) b.beam = 0;
    const at = (t: number) => {
      const k = Math.min(1, b.age / 110);
      return { x: W / 2 + Math.sin(t * f * 1.0) * 92, y: -60 + k * (150 + Math.sin(t * f * 2.0 + 0.6) * 44 + Math.sin(t * f * 0.37) * 18) };
    };
    const h = at(b.age); b.x = h.x; b.y = h.y;
    b.parts.forEach((q, i) => { const o = at(b.age - (i + 1) * (11 - b.phase * 2)); q.x = o.x; q.y = o.y - (i + 1) * 1.5; });
    const alive = b.parts.filter((q) => q.hp > 0);
    if (alive.length && every(w, b, 13)) {
      const q = alive[Math.floor(nextRandom(w.s) * alive.length)];
      if (q.y > 0) w.bullet(q.x, q.y + 6, range(w.s, -0.25, 0.25), 1.35, B_PAPER);
    }
    if (b.phase === 0 && every(w, b, 85)) w.fan(b.x, b.y, 5, 1, 1.75, B_NEEDLE);
    if (b.phase === 1) {
      if (every(w, b, 70)) w.ring(b.x, b.y, 16, 1.35, B_PAPER, b.t);
      if (every(w, b, 24)) w.aim(b.x, b.y, 2.2, B_NEEDLE);
    }
    if (b.phase === 2) {
      if (every(w, b, 6)) w.polar(b.x, b.y, Math.sin(b.t * 0.045) * 1.25 + Math.PI / 2, 1.8, B_NEEDLE);
      if (every(w, b, 80)) w.ring(b.x, b.y, 18, 1.2, B_PAPER, b.t);
    }
  },

  // BOLOGNESE: lobbed meatballs that burst, noodles that wave, steam under pressure.
  4(w, b) {
    ease(b, W / 2 + Math.sin(b.age * 0.016) * 66, 80 + Math.abs(Math.sin(b.age * 0.05)) * -8);
    const meat = (n: number) => { for (let i = 0; i < n; i++) w.bullet(b.x, b.y - 20, range(w.s, -1.5, 1.5), range(w.s, -1.5, -0.7), B_MEAT); };
    const noodle = (side: number) => w.polar(b.x + side * 24, b.y, Math.PI / 2 + side * (0.5 + Math.sin(b.t * 0.03) * 0.5), 1.45, B_WOBBLE);
    if (b.phase === 0) {
      if (every(w, b, 74)) meat(2);
      if (every(w, b, 12)) noodle(Math.floor(b.t / 90) % 2 ? 1 : -1);
    } else if (b.phase === 1) {
      if (every(w, b, 10)) { noodle(1); noodle(-1); }
      if (every(w, b, 96)) w.ring(b.x, b.y - 16, 20, 0.6, B_ORB, b.t, 0, 1.014);
    } else {
      if (every(w, b, 60)) meat(3);
      if (every(w, b, 13)) noodle(b.t % 2 ? 1 : -1);
      if (every(w, b, 120, 60)) w.ring(b.x, b.y - 16, 18, 2.2, B_ORB, b.t, 0.012, 0.98);
    }
  },

  // LEGACY: a mainframe. Break both modules and the core has to face you itself.
  5(w, b) {
    ease(b, W / 2 + Math.sin(b.age * 0.009) * 34, 82 + Math.sin(b.age * 0.02) * 6);
    b.parts.forEach((q, i) => { q.x = b.x + (i ? 1 : -1) * 50; q.y = b.y + 10 + Math.sin(b.age * 0.03 + i * 2) * 5; });
    b.parts.forEach((q, i) => {
      if (q.hp <= 0) return;
      if (every(w, b, 52, i * 26)) w.fan(q.x, q.y + 10, 3, 0.36, 1.9, B_NEEDLE);
      if (every(w, b, 16, i * 8)) w.polar(q.x, q.y + 8, Math.PI / 2 + Math.sin(b.t * 0.04) * 0.9 * (i ? 1 : -1), 1.35);
    });
    const open = !shielded(b);
    if (b.phase === 0) {
      if (every(w, b, open ? 40 : 110)) w.ring(b.x, b.y, open ? 16 : 12, 1.2, B_ORB, b.t);
    } else if (b.phase === 1) {
      if (every(w, b, 7)) for (let i = 0; i < 3; i++) w.polar(b.x, b.y, b.t * 0.027 + (i * TAU) / 3, 1.45, B_PELLET, 0.004);
      if (every(w, b, 88)) w.fan(b.x, b.y + 10, 5, 0.7, 2.1, B_NEEDLE);
    } else {
      // Segfault: walls of memory with one hole in them
      const cyc = b.t % 170;
      if (b.t > 0 && (cyc === 20 || cyc === 50 || cyc === 80)) {
        const gap = 30 + nextRandom(w.s) * (W - 60);
        for (let x = 6; x < W; x += 13) if (Math.abs(x - gap) > 25) w.bullet(x, 24, 0, 1.45, B_ORB);
      }
      if (every(w, b, 9)) for (const d of [1, -1]) w.polar(b.x, b.y, d * b.t * 0.036, 1.3, B_PELLET, d * 0.005);
      if (every(w, b, 150, 100)) w.fan(b.x, b.y, 3, 0.3, 2.4, B_NEEDLE);
    }
    if (every(w, b, 540, 270)) for (let i = 0; i < 6; i++) w.addEnemy("wasp", { path: 2, mirror: i % 2 === 0, t: -i * 14, speed: 2.2 });
  },
};

/** Data points appear along a regression line, hang, then fall off it. */
function scatter(w: World, b: Boss, n: number) {
  const a = Math.sin(b.t * 0.05) * 0.5;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1) - 0.5) * 220;
    w.bullet(W / 2 + u, 60 + Math.sin(a) * u + range(w.s, -9, 9), 0, 0.12, B_ORB, 0, 1.026);
  }
}
