import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { Slider } from ".";
import type { SliderProps } from ".";

function ControlledSlider(props: SliderProps) {
  const [value, setValue] = useState(props.value);
  return (
    <Slider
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
  title: "Components/Sliders/Slider",
  component: Slider,
  render: (args) => <ControlledSlider {...args} />,
  args: {
    "aria-label": "Brightness",
    value: 60,
    minValue: 0,
    maxValue: 100,
    onValueChange: fn(),
  },
  argTypes: {
    formatOptions: { control: false },
    icon: { control: false },
    isDisabled: { control: "boolean" },
    maxValue: { control: "number" },
    minValueIcon: { control: false },
    minValue: { control: "number" },
    onValueChange: { control: false },
    onValueChangeFinished: { control: false },
    orientation: { control: "inline-radio", options: ["horizontal", "vertical"] },
    size: { control: "inline-radio", options: ["xs", "s", "m", "l", "xl"] },
    step: { control: "number" },
    variant: { control: "inline-radio", options: ["standard", "centered"] },
    value: { control: false },
  },
  parameters: {
    controls: {
      include: ["isDisabled", "maxValue", "minValue", "orientation", "size", "step", "variant"],
    },
    docs: {
      description: {
        component:
          "M3 Expressive sliders with standard and range selection, five track sizes, continuous or discrete values, centred and vertical standard sliders, an optional inset icon, and value indicators. Each thumb is powered by React Aria and remains keyboard accessible.",
      },
    },
    layout: "centered",
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(400px, calc(100vw - 2rem))", maxInlineSize: "100%" }}>
        <Story />
      </div>
    ),
  ],
});

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab();
    const slider = canvas.getByRole("slider", { name: "Brightness" });
    await userEvent.keyboard("{ArrowRight}");
    await expect(slider).toHaveValue("61");
    await expect(args.onValueChange).toHaveBeenCalledWith(61);
  },
});

export const Discrete = meta.story({
  args: { step: 10 },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab();
    const slider = canvas.getByRole("slider", { name: "Brightness" });
    await userEvent.keyboard("{ArrowRight}");
    await expect(slider).toHaveValue("70");
    await expect(args.onValueChange).toHaveBeenCalledWith(70);
  },
});

export const AtMaximum = meta.story({
  args: { label: "Display size", "aria-label": undefined, value: 100, step: 10 },
  play: async ({ canvas, userEvent, args }) => {
    const slider = canvas.getByRole("slider", { name: "Display size" });
    await expect(slider).toHaveValue("100");
    await userEvent.tab();
    await userEvent.keyboard("{PageDown}");
    await expect(slider).toHaveValue("90");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(90);
    await userEvent.keyboard("{End}");
    await expect(slider).toHaveValue("100");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(100);
    await userEvent.tab();
  },
});

export const Continuous = meta.story({
  args: { value: 0.65, minValue: 0, maxValue: 1 },
});

export const Hovered = meta.story({
  args: { value: 50 },
  play: async ({ canvas, userEvent }) => {
    const slider = canvas.getByRole("slider", { name: "Brightness" });
    const thumb = slider.parentElement;
    if (!thumb) throw new Error("Slider thumb is missing.");

    await userEvent.hover(thumb);
    await expect(slider).toHaveValue("50");
  },
});

export const Focused = meta.story({
  args: { value: 50 },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    const slider = canvas.getByRole("slider", { name: "Brightness" });
    await expect(slider).toHaveFocus();
    await waitFor(() => expect(canvas.getByText("50")).toBeVisible());
  },
});

export const Pressed = meta.story({
  args: { value: 50 },
  play: async ({ canvas, userEvent }) => {
    const slider = canvas.getByRole("slider", { name: "Brightness" });
    const thumb = slider.parentElement;
    if (!thumb) throw new Error("Slider thumb is missing.");

    await userEvent.pointer({ keys: "[MouseLeft>]", target: thumb });
    await waitFor(() => expect(canvas.getByText("50")).toBeVisible());
    await expect(slider).toHaveValue("50");
  },
});

export const Centered = meta.story({
  args: {
    "aria-label": "Balance",
    value: 20,
    minValue: -50,
    maxValue: 50,
    step: 10,
    variant: "centered",
  },
});

export const Vertical = meta.story({
  args: {
    "aria-label": "Bass",
    value: 0.6,
    minValue: 0,
    maxValue: 1,
    orientation: "vertical",
    size: "l",
    style: { blockSize: 240 },
  },
});

export const WithInsetIcon = meta.story({
  args: {
    "aria-label": "Volume",
    value: 0.4,
    minValue: 0,
    maxValue: 1,
    size: "m",
    icon: <MdSymbol>volume_up</MdSymbol>,
  },
});

export const InsetIconOnInactiveTrack = meta.story({
  name: "Inset Icon on Inactive Track",
  args: {
    "aria-label": "Volume",
    value: 0.05,
    minValue: 0,
    maxValue: 1,
    size: "m",
    icon: <MdSymbol>volume_up</MdSymbol>,
  },
});

export const MinValueIcon = meta.story({
  name: "Minimum Value Icon",
  args: {
    "aria-label": "Volume",
    value: 0,
    minValue: 0,
    maxValue: 1,
    size: "m",
    icon: <MdSymbol>volume_up</MdSymbol>,
    minValueIcon: <MdSymbol>volume_off</MdSymbol>,
  },
});

export const Sizes = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: "grid", gap: 16 }}>
      {(["xs", "s", "m", "l", "xl"] as const).map((size) => (
        <ControlledSlider
          key={size}
          aria-label={`${size.toUpperCase()} slider`}
          value={60}
          onValueChange={() => {}}
          minValue={0}
          maxValue={100}
          size={size}
          icon={<MdSymbol>volume_up</MdSymbol>}
        />
      ))}
    </div>
  ),
});

export const Disabled = meta.story({
  args: { isDisabled: true },
});
