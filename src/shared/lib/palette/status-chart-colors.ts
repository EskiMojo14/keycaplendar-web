import {
  argbFromHex,
  Blend,
  Hct,
  hexFromArgb,
  TonalPalette,
} from "@material/material-color-utilities";

import { extendedColorSeed } from "#/shared/constants/colors";
import {
  keysetStatusChartProperty,
  keysetStatusColors,
  type KeysetStatus,
} from "#/shared/constants/keyset-status";

import type { MaterialPalettes } from "./image-palette";
import { schemeLightnessTokens } from "./lightness-tokens";
import type { NamedExtendedColorToken } from "./named-extended-colors";

type ChartTone = "strong" | "soft";

/**
 * Neighbouring statuses, in enum order, alternate between the two tones, so their lightness alone
 * tells them apart. See docs/keyset-status-colours.md.
 */
const statusTones = {
  ic: "strong",
  future: "soft",
  ongoing: "strong",
  closed: "soft",
  canceled: "strong",
} satisfies Record<KeysetStatus, ChartTone>;

/**
 * Material tones, from 0 (black) to 100 (white). Each pair is at least 20 apart, and far enough
 * from the surface's tone for a contrast ratio of 3:1. Both grow with the contrast setting.
 */
const chartTones = {
  standard: { light: { strong: 35, soft: 55 }, dark: { strong: 50, soft: 70 } },
  medium: { light: { strong: 30, soft: 50 }, dark: { strong: 60, soft: 80 } },
  high: { light: { strong: 20, soft: 45 }, dark: { strong: 65, soft: 90 } },
} satisfies Record<keyof MaterialPalettes, Record<"light" | "dark", Record<ChartTone, number>>>;

// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const statuses = Object.keys(statusTones) as Array<KeysetStatus>;

/** Each status's chart colour, harmonised with a source colour in lowercase `#rrggbb` format. */
export function statusChartColorTokens({
  contrast,
  harmonizeWith,
}: {
  contrast: keyof MaterialPalettes;
  harmonizeWith: string;
}): Array<NamedExtendedColorToken> {
  const source = argbFromHex(harmonizeWith);
  const { light, dark } = chartTones[contrast];
  return statuses.map((status) => {
    const seed = argbFromHex(extendedColorSeed(keysetStatusColors[status]));
    const palette = TonalPalette.fromHct(Hct.fromInt(Blend.harmonize(seed, source)));
    const tone = statusTones[status];
    const lightArgb = palette.tone(light[tone]);
    const darkArgb = palette.tone(dark[tone]);
    const property = keysetStatusChartProperty(status);
    return {
      property,
      value: `light-dark(${hexFromArgb(lightArgb)}, ${hexFromArgb(darkArgb)})`,
      flags: schemeLightnessTokens(property, lightArgb, darkArgb),
    };
  });
}
