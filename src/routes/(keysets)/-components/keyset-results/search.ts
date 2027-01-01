import * as v from "valibot";

import {
  defaultKeysetGrouping,
  keysetGroupingSchema,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortBySchema } from "#/routes/(keysets)/-components/keyset-sort";
import { sortParamsEntries } from "#/shared/lib/sort";

/** The sort and grouping search params of a page listing a chosen group of keysets. */
export const keysetResultsSearchSchema = v.looseObject({
  ...sortParamsEntries(v.optional(v.fallback(keysetSortBySchema, "name"), "name")),
  groupBy: v.fallback(v.optional(keysetGroupingSchema), undefined),
});

export const keysetResultsSearchDefaults = v.getDefaults(keysetResultsSearchSchema);

export type KeysetResultsSearch = Pick<
  v.InferOutput<typeof keysetResultsSearchSchema>,
  "sortBy" | "sortDir" | "groupBy"
>;

/** The query selection for the search params, with the grouping its sort order defaults to. */
export function keysetResultsSelection({ sortBy, sortDir, groupBy }: KeysetResultsSearch) {
  return { sort: { sortBy, sortDir }, groupBy: groupBy ?? defaultKeysetGrouping(sortBy) };
}
