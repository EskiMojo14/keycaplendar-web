import { createFileRoute } from "@tanstack/react-router";

import { harmonizedColorStylesheetResponse } from "#/shared/lib/palette/harmonized-color-response";

export const Route = createFileRoute("/(css)/harmonized-colors/v2/$style/{$hex}.css")({
  server: {
    handlers: {
      GET: ({ params }) => harmonizedColorStylesheetResponse(params),
    },
  },
});
