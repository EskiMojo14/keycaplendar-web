import * as v from "valibot";

import { keysetSortOptions, type KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import type { SortSelection } from "#/shared/components/sort-modal";
import type { SortDir } from "#/shared/lib/sort";

export const tabsSchema = v.picklist(["calendar", "live", "ic", "previous", "timeline", "archive"]);

export const panelId = "explore-tab-content";
export type Tab = v.InferOutput<typeof tabsSchema>;

export const exploreSortDefaults = {
  calendar: { sortBy: "gb_launch", sortDir: "asc" },
  live: { sortBy: "gb_launch", sortDir: "asc" },
  ic: { sortBy: "ic_date", sortDir: "desc" },
  previous: { sortBy: "gb_launch", sortDir: "desc" },
  timeline: { sortBy: "gb_launch", sortDir: "asc" },
  archive: { sortBy: "name", sortDir: "asc" },
} satisfies Record<Tab, SortSelection<KeysetSortBy>>;

export function defaultExploreSortDir(tab: Tab, sortBy: KeysetSortBy): SortDir {
  const defaults = exploreSortDefaults[tab];
  if (sortBy === defaults.sortBy) return defaults.sortDir;
  const sortOption = keysetSortOptions.find((option) => option.value === sortBy);
  if (!sortOption) throw new Error(`Unknown sort option: ${sortBy}`);
  return sortOption.defaultOrder;
}
