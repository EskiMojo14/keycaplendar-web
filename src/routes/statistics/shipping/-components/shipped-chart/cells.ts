import type { ShippedMonth } from "#/routes/statistics/-queries";

export interface ShippedCell {
  year: string;
  /** The month's index, from 0 for January. */
  month: number;
  shipped: number;
  unshipped: number;
  /** The whole-number percentage shipped, or undefined for a month without sets. */
  share: number | undefined;
}

/**
 * The whole-number percentage of sets shipped. A partly shipped month never rounds to 0% or 100%,
 * so those colours always mean none or all.
 */
function shareOf(shipped: number, unshipped: number) {
  const keysets = shipped + unshipped;
  if (keysets === 0) return undefined;
  const share = Math.round((shipped / keysets) * 100);
  if (shipped > 0 && share === 0) return 1;
  if (unshipped > 0 && share === 100) return 99;
  return share;
}

/** Every month of the years the GB ends span, with its counts and shipped share. */
export function shippedCells(months: ReadonlyArray<ShippedMonth>) {
  const counts = new Map(months.map((month) => [month.month.slice(0, 7), month]));
  const years = months.map(({ month }) => Number(month.slice(0, 4)));
  const cells: Array<ShippedCell> = [];
  if (years.length === 0) return cells;
  for (let year = Math.min(...years); year <= Math.max(...years); year++) {
    for (let month = 0; month < 12; month++) {
      const counted = counts.get(`${year}-${String(month + 1).padStart(2, "0")}`);
      const shipped = counted?.shipped ?? 0;
      const unshipped = counted?.unshipped ?? 0;
      cells.push({
        year: String(year),
        month,
        shipped,
        unshipped,
        share: shareOf(shipped, unshipped),
      });
    }
  }
  return cells;
}
