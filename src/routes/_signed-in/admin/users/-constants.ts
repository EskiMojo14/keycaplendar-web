import * as v from "valibot";

export const roleSchema = v.picklist(["designer", "editor", "admin"]);

export type Role = v.InferOutput<typeof roleSchema>;
