import type { TimelineMonth } from "#/routes/statistics/-queries";

export interface MonthCount {
  month: Date;
  keysets: number;
}

/**
 * Every month of the chosen years, both inclusive. The number of months depends only on the years,
 * not on which months have sets, since the chart can only animate its line and area between updates
 * with the same number of points.
 */
export function monthCounts(
  months: ReadonlyArray<TimelineMonth>,
  [first, last]: readonly [number, number],
): Array<MonthCount> {
  const counts = new Map(months.map(({ month, keysets }) => [month.slice(0, 7), keysets]));
  return Array.from({ length: (last - first + 1) * 12 }, (_, index) => {
    const month = new Date(Date.UTC(first, index, 1));
    return { month, keysets: counts.get(month.toISOString().slice(0, 7)) ?? 0 };
  });
}
