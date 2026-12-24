import type { APIRoute } from "astro";
import { boss, sprite } from "../../game/art/portraits";
import { png } from "../../lib/png";

const SINGLES = ["logo", "ship", "mite1_0", "moth2_0", "wasp3_0", "beetle5_0", "mite4_0", "moth4_0", "wasp4_0", "beetle4_0", "heisen0", "roach0", "leak0", "crate0", "power", "shield", "cell",
  "shipL1", "shipL2", "shipR1", "shipR2", "tentacle", "tip", "jelly", "pupil", "noodle", "eyeA", "eyeB", "irisA", "irisB", "page", "head8k", "pot", "lid", "module", "core", "heart",
  "bigboom0", "bigboom1", "bigboom2", "bigboom3", "bigboom4", "bigboom5", "bigboom6", "bigboom7", "b3"];
export const getStaticPaths = () => [...SINGLES, ...[1, 2, 3, 4, 5].map((n) => `boss${n}`)].map((name) => ({ params: { name } }));

/** The game's own sprites, rendered at build time so the pages and the game can never disagree. */
export const GET: APIRoute = ({ params }) => {
  const n = params.name!;
  return png(n.startsWith("boss") ? boss(+n[4]) : sprite(n));
};
