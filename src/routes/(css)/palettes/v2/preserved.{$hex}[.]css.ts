import { createFileRoute } from "@tanstack/react-router";

import { paletteStylesheetResponse } from "#/shared/lib/palette/palette-response";

export const Route = createFileRoute("/(css)/palettes/v2/preserved/{$hex}.css")({
  server: {
    handlers: {
      GET: ({ params }) =>
        paletteStylesheetResponse({ hex: params.hex, preservePrimaryChroma: true }),
    },
  },
});
