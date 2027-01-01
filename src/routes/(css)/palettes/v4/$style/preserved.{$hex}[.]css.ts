import { createFileRoute } from "@tanstack/react-router";

import { paletteStylesheetResponse } from "#/shared/lib/palette/palette-response";

export const Route = createFileRoute("/(css)/palettes/v4/$style/preserved/{$hex}.css")({
  server: {
    handlers: {
      GET: ({ params }) => paletteStylesheetResponse({ ...params, preservePrimaryChroma: true }),
    },
  },
});
