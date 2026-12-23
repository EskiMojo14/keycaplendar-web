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
 * come first and the rest gather as Other. Months run from the first year to the last month with
 * sets.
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

export interface MonthGroup {
  group: string;
  keysets: number;
  /** The group's part of the month's sets, from 0 to 1. */
  share: number;
}

interface MonthBreakdownOptions {
  /** Every group's counts, without a limit. */
  rows: ReadonlyArray<TimelineGroupMonth>;
  /** Groups the reader chose. When there are any, only they are listed, sets or not. */
  chosen: ReadonlyArray<string>;
  /** The month to break down, as `YYYY-MM`. */
  month: string;
}

/** Each group's sets in one month, largest first, with the month's total. */
export function monthBreakdown({ rows, chosen, month }: MonthBreakdownOptions) {
  const counts = new Map<string, number>(chosen.map((group) => [group, 0]));
  for (const row of rows) {
    if (row.group === null || !row.month.startsWith(month)) continue;
    if (chosen.length > 0 && !counts.has(row.group)) continue;
    counts.set(row.group, (counts.get(row.group) ?? 0) + row.keysets);
  }
  const total = [...counts.values()].reduce((sum, keysets) => sum + keysets, 0);
  const groups: Array<MonthGroup> = [...counts]
    .toSorted(([a, x], [b, y]) => y - x || a.localeCompare(b, "en-GB"))
    .map(([group, keysets]) => ({ group, keysets, share: total > 0 ? keysets / total : 0 }));
  return { groups, total };
}

/**
 * The month a breakdown opens on, as `YYYY-MM`: the one with the most sets, the latest of any tie.
 * Undefined when no month has sets.
 */
export function defaultMonth(rows: ReadonlyArray<TimelineGroupMonth>) {
  const totals = new Map<string, number>();
  for (const { month, keysets } of rows) {
    const key = month.slice(0, 7);
    totals.set(key, (totals.get(key) ?? 0) + keysets);
  }
  let busiest: [string, number] | undefined;
  for (const [month, keysets] of totals) {
    if (keysets === 0) continue;
    if (!busiest || keysets > busiest[1] || (keysets === busiest[1] && month > busiest[0])) {
      busiest = [month, keysets];
    }
  }
  return busiest?.[0];
}
