import type { Plugin } from "vite";

const paletteStylesheetPath = /^\/palettes\/v1\/([0-9a-f]{6})\.css(?:\?.*)?$/;

export function paletteStylesheetPlugin(): Plugin {
  return {
    name: "storybook-palette-stylesheets",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const hex = paletteStylesheetPath.exec(request.url ?? "")?.[1];
        if (!hex) return next();
        void server
          .ssrLoadModule("/src/shared/lib/palette/palette-stylesheet.ts")
          .then(({ hexToPaletteStylesheet }) => {
            response.setHeader("Content-Type", "text/css; charset=utf-8");
            response.end(hexToPaletteStylesheet(hex));
          })
          .catch(next);
      });
    },
  };
}
