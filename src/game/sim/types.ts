export const W = 240;
export const H = 360;

/** Rollback rewinds this many ticks (60 per second), snapshotting every SNAP_EVERY. */
export const REWIND_TICKS = 150;
export const SNAP_EVERY = 3;
/** After a hit you have this long to roll it back before it counts. */
export const CRIT_TICKS = 34;
export const MAX_CELLS = 3;

export interface Input {
  mx: number; // -1..1
  my: number;
  fire: boolean;
  focus: boolean;
  roll: boolean;
  /** Relative drag in playfield pixels (touch and mouse). Applied on top of mx/my. */
  dx: number;
  dy: number;
}

export const idle = (): Input => ({ mx: 0, my: 0, fire: false, focus: false, roll: false, dx: 0, dy: 0 });

export type UpgradeId =
  | "hotReload" | "loadBalancer" | "garbage" | "cache" | "retry" | "fork"
  | "regex" | "cron" | "loadShed" | "strict" | "linter";

export interface Player {
  x: number; y: number; vx: number; vy: number;
  shield: number; maxShield: number;
  power: number; // 1..5
  cells: number; // rollback charge, 0..MAX_CELLS
  inv: number;
  crit: number; // >0 while a hit is pending
  cool: number;
  missile: number;
  firing: boolean;
  focus: boolean;
  alive: boolean;
}

export type EnemyKind =
  | "mite" | "moth" | "wasp" | "beetle" | "roach" | "heisen" | "leak" | "crate";

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number; y: number; px: number; py: number;
  hp: number;
  /** 0 path, 1 seek slot, 2 formation, 3 dive, 4 return */
  phase: number;
  t: number; // negative while waiting to enter
  path: number; mirror: boolean; speed: number;
  sx: number; sy: number; // slot; sx < 0 means "no slot, fly through"
  ax: number; ay: number; // dive anchor
  cool: number;
  flash: number;
  size: number;
}

export interface Part { x: number; y: number; r: number; hp: number; flash: number }

export interface Boss {
  kind: number;
  x: number; y: number; px: number; py: number;
  hp: number; maxHp: number;
  phase: number;
  t: number; // ticks in phase
  age: number;
  flash: number;
  dying: number;
  parts: Part[];
  spin: number;
  beam: number; // 0 off, 1..40 telegraph, >40 live
}

export interface Pickup { x: number; y: number; vx: number; vy: number; kind: "bit" | "power" | "shield" | "cell"; t: number }

export type Mode = "intro" | "waves" | "warning" | "boss" | "clear" | "over";

/** Everything that rollback restores. Plain data only: numbers, arrays, typed arrays. */
export interface State {
  tick: number;
  rng: number;
  mode: Mode;
  mt: number; // ticks in mode
  score: number;
  chain: number; chainT: number; bestChain: number;
  kills: number; grazes: number; hits: number;
  beat: number; beatT: number;
  diveT: number;
  nextId: number;
  player: Player;
  enemies: Enemy[];
  pickups: Pickup[];
  boss: Boss | null;
  bullets: Float32Array; nb: number;
  shots: Float32Array; ns: number;
}

/** Bullet layout */
export const BS = 10;
export const BX = 0, BY = 1, BVX = 2, BVY = 3, BKIND = 4, BAGE = 5, BTURN = 6, BACC = 7, BGRAZE = 8, BAUX = 9;
export const MAX_BULLETS = 520;
/** Shot layout: x y vx vy kind dmg pierce age */
export const SS = 8;
export const MAX_SHOTS = 160;

export const B_PELLET = 0, B_ORB = 1, B_NEEDLE = 2, B_MEAT = 3, B_WOBBLE = 4, B_PAPER = 5;
export const BULLET_R = [2, 3.4, 1.8, 6, 2.4, 2.8];

export type GameEvent =
  | { e: "shot"; x: number; y: number; echo?: boolean }
  | { e: "missile"; x: number; y: number }
  | { e: "spark"; x: number; y: number }
  | { e: "kill"; x: number; y: number; kind: EnemyKind; size: number; score: number }
  | { e: "ehit"; x: number; y: number }
  | { e: "graze"; x: number; y: number }
  | { e: "bit" }
  | { e: "power"; kind: string; x: number; y: number }
  | { e: "crit"; x: number; y: number }
  | { e: "hurt"; x: number; y: number }
  | { e: "death"; x: number; y: number }
  | { e: "enemyFire" }
  | { e: "warning" }
  | { e: "bossPhase"; x: number; y: number; phase: number }
  | { e: "partDown"; x: number; y: number }
  | { e: "bossDying"; x: number; y: number }
  | { e: "bossDead"; x: number; y: number; score: number }
  | { e: "clear" }
  | { e: "chain"; mult: number }
  | { e: "cell" }
  | { e: "rewind" }
  | { e: "rewindEnd"; x: number; y: number }
  | { e: "echoEnd"; x: number; y: number }
  | { e: "beam" }
  | { e: "wipe"; x: number; y: number };
