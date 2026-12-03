import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { RangeSlider } from "./index";

const meta = preview.meta({
  title: "Components/Sliders/Range Slider",
  component: RangeSlider,
  args: {
    "aria-label": "Price",
    thumbLabels: ["Minimum price", "Maximum price"],
    defaultValue: [100, 350],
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
    defaultValue: { control: false },
    formatOptions: { control: false },
    isDisabled: { control: "boolean" },
    onValueChange: { control: false },
    onValueChangeFinished: { control: false },
    thumbLabels: { control: false },
    value: { table: { disable: true } },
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

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab();
    const min = canvas.getByRole("slider", { name: /Minimum price/ });
    await userEvent.keyboard("{ArrowRight}");
    await expect(min).toHaveValue("105");
    await expect(args.onValueChange).toHaveBeenCalledWith([105, 350]);
    await userEvent.keyboard("{End}");
    await expect(min).toHaveValue("350");
    await expect(args.onValueChange).toHaveBeenCalledWith([350, 350]);
  },
});

export const Disabled = meta.story({
  args: { isDisabled: true },
});

export const Discrete = meta.story({
  args: { step: 50 },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab();
    const minimum = canvas.getByRole("slider", { name: /Minimum price/ });
    await userEvent.keyboard("{ArrowRight}");
    await expect(minimum).toHaveValue("150");
    await expect(args.onValueChange).toHaveBeenCalledWith([150, 350]);
  },
});
