import * as fs from "node:fs/promises";

import * as v from "valibot";

import {
  colourHexLookupSchema,
  type ColourHexLookup,
} from "#/shared/lib/colour-codes/hex-lookup.server";
import type { DatabaseClient } from "#e2e/fixtures/database";

import manufacturerColours from "./manufacturer-colours.json" with { type: "json" };

export {
  type ColourHexLookup,
  downloadColourHexLookup,
  uploadColourHexLookup,
} from "#/shared/lib/colour-codes/hex-lookup.server";

/** Where `build-lookup.ts` writes the lookup by default. It is not committed. */
export const defaultLookupPath = "colour-hex.json.local";

export async function readColourHexLookup(path: string): Promise<ColourHexLookup> {
  return v.parse(colourHexLookupSchema, JSON.parse(await fs.readFile(path, "utf8")));
}

export interface ColourHex {
  system_name: string;
  code: string;
  hex: string;
  /** Whether filling the hex turns copying on: only for a manufacturer's value, not a chart's. */
  allow_copy: boolean;
}

const manufacturerLookup: ColourHexLookup = manufacturerColours;

/** Codes without a hex that the lookup knows, and those it does not. */
export function matchMissingHex(
  lookup: ColourHexLookup,
  colours: Array<{ system_name: string; code: string }>,
) {
  const found: Array<ColourHex> = [];
  const missing: Array<{ system_name: string; code: string }> = [];
  for (const colour of colours) {
    const hex = lookup[colour.system_name]?.[colour.code];
    if (hex) {
      // A stored lookup can be older than the list, so compare the values too.
      const allow_copy = manufacturerLookup[colour.system_name]?.[colour.code] === hex;
      found.push({ ...colour, hex, allow_copy });
    } else missing.push(colour);
  }
  return { found, missing };
}

/**
 * Gives catalogue colours without a hex the lookup's value. Colours that
 * already have one keep it. Manufacturers' values are made copyable, and a
 * colour an editor already allowed copying stays copyable whatever fills it.
 * Without `apply`, reports what it would fill.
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
      SET hex = filled.hex,
          allow_copy = colors.allow_copy OR filled.allow_copy
      FROM unnest(
        ${result.found.map((colour) => colour.system_name)}::text[],
        ${result.found.map((colour) => colour.code)}::text[],
        ${result.found.map((colour) => colour.hex)}::text[],
        ${result.found.map((colour) => colour.allow_copy)}::boolean[]
      ) AS filled(system_name, code, hex, allow_copy)
      WHERE colors.system_name = filled.system_name
        AND colors.code = filled.code
        AND colors.hex IS NULL
    `;
  }
  return result;
}
