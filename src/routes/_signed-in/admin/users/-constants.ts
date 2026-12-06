import * as v from "valibot";

import type { SortDir } from "#/shared/lib/sort.ts";

export const roleSchema = v.picklist(["designer", "editor", "admin"]);

export type Role = v.InferOutput<typeof roleSchema>;

export const sortBySchema = v.picklist(["name", "email", "created_at", "last_sign_in_at"]);

export type SortBy = v.InferOutput<typeof sortBySchema>;

export const sortOrderDefaults: Record<SortBy, SortDir> = {
  name: "asc",
  email: "asc",
  created_at: "desc",
  last_sign_in_at: "desc",
};
