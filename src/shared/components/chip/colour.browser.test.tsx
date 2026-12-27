import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SnackbarHost } from "#/shared/components/snackbar";
import { selectSnackbars, showSnackbar } from "#/shared/lib/snackbar";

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

test("copying another colour replaces the previous copy's message", async () => {
  using write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  using log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { store } = await page.renderWithProviders(
    <>
      <ColourChip hex="#f44336" copyable>
        Red
      </ColourChip>
      <ColourChip hex="#0067b9" copyable>
        Blue
      </ColourChip>
      <SnackbarHost />
    </>,
  );
  store.dispatch(showSnackbar({ message: "Changes saved.", duration: null }));
  const copyRed = page.getByRole("button", { name: "Copy #f44336", exact: true });
  const copyBlue = page.getByRole("button", { name: "Copy #0067b9", exact: true });

  await copyRed.click();
  await copyBlue.click();
  await expect
    .poll(() => selectSnackbars(store.getState()).map(({ message }) => message))
    .toEqual(["Changes saved.", "#0067b9 copied to clipboard."]);

  write.mockRejectedValue(new Error("Clipboard denied"));
  await copyRed.click();
  await expect
    .poll(() => selectSnackbars(store.getState()).map(({ message }) => message))
    .toEqual(["Changes saved.", "Could not copy #f44336. Please try again."]);
  expect(log).toHaveBeenCalled();
});
