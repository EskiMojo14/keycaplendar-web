import * as v from "valibot";

export const tabsSchema = v.picklist(["favorites", "bought", "hidden"]);

export type Tab = v.InferOutput<typeof tabsSchema>;
