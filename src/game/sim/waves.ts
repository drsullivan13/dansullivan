import { SECTORS } from "./data";
import { int, nextRandom, pick } from "./rng";
import type { EnemyKind } from "./types";

export interface Group { kind: EnemyKind; n: number; path: number; mirror: boolean; gap: number; speed: number; row: number; delay: number }
export interface Beat { groups: Group[]; wait: number; until: number }

const FORM = [0, 1, 4, 6]; // paths that end inside the field, then take a slot
const THROUGH = [2, 3, 5]; // paths that leave

/** Builds a sector's wave script. Same seed, same script: that is what makes the daily run fair. */
export function buildScript(seed: number, sector: number, loop: number): Beat[] {
  const s = { rng: (seed ^ Math.imul(sector * 31 + loop * 977 + 7, 2654435761)) | 0 };
  const cast = SECTORS[sector - 1].enemies;
  const light = cast.filter((k) => k === "mite" || k === "moth" || k === "wasp");
  const heavy = cast.filter((k) => !(light as EnemyKind[]).includes(k));
  const beats: Beat[] = [];
  const total = 7 + Math.min(3, sector);
  const flip = () => nextRandom(s) < 0.5;
  const g = (o: Partial<Group> & { kind: EnemyKind; n: number }): Group =>
    ({ path: pick(s, FORM), mirror: false, gap: 11, speed: 2.1, row: 0, delay: 0, ...o });

  for (let i = 0; i < total; i++) {
    const m = flip();
    const groups: Group[] = [];
    const style = i === 0 ? 0 : i % 4;
    if (style === 0) {
      // Twin streams, the classic entrance
      const p = pick(s, FORM);
      groups.push(g({ kind: light[0], n: 6, path: p, mirror: m, row: 2 }));
      groups.push(g({ kind: pick(s, light), n: 6, path: p, mirror: !m, row: 1, delay: 20 }));
    } else if (style === 1) {
      // Fast pass that never settles
      const p = pick(s, THROUGH);
      groups.push(g({ kind: pick(s, light), n: 8, path: p, mirror: m, gap: 10, speed: 2.3, row: -1 }));
      groups.push(g({ kind: pick(s, light), n: 8, path: p, mirror: !m, gap: 10, speed: 2.3, row: -1, delay: 80 }));
    } else if (style === 2) {
      const h = heavy.length ? pick(s, heavy) : pick(s, light);
      groups.push(g({ kind: h, n: int(s, 2, 3) + (sector > 3 ? 1 : 0), mirror: m, gap: 26, speed: 1.6, row: 0 }));
      groups.push(g({ kind: pick(s, light), n: 7, mirror: !m, row: 2, delay: 40 }));
    } else {
      // Pincer from the low flanks plus something raining down
      groups.push(g({ kind: pick(s, light), n: 5, path: 6, mirror: false, row: 1 }));
      groups.push(g({ kind: pick(s, light), n: 5, path: 6, mirror: true, row: 2 }));
      groups.push(g({ kind: pick(s, light), n: 5, path: 3, mirror: m, gap: 16, row: -1, delay: 70 }));
    }
    if (i === 1 || i === 5) groups.push(g({ kind: "crate", n: 1, path: 7, speed: 0.95, row: -1, delay: 30, mirror: flip() }));
    beats.push({ groups, wait: 520 - sector * 14, until: 3 });
  }
  return beats;
}
