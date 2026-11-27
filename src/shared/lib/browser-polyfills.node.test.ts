import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

import { loadBrowserPolyfills } from "./browser-polyfills";

const { loaded, popoverReady } = vi.hoisted(() => ({
  loaded: new Array<string>(),
  popoverReady: Promise.withResolvers<void>(),
}));

vi.mock("@oddbird/popover-polyfill", async () => {
  loaded.push("popover");
  await popoverReady.promise;
  return {};
});

vi.mock("interestfor", () => {
  loaded.push("interestfor");
  return {};
});

beforeEach(() => {
  loaded.length = 0;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("does not access browser APIs or import polyfills during SSR", async () => {
  vi.stubGlobal("window", undefined);
  await loadBrowserPolyfills();
  expect(loaded).toEqual([]);
});

test("keeps native popovers and interest invokers without importing polyfills", async () => {
  vi.stubGlobal("window", {});
  vi.stubGlobal("HTMLElement", { prototype: { popover: undefined } });
  vi.stubGlobal("HTMLButtonElement", { prototype: { interestForElement: undefined } });
  await loadBrowserPolyfills();
  expect(loaded).toEqual([]);
});

test("waits for missing popover support before initializing interest invokers", async () => {
  vi.stubGlobal("window", {});
  vi.stubGlobal("HTMLElement", { prototype: {} });
  vi.stubGlobal("HTMLButtonElement", { prototype: {} });
  let ready = false;
  const loading = loadBrowserPolyfills().then(() => {
    ready = true;
  });
  await vi.waitFor(() => {
    expect(loaded).toEqual(["popover"]);
  });
  expect(ready).toBe(false);
  popoverReady.resolve();
  await loading;
  expect(loaded).toEqual(["popover", "interestfor"]);
  expect(ready).toBe(true);
});
