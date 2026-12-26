import {
  type ColourHexIndex,
  downloadColourHexLookup,
  findColourHex,
  indexColourHexLookup,
} from "#/shared/lib/colour-codes/hex-lookup.server";
import type { AppSupabaseClient } from "#types/supabase";

/** How long a server instance reuses the stored lookup before reading it again. */
const cacheDuration = 10 * 60 * 1000;

let cached: { index: Promise<ColourHexIndex | undefined>; expires: number } | undefined;

/**
 * The stored colour hex lookup, indexed for `findColourHex`, or `undefined`
 * when none is stored. A missing lookup or failed read is not cached, so an
 * upload takes effect on the next request.
 */
function getColourHexIndex(supabaseAdmin: AppSupabaseClient) {
  if (cached && cached.expires > Date.now()) return cached.index;
  const entry = {
    index: downloadColourHexLookup(supabaseAdmin).then(
      (lookup) => lookup && indexColourHexLookup(lookup),
    ),
    expires: Date.now() + cacheDuration,
  };
  cached = entry;
  entry.index.then(
    (index) => {
      if (!index && cached === entry) cached = undefined;
    },
    () => {
      if (cached === entry) cached = undefined;
    },
  );
  return entry.index;
}

/** The hex approximation the stored lookup gives a colour, or `null`. */
export async function lookUpStoredColourHex(
  supabaseAdmin: AppSupabaseClient,
  colour: { system_name: string; code: string },
) {
  const index = await getColourHexIndex(supabaseAdmin);
  return index ? findColourHex(index, colour) : null;
}
