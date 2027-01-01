import { radEventListeners } from "rad-event-listeners";
import { describe, expect, test } from "vite-plus/test";

import { defaultPaletteStyle, palettesPath } from "#/shared/lib/palette/palette-link";

describe.each([`${palettesPath}/${defaultPaletteStyle}`, "/extended-colors/v1"])(
  "%s stylesheet endpoint",
  (path) => {
    test("loads through a native stylesheet link", async () => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `${path}/493c59.css?preview=storybook`;
      const { promise, resolve, reject } = Promise.withResolvers<void>();
      const unsubscribe = radEventListeners(
        link,
        {
          load: () => resolve(),
          error: () => reject(new Error("The stylesheet could not be loaded")),
        },
        { once: true },
      );

      document.head.append(link);
      try {
        await expect(promise).resolves.toBeUndefined();
      } finally {
        unsubscribe();
        link.remove();
      }
    });

    test.each(["FF0000", "12345", "not-a-colour"])(
      "rejects the non-canonical seed %s",
      async (hex) => {
        const response = await fetch(`${path}/${hex}.css`);
        expect(response.status).toBe(404);
      },
    );
  },
);
