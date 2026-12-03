import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ResponsiveDatePicker } from "./index";
import type { ResponsiveDatePickerProps } from "./index";

function ControlledResponsiveDatePicker(props: ResponsiveDatePickerProps) {
  const [value, setValue] = useState(props.value);

  return (
    <ResponsiveDatePicker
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
  title: "Components/Date and time pickers/Date picker",
  component: ResponsiveDatePicker,
  render: (args) => <ControlledResponsiveDatePicker {...args} />,
  args: { label: "Departure date", value: "2026-12-02", onValueChange: fn() },
  argTypes: {
    value: { control: false },
    onValueChange: { control: false },
    leadingIcon: { control: false },
  },
  parameters: {
    controls: { include: ["label", "disabled"] },
    docs: {
      description: {
        component:
          "A responsive date picker that uses the docked picker on laptop and desktop windows (1240px and wider) and the modal date field on smaller windows. Resize the preview to switch variants.",
      },
    },
  },
});

export const Responsive = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Choose date" }));
    const calendar = canvas.getByRole("grid", { name: "December 2026" });
    await waitFor(() => expect(calendar).toBeVisible());
  },
});

export const ResponsiveWithLeadingIcon = Responsive.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
});
