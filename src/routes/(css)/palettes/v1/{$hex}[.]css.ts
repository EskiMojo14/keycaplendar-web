import { createFileRoute } from "@tanstack/react-router";

import { hexToPaletteStylesheet, isPaletteHex } from "#/shared/lib/palette/palette-stylesheet";
import { immutableStylesheetResponse } from "#/shared/lib/palette/stylesheet-response";

export const Route = createFileRoute("/(css)/palettes/v1/{$hex}.css")({
  server: {
    handlers: {
      GET: ({ params }) => {
        if (!isPaletteHex(params.hex)) {
          return new Response(null, {
            status: 404,
            headers: { "Cache-Control": "public, max-age=3600" },
          });
        }
        const stylesheet = hexToPaletteStylesheet(params.hex);
        return immutableStylesheetResponse(stylesheet, { cacheId: "palettes-v1" });
      },
    },
  },
});
