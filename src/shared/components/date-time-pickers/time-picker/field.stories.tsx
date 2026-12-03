import { useState } from "react";
import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { TimeField } from "./index";
import type { TimeFieldProps } from "./index";

function ControlledTimeField(props: TimeFieldProps) {
  const [value, setValue] = useState(props.value);

  return (
    <TimeField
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
  title: "Components/Date and time pickers/Time picker",
  component: TimeField,
  render: (args) => <ControlledTimeField {...args} />,
  args: { value: "14:30", label: "Start time", onValueChange: fn() },
  argTypes: {
    value: { control: false },
    onValueChange: { control: false },
    disabled: { control: "boolean" },
    hourCycle: { control: "select", options: ["h12", "h24"] },
  },
  parameters: {
    controls: { include: ["label", "hourCycle", "disabled"] },
  },
});

export const TimeFieldOpensPicker = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Choose time" }));
    await expect(canvas.getByRole("dialog", { name: "Start time" })).toBeInTheDocument();
  },
});
