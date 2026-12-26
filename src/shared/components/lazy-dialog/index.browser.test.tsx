import { useState } from "react";
import type { ComponentType } from "react";
import { Provider } from "react-redux";
import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { SnackbarHost } from "#/shared/components/snackbar";
import { makeStore } from "#/shared/store";

import { lazyDialog } from ".";
import * as copy from "./copy";

interface GreetingProps {
  open: boolean;
  onClose: () => void;
}

function Greeting({ open }: GreetingProps) {
  return open && <p>Hello</p>;
}

interface ExampleProps {
  Dialog: ComponentType<GreetingProps & { onLoadingChange?: (loading: boolean) => void }>;
}

function Example({ Dialog }: ExampleProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  return (
    <>
      <button type="button" aria-busy={loading} onClick={() => setOpen(true)}>
        Open
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} onLoadingChange={setLoading} />
      <SnackbarHost />
    </>
  );
}

test("a dialog that fails to load reports it and opens on the next attempt", async () => {
  using consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const importDialog = vi
    .fn<() => Promise<typeof Greeting>>()
    .mockRejectedValueOnce(new Error("The file was replaced"))
    .mockResolvedValue(Greeting);
  const LazyGreeting = lazyDialog(importDialog);

  await page.render(
    <Provider store={makeStore()}>
      <Example Dialog={LazyGreeting} />
    </Provider>,
  );
  await page.getByRole("button", { name: "Open" }).click();
  await expect.element(page.getByText(copy.error)).toBeVisible();
  await expect.element(page.getByRole("button", { name: copy.reload })).toBeVisible();
  expect(consoleError).toHaveBeenCalledOnce();

  await page.getByRole("button", { name: "Open" }).click();
  await expect.element(page.getByText("Hello")).toBeVisible();
  await expect.element(page.getByText(copy.error)).not.toBeInTheDocument();
});

test("an opened dialog reports progress until it has loaded", async () => {
  const dialog = Promise.withResolvers<typeof Greeting>();
  const LazyGreeting = lazyDialog(() => dialog.promise);

  await page.render(
    <Provider store={makeStore()}>
      <Example Dialog={LazyGreeting} />
    </Provider>,
  );
  const button = page.getByRole("button", { name: "Open" });
  await button.click();
  await expect.element(button).toHaveAttribute("aria-busy", "true");

  dialog.resolve(Greeting);
  await expect.element(page.getByText("Hello")).toBeVisible();
  await expect.element(button).toHaveAttribute("aria-busy", "false");
});
