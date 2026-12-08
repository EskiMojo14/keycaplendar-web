import * as v from "valibot";

export const searchSortBySchema = v.picklist([
  "relevance",
  "name",
  "designer",
  "gb_launch",
  "ic_date",
]);
export type SearchSortBy = v.InferOutput<typeof searchSortBySchema>;
