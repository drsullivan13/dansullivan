import type { EnemyKind, UpgradeId } from "./types";

export interface Sector {
  id: number;
  name: string;
  tagline: string;
  boss: string;
  bossLine: string;
  /** Site page this sector is about. */
  href: string;
  hrefLabel: string;
  bossHp: number;
  enemies: EnemyKind[];
}

/**
 * Each sector is a level built around something on the site. To point a sector at
 * a different page, change `href`. Boss behaviour lives in bosses.ts by index.
 */
export const SECTORS: Sector[] = [
  {
    id: 1, name: "DARK POOL", tagline: "Liquidity is thin and something is moving in it.",
    boss: "SLIPPAGE", bossLine: "The price you saw is not the price you get.",
    href: "/projects/regutrade", hrefLabel: "ReguTrade",
    bossHp: 760, enemies: ["mite", "moth", "roach"],
  },
  {
    id: 2, name: "SIGNAL / NOISE", tagline: "Everything correlates with everything out here.",
    boss: "THE CORRELATOR", bossLine: "Two bodies. One line of best fit. Don't stand on it.",
    href: "/projects/financial-intelligence", hrefLabel: "Financial Intelligence",
    bossHp: 1150, enemies: ["mite", "moth", "wasp", "heisen"],
  },
  {
    id: 3, name: "FILING SEASON", tagline: "It's 8:47 AM and the paperwork is hostile.",
    boss: "FORM 8-K", bossLine: "Material event detected. It has twelve attachments.",
    href: "/projects/portfolio-intelligence-agent", hrefLabel: "Portfolio Intelligence Agent",
    bossHp: 1350, enemies: ["mite", "wasp", "beetle", "roach"],
  },
  {
    id: 4, name: "DINNER RUSH", tagline: "Mise en place. Then chaos en place.",
    boss: "BOLOGNESE", bossLine: "Cover, reduce to simmer, and dodge for twenty minutes.",
    href: "/recipes/alfredo-bolognese", hrefLabel: "Alfredo Bolognese",
    bossHp: 1700, enemies: ["mite", "moth", "wasp", "beetle"],
  },
  {
    id: 5, name: "PRODUCTION", tagline: "Friday, 4:59 PM. Somebody has to ship it.",
    boss: "LEGACY", bossLine: "No one knows how it works. No one is allowed to turn it off.",
    href: "/about", hrefLabel: "About Dan",
    bossHp: 2300, enemies: ["moth", "wasp", "beetle", "roach", "heisen", "leak"],
  },
];

export interface Upgrade { id: UpgradeId; name: string; text: string; max: number }

export const UPGRADES: Upgrade[] = [
  { id: "hotReload", name: "Hot reload", text: "Guns cycle 20% faster.", max: 3 },
  { id: "loadBalancer", name: "Load balancer", text: "Two drones fly beside you and share the work.", max: 2 },
  { id: "garbage", name: "Garbage collector", text: "Bits fly to you from anywhere and score double.", max: 1 },
  { id: "cache", name: "Warm cache", text: "Rollback charges 50% faster.", max: 2 },
  { id: "retry", name: "Retry logic", text: "One more shield, and a full repair right now.", max: 3 },
  { id: "fork", name: "Fork process", text: "Your echo hits twice as hard and runs its path twice.", max: 1 },
  { id: "regex", name: "Greedy regex", text: "Shots pass through one extra target.", max: 2 },
  { id: "cron", name: "Cron job", text: "Fires homing missiles on a schedule.", max: 3 },
  { id: "loadShed", name: "Load shedding", text: "A rollback turns every bullet on screen into bits.", max: 1 },
  { id: "strict", name: "Strict mode", text: "Your hitbox shrinks by a third.", max: 1 },
  { id: "linter", name: "Linter", text: "Graze from further away, for twice the charge.", max: 1 },
];

export interface Difficulty { id: number; name: string; text: string; speed: number; rate: number; hp: number; shield: number; score: number }

export const DIFFICULTIES: Difficulty[] = [
  { id: 0, name: "Intern", text: "Slower bullets, five shields.", speed: 0.72, rate: 0.62, hp: 0.8, shield: 5, score: 0.5 },
  { id: 1, name: "Senior", text: "The way it was designed.", speed: 1, rate: 1, hp: 1, shield: 3, score: 1 },
  { id: 2, name: "On-call", text: "Faster, denser, two shields. Double score.", speed: 1.2, rate: 1.4, hp: 1.15, shield: 2, score: 2 },
];

export interface KindDef { hp: number; score: number; r: number }
export const KINDS: Record<EnemyKind, KindDef> = {
  mite: { hp: 2, score: 50, r: 7 },
  moth: { hp: 4, score: 80, r: 8 },
  wasp: { hp: 4, score: 120, r: 7 },
  beetle: { hp: 16, score: 250, r: 10 },
  roach: { hp: 7, score: 150, r: 8 },
  heisen: { hp: 8, score: 220, r: 8 },
  leak: { hp: 14, score: 260, r: 7 },
  crate: { hp: 8, score: 200, r: 8 },
};
