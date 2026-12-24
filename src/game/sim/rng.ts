/** Mulberry32. The whole generator is one integer, so it snapshots for free. */
export function nextRandom(s: { rng: number }): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const range = (s: { rng: number }, a: number, b: number) => a + (b - a) * nextRandom(s);
export const int = (s: { rng: number }, a: number, b: number) => Math.floor(range(s, a, b + 1));
export const pick = <T>(s: { rng: number }, list: readonly T[]): T => list[Math.floor(nextRandom(s) * list.length)];

export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h | 0;
}
