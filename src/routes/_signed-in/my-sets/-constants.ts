import * as v from "valibot";

export const tabsSchema = v.picklist(["favorites", "hidden"]);

export type Tab = v.InferOutput<typeof tabsSchema>;
