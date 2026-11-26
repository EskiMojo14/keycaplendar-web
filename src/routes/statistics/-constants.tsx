import * as v from "valibot";

export const tabsSchema = v.picklist([
  "summary",
  "timelines",
  "status",
  "shipped",
  "duration",
  "vendors",
]);

export type Tabs = v.InferOutput<typeof tabsSchema>;
