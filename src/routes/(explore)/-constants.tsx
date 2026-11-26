import * as v from "valibot";

export const tabsSchema = v.picklist(["calendar", "live", "ic", "previous", "timeline", "archive"]);

export type Tab = v.InferOutput<typeof tabsSchema>;
