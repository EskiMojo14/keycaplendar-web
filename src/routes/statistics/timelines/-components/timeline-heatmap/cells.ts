import type { TimelineMonth } from "#/routes/statistics/-queries";

export interface HeatmapCell {
  year: string;
  /** The month's index, from 0 for January. */
  month: number;
  keysets: number;
  /**
   * The month's count as a whole-number percentage of the busiest month's. Any month with sets is
   * at least 1%, so only empty months are 0.
   */
  intensity: number;
}

/** Every month of the years, with its sets and its count relative to the busiest month. */
export function heatmapCells(
  months: ReadonlyArray<TimelineMonth>,
  [first, last]: [number, number],
) {
  const counts = new Map(months.map(({ month, keysets }) => [month.slice(0, 7), keysets]));
  const busiest = Math.max(0, ...counts.values());
  const intensityOf = (keysets: number) =>
    keysets === 0 ? 0 : Math.max(1, Math.round((keysets / busiest) * 100));

  const cells: Array<HeatmapCell> = [];
  for (let year = first; year <= last; year++) {
    for (let month = 0; month < 12; month++) {
      const keysets = counts.get(`${year}-${String(month + 1).padStart(2, "0")}`) ?? 0;
      cells.push({ year: String(year), month, keysets, intensity: intensityOf(keysets) });
    }
  }
  return { cells, busiest };
}
