/**
 * The OKLCH chroma below which a colour reads as grey, white, black or a muted off-white. It
 * matches an HCT chroma of about 6. Material palettes take their hue from such a colour even
 * though it has no meaningful hue, so a grey seed produces an unrelated tint.
 */
const neutralChroma = 0.02;

function linearChannel(value: number) {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

/**
 * The OKLCH chroma of a `#rrggbb` colour. Computed directly, so that callers in every page's
 * initial load do not need the Material colour utilities.
 */
export function oklchChroma(hex: string): number {
  const rgb = Number.parseInt(hex.slice(1), 16);
  const red = linearChannel(rgb >> 16);
  const green = linearChannel((rgb >> 8) & 0xff);
  const blue = linearChannel(rgb & 0xff);
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const a = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short;
  const b = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short;
  return Math.hypot(a, b);
}

/** Whether a `#rrggbb` colour has too little chroma for its hue to mean anything. */
export function isNeutralColor(hex: string): boolean {
  return oklchChroma(hex) < neutralChroma;
}
