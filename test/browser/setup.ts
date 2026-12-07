import "#test/common/setup";
import { network } from "virtual:msw";
import { beforeAll, beforeEach, afterAll } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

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

beforeAll(() => enableMsw());
// Renderer cleanup is registered first, so its effects still have this test's handlers.
beforeEach(() => network.resetHandlers());
afterAll(() => network.disable());
