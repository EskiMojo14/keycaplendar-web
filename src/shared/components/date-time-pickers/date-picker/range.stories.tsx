import { useState } from "react";
import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { DateRangePicker } from "./index";
import type { DateRangePickerProps } from "./index";

function ControlledRangePicker(props: DateRangePickerProps) {
  const [open, setOpen] = useState(props.open);
  const [value, setValue] = useState(props.value);

  return (
    <DateRangePicker
      {...props}
      open={open}
      value={value}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        props.onOpenChange(nextOpen);
      }}
      onValueChange={(nextValue) => {
        setValue(nextValue);
        props.onValueChange(nextValue);
      }}
    />
  );
}

const meta = preview.meta({
  title: "Components/Date and time pickers/Date picker",
  component: DateRangePicker,
  render: (args) => <ControlledRangePicker {...args} />,
  args: {
    open: true,
    value: { start: "2026-12-02", end: "2026-12-08" },
    onOpenChange: fn(),
    onValueChange: fn(),
  },
  argTypes: {
    open: { control: false },
    value: { control: false },
    onOpenChange: { control: false },
    onValueChange: { control: false },
  },
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        component:
          "A full-screen date range dialog with a scrollable month list and en-GB start/end date fields.",
      },
    },
  },
});

export const DateRange = meta.story({
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("dialog", { name: "Select date range" })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Wednesday, 2 December 2026" }));
    await expect(canvas.getByRole("textbox", { name: "End date" })).toHaveValue("");
    await userEvent.click(canvas.getByRole("button", { name: "Tuesday, 8 December 2026" }));
    await expect(canvas.getByRole("textbox", { name: "End date" })).toHaveValue("08/12/2026");
  },
});
