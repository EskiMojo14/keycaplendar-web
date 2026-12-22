import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ResponsiveDatePicker } from ".";
import type { ResponsiveDatePickerProps } from ".";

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
  title: "Components/Date and time pickers/Date picker/Responsive",
  component: ResponsiveDatePicker,
  render: (args) => <ControlledResponsiveDatePicker {...args} />,
  args: { label: "Departure date", value: "2026-12-02", onValueChange: fn() },
  argTypes: {
    value: { control: false },
    onValueChange: { control: false },
    leadingIcon: { control: false },
    textFieldVariant: { control: "inline-radio", options: ["outlined", "filled"] },
  },
  parameters: {
    controls: { include: ["label", "textFieldVariant", "disabled"] },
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

export const DirectEntry = meta.story({
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Departure date" });
    await userEvent.clear(field);
    await userEvent.type(field, "06/12/2026");
    await userEvent.tab();
    await expect(args.onValueChange).toHaveBeenCalledWith("2026-12-06");
    await expect(field).toHaveValue("06/12/2026");
  },
});

export const ResponsiveWithLeadingIcon = Responsive.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
});
export const Outlined = Responsive.extend({ args: { textFieldVariant: "outlined" } });
