import { paletteStyles, type PaletteSelectorOptions } from "./palette-link";
import { hexToPaletteStylesheet, isPaletteHex } from "./palette-stylesheet";
import { immutableStylesheetResponse, missingStylesheetResponse } from "./stylesheet-response";

export interface PaletteStylesheetRequest extends Omit<PaletteSelectorOptions, "style"> {
  /** The style as it appears in the URL, which may not name one. */
  style: string;
}

/** Serves a palette stylesheet, or a 404 unless the style exists and every seed is canonical hex. */
export function paletteStylesheetResponse({
  hex,
  tertiaryHex,
  preservePrimaryChroma,
  style: requestedStyle,
}: PaletteStylesheetRequest) {
  const style = paletteStyles.find((candidate) => candidate === requestedStyle);
  if (!style || !isPaletteHex(hex) || (tertiaryHex !== undefined && !isPaletteHex(tertiaryHex))) {
    return missingStylesheetResponse();
  }
  return immutableStylesheetResponse(
    hexToPaletteStylesheet(hex, { tertiaryHex, preservePrimaryChroma, style }),
    { cacheId: "palettes-v4" },
  );
}
