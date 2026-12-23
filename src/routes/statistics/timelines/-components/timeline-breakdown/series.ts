import * as copy from "#/routes/statistics/-copy";
import type { TimelineGroupMonth, TimelineMonth } from "#/routes/statistics/-queries";

/** The most groups a breakdown names; the chart has one colour for each. */
export const seriesLimit = 8;

/**
 * Whether the breakdown can name every chosen group. More can be chosen than fit, such as when a
 * reader removes one group from a filter that starts with them all.
 */
const namesChosen = (chosen: ReadonlyArray<string>) =>
  chosen.length > 0 && chosen.length <= seriesLimit;

/** How many groups to fetch: all the chosen ones, if they fit, or only the largest. */
export function breakdownLimit(chosen: ReadonlyArray<string>) {
  return namesChosen(chosen) ? undefined : seriesLimit;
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
 * so choosing another doesn't recolour those already shown. Without a choice, or with more chosen
 * than fit, the largest groups come first and the rest gather as Other. Months run from the first
 * year to the last month with sets.
 */
export function breakdown({ rows, chosen, years: [first, last] }: BreakdownOptions) {
  let named: Array<string>;
  let seriesOf: (group: string | null) => string | undefined;
  if (namesChosen(chosen)) {
    named = [...chosen];
    const shown = new Set(named);
    seriesOf = (group) => (group !== null && shown.has(group) ? group : undefined);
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

  // Run to the last month with sets, rather than leaving the rest of its year empty.
  const latest = [...counts.keys()].reduce((max, id) => {
    const month = id.slice(id.lastIndexOf("|") + 1);
    return month > max ? month : max;
  }, "");
  const end = latest ? new Date(`${latest}-01T00:00:00Z`) : new Date(Date.UTC(last, 11, 1));
  const months: Array<Date> = [];
  for (let month = new Date(Date.UTC(first, 0, 1)); month <= end;) {
    months.push(month);
    month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));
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

/**
 * The sets in each month, by `YYYY-MM`. Group counts can't be added up for this: a set counts once
 * for each of its designers or vendors, and not at all without a known group.
 */
export function monthTotals(months: ReadonlyArray<TimelineMonth>): ReadonlyMap<string, number> {
  return new Map(months.map(({ month, keysets }) => [month.slice(0, 7), keysets]));
}

export interface MonthGroup {
  group: string;
  keysets: number;
  /** The part of the month's sets that are in the group, from 0 to 1. */
  share: number;
}

interface MonthBreakdownOptions {
  /** Every group's counts, without a limit. */
  rows: ReadonlyArray<TimelineGroupMonth>;
  /** Groups the reader chose. When there are any, only they are listed, sets or not. */
  chosen: ReadonlyArray<string>;
  /** The month to break down, as `YYYY-MM`. */
  month: string;
  /** The month's sets, counting each once. */
  total: number;
}

/** Each group's sets in one month, largest first. */
export function monthBreakdown({
  rows,
  chosen,
  month,
  total,
}: MonthBreakdownOptions): Array<MonthGroup> {
  const counts = new Map<string, number>(chosen.map((group) => [group, 0]));
  for (const row of rows) {
    if (row.group === null || !row.month.startsWith(month)) continue;
    if (chosen.length > 0 && !counts.has(row.group)) continue;
    counts.set(row.group, (counts.get(row.group) ?? 0) + row.keysets);
  }
  return [...counts]
    .toSorted(([a, x], [b, y]) => y - x || a.localeCompare(b, "en-GB"))
    .map(([group, keysets]) => ({ group, keysets, share: total > 0 ? keysets / total : 0 }));
}

/**
 * The month a breakdown opens on, as `YYYY-MM`: of those with groups to list, the one with the
 * most sets, the latest of any tie. Undefined when no month has groups.
 */
export function defaultMonth(
  rows: ReadonlyArray<TimelineGroupMonth>,
  totals: ReadonlyMap<string, number>,
) {
  let busiest: [string, number] | undefined;
  for (const month of new Set(rows.map((row) => row.month.slice(0, 7)))) {
    const keysets = totals.get(month) ?? 0;
    if (!busiest || keysets > busiest[1] || (keysets === busiest[1] && month > busiest[0])) {
      busiest = [month, keysets];
    }
  }
  return busiest?.[0];
}
