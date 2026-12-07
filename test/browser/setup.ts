import "#test/common/setup";
import { radEventListeners } from "rad-event-listeners";
import { network } from "virtual:msw";
import { beforeAll, beforeEach, afterAll } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { symbolsUrl } from "#/shared/components/symbol";
import { loadBrowserPolyfills } from "#/shared/lib/browser-polyfills";
import { bypassLocalRequests, devAppUrls, enableMsw } from "#test/common/msw";

import { renderWithProviders } from "./render";

import "#/shared/styles/index.css";
import "vitest-browser-react";

await loadBrowserPolyfills();

page.extend({ renderWithProviders });

declare module "vitest/browser" {
  interface BrowserPage {
    renderWithProviders: typeof renderWithProviders;
  }
}

network.configure({
  onUnhandledFrame: bypassLocalRequests([...devAppUrls, location.href]),
});

beforeAll(async () => {
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = symbolsUrl;
  const stylesheetLoaded = new Promise<void>((resolve, reject) => {
    const unsubscribe = radEventListeners(stylesheet, {
      load: () => {
        unsubscribe();
        resolve();
      },
      error: () => {
        unsubscribe();
        reject(new Error("Failed to load the Material Symbols stylesheet"));
      },
    });
  });
  document.head.append(stylesheet);
  await stylesheetLoaded;

  const fonts = await document.fonts.load('24px "Material Symbols Rounded"', "keyboard_arrow_down");
  if (fonts.length === 0) throw new Error("Material Symbols font is not available");
  await document.fonts.ready;
  await enableMsw();
});
// Renderer cleanup is registered first, so its effects still have this test's handlers.
beforeEach(() => network.resetHandlers());
afterAll(() => network.disable());
