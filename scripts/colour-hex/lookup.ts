import * as fs from "node:fs/promises";

import { StorageApiError } from "@supabase/supabase-js";
import * as v from "valibot";

import type { DatabaseClient } from "#e2e/fixtures/database";
import type { AppSupabaseClient } from "#types/supabase";

/** Where `build-lookup.ts` writes the lookup by default. It is not committed. */
export const defaultLookupPath = "colour-hex.json.local";

const hexSchema = v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/));
const lookupSchema = v.record(v.string(), v.record(v.string(), hexSchema));

/** Hex approximations by colour system name, then by code as the catalogue stores it. */
export type ColourHexLookup = v.InferOutput<typeof lookupSchema>;

export async function readColourHexLookup(path: string): Promise<ColourHexLookup> {
  return v.parse(lookupSchema, JSON.parse(await fs.readFile(path, "utf8")));
}

/** The private bucket that keeps the lookup for runs without the local file. */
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
  return v.parse(lookupSchema, JSON.parse(await data.text()));
}

export interface ColourHex {
  system_name: string;
  code: string;
  hex: string;
}

/** Codes without a hex that the lookup knows, and those it does not. */
export function matchMissingHex(
  lookup: ColourHexLookup,
  colours: Array<{ system_name: string; code: string }>,
) {
  const found: Array<ColourHex> = [];
  const missing: Array<{ system_name: string; code: string }> = [];
  for (const colour of colours) {
    const hex = lookup[colour.system_name]?.[colour.code];
    if (hex) found.push({ ...colour, hex });
    else missing.push(colour);
  }
  return { found, missing };
}

/**
 * Gives catalogue colours without a hex the lookup's value. Colours that
 * already have one keep it. Without `apply`, reports what it would fill.
 */
export async function fillMissingHex(
  db: DatabaseClient,
  { lookup, apply }: { lookup: ColourHexLookup; apply: boolean },
) {
  const { rows } = await db.sql<{ system_name: string; code: string }>`
    SELECT system_name, code FROM public.colors
    WHERE hex IS NULL AND system_name = ANY(${Object.keys(lookup)}::text[])
    ORDER BY system_name, code
  `;
  const result = matchMissingHex(lookup, rows);
  if (apply && result.found.length) {
    await db.sql`
      UPDATE public.colors
      SET hex = filled.hex
      FROM unnest(
        ${result.found.map((colour) => colour.system_name)}::text[],
        ${result.found.map((colour) => colour.code)}::text[],
        ${result.found.map((colour) => colour.hex)}::text[]
      ) AS filled(system_name, code, hex)
      WHERE colors.system_name = filled.system_name
        AND colors.code = filled.code
        AND colors.hex IS NULL
    `;
  }
  return result;
}
