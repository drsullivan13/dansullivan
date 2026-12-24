/** Where every page sits in space. Newest is nearest; flying forward goes back in time. */
export type World = "arcade" | "ocean" | "eye" | "paper" | "pasta" | "words" | "star" | "moon" | "city";
export const WORLDS: World[] = ["arcade", "ocean", "eye", "paper", "pasta", "words", "star", "moon", "city"];

export interface Stop {
  id: string;
  kind: "project" | "post" | "recipe" | "moment" | "origin";
  /** The page that lives here, if there is one. */
  href?: string;
  title: string;
  /** Milliseconds. The origin has none: it is before the tape starts. */
  date?: number;
  world: World;
  /** Which sauce, for food planets. */
  flavour?: number;
  /** Sector id, when one of the game's bosses guards this page. */
  boss?: number;
}
export interface Vec { x: number; y: number; z: number }
export interface Pose extends Vec { roll: number }

export const GAP = 74, FOV = 2.3;
export const radius = (s: Stop) => (s.kind === "origin" ? 15 : s.kind === "moment" && s.world === "moon" ? 6.5 : 10);
export const centre = (i: number): Vec => ({ x: i % 2 ? -14 : 14, y: [0, 2.5, -2, 1.5, -1][i % 5], z: -GAP * i });
/** Planets alternate sides so the words can too. */
export const side = (i: number) => (i % 2 ? -1 : 1);

export type Shot = "stop" | "page" | "end";
/** A camera position that puts planet `i` beside the text on wide screens and above it on tall ones. */
export function pose(stops: Stop[], i: number, aspect: number, shot: Shot = "stop"): Pose {
  const c = centre(i), r = radius(stops[i]), wide = aspect > 1.05;
  let nx: number, ny: number, a: number; // planet centre and radius on screen, in half-heights
  if (wide) {
    const s = shot === "stop" ? side(i) : 1;
    nx = s * aspect * (shot === "page" ? 0.55 : 0.47); ny = shot === "page" ? -0.04 : 0; a = Math.min(shot === "page" ? 0.7 : 0.6, aspect * 0.4);
    if (stops[i].kind === "moment") a *= 0.8;
    if (stops[i].kind === "origin" && shot === "page") { nx = -aspect * 0.48; a = Math.min(0.95, aspect * 0.5); } // behind the portrait
  } else { nx = shot === "page" ? aspect * 0.3 : 0; ny = 0.52; a = aspect * (shot === "page" ? 0.62 : 0.56); }
  const d = (r * FOV) / a;
  return { x: c.x - (nx * d) / FOV, y: c.y - (ny * d) / FOV, z: c.z + d, roll: wide ? side(i) * 0.03 : 0 };
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp = (a: Pose, b: Pose, k: number): Pose => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), roll: mix(a.roll, b.roll, k) });
export const ease = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * k * (k * (k * 6 - 15) + 10); };
