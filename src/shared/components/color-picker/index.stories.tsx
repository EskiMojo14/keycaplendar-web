import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import preview from "#storybook/preview";

import { ColorPicker } from "./index";
import type { ColorPickerProps } from "./index";

function ControlledColorPicker({ value: initialValue, onValueChange, ...props }: ColorPickerProps) {
  const [value, setValue] = useState(initialValue);
  const handleValueChange = (hex: string) => {
    setValue(hex);
    onValueChange?.(hex);
  };
  return <ColorPicker {...props} value={value} onValueChange={handleValueChange} />;
}

const meta = preview.meta({
  title: "Components/Colour picker",
  component: ColorPicker,
  render: (args) => <ControlledColorPicker {...args} />,
  args: { label: "Seed colour", value: "#009bcd", onValueChange: fn() },
  argTypes: {
    label: { control: "text" },
    value: { control: "color" },
    disabled: { control: "boolean" },
  },
  parameters: {
    controls: { include: ["label", "value", "disabled"] },
    docs: {
      description: {
        component:
          "HCT colour picker: an outlined hex field plus hue, chroma and tone fields, each paired with a native range slider whose track previews the colour along that channel.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(320px, calc(100vw - 2rem))", maxInlineSize: "100%" }}>
        <Story />
      </div>
    ),
  ],
});

export const Default = meta.story();
export const PresetPalette = Default.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Preset colours" }));
    const palette = canvas.getByRole("group", { name: "Preset colours" });
    await waitFor(() => expect(palette).toBeVisible());
  },
});
export const GreyPreset = PresetPalette.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Preset colours" }));
    await userEvent.click(canvas.getByRole("button", { name: /^Grey$/ }));
    await expect(canvas.getByRole("button", { name: /^Grey$/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(canvas.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#9E9E9E");
  },
});
export const BeigePreset = PresetPalette.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Preset colours" }));
    await userEvent.click(canvas.getByRole("button", { name: "Beige" }));
    await expect(canvas.getByRole("button", { name: "Beige" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(canvas.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#D6C3A3");
  },
});
export const Neutral = Default.extend({ args: { value: "#808080" } });
export const Black = Default.extend({ args: { value: "#000000" } });
export const White = Default.extend({ args: { value: "#ffffff" } });
export const Disabled = Default.extend({ args: { disabled: true } });
