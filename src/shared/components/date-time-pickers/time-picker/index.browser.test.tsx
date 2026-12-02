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

test("dragging between clock labels selects the destination once", async () => {
  const onValueChange = vi.fn<(value: string) => void>();
  await page.render(
    <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={onValueChange} />,
  );
  const from = page.getByRole("button", { name: "Select hour 16" }).element();
  const to = page.getByRole("button", { name: "Select hour 17" }).element();

  await userEvent.pointer([
    { target: from, keys: "[MouseLeft>]" },
    { target: to, keys: "[/MouseLeft]" },
  ]);
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  expect(onValueChange).toHaveBeenLastCalledWith("17:30");
});

test("cancelling a dial press keeps the current hour and does not advance to minutes", async () => {
  await page.render(
    <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={() => {}} />,
  );
  const dial = page.getByRole("group", { name: "Clock face" });
  const hour = dial.getByRole("button", { name: "Select hour 16" });
  const label = hour.element();
  let cancelEvent: PointerEvent | undefined;
  label.addEventListener(
    "pointerdown",
    (event) => {
      if (!(event instanceof PointerEvent)) return;
      const { pointerId, pointerType } = event;
      cancelEvent = new PointerEvent("pointercancel", { bubbles: true, pointerId, pointerType });
    },
    { once: true },
  );

  await userEvent.pointer({ target: label, keys: "[MouseLeft>]" });
  if (!cancelEvent) throw new Error("The dial label did not receive a pointer press.");
  label.dispatchEvent(cancelEvent);
  await userEvent.pointer({ target: dial.element(), keys: "[/MouseLeft]" });

  await expect
    .element(dial.getByRole("button", { name: "Select hour 14" }))
    .toHaveAttribute("aria-pressed", "true");
  await userEvent.click(hour);
  await expect.element(dial.getByRole("button", { name: "Select minute 30" })).toHaveFocus();
});

test("choosing an hour moves focus to the nearest minute", async () => {
  await page.render(
    <TimePicker open value="14:32" onOpenChange={() => {}} onValueChange={() => {}} />,
  );
  await userEvent.click(page.getByRole("button", { name: "Select hour 16" }));

  await expect.element(page.getByRole("button", { name: "Select minute 30" })).toHaveFocus();
});

test("time input accepts 24-hour values", async () => {
  const onValueChange = vi.fn<(value: string) => void>();

  await page.render(
    <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={onValueChange} />,
  );
  await userEvent.click(page.getByRole("button", { name: "Switch to text input" }));
  const hourField = page.getByRole("textbox", { name: "Hour" });
  const minuteField = page.getByRole("textbox", { name: "Minute" });

  await userEvent.clear(hourField);
  await userEvent.type(hourField, "08");
  await userEvent.clear(minuteField);
  await userEvent.type(minuteField, "05");
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  expect(onValueChange).toHaveBeenLastCalledWith("08:05");
});

test("changing the period preserves an edited hour in text mode", async () => {
  const onValueChange = vi.fn<(value: string) => void>();

  await page.render(
    <TimePicker
      open
      value="14:30"
      hourCycle="h12"
      onOpenChange={() => {}}
      onValueChange={onValueChange}
    />,
  );
  await userEvent.click(page.getByRole("button", { name: "Switch to text input" }));
  const hourField = page.getByRole("textbox", { name: "Hour" });
  await userEvent.clear(hourField);
  await userEvent.type(hourField, "08");
  await userEvent.click(page.getByRole("button", { name: "pm" }));
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  expect(onValueChange).toHaveBeenLastCalledWith("20:30");
});

test("time input only shows supporting text for an invalid value", async () => {
  const onValueChange = vi.fn<(value: string) => void>();

  await page.render(
    <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={onValueChange} />,
  );
  await userEvent.click(page.getByRole("button", { name: "Switch to text input" }));
  const hourField = page.getByRole("textbox", { name: "Hour" });

  await expect.element(page.getByText("Enter a valid hour.")).not.toBeInTheDocument();
  await userEvent.clear(hourField);
  await userEvent.type(hourField, "24");
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  await expect.element(hourField).toHaveAccessibleDescription("Enter a valid hour.");
  expect(onValueChange).not.toHaveBeenCalled();
});
