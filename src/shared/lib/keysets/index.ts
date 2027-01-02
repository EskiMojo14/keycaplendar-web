import type { QueryData } from "@supabase/supabase-js";

import { isNeutralColor } from "#/shared/lib/palette/neutral";
import { harmonizedColorsHref, paletteLink } from "#/shared/lib/palette/palette-link";
import type { PaletteStyle, SeedPalette } from "#/shared/lib/palette/palette-link";
import type { AppSupabaseClient } from "#types/supabase";

const keysetBaseColumns = "*, ...designers(designers:username)";
export const keysetColumns = `${keysetBaseColumns}, keyset_colors(system_name, color_code, is_primary, is_accent, ...colors(hex))`;

export function keysetsQuery(supabase: AppSupabaseClient) {
  return supabase.from("keysets_with_status").select(keysetColumns);
}

const keysetDetailColumns = `${keysetBaseColumns}, keyset_colors(system_name, color_code, is_primary, is_accent, ...colors(hex, allow_copy, ...color_systems(is_generic))), profile_info:profiles(cherry), listings!listings_keyset_id_fkey(
  listing_id,
  vendor_name,
  ...listing_regions(regions:region_name),
  url,
  gb_end,
  eta,
  eta_precision,
  ship_date,
  ship_date_precision,
  kit_prices!kit_prices_listing_keyset_fkey(id, name, amount, currency)
), kit_prices!kit_prices_keyset_id_fkey(id, listing_id, name, amount, currency), sales_images(id, url, third_party)`;

export function keysetDetailQuery(supabase: AppSupabaseClient) {
  return supabase
    .from("keysets_with_status")
    .select(keysetDetailColumns)
    .order("position", { referencedTable: "sales_images" });
}

export type KeysetDetailData = QueryData<ReturnType<typeof keysetDetailQuery>>[number];

export function searchKeysetsQuery(
  supabase: AppSupabaseClient,
  searchTerm: string,
  accountId: string | null = null,
) {
  const query = supabase.rpc("search_keysets", { p_query: searchTerm });
  if (!accountId) return query.select(keysetColumns);
  return query
    .select(`${keysetColumns}, hidden:user_keysets()`)
    .eq("hidden.user_id", accountId)
    .eq("hidden.category", "hidden")
    .is("hidden", null);
}

type KeysetQueryData = QueryData<ReturnType<typeof keysetsQuery>>[number];

export type Keyset = KeysetQueryData & {
  /** Included by catalogue result queries, which support vendor grouping. */
  vendors?: Array<string> | null;
};

export type KeysetPaletteInput = Pick<Keyset, "seed_color" | "keyset_colors">;

/**
 * The seeds of a keyset's palette: its selected primary and accent colours, falling back to its
 * thumbnail seed. A near-neutral thumbnail seed leaves the default theme in place, because its hue
 * is noise; selected colours always apply, and represent the keyset.
 */
function keysetSeedPalette(keyset: KeysetPaletteInput) {
  const selectedPrimary = keyset.keyset_colors.find((color) => color.is_primary)?.hex;
  const accent = keyset.keyset_colors.find((color) => color.is_accent)?.hex;
  const primary = selectedPrimary ?? keyset.seed_color;
  if (!primary) return undefined;
  if (!selectedPrimary && !accent && isNeutralColor(primary)) return undefined;
  return { primary, accent: accent ?? null, preservePrimaryChroma: selectedPrimary != null };
}

/** The distinct seeds of several keysets' palettes, for a loader to pass to its route's head. */
export function keysetSeedPalettes(keysets: Iterable<KeysetPaletteInput>): Array<SeedPalette> {
  const palettes = new Map<string, SeedPalette>();
  for (const keyset of keysets) {
    const palette = keysetSeedPalette(keyset);
    if (palette) palettes.set(paletteLink(palette).selector, palette);
  }
  return [...palettes.values()];
}

/** The palette for a keyset in a colour style. Components can use `useKeysetPalette` instead. */
export function keysetPalette(keyset: KeysetPaletteInput, style: PaletteStyle) {
  const seeds = keysetSeedPalette(keyset);
  if (!seeds) return undefined;
  return {
    ...seeds,
    ...paletteLink({ ...seeds, style }),
    /** Named extended colours harmonised with the primary, for semantic colours such as statuses. */
    harmonizedHref: harmonizedColorsHref({ primary: seeds.primary, style }),
  };
}
