import type { TimelineMonth } from "#/routes/statistics/-queries";

export interface MonthCount {
  month: Date;
  keysets: number;
}

/**
 * The filtered sets in every month from the January before the catalogue's first sets to its last
 * month with sets, for the same years. Taking the range from the whole catalogue keeps the number of
 * months the same whichever filters are chosen, since the chart can only animate its line and area
 * between updates with the same number of points. There are at least two months, since a single point
 * wouldn't draw a line.
 */
export function monthCounts(
  months: ReadonlyArray<TimelineMonth>,
  catalogueMonths: ReadonlyArray<TimelineMonth>,
): Array<MonthCount> {
  const counts = new Map(months.map(({ month, keysets }) => [month.slice(0, 7), keysets]));
  // The two are fetched separately, so a set just added or redated may only be in the filtered months.
  const shown = [...catalogueMonths, ...months].map(({ month }) => month).toSorted();
  const first = shown[0];
  const last = shown.at(-1);
  if (!first || !last) return [];
  const firstYear = new Date(first).getUTCFullYear();
  const end = new Date(last);
  const length = Math.max(2, (end.getUTCFullYear() - firstYear) * 12 + end.getUTCMonth() + 1);
  return Array.from({ length }, (_, index) => {
    const month = new Date(Date.UTC(firstYear, index, 1));
    return { month, keysets: counts.get(month.toISOString().slice(0, 7)) ?? 0 };
  });
}
