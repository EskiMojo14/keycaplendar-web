import { createFileRoute } from "@tanstack/react-router";

import { hexToExtendedColorStylesheet } from "#/shared/lib/palette/extended-color-stylesheet";
import { isPaletteHex } from "#/shared/lib/palette/palette-stylesheet";

export const Route = createFileRoute("/(css)/extended-colors/v1/{$hex}.css")({
  server: {
    handlers: {
      GET: ({ params }) => {
        if (!isPaletteHex(params.hex)) {
          return new Response(null, {
            status: 404,
            headers: { "Cache-Control": "public, max-age=3600" },
          });
        }
        return new Response(hexToExtendedColorStylesheet(params.hex), {
          headers: {
            "Content-Type": "text/css; charset=utf-8",
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
