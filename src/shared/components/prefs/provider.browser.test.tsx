import { CancelledError, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { useState } from "react";
import { Provider } from "react-redux";
import { network } from "virtual:msw";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { SnackbarHost } from "#/shared/components/snackbar";
import type { ThemePreference } from "#/shared/constants/preferences";
import {
  getPreferences,
  getPreferencesFn,
  setThemePreference,
  setThemePreferenceFn,
} from "#/shared/lib/preferences";
import { makeStore } from "#/shared/store";
import { mockServerFn } from "#test/browser/msw";
import { createDisposablePromise } from "#test/common/disposable-promise";

import { ThemeContext, useTheme } from "./context";
import { ThemeProvider } from "./provider";

function ThemeControls() {
  const { theme, setTheme } = useTheme();
  return (
    <>
      <p>Selected theme: {theme}</p>
      <button onClick={() => setTheme("dark")}>Use dark theme</button>
    </>
  );
}

function ThemeStatus() {
  const { theme } = useTheme();
  return <p>Preview theme: {theme}</p>;
}

function InjectedPreferences() {
  const [theme, setTheme] = useState<ThemePreference>("light");
  return (
    <ThemeContext value={{ theme, setTheme }}>
      <ThemeControls />
      <ThemeStatus />
    </ThemeContext>
  );
}

describe("preference injection", () => {
  it("shares updates without a router or persistence", async () => {
    let saves = 0;
    network.use(
      mockServerFn(setThemePreferenceFn, () => {
        saves += 1;
      }),
    );
    await page.render(<InjectedPreferences />);
    await page.getByRole("button", { name: "Use dark theme" }).click();
    await expect.element(page.getByText("Selected theme: dark")).toBeVisible();
    await expect.element(page.getByText("Preview theme: dark")).toBeVisible();
    expect(saves).toBe(0);
  });
});

function renderPersistedPreferences(load: () => ThemePreference) {
  const root = createRootRoute({
    loader: load,
    component: () => (
      <ThemeProvider value={root.useLoaderData()}>
        <p>Saved theme: {root.useLoaderData()}</p>
        <ThemeControls />
        <ThemeStatus />
        <SnackbarHost />
      </ThemeProvider>
    ),
  });
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree: root, history });
  const store = makeStore();
  const queryClient = new QueryClient();
  return page.render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </Provider>,
  );
}

describe("persisted preferences", () => {
  it("does not let an older read overwrite a successful save", async () => {
    using oldRead = createDisposablePromise();
    let reads = 0;
    let theme: ThemePreference = "light";
    network.use(
      mockServerFn(getPreferencesFn, async () => {
        reads++;
        const snapshot = theme;
        if (reads === 1) await oldRead.promise;
        return {
          theme: snapshot,
          contrast: "system",
          colorStyle: "tonal",
          density: "medium",
          view: "card",
          seedColor: null,
          accentColor: null,
          preservePrimaryChroma: false,
          sound: true,
          haptics: true,
        };
      }),
      mockServerFn(setThemePreferenceFn, (value) => {
        theme = value;
      }),
    );
    const client = new QueryClient();
    const options = getPreferences("account-id");
    const firstRead = client.query(options).catch((error: unknown) => error);
    await expect.poll(() => reads).toBe(1);
    await client.getMutationCache().build(client, setThemePreference()).execute("dark");
    expect(await firstRead).toBeInstanceOf(CancelledError);
    expect((await client.query(options)).theme).toBe("dark");
    oldRead.resolve();
    expect(client.getQueryData(options.queryKey)?.theme).toBe("dark");
  });

  it("saves optimistically and keeps the refreshed server preference", async () => {
    let savedTheme: ThemePreference = "light";
    using saved = createDisposablePromise();
    const requests: Array<ThemePreference> = [];
    network.use(
      mockServerFn(setThemePreferenceFn, async (theme) => {
        requests.push(theme);
        await saved.promise;
        savedTheme = theme;
      }),
    );
    await renderPersistedPreferences(() => savedTheme);
    await page.getByRole("button", { name: "Use dark theme" }).click();
    await expect.element(page.getByText("Selected theme: dark")).toBeVisible();
    await expect.element(page.getByText("Preview theme: dark")).toBeVisible();
    await expect.poll(() => requests).toEqual(["dark"]);
    await expect.element(page.getByText("Saved theme: light")).toBeVisible();
    saved.resolve();
    await expect.element(page.getByText("Saved theme: dark")).toBeVisible();
    await expect.element(page.getByText("Selected theme: dark")).toBeVisible();
  });

  it("restores the server value and announces a failed save", async () => {
    using saved = createDisposablePromise();
    let saves = 0;
    network.use(
      mockServerFn(setThemePreferenceFn, async () => {
        saves += 1;
        await saved.promise;
        throw new Error("Save unavailable");
      }),
    );
    using diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    await renderPersistedPreferences(() => "light");
    await page.getByRole("button", { name: "Use dark theme" }).click();
    await expect.element(page.getByText("Selected theme: dark")).toBeVisible();
    await expect.poll(() => saves).toBe(1);
    saved.resolve();
    await expect.element(page.getByText("Selected theme: light")).toBeVisible();
    await expect.element(page.getByText("Couldn't save theme preference.")).toBeVisible();
    expect(diagnostic).toHaveBeenCalledWith("Unable to update theme preference", expect.any(Error));
  });
});
