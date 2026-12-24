import type { Cosmos } from "../cosmos/cosmos";
import type { Stop } from "../cosmos/universe";
export interface Stage {
  cosmos: Cosmos; stops: Stop[];
  /** True while something opaque hides all of space. */
  covered: boolean;
}
