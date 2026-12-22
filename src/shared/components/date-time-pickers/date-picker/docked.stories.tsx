import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { DockedDatePicker } from ".";
import type { DockedDatePickerProps } from ".";

function ControlledDockedDatePicker(props: DockedDatePickerProps) {
  const [value, setValue] = useState(props.value);

  return (
    <DockedDatePicker
      {...props}
      value={value}
      onValueChange={(nextValue) => {
        setValue(nextValue);
        props.onValueChange?.(nextValue);
      }}
    />
  );
}

const meta = preview.meta({
  title: "Components/Date and time pickers/Date picker/Docked",
  component: DockedDatePicker,
  render: (args) => <ControlledDockedDatePicker {...args} />,
  args: { label: "Departure date", value: "2026-12-02", onValueChange: fn() },
  argTypes: {
    value: { control: false },
    onValueChange: { control: false },
    leadingIcon: { control: false },
    textFieldVariant: { control: "inline-radio", options: ["outlined", "filled"] },
  },
  parameters: {
    layout: "padded",
    controls: { include: ["label", "textFieldVariant", "disabled"] },
    docs: {
      description: {
        component:
          "A docked date picker with an editable en-GB date field and an anchored calendar popover.",
      },
    },
  },
});

export const DockedCalendar = meta.story({
  play: async ({ canvas, userEvent }) => {
    const dateField = canvas.getByRole("textbox", { name: "Departure date" });
    await userEvent.click(dateField);
    await waitFor(() => expect(canvas.getByRole("grid", { name: "December 2026" })).toBeVisible());
    await expect(dateField).toHaveFocus();
    await expect(dateField).toHaveAccessibleDescription("DD/MM/YYYY");
  },
});

export const DockedInvalidDate = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const dateField = canvas.getByRole("textbox", { name: "Departure date" });
    await userEvent.clear(dateField);
    await userEvent.type(dateField, "31/02/2026");
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.getByRole("grid", { name: "December 2026" })).toBeVisible());
    await expect(dateField).toHaveAccessibleDescription("Enter a valid date in DD/MM/YYYY format.");
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
});

export const DockedWithLeadingIcon = DockedCalendar.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
});
export const Outlined = DockedCalendar.extend({ args: { textFieldVariant: "outlined" } });

export const DockedYearSelection = DockedCalendar.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Choose date" }));
    await waitFor(() => expect(canvas.getByRole("grid", { name: "December 2026" })).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Choose year" }));
    await waitFor(() => expect(canvas.getByRole("group", { name: "Choose year" })).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "2027" }));
    await waitFor(() => expect(canvas.getByRole("grid", { name: "December 2027" })).toBeVisible());
  },
});

export const DockedKeyboardMonthSelection = DockedCalendar.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Choose date" }));
    const date = await canvas.findByRole("button", { name: /Wednesday, 2 December 2026/ });
    date.focus();
    await userEvent.keyboard("{Shift>}m{/Shift}");
    const month = await canvas.findByRole("button", { name: "December", pressed: true });
    await waitFor(() => expect(month).toHaveFocus());
    await expect(canvas.getByRole("textbox", { name: "Departure date" })).toHaveValue("02/12/2026");
  },
});

export const DockedUnavailableMonths = DockedCalendar.extend({
  args: {
    value: "2026-12-31",
    isDateDisabled: (date) => date >= "2027-01-01" && date <= "2027-03-31",
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Choose date" }));
    await waitFor(() => expect(canvas.getByRole("grid", { name: "December 2026" })).toBeVisible());
    const nextMonth = canvas.getByRole("button", { name: "Next month (Page Down)" });
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect(nextMonth).toHaveFocus();
    await waitFor(() =>
      expect(canvas.getByRole("tooltip")).toHaveTextContent("Next month (Page Down)"),
    );
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.getByRole("grid", { name: "April 2027" })).toBeVisible());
    await expect(nextMonth).toHaveFocus();
  },
});
