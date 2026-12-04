import { createFileRoute } from "@tanstack/react-router";

import { hexToPaletteStylesheet, isPaletteHex } from "#/shared/lib/palette/palette-stylesheet";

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
        return new Response(hexToPaletteStylesheet(params.hex), {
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
