import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { DockedDatePicker, ModalDatePicker, ResponsiveDatePicker } from "./index";
import type { IsoDate } from "./lib";

function DockedDateHarness() {
  const [value, setValue] = useState<IsoDate | null>("2026-12-02");

  return <DockedDatePicker label="Departure date" value={value} onValueChange={setValue} />;
}

test("docked date picker opens, selects a day, and closes", async () => {
  await page.render(<DockedDateHarness />);
  const dateField = page.getByRole("textbox", { name: "Departure date" });

  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  await expect.element(page.getByRole("table", { name: "December 2026" })).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Thursday, 3 December 2026" }));

  await expect.element(dateField).toHaveValue("03/12/2026");
  await expect.element(dateField).toHaveAttribute("aria-expanded", "false");
});

test("modal date input rejects invalid dates and commits en-GB dates", async () => {
  const onValueChange = vi.fn<(value: IsoDate) => void>();
  const onOpenChange = vi.fn<(open: boolean) => void>();

  await page.render(
    <ModalDatePicker
      open
      label="Departure date"
      value="2026-12-02"
      onOpenChange={onOpenChange}
      onValueChange={onValueChange}
    />,
  );
  await userEvent.click(page.getByRole("button", { name: "Text input" }));
  const dateField = page.getByRole("textbox", { name: "Date" });

  await userEvent.clear(dateField);
  await userEvent.type(dateField, "31/02/2026");
  await userEvent.click(page.getByRole("button", { name: "OK" }));
  await expect.element(page.getByText("Enter a valid date in DD/MM/YYYY format.")).toBeVisible();
  expect(onValueChange).not.toHaveBeenCalled();

  await userEvent.clear(dateField);
  await userEvent.type(dateField, "15/12/2026");
  await userEvent.click(page.getByRole("button", { name: "OK" }));
  expect(onValueChange).toHaveBeenLastCalledWith("2026-12-15");
  expect(onOpenChange).toHaveBeenLastCalledWith(false);
});

function ResponsiveDateHarness() {
  const [value, setValue] = useState<IsoDate | null>("2026-12-02");

  return <ResponsiveDatePicker label="Departure date" value={value} onValueChange={setValue} />;
}

test("responsive date picker docks on laptops and switches to a modal on smaller screens", async () => {
  await page.viewport(1240, 800);
  await page.render(<ResponsiveDateHarness />);
  const dateField = page.getByRole("textbox", { name: "Departure date" });

  await expect.element(dateField).not.toHaveAttribute("readonly");
  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  await expect.element(page.getByRole("dialog", { name: "Calendar" })).toBeVisible();
  await userEvent.keyboard("{Escape}");

  await page.viewport(1239, 800);
  await expect.element(dateField).toHaveAttribute("readonly");
  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  await expect.element(page.getByRole("button", { name: "OK" })).toBeVisible();
});

test("year selection scrolls the selected year into view", async () => {
  await page.render(<DockedDateHarness />);

  await userEvent.click(page.getByRole("button", { name: "Choose date" }));
  const yearButton = page.getByRole("button", { name: "Choose year" });

  await userEvent.click(yearButton);
  const yearsGroup = page.getByRole("group", { name: "Choose year" });
  await expect.element(yearsGroup).toBeVisible();
  const years = yearsGroup.element();
  const scrollContainer = years.parentElement;
  if (!scrollContainer) throw new Error("The year list has no scrollable calendar section.");
  const selectedYear = page.getByRole("button", { name: "2026" }).element();
  const contentRect = scrollContainer.getBoundingClientRect();
  const selectedRect = selectedYear.getBoundingClientRect();
  const toolbarRect = yearButton.element().getBoundingClientRect();

  expect(selectedRect.top).toBeGreaterThanOrEqual(contentRect.top);
  expect(selectedRect.bottom).toBeLessThanOrEqual(contentRect.bottom);
  expect(toolbarRect.bottom).toBeLessThanOrEqual(contentRect.top);
});
