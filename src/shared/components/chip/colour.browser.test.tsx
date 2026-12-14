import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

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
