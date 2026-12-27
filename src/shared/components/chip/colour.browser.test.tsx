import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SnackbarHost } from "#/shared/components/snackbar";

import { ColourChip } from ".";

test("displays colour labels without adding interactive controls or tab stops", async () => {
  const { rerender } = await page.renderWithProviders(
    <>
      <ColourChip hex="#f44336">Red</ColourChip>
      <ColourChip hex="#0067b9">Blue</ColourChip>
      <button type="button">Continue</button>
    </>,
  );

  await expect.element(page.getByText("Red", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Blue", { exact: true })).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Continue" })).toHaveFocus();

  await rerender(<ColourChip hex="#ecece7">White</ColourChip>);
  await expect.element(page.getByText("White", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Red", { exact: true })).not.toBeInTheDocument();
});

test("a copyable chip copies its hex and confirms it", async () => {
  using write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  await page.renderWithProviders(
    <>
      <ColourChip hex="#f44336" copyable>
        Red
      </ColourChip>
      <SnackbarHost />
    </>,
  );
  await page.getByRole("button", { name: "Copy #f44336", exact: true }).click();
  expect(write).toHaveBeenCalledWith("#f44336");
  await expect
    .element(page.getByText("#f44336 copied to clipboard.", { exact: true }))
    .toBeVisible();
});

test("a failed hex copy shows an error", async () => {
  using write = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockRejectedValue(new Error("Clipboard denied"));
  using log = vi.spyOn(console, "error").mockImplementation(() => {});
  await page.renderWithProviders(
    <>
      <ColourChip hex="#f44336" copyable>
        Red
      </ColourChip>
      <SnackbarHost />
    </>,
  );
  await page.getByRole("button", { name: "Copy #f44336", exact: true }).click();
  await expect
    .element(page.getByText("Could not copy #f44336. Please try again.", { exact: true }))
    .toBeVisible();
  expect(write).toHaveBeenCalledWith("#f44336");
  expect(log).toHaveBeenCalled();
});
