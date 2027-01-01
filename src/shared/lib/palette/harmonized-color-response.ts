import { hexToHarmonizedColorStylesheet } from "./harmonized-color-stylesheet";
import { paletteStyles } from "./palette-link";
import { isPaletteHex } from "./palette-stylesheet";
import { immutableStylesheetResponse, missingStylesheetResponse } from "./stylesheet-response";

/** Serves a harmonised-colour stylesheet, or a 404 unless the style exists and the hex is canonical. */
export function harmonizedColorStylesheetResponse(params: { style: string; hex: string }) {
  const style = paletteStyles.find((candidate) => candidate === params.style);
  if (!style || !isPaletteHex(params.hex)) return missingStylesheetResponse();
  return immutableStylesheetResponse(hexToHarmonizedColorStylesheet(params.hex, { style }), {
    cacheId: "harmonized-colors-v2",
  });
}
