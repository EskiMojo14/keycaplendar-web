import "#test/common/setup";
import { radEventListeners } from "rad-event-listeners";
import { network } from "virtual:msw";
import { afterAll, beforeAll, beforeEach, expect } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { symbolsUrl } from "#/shared/components/symbol";
import { loadBrowserPolyfills } from "#/shared/lib/browser-polyfills";
import { bypassLocalRequests, devAppUrls, enableMsw, externalImageHandler } from "#test/common/msw";

import { renderWithProviders } from "./render";

import "#/shared/styles/index.css";
import "vitest-browser-react";

interface AriaStateMatcherContext {
  isNot: boolean;
}

function createAriaStateMatcher(
  attribute: "aria-pressed" | "aria-expanded",
  stateName: "pressed" | "expanded",
) {
  return function (this: AriaStateMatcherContext, received: HTMLElement | SVGElement) {
    const actual = received.getAttribute(attribute);
    const pass = actual === "true";
    const expected = this.isNot ? "not " : "";

    return {
      pass,
      message: () =>
        `Expected <${received.tagName.toLowerCase()}> ${expected}to be ${stateName}; received ${attribute}=${JSON.stringify(actual)}.`,
    };
  };
}

expect.extend({
  toBePressed: createAriaStateMatcher("aria-pressed", "pressed"),
  toBeExpanded: createAriaStateMatcher("aria-expanded", "expanded"),
});

declare module "vitest" {
  interface Assertion<R, T> {
    toBePressed(): R;
    toBeExpanded(): R;
  }
}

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
  const stylesheetLoaded = Promise.withResolvers<void>();
  const unsubscribe = radEventListeners(stylesheet, {
    load: () => {
      unsubscribe();
      stylesheetLoaded.resolve();
    },
    error: () => {
      unsubscribe();
      stylesheetLoaded.reject(new Error("Failed to load the Material Symbols stylesheet"));
    },
  });
  document.head.append(stylesheet);
  await stylesheetLoaded.promise;

  const fonts = await document.fonts.load('24px "Material Symbols Rounded"', "keyboard_arrow_down");
  if (fonts.length === 0) throw new Error("Material Symbols font is not available");
  await document.fonts.ready;
  // Tests never wait on third-party image hosts; Storybook still shows the real images.
  await enableMsw({ handlers: [externalImageHandler] });
});
// Renderer cleanup is registered first, so its effects still have this test's handlers.
beforeEach(() => network.resetHandlers());
afterAll(() => network.disable());
