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

export interface BreakdownTableRow {
  /** The first moment of the month, in UTC. */
  month: Date;
  /** Sets for each group, in the table's group order. */
  counts: Array<number>;
  total: number;
}

interface BreakdownTableOptions {
  /** Every group's counts, without a limit. */
  rows: ReadonlyArray<TimelineGroupMonth>;
  /** Groups the reader chose, in the order they chose them. Others aren't shown. */
  chosen: ReadonlyArray<string>;
}

/**
 * A column for every group, the chosen ones in their order or otherwise the largest first, and a
 * row for each month with sets.
 */
export function breakdownTable({ rows, chosen }: BreakdownTableOptions) {
  let groups: Array<string>;
  if (chosen.length > 0) {
    groups = [...chosen];
  } else {
    const totals = new Map<string, number>();
    for (const { group, keysets } of rows) {
      if (group !== null) totals.set(group, (totals.get(group) ?? 0) + keysets);
    }
    groups = [...totals]
      .toSorted(([a, x], [b, y]) => y - x || a.localeCompare(b, "en-GB"))
      .map(([group]) => group);
  }
  const index = new Map(groups.map((group, position) => [group, position]));
  const months = new Map<string, BreakdownTableRow>();
  for (const { month, group, keysets } of rows) {
    const position = group === null ? undefined : index.get(group);
    if (position === undefined || keysets === 0) continue;
    const key = month.slice(0, 7);
    const row = months.get(key) ?? {
      month: new Date(`${key}-01T00:00:00Z`),
      counts: groups.map(() => 0),
      total: 0,
    };
    row.counts[position] = (row.counts[position] ?? 0) + keysets;
    row.total += keysets;
    months.set(key, row);
  }
  return { groups, rows: [...months.values()] };
}
