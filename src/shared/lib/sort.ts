import * as v from "valibot";

export const sortDirSchema = v.picklist(["asc", "desc"]);
export type SortDir = v.InferOutput<typeof sortDirSchema>;

export const sortParamsEntries = <TSortBy extends v.GenericSchema>(
  sortBySchema: TSortBy,
  defaultSortDir: SortDir = "asc",
) => ({
  sortBy: sortBySchema,
  sortDir: v.optional(sortDirSchema, defaultSortDir),
});
