import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { HapticsContext } from "#/shared/components/prefs/context";

import { TimeField, TimePicker } from "./index";

type FormEntries = Array<[string, FormDataEntryValue]>;

test("time fields participate in external forms and restore their uncontrolled defaults", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const submitted = vi.fn<(entries: FormEntries) => void>();
  const changed = vi.fn<(time: string | null) => void>();
  let cancelReset = true;
  await page.render(
    <>
      <form
        id="time-booking"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          submitted([...data]);
        }}
        onReset={(event) => {
          if (cancelReset) event.preventDefault();
        }}
      >
        <button type="submit">Save</button>
        <button type="reset">Reset</button>
      </form>
      <TimeField
        label="Arrival"
        name="arrival"
        form="time-booking"
        defaultValue="14:30"
        onValueChange={changed}
      />
      <TimeField label="Departure" name="departure" form="time-booking" required />
      <fieldset disabled>
        <TimeField label="Disabled" name="disabled" form="time-booking" defaultValue="09:00" />
      </fieldset>
    </>,
  );
  const arrival = page.getByRole("textbox", { name: "Arrival" });
  const departure = page.getByRole("textbox", { name: "Departure" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(departure).toHaveFocus();
  await departure.click();
  await page.getByRole("button", { name: "Select hour 16" }).click();
  await page.getByRole("button", { name: "Select minute 45" }).click();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await arrival.click();
  await page.getByRole("button", { name: "Select hour 17" }).click();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(submitted).toHaveBeenLastCalledWith([
    ["arrival", "17:30"],
    ["departure", "16:45"],
  ]);
  changed.mockClear();
  trigger.mockClear();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(arrival).toHaveValue("17:30");
  cancelReset = false;
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.element(arrival).toHaveValue("14:30");
  await expect.element(departure).toHaveValue("");
  expect(changed).not.toHaveBeenCalled();
  expect(trigger).not.toHaveBeenCalled();
});

test.each([true, false])("clock dial confirms a 24-hour time (haptics: %s)", async (haptics) => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  const onValueChange = vi.fn<(value: string) => void>();

  await page.render(
    <HapticsContext value={{ haptics, setHaptics: () => {} }}>
      <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={onValueChange} />
    </HapticsContext>,
  );
  await page.getByRole("button", { name: "OK", exact: true }).click();
  expect(trigger).not.toHaveBeenCalled();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(trigger).not.toHaveBeenCalled();
  await userEvent.click(page.getByRole("button", { name: "Select hour 16" }));
  await userEvent.click(page.getByRole("button", { name: "Select minute 45" }));
  expect(trigger).not.toHaveBeenCalled();
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  expect(onValueChange).toHaveBeenLastCalledWith("16:45");
  expect(trigger).toHaveBeenCalledTimes(haptics ? 1 : 0);
  expect(start).not.toHaveBeenCalled();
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

test("the dial ignores secondary and non-primary pointer presses", async () => {
  const onValueChange = vi.fn<(value: string) => void>();
  await page.render(
    <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={onValueChange} />,
  );
  const dial = page.getByRole("group", { name: "Clock face" }).element();
  const bounds = dial.getBoundingClientRect();
  const pointerEvents = [
    { button: 2, isPrimary: true, pointerId: 31 },
    { button: 0, isPrimary: false, pointerId: 32 },
  ];

  for (const { button, isPrimary, pointerId } of pointerEvents) {
    dial.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        button,
        isPrimary,
        pointerId,
        pointerType: "mouse",
        clientX: bounds.left + bounds.width / 2,
        clientY: bounds.top + bounds.height / 2,
      }),
    );
  }

  await expect
    .element(page.getByRole("button", { name: "Select hour 14" }))
    .toHaveAttribute("aria-pressed", "true");
  await userEvent.click(page.getByRole("button", { name: "OK" }));
  expect(onValueChange).toHaveBeenLastCalledWith("14:30");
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

test("hour arrow navigation moves focus with the selected hour", async () => {
  const onValueChange = vi.fn<(value: string) => void>();
  await page.render(
    <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={onValueChange} />,
  );
  const hour = page.getByRole("button", { name: "Select hour 14" });
  hour.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  const nextHour = page.getByRole("button", { name: "Select hour 15" });
  await expect.element(nextHour).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("button", { name: "Select minute 30" })).toHaveFocus();
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  expect(onValueChange).toHaveBeenLastCalledWith("15:30");
});

test("minute arrow navigation moves focus with the selected minute", async () => {
  const onValueChange = vi.fn<(value: string) => void>();
  await page.render(
    <TimePicker open value="14:30" onOpenChange={() => {}} onValueChange={onValueChange} />,
  );
  await userEvent.click(page.getByRole("button", { name: "Edit minutes (30)" }));
  const minute = page.getByRole("button", { name: "Select minute 30" });
  minute.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  const nextMinute = page.getByRole("button", { name: "Select minute 35" });
  await expect.element(nextMinute).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await userEvent.click(page.getByRole("button", { name: "OK" }));

  expect(onValueChange).toHaveBeenLastCalledWith("14:35");
});

test("12-hour keyboard stepping retains focus when crossing noon", async () => {
  await page.render(
    <TimePicker
      open
      value="11:30"
      hourCycle="h12"
      onOpenChange={() => {}}
      onValueChange={() => {}}
    />,
  );
  const hour = page.getByRole("button", { name: "Select hour 11" });
  hour.element().focus();
  await userEvent.keyboard("{ArrowUp}");

  const noon = page.getByRole("button", { name: "Select hour 12" });
  await expect.element(noon).toHaveFocus();
  await expect.element(noon).toHaveAttribute("aria-pressed", "true");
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
      value="02:30"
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
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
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
  await expect.element(hourField).toHaveFocus();
  expect(onValueChange).not.toHaveBeenCalled();
  expect(trigger).not.toHaveBeenCalled();
});
