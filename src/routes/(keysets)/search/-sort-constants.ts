import * as v from "valibot";

export const searchSortBySchema = v.picklist([
  "relevance",
  "name",
  "designer",
  "vendor",
  "gb_launch",
  "gb_end",
  "ic_date",
]);
export type SearchSortBy = v.InferOutput<typeof searchSortBySchema>;
