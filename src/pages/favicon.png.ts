import { blit } from "../game/art/portraits";
import { img } from "../game/art/sculpt";
import { png } from "../lib/png";
export const GET = () => { const o = img(24, 24); blit(o, "ship", 12, 12); return png(o, 4); };
