import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "#types/supabase.gen";

const searchFields = ["id", "short_id", "profile", "colorway", "manufacturer"] as const;
const searchSelection = "*, matching_designs:designs(), matching_colors:keyset_colors()";

function escapeRegex(value: string) {
  return value.replace(/[\\.^$|?*+()[\]{}]/g, "\\$&");
}

function quoteFilterValue(value: string) {
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

export function searchKeysets(supabase: SupabaseClient<Database>, query: string) {
  const search = query.trim();
  const keysets = supabase.from("keysets_with_status").select(searchSelection);

  if (!search) return keysets.in("id", []);

  const pattern = escapeRegex(search);
  const quotedPattern = quoteFilterValue(pattern);
  // A set's displayed name combines its profile and colourway, which are separate columns.
  const nameFilters = Array.from(search.matchAll(/\s+/g), (match) => {
    const profile = quoteFilterValue(escapeRegex(search.slice(0, match.index)));
    const colorway = quoteFilterValue(escapeRegex(search.slice(match.index + match[0].length)));
    return `and(profile.imatch.${profile},colorway.imatch.${colorway})`;
  });
  const filters = [
    ...searchFields.map((field) => `${field}.imatch.${quotedPattern}`),
    ...nameFilters,
    "matching_designs.not.is.null",
    "matching_colors.not.is.null",
  ].join(",");

  return keysets
    .filter("matching_designs.designer_name", "imatch", pattern)
    .filter("matching_colors.color_code", "imatch", pattern)
    .or(filters);
}
