import { describe, expect, test } from "bun:test";
import { SECTORS } from "../src/game/sim/data";
import { pilot } from "../src/game/sim/pilot";
import { idle } from "../src/game/sim/types";
import { fly } from "./fly";
import { World } from "../src/game/sim/world";

describe("sectors", () => {
  for (const s of SECTORS) for (const d of [0, 1, 2]) {
    test(`sector ${s.id} can be finished on difficulty ${d}`, () => {
      const r = fly(s.id, d, "ci", true);
      expect(r.mode).toBe("clear");
      expect(Number.isFinite(r.score)).toBe(true);
      expect(r.secs).toBeLessThan(240);
    });
  }
});

describe("determinism", () => {
  test("same seed and inputs give the same run", () => {
    const a = fly(2, 1, "same"), b = fly(2, 1, "same");
    expect(a.score).toBe(b.score);
    expect(a.w.s.rng).toBe(b.w.s.rng);
  });
  test("different seeds give different runs", () => {
    expect(fly(1, 1, "a").score).not.toBe(fly(1, 1, "b").score);
  });
});

describe("rollback", () => {
  const start = () => {
    const w = new World({ seed: "roll", difficulty: 1 });
    for (let i = 0; i < 600; i++) { w.step(pilot(w)); w.drain(); }
    w.s.player.cells = 2;
    return w;
  };
  test("restores the world from about 2.5 seconds ago and spends one cell", () => {
    const w = start(), tick = w.s.tick;
    w.step({ ...idle(), roll: true });
    let n = 0;
    while (w.rewinding && n++ < 200) w.step(idle());
    expect(tick - w.s.tick).toBeGreaterThan(120);
    expect(tick - w.s.tick).toBeLessThanOrEqual(153);
    expect(w.s.player.cells).toBeCloseTo(1, 5);
    expect(w.echo).not.toBeNull();
  });
  test("a hit can be undone before it lands", () => {
    const w = start(), shield = w.s.player.shield;
    w.s.player.inv = 0;
    w.hitPlayer();
    expect(w.s.player.crit).toBeGreaterThan(0);
    w.step({ ...idle(), roll: true });
    while (w.rewinding) w.step(idle());
    expect(w.s.player.shield).toBe(shield);
    expect(w.s.hits).toBe(0);
  });
  test("ignoring the prompt costs a shield", () => {
    const w = start(), shield = w.s.player.shield;
    w.s.player.inv = 0;
    w.hitPlayer();
    for (let i = 0; i < 40; i++) w.step(idle());
    expect(w.s.player.shield).toBe(shield - 1);
  });
  test("does nothing without a charged cell", () => {
    const w = start();
    w.s.player.cells = 0.5;
    w.step({ ...idle(), roll: true });
    expect(w.rewinding).toBe(false);
  });
});

test("three distinct upgrades are offered, never past their cap", () => {
  const w = new World({ seed: "u", difficulty: 1 });
  for (let i = 0; i < 12; i++) {
    const o = w.offers();
    expect(new Set(o.map((u) => u.id)).size).toBe(o.length);
    for (const u of o) expect(w.mod(u.id)).toBeLessThan(u.max);
    if (o[0]) w.install(o[0].id);
    w.nextSector();
  }
});
