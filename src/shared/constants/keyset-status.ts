import type { Database } from "#types/supabase";

import type { ExtendedColor } from "./colors";

export type KeysetStatus = Database["public"]["Enums"]["keyset_status"];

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

/** The system colour of a status in charts, generated with the harmonised colours. */
export const keysetStatusChartProperty = (status: KeysetStatus) =>
  `--md-sys-color-chart-status-${status}` as const;

/** The CSS colour that represents a status in charts, such as a segment or a swatch. */
export const keysetStatusChartColor = (status: KeysetStatus) =>
  `var(${keysetStatusChartProperty(status)})`;
