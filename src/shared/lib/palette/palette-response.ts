import type { PaletteSelectorOptions } from "./palette-link";
import { hexToPaletteStylesheet, isPaletteHex } from "./palette-stylesheet";
import { immutableStylesheetResponse } from "./stylesheet-response";

/** Serves a palette stylesheet, or a 404 unless every seed is a canonical hex value. */
export function paletteStylesheetResponse({ hex, ...options }: PaletteSelectorOptions) {
  const { tertiaryHex } = options;
  if (!isPaletteHex(hex) || (tertiaryHex !== undefined && !isPaletteHex(tertiaryHex))) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "public, max-age=3600" },
    });
  }
  return immutableStylesheetResponse(hexToPaletteStylesheet(hex, options), {
    cacheId: "palettes-v4",
  });
}
