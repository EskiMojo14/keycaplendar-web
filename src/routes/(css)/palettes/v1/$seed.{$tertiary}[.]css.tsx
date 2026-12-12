import { createFileRoute } from "@tanstack/react-router";

import { hexToPaletteStylesheet, isPaletteHex } from "#/shared/lib/palette/palette-stylesheet";

export const Route = createFileRoute("/(css)/palettes/v1/$seed/{$tertiary}.css")({
  server: {
    handlers: {
      GET: ({ params }) => {
        if (!isPaletteHex(params.seed) || !isPaletteHex(params.tertiary)) {
          return new Response(null, {
            status: 404,
            headers: { "Cache-Control": "public, max-age=3600" },
          });
        }
        return new Response(hexToPaletteStylesheet(params.seed, params.tertiary), {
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
