import type { TimelineMonth } from "#/routes/statistics/-queries";

export interface MonthCount {
  month: Date;
  keysets: number;
}

/** Every month from the first with sets to the last, so empty months keep their place. */
export function monthCounts(months: ReadonlyArray<TimelineMonth>): Array<MonthCount> {
  const first = months[0];
  const last = months.at(-1);
  if (!first || !last) return [];
  const counts = new Map(months.map(({ month, keysets }) => [month.slice(0, 7), keysets]));
  const start = new Date(first.month);
  const end = new Date(last.month);
  const length =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    end.getUTCMonth() -
    start.getUTCMonth() +
    1;
  return Array.from({ length }, (_, index) => {
    const month = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1));
    return { month, keysets: counts.get(month.toISOString().slice(0, 7)) ?? 0 };
  });
}
