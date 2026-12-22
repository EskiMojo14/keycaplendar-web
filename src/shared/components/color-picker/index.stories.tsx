import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ColorPicker } from ".";
import type { ColorPickerProps } from ".";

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
    textFieldVariant: { control: "inline-radio", options: ["outlined", "filled"] },
    value: { control: "color" },
    disabled: { control: "boolean" },
  },
  parameters: {
    controls: { include: ["label", "textFieldVariant", "value", "disabled"] },
    docs: {
      description: {
        component:
          "HCT colour picker: a hex field plus hue, chroma and tone fields, each paired with a native range slider whose track previews the colour along that channel.",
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
export const Outlined = Default.extend({
  args: { textFieldVariant: "outlined" },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Hex colour" });
    await userEvent.clear(field);
    await userEvent.type(field, "#abcdef");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("#abcdef");
    await expect(field).toHaveValue("#abcdef");
  },
});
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
const resetPalette = fn();
export const ResetAction = PresetPalette.extend({
  args: {
    resetAction: (
      <Button
        color="outlined"
        size="small"
        icon={<MdSymbol>restore</MdSymbol>}
        onClick={resetPalette}
      >
        Use default palette
      </Button>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Preset colours" }));
    const reset = canvas.getByRole("button", { name: "Use default palette" });
    await waitFor(() => expect(reset).toBeVisible());
    await userEvent.click(reset);
    await expect(resetPalette).toHaveBeenCalledOnce();
    await expect(canvas.getByRole("group", { name: "Preset colours" })).toBeVisible();
  },
});
export const DisabledResetAction = PresetPalette.extend({
  args: {
    resetAction: (
      <Button color="outlined" size="small" icon={<MdSymbol>restore</MdSymbol>} disabled>
        Use default palette
      </Button>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Preset colours" }));
    await expect(canvas.getByRole("button", { name: "Use default palette" })).toBeDisabled();
  },
});
export const Neutral = Default.extend({ args: { value: "#808080" } });
export const Black = Default.extend({ args: { value: "#000000" } });
export const White = Default.extend({ args: { value: "#ffffff" } });
export const Disabled = Default.extend({ args: { disabled: true } });
