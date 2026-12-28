import * as v from "valibot";

import {
  defaultKeysetGrouping,
  keysetGroupingSchema,
  migrateKeysetGrouping,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortBySchema } from "#/routes/(keysets)/-components/keyset-sort";
import { sortParamsEntries } from "#/shared/lib/sort";

const searchSchema = v.looseObject({
  ...sortParamsEntries(v.optional(v.fallback(keysetSortBySchema, "name"), "name")),
  groupBy: v.fallback(v.optional(keysetGroupingSchema), undefined),
});

/** The sort and grouping search params of a page listing a chosen group of keysets. */
export const keysetResultsSearchSchema = v.pipe(
  v.looseObject({}),
  v.transform(migrateKeysetGrouping),
  searchSchema,
);
export const keysetResultsSearchDefaults = v.getDefaults(searchSchema);

export type KeysetResultsSearch = Pick<
  v.InferOutput<typeof searchSchema>,
  "sortBy" | "sortDir" | "groupBy"
>;

/** The query selection for the search params, with the grouping its sort order defaults to. */
export function keysetResultsSelection({ sortBy, sortDir, groupBy }: KeysetResultsSearch) {
  return { sort: { sortBy, sortDir }, groupBy: groupBy ?? defaultKeysetGrouping(sortBy) };
}
