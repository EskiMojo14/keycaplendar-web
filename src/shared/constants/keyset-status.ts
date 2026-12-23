import type { Database } from "#types/supabase";

import type { ExtendedColor } from "./colors";

type KeysetStatus = Database["public"]["Enums"]["keyset_status"];

/**
 * The extended colour family of each keyset status, shared by status chips and charts so a status
 * looks the same everywhere. Colours carry the status's tone: green for a live group buy, red for a
 * cancelled one, and neutral grey for one that has closed.
 */
export const keysetStatusColors = {
  ic: "purple",
  future: "amber",
  ongoing: "green",
  closed: "grey",
  canceled: "red",
} satisfies Record<KeysetStatus, ExtendedColor>;

/**
 * How far each status's chart colour mixes from its harmonised colour towards its colour container,
 * in light and dark themes. Chosen so neighbouring statuses, in enum order, stay distinguishable
 * with and without colour-vision deficiency. See docs/keyset-status-colours.md.
 */
const chartContainerMix = {
  ic: { light: 0, dark: 45 },
  future: { light: 30, dark: 30 },
  ongoing: { light: 0, dark: 75 },
  closed: { light: 30, dark: 30 },
  canceled: { light: 0, dark: 75 },
} satisfies Record<KeysetStatus, { light: number; dark: number }>;

/** The CSS colour that represents a status in charts, such as a segment or a swatch. */
export function keysetStatusChartColor(status: KeysetStatus): string {
  const family = keysetStatusColors[status];
  const { light, dark } = chartContainerMix[status];
  const tone = (percent: number) =>
    `color-mix(in oklab, var(--md-extended-color-${family}-harmonized-color), var(--md-extended-color-${family}-harmonized-color-container) ${percent}%)`;
  return `light-dark(${tone(light)}, ${tone(dark)})`;
}
