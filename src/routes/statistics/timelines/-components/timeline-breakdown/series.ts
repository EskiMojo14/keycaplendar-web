import * as copy from "#/routes/statistics/-copy";
import type { TimelineGroupMonth } from "#/routes/statistics/-queries";

/** The most groups a breakdown names; the chart has one colour for each. */
export const seriesLimit = 8;

/** How many groups to fetch: all the chosen ones, to keep their order, or only the largest. */
export function breakdownLimit(chosen: ReadonlyArray<string>) {
  return chosen.length > 0 ? undefined : seriesLimit;
}

/** The series key for groups that aren't named. */
export const otherKey = "\u0000other";

export interface BreakdownSeries {
  key: string;
  /** The group's name, or `undefined` for Other. */
  group?: string;
}

export interface BreakdownPoint {
  /** The first moment of the month, in UTC. */
  month: Date;
  series: string;
  keysets: number;
}

interface BreakdownOptions {
  rows: ReadonlyArray<TimelineGroupMonth>;
  /** Groups the reader chose, in the order they chose them. Others aren't shown. */
  chosen: ReadonlyArray<string>;
  /** The first and last years, both inclusive. */
  years: [number, number];
}

/**
 * The series to draw and a point for every series in every month. Chosen groups keep their order,
 * so choosing another doesn't recolour those already shown. Without a choice, the largest groups
 * come first and the rest gather as Other.
 */
export function breakdown({ rows, chosen, years: [first, last] }: BreakdownOptions) {
  let named: Array<string>;
  let seriesOf: (group: string | null) => string | undefined;
  if (chosen.length > 0) {
    named = chosen.slice(0, seriesLimit);
    const shown = new Set(named);
    const rest = new Set(chosen.slice(seriesLimit));
    seriesOf = (group) =>
      group !== null && shown.has(group)
        ? group
        : group !== null && rest.has(group)
          ? otherKey
          : undefined;
  } else {
    const totals = new Map<string, number>();
    for (const { group, keysets } of rows) {
      if (group !== null) totals.set(group, (totals.get(group) ?? 0) + keysets);
    }
    named = [...totals]
      .toSorted(([a, x], [b, y]) => y - x || a.localeCompare(b, "en-GB"))
      .slice(0, seriesLimit)
      .map(([group]) => group);
    const shown = new Set(named);
    seriesOf = (group) => (group !== null && shown.has(group) ? group : otherKey);
  }

  const counts = new Map<string, number>();
  for (const { month, group, keysets } of rows) {
    const key = seriesOf(group);
    if (key === undefined) continue;
    const id = `${key}|${month.slice(0, 7)}`;
    counts.set(id, (counts.get(id) ?? 0) + keysets);
  }

  const series: Array<BreakdownSeries> = named.map((group) => ({ key: group, group }));
  if ([...counts.keys()].some((id) => id.startsWith(`${otherKey}|`)))
    series.push({ key: otherKey });

  const months: Array<Date> = [];
  for (let year = first; year <= last; year++) {
    for (let month = 0; month < 12; month++) months.push(new Date(Date.UTC(year, month, 1)));
  }
  const points: Array<BreakdownPoint> = series.flatMap(({ key }) =>
    months.map((month) => ({
      month,
      series: key,
      keysets: counts.get(`${key}|${month.toISOString().slice(0, 7)}`) ?? 0,
    })),
  );
  return { series, months, points };
}

/** A series' name, with Other for the groups that aren't named. */
export function seriesLabel(series: BreakdownSeries) {
  return series.group ?? copy.timelines.breakdown.other;
}
