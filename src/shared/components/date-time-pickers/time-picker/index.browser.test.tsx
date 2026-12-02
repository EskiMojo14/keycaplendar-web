import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { TimePicker } from "./index";

test("clock dial selects a 24-hour time", async () => {
  const onValueChange = vi.fn<(value: string) => void>();

  await page.render(
    <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={onValueChange} />,
  );
  await userEvent.click(page.getByRole("button", { name: "Select hour 16" }));
  await userEvent.click(page.getByRole("button", { name: "Select minute 45" }));
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  expect(onValueChange).toHaveBeenLastCalledWith("16:45");
});

test("time input accepts 24-hour values", async () => {
  const onValueChange = vi.fn<(value: string) => void>();

  await page.render(
    <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={onValueChange} />,
  );
  await userEvent.click(page.getByRole("button", { name: "Text input" }));
  const hourField = page.getByRole("textbox", { name: "Hour" });
  const minuteField = page.getByRole("textbox", { name: "Minute" });

  await userEvent.clear(hourField);
  await userEvent.type(hourField, "08");
  await userEvent.clear(minuteField);
  await userEvent.type(minuteField, "05");
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  expect(onValueChange).toHaveBeenLastCalledWith("08:05");
});

test("time input only shows supporting text for an invalid value", async () => {
  const onValueChange = vi.fn<(value: string) => void>();

  await page.render(
    <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={onValueChange} />,
  );
  await userEvent.click(page.getByRole("button", { name: "Text input" }));
  const hourField = page.getByRole("textbox", { name: "Hour" });

  await expect.element(page.getByText("Enter a valid hour.")).not.toBeInTheDocument();
  await userEvent.clear(hourField);
  await userEvent.type(hourField, "24");
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  await expect.element(hourField).toHaveAccessibleDescription("Enter a valid hour.");
  expect(onValueChange).not.toHaveBeenCalled();
});
