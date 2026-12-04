import { network } from "virtual:msw";
import { beforeAll, afterEach, afterAll } from "vite-plus/test";

import { loadBrowserPolyfills } from "#/shared/lib/browser-polyfills";
import { bypassLocalRequests } from "#test/common/msw";
import { enableMsw } from "#test/common/msw";

import "#/shared/styles/index.css";
import "vitest-browser-react";

await loadBrowserPolyfills();

network.configure({
  onUnhandledFrame: bypassLocalRequests(location.href),
});

beforeAll(() => enableMsw());
afterEach(() => network.resetHandlers());
afterAll(() => network.disable());
