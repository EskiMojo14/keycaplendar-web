import * as v from "valibot";

export const tabsSchema = v.picklist(["calendar", "live", "ic", "previous", "timeline", "archive"]);

export const panelId = "explore-tab-content";
export type Tab = v.InferOutput<typeof tabsSchema>;
