import { useQueryClient } from "@tanstack/react-query";
import { createMemoryHistory, useRouter } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { getRouter } from "#/router";
import { ThemeContext, useTheme } from "#/shared/components/prefs/context";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import { useAppStore } from "#/shared/store/hooks";

interface WrapperProps {
  children: ReactNode;
}

function ProviderConsumer() {
  const queryClient = useQueryClient();
  const store = useAppStore();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const sameDependencies =
    router.options.context.store === store && router.options.context.queryClient === queryClient;

  return (
    <>
      <p>{queryClient.getQueryData<string>(["message"])}</p>
      <p>{sameDependencies ? "Shared dependencies" : "Different dependencies"}</p>
      <p>{router.history.location.pathname}</p>
      <button onClick={() => setTheme("light")}>Theme: {theme}</button>
    </>
  );
}

test("provides consistent dependencies and preserves preference state on rerender", async () => {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(["message"], "Cached message");
  const store = makeStore();
  const result = await page.renderWithProviders(<ProviderConsumer />, {
    queryClient,
    store,
    historyOpts: { initialEntries: ["/search"] },
    preferences: { theme: "dark" },
  });

  await expect.element(page.getByText("Cached message")).toBeVisible();
  await expect.element(page.getByText("Shared dependencies")).toBeVisible();
  await expect.element(page.getByText("/search")).toBeVisible();
  await page.getByRole("button", { name: "Theme: dark" }).click();
  await result.rerender(<ProviderConsumer />);
  await expect.element(page.getByRole("button", { name: "Theme: light" })).toBeVisible();
  expect(result.store).toBe(store);
  expect(result.queryClient).toBe(queryClient);
});

test("restores document preferences after unmounting", async () => {
  const originalTheme = document.documentElement.dataset.theme;
  const result = await page.renderWithProviders(<ProviderConsumer />, {
    preferences: { theme: "dark" },
    syncPreferencesToDocument: true,
  });
  expect(document.documentElement.dataset.theme).toBe("dark");
  await page.getByRole("button", { name: "Theme: dark" }).click();
  expect(document.documentElement.dataset.theme).toBe("light");
  await result.unmount();
  expect(document.documentElement.dataset.theme).toBe(originalTheme);
});

test("uses a supplied router and lets a custom wrapper provide preferences", async () => {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(["message"], "Provided router");
  const store = makeStore();
  const history = createMemoryHistory({ initialEntries: ["/search"] });
  const router = getRouter({ queryClient, store, history });
  const result = await page.renderWithProviders(<ProviderConsumer />, {
    router,
    preferences: false,
    wrapper: ({ children }: WrapperProps) => (
      <ThemeContext value={{ theme: "dark", setTheme: () => {} }}>{children}</ThemeContext>
    ),
  });

  await expect.element(page.getByText("Provided router")).toBeVisible();
  await expect.element(page.getByText("Shared dependencies")).toBeVisible();
  await expect.element(page.getByText("/search")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Theme: dark" })).toBeVisible();
  expect(result.history).toBe(history);
});
