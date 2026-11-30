import { useState } from "react";
import { fn } from "storybook/test";

import preview from "#storybook/preview";

import { ColorPicker } from "./index";
import type { ColorPickerProps } from "./index";

function ControlledColorPicker({ value: initialValue, onValueChange, ...props }: ColorPickerProps) {
  const [value, setValue] = useState(initialValue);
  const handleValueChange = (hex: string) => {
    setValue(hex);
    onValueChange(hex);
  };
  return <ColorPicker {...props} value={value} onValueChange={handleValueChange} />;
}

const meta = preview.meta({
  title: "Components/Color picker",
  component: ColorPicker,
  render: (args) => <ControlledColorPicker {...args} />,
  args: { label: "Seed color", value: "#009bcd", onValueChange: fn() },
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
          "HCT color picker: an outlined hex field plus hue, chroma and tone fields, each paired with a native range slider whose track previews the color along that channel.",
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
export const Neutral = Default.extend({ args: { value: "#808080" } });
export const Disabled = Default.extend({ args: { disabled: true } });
