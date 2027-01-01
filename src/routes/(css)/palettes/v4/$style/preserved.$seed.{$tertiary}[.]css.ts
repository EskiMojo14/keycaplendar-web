import { createFileRoute } from "@tanstack/react-router";

import { paletteStylesheetResponse } from "#/shared/lib/palette/palette-response";

export const Route = createFileRoute("/(css)/palettes/v4/$style/preserved/$seed/{$tertiary}.css")({
  server: {
    handlers: {
      GET: ({ params }) =>
        paletteStylesheetResponse({
          style: params.style,
          hex: params.seed,
          tertiaryHex: params.tertiary,
          preservePrimaryChroma: true,
        }),
    },
  },
});
