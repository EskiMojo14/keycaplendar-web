import { parseDate } from "@internationalized/date";

import type { Keyset } from "#/shared/lib/keysets";

import type { KeysetSortBy } from "./keyset-sort";
import * as copy from "./keyset-sort-copy";

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function keysetGroup(keyset: Keyset, sortBy: KeysetSortBy) {
  if (sortBy === "name") return keyset.profile;
  const date = keyset[sortBy];
  if (!date) return copy.sort.noDate;
  const parsed = parseDate(date);
  if (sortBy === "gb_launch" && keyset.gb_launch_precision === "year") {
    return String(parsed.year);
  }
  if (sortBy === "gb_launch" && keyset.gb_launch_precision === "quarter") {
    return copy.sort.quarter(Math.ceil(parsed.month / 3), parsed.year);
  }
  return monthFormatter.format(parsed.toDate("UTC"));
}
