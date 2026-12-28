import { parseDate } from "@internationalized/date";
import * as v from "valibot";

import type { AutocompleteFieldOption } from "#/shared/components/text-field/autocomplete-field";
import type { Keyset } from "#/shared/lib/keysets";

import type { KeysetSortBy } from "./keyset-sort";
import * as copy from "./keyset-sort-copy";

export const keysetGroupingSchema = v.picklist([
  "none",
  "profile",
  "designer",
  "vendor",
  "gb_launch",
  "ic_date",
]);
export type KeysetGrouping = v.InferOutput<typeof keysetGroupingSchema>;
export type KeysetGroupBy = Exclude<KeysetGrouping, "none">;

export interface KeysetGridEntry {
  keyset: Keyset;
  group: string | undefined;
  groupCount: number;
}

/** Identifies one appearance of a keyset, which can be in several groups. */
export function keysetOccurrence({ group, keyset }: Pick<KeysetGridEntry, "group" | "keyset">) {
  return JSON.stringify([group, keyset.id]);
}

export const keysetGroupingOptions: ReadonlyArray<AutocompleteFieldOption<KeysetGrouping>> = [
  { value: "none", label: copy.grouping.none },
  { value: "profile", label: copy.grouping.profile },
  { value: "designer", label: copy.grouping.designer },
  { value: "vendor", label: copy.grouping.vendor },
  { value: "gb_launch", label: copy.grouping.groupBuy },
  { value: "ic_date", label: copy.grouping.interestCheck },
];

export function migrateKeysetGrouping(search: Record<string, unknown>) {
  const { grouped, ...rest } = search;
  return {
    ...rest,
    groupBy: search.groupBy === undefined && grouped === false ? "none" : search.groupBy,
  };
}

export function defaultKeysetGrouping(sortBy: KeysetSortBy | "relevance"): KeysetGrouping {
  if (sortBy === "relevance") return "none";
  if (sortBy === "gb_end") return "gb_launch";
  return sortBy === "name" ? "profile" : sortBy;
}

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function keysetGroups(keyset: Keyset, groupBy: KeysetGroupBy): Array<string> {
  if (groupBy === "vendor") {
    if (!keyset.vendors) {
      throw new Error(`Keyset ${keyset.id} requires vendor memberships for vendor grouping.`);
    }
    return keyset.vendors.length ? [...new Set(keyset.vendors)] : [copy.grouping.noVendor];
  }
  if (groupBy === "designer") {
    if (!keyset.designers.length) {
      throw new Error(`Keyset ${keyset.id} must have at least one designer.`);
    }
    return [...new Set(keyset.designers)];
  }
  if (groupBy === "profile") return [keyset.profile];
  const date = keyset[groupBy];
  if (!date) return [copy.sort.noDate];
  const parsed = parseDate(date);
  if (groupBy === "gb_launch" && keyset.gb_launch_precision === "year") {
    return [String(parsed.year)];
  }
  if (groupBy === "gb_launch" && keyset.gb_launch_precision === "quarter") {
    return [copy.sort.quarter(Math.ceil(parsed.month / 3), parsed.year)];
  }
  return [monthFormatter.format(parsed.toDate("UTC"))];
}
