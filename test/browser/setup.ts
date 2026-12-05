import "#test/common/setup";
import { network } from "virtual:msw";
import { beforeAll, afterEach, afterAll } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { loadBrowserPolyfills } from "#/shared/lib/browser-polyfills";
import { bypassLocalRequests, devAppUrls, enableMsw } from "#test/common/msw";

import type { renderWithProviders as renderWithProvidersType } from "./render";

import "#/shared/styles/index.css";
import "vitest-browser-react";

await loadBrowserPolyfills();

// Loading the router eagerly would import modules before tests can mock them.
const renderWithProviders: typeof renderWithProvidersType = async (...args) => {
  const { renderWithProviders: render } = await import("./render");
  return render(...args);
};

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
afterEach(() => network.resetHandlers());
afterAll(() => network.disable());
