import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import preview from "#storybook/preview";

import { TimePicker } from "./index";
import type { TimePickerProps } from "./index";

function ControlledTimePicker(props: TimePickerProps) {
  const [open, setOpen] = useState(props.open);
  const [value, setValue] = useState(props.value);

  return (
    <>
      <Button onClick={() => setOpen(true)}>Open time picker</Button>
      <TimePicker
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
    </>
  );
}

const meta = preview.meta({
  title: "Components/Date and time pickers/Time picker",
  component: TimePicker,
  render: (args) => <ControlledTimePicker {...args} />,
  args: {
    open: true,
    value: "14:30",
    onOpenChange: fn(),
    onValueChange: fn(),
  },
  argTypes: {
    open: { control: false },
    value: { control: false },
    onOpenChange: { control: false },
    onValueChange: { control: false },
    hourCycle: { control: "select", options: ["h12", "h24"] },
    layout: { control: "select", options: ["vertical", "horizontal"] },
  },
  parameters: {
    controls: { include: ["hourCycle", "layout"] },
    docs: {
      description: {
        component:
          "Material Design 3 time picker with an interactive clock dial and text-entry mode. Values are 24-hour HH:mm strings, formatted with en-GB conventions.",
      },
    },
  },
});

export const Dial = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: "Time" })).toBeInTheDocument();
    await expect(canvas.getByRole("group", { name: "Clock face" })).toBeInTheDocument();
  },
});

export const VerticalDial = Dial.extend({
  args: { layout: "vertical" },
});

export const TwelveHourDial = Dial.extend({
  args: { hourCycle: "h12" },
  play: async ({ canvas, userEvent }) => {
    const am = canvas.getByRole("button", { name: "am" });
    const pm = canvas.getByRole("button", { name: "pm" });
    await expect(pm).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(am);
    await expect(am).toHaveAttribute("aria-pressed", "true");
    await expect(pm).toHaveAttribute("aria-pressed", "false");
  },
});

export const MinuteDial = Dial.extend({
  play: async ({ canvas, userEvent }) => {
    const minute = canvas.getByRole("button", { name: "Edit minutes (30)" });
    minute.focus();
    await waitFor(() => expect(canvas.getByRole("tooltip")).toHaveTextContent("Edit minutes (30)"));
    await userEvent.keyboard(" ");
    const nextMinute = canvas.getByRole("button", { name: "Select minute 35" });
    await waitFor(() => expect(nextMinute).toBeVisible());
  },
});

export const TimeInput = Dial.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Switch to text input" }));
    await expect(canvas.getByRole("textbox", { name: "Hour" })).toBeInTheDocument();
    await expect(canvas.getByRole("textbox", { name: "Minute" })).toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Switch to clock" })).toBeInTheDocument();
  },
});
