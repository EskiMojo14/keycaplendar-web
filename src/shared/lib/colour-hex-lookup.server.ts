import { StorageApiError } from "@supabase/supabase-js";
import * as v from "valibot";

import type { AppSupabaseClient } from "#types/supabase";

const hexSchema = v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/));
export const colourHexLookupSchema = v.record(v.string(), v.record(v.string(), hexSchema));

/** Hex approximations by colour system name, then by code as the catalogue stores it. */
export type ColourHexLookup = v.InferOutput<typeof colourHexLookupSchema>;

/**
 * The private bucket that keeps the lookup. It has no storage policies, so
 * only the service role can read it: the lookup must not be published.
 */
const storedLookup = { bucket: "colour-hex", path: "lookup.json" };

export async function uploadColourHexLookup(supabase: AppSupabaseClient, lookup: ColourHexLookup) {
  const { error } = await supabase.storage
    .from(storedLookup.bucket)
    .upload(storedLookup.path, JSON.stringify(lookup), {
      contentType: "application/json",
      upsert: true,
    });
  if (error) throw error;
}

/** The stored lookup, or `undefined` when none has been uploaded. */
export async function downloadColourHexLookup(
  supabase: AppSupabaseClient,
): Promise<ColourHexLookup | undefined> {
  const { data, error } = await supabase.storage
    .from(storedLookup.bucket)
    .download(storedLookup.path);
  if (error) {
    // A missing bucket also has status code 404, but means migrations are missing.
    if (error instanceof StorageApiError && error.code === "NoSuchKey") return undefined;
    throw error;
  }
  return v.parse(colourHexLookupSchema, JSON.parse(await data.text()));
}

const codePrefix = /^(?:PMS|PANTONE|RAL)(?:\s+(?=\S)|(?=\d))/;
const whitespace = /\s+/g;

/**
 * A code as typed, reduced so that variants of the catalogue's form match it:
 * case, spacing and a leading `PMS`, `Pantone` or `RAL` are ignored, so
 * `pms 100c` and `PMS100C` find Pantone `100 C`, and `RAL 1000` and `RAL1000`
 * find RAL Classic `1000`.
 */
function codeKey(code: string) {
  return code.trim().toUpperCase().replace(codePrefix, "").replace(whitespace, "");
}

export type ColourHexIndex = ReadonlyMap<string, ReadonlyMap<string, string>>;

/** Indexes a lookup by system and loosely matched code; see `findColourHex`. */
export function indexColourHexLookup(lookup: ColourHexLookup): ColourHexIndex {
  return new Map(
    Object.entries(lookup).map(([system, colours]) => {
      const byKey = new Map<string, string>();
      for (const [code, hex] of Object.entries(colours)) {
        const key = codeKey(code);
        // Codes that differ only in case or spacing are the same colour; keep the first.
        if (!byKey.has(key)) byKey.set(key, hex);
      }
      return [system, byKey];
    }),
  );
}

/** The hex approximation for a code, ignoring case, spacing and prefixes such as `PMS`. */
export function findColourHex(
  index: ColourHexIndex,
  { system_name, code }: { system_name: string; code: string },
) {
  return index.get(system_name)?.get(codeKey(code)) ?? null;
}
