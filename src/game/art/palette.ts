/**
 * Colours come from the pixel portrait on the About page: cap blue, jacket maroon,
 * sherpa cream, explosion orange, plus the alien teal and purple in its background.
 */
export type RGB = [number, number, number];
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h: string[]): RGB[] => h.map(hex);

export const INK = hex("#0d0a16");
export const CREAM = hex("#f6ead0");

/** Dark to light. */
export const RAMPS = {
  blue: ramp("#16203f", "#24407c", "#3b68b0", "#6d9fe0", "#b9dcff"),
  maroon: ramp("#2b0a1a", "#571427", "#8c2038", "#c33f55", "#f08a8a"),
  cream: ramp("#4a3b3a", "#8a735f", "#c4a985", "#ead7b0", "#fff6e0"),
  fire: ramp("#5a1010", "#b5241a", "#f0561d", "#ffa02c", "#fff0a0"),
  teal: ramp("#06262f", "#0b4c55", "#148a84", "#3ecfae", "#c2ffe0"),
  purple: ramp("#1f0f3a", "#432068", "#7a35a0", "#b866d6", "#f0b8ff"),
  green: ramp("#12260f", "#275018", "#4f8a24", "#93c83c", "#e6ff8c"),
  steel: ramp("#14141f", "#2c2f42", "#535a73", "#8f9ab3", "#dde7f2"),
  gold: ramp("#3f2208", "#7e4a0d", "#c9851a", "#ffc53d", "#fff3b0"),
  pasta: ramp("#4b2a10", "#94591c", "#d99b3a", "#f7cf6b", "#fff2b8"),
};
export type RampName = keyof typeof RAMPS;
