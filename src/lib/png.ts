import sharp from "sharp";
import type { Img } from "../game/art/sculpt";

export const png = async (i: Img, scale = 1) =>
  new Response(new Uint8Array(await sharp(Buffer.from(i.data), { raw: { width: i.w, height: i.h, channels: 4 } })
    .resize(i.w * scale, i.h * scale, { kernel: "nearest" }).png({ palette: true }).toBuffer()), { headers: { "Content-Type": "image/png" } });
