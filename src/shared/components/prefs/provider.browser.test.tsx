import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { useState } from "react";
import { Provider } from "react-redux";
import { describe, expect, it, vi, afterEach } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { SnackbarHost } from "#/shared/components/snackbar";
import type { ThemePreference } from "#/shared/constants/preferences";
import {
  setThemePreference,
  type setContrastPreference,
  type setDensityPreference,
  type setSeedColorPreference,
} from "#/shared/lib/preferences";
import { makeStore } from "#/shared/store";

import { ThemeContext, useTheme } from "./context";
import { ThemeProvider } from "./provider";

vi.mock("#/shared/lib/preferences", () => ({
  setThemePreference: vi.fn<typeof setThemePreference>(),
  setContrastPreference: vi.fn<typeof setContrastPreference>(),
  setDensityPreference: vi.fn<typeof setDensityPreference>(),
  setSeedColorPreference: vi.fn<typeof setSeedColorPreference>(),
}));

afterEach(() => vi.resetAllMocks());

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
    await page.render(<InjectedPreferences />);
    await page.getByRole("button", { name: "Use dark theme" }).click();
    await expect.element(page.getByText("Selected theme: dark")).toBeVisible();
    await expect.element(page.getByText("Preview theme: dark")).toBeVisible();
    expect(setThemePreference).not.toHaveBeenCalled();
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
  return page.render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
}

describe("persisted preferences", () => {
  it("saves optimistically and keeps the refreshed server preference", async () => {
    let savedTheme: ThemePreference = "light";
    const saved = Promise.withResolvers<void>();
    vi.mocked(setThemePreference).mockImplementation(async ({ data }) => {
      await saved.promise;
      savedTheme = data;
    });
    await renderPersistedPreferences(() => savedTheme);
    await page.getByRole("button", { name: "Use dark theme" }).click();
    await expect.element(page.getByText("Selected theme: dark")).toBeVisible();
    await expect.element(page.getByText("Preview theme: dark")).toBeVisible();
    saved.resolve();
    await expect.element(page.getByText("Saved theme: dark")).toBeVisible();
    await expect.element(page.getByText("Selected theme: dark")).toBeVisible();
  });

  it("restores the server value and announces a failed save", async () => {
    const saved = Promise.withResolvers<void>();
    vi.mocked(setThemePreference).mockImplementation(() => saved.promise);
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    await renderPersistedPreferences(() => "light");
    await page.getByRole("button", { name: "Use dark theme" }).click();
    await expect.element(page.getByText("Selected theme: dark")).toBeVisible();
    saved.reject(new Error("Save unavailable"));
    await expect.element(page.getByText("Selected theme: light")).toBeVisible();
    await expect.element(page.getByText("Couldn't save theme preference.")).toBeVisible();
    expect(diagnostic).toHaveBeenCalledWith("Unable to update theme preference", expect.any(Error));
    diagnostic.mockRestore();
  });
});
