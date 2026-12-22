import { createFileRoute } from "@tanstack/react-router";

import { hexToHarmonizedColorStylesheet } from "#/shared/lib/palette/harmonized-color-stylesheet";
import { isPaletteHex } from "#/shared/lib/palette/palette-stylesheet";
import { immutableStylesheetResponse } from "#/shared/lib/palette/stylesheet-response";

export const Route = createFileRoute("/(css)/harmonized-colors/v1/{$hex}.css")({
  server: {
    handlers: {
      GET: ({ params }) => {
        if (!isPaletteHex(params.hex)) {
          return new Response(null, {
            status: 404,
            headers: { "Cache-Control": "public, max-age=3600" },
          });
        }
        const stylesheet = hexToHarmonizedColorStylesheet(params.hex);
        return immutableStylesheetResponse(stylesheet, { cacheId: "harmonized-colors-v1" });
      },
    },
  },
});
