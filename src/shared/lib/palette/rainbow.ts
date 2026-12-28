/** Chroma below which a colour has no meaningful hue, such as white, greys and black. */
const neutralChroma = 0.02;
/** Hue where the rainbow starts, so pinks follow purples instead of preceding reds. */
const startHue = 15;

const hexPattern = /^#[0-9a-f]{6}$/;

interface Oklch {
  lightness: number;
  chroma: number;
  hue: number;
}

function linear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

/** Converts a lowercase `#rrggbb` sRGB colour to OKLCH, with hue in degrees. */
export function hexToOklch(hex: string): Oklch {
  if (!hexPattern.test(hex)) {
    throw new RangeError("Colour must be an opaque sRGB colour in lowercase #rrggbb format");
  }
  const channel = (index: number) => linear(Number.parseInt(hex.slice(index, index + 2), 16) / 255);
  const red = channel(1);
  const green = channel(3);
  const blue = channel(5);
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    lightness: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    chroma: Math.hypot(a, b),
    hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360,
  };
}

interface RainbowColour {
  code: string;
  hex: string | null;
}

// Codes that differ only by case are distinct, unlike with the shared collators.
// oxlint-disable-next-line project/prefer-shared-intl -- Only colour codes need this.
const collator = new Intl.Collator("en-GB", { numeric: true });

/**
 * Sorts colours in rainbow order by perceptual hue, starting from red. Neutrals follow from
 * light to dark, then colours without a hex by code.
 */
export function sortByRainbow<Colour extends RainbowColour>(
  colours: ReadonlyArray<Colour>,
): Array<Colour> {
  const keyed = colours.map((colour) => {
    if (colour.hex === null) return { colour, group: 2, primary: 0, secondary: 0 };
    const { lightness, chroma, hue } = hexToOklch(colour.hex);
    return chroma < neutralChroma
      ? { colour, group: 1, primary: -lightness, secondary: 0 }
      : { colour, group: 0, primary: (hue - startHue + 360) % 360, secondary: -lightness };
  });
  return keyed
    .toSorted(
      (a, b) =>
        a.group - b.group ||
        a.primary - b.primary ||
        a.secondary - b.secondary ||
        collator.compare(a.colour.code, b.colour.code),
    )
    .map(({ colour }) => colour);
}
