import type { TimelineMonth } from "#/routes/statistics/-queries";

/** Colour steps after "none"; each covers an equal share of the busiest month. */
export const steps = 5;
export const levels = Array.from({ length: steps + 1 }, (_, level) => level);
export interface HeatmapCell {
  year: string;
  /** The month's index, from 0 for January. */
  month: number;
  keysets: number;
  level: number;
}

export interface HeatmapLevel {
  level: number;
  first: number;
  last: number;
}

/**
 * Every month of the years, with its sets and colour level. Levels split the busiest month's count
 * into equal steps, so the colours always use the whole range.
 */
export function heatmapCells(
  months: ReadonlyArray<TimelineMonth>,
  [first, last]: [number, number],
) {
  const counts = new Map(months.map(({ month, keysets }) => [month.slice(0, 7), keysets]));
  const busiest = Math.max(0, ...counts.values());
  const step = Math.max(1, Math.ceil(busiest / steps));
  const levelOf = (keysets: number) =>
    keysets === 0 ? 0 : Math.min(steps, Math.ceil(keysets / step));

  const cells: Array<HeatmapCell> = [];
  for (let year = first; year <= last; year++) {
    for (let month = 0; month < 12; month++) {
      const keysets = counts.get(`${year}-${String(month + 1).padStart(2, "0")}`) ?? 0;
      cells.push({ year: String(year), month, keysets, level: levelOf(keysets) });
    }
  }
  const used: Array<HeatmapLevel> = levels.slice(1, levelOf(busiest) + 1).map((level) => ({
    level,
    first: (level - 1) * step + 1,
    last: Math.min(busiest, level * step),
  }));
  return { cells, levels: used };
}
