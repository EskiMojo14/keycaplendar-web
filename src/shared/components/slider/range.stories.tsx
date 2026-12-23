import { useState } from "react";
import { fn } from "storybook/test";

import preview from "#storybook/preview";

import { RangeSlider } from ".";
import type { RangeSliderProps } from ".";

function ControlledRangeSlider(props: RangeSliderProps) {
  const [value, setValue] = useState(props.value);
  return (
    <RangeSlider
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        props.onValueChange(next);
      }}
    />
  );
}

const meta = preview.meta({
  title: "Components/Sliders/Range Slider",
  component: RangeSlider,
  render: (args) => <ControlledRangeSlider {...args} />,
  args: {
    "aria-label": "Price",
    thumbLabels: ["Minimum price", "Maximum price"],
    value: [100, 350],
    minValue: 0,
    maxValue: 500,
    formatOptions: {
      style: "currency",
      currency: "GBP",
      maximumFractionDigits: 0,
    },
    onValueChange: fn(),
  },
  argTypes: {
    formatOptions: { control: false },
    isDisabled: { control: "boolean" },
    onValueChange: { control: false },
    onValueChangeFinished: { control: false },
    thumbLabels: { control: false },
    value: { control: false },
  },
  parameters: {
    controls: { include: ["isDisabled"] },
    docs: {
      description: {
        component:
          "A pair of labelled horizontal thumbs that meet but never cross. Use thumbLabels to name the minimum and maximum values independently.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(400px, calc(100vw - 2rem))", maxInlineSize: "100%" }}>
        <Story />
      </div>
    ),
  ],
});

export const Default = meta.story({});

export const Disabled = meta.story({
  args: { isDisabled: true },
});

export const Discrete = meta.story({
  args: { step: 50 },
});
