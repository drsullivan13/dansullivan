import { pilot } from "../src/game/sim/pilot";
import { World } from "../src/game/sim/world";

const LIMIT = 60 * 60 * 5;

/** Flies one sector to the end and reports how it went. */
export function fly(sector: number, difficulty: number, seed: string, immortal = false) {
  const w = new World({ seed, difficulty, sector });
  let ticks = 0, peak = 0;
  while (w.s.mode !== "clear" && w.s.mode !== "over" && ticks < LIMIT) {
    if (immortal) w.s.player.shield = Math.max(1, w.s.player.shield);
    w.step(pilot(w));
    w.drain();
    peak = Math.max(peak, w.s.nb);
    ticks++;
  }
  return { mode: w.s.mode, secs: Math.round(ticks / 60), hits: w.s.hits, rolls: w.rollbacks, score: w.s.score, peak, power: w.s.player.power, w };
}
