import { useState } from "react";
import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { ColorField } from ".";
import type { ColorFieldProps } from ".";

function ControlledColorField({ value: initialValue, onValueChange, ...props }: ColorFieldProps) {
  const [value, setValue] = useState(initialValue);
  return (
    <ColorField
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
    />
  );
}

const meta = preview.meta({
  title: "Components/Colour field",
  component: ColorField,
  render: (args) => <ControlledColorField {...args} />,
  args: { label: "Hex colour", value: "#009bcd", onValueChange: fn() },
  argTypes: {
    label: { control: "text" },
    variant: { control: "inline-radio", options: ["outlined", "filled"] },
    value: { control: "text" },
    onValueChange: { control: false },
    disabled: { control: "boolean" },
  },
  parameters: { controls: { include: ["label", "variant", "value", "disabled"] } },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(320px, calc(100vw - 2rem))", maxInlineSize: "100%" }}>
        <Story />
      </div>
    ),
  ],
});

export const Default = meta.story();
export const Empty = Default.extend({ args: { value: "" } });
export const Outlined = Default.extend({
  args: { variant: "outlined", value: "" },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Hex colour" });
    await userEvent.type(field, "abc");
    await userEvent.tab();
    await expect(field).toHaveValue("#aabbcc");
  },
});
export const Invalid = Default.extend({
  args: { value: "#oops", error: "Enter a valid hex colour." },
});
export const Disabled = Default.extend({ args: { disabled: true } });
export const NormalizesOnBlur = meta.story({
  args: { value: "" },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Hex colour" });
    await userEvent.type(field, "abc");
    await expect(field).toHaveValue("abc");
    await userEvent.tab();
    await expect(field).toHaveValue("#aabbcc");
  },
});
