import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { RadioButton } from "./index";

const meta = preview.meta({
  title: "Components/Radio button",
  component: RadioButton,
  args: { name: "delivery", value: "standard", children: "Standard delivery" },
  parameters: {
    layout: "centered",
    controls: { disable: true },
    docs: {
      description: {
        component:
          "A native radio button styled to the [Material 3 specs](https://m3.material.io/components/radio-button/specs). Put options with the same name in a fieldset with a legend, and give each option a distinct value.",
      },
    },
  },
});

export const Group = meta.story({
  render: (args) => (
    <fieldset style={{ display: "grid" }}>
      <legend>Delivery speed</legend>
      <RadioButton {...args} defaultChecked />
      <RadioButton name={args.name} value="priority" disabled>
        Priority delivery
      </RadioButton>
      <RadioButton name={args.name} value="express">
        Express delivery
      </RadioButton>
    </fieldset>
  ),
  play: async ({ canvas, userEvent }) => {
    const standard = canvas.getByRole("radio", { name: "Standard delivery" });
    const priority = canvas.getByRole("radio", { name: "Priority delivery" });
    const express = canvas.getByRole("radio", { name: "Express delivery" });

    await expect(priority).toBeDisabled();
    await userEvent.tab();
    await expect(standard).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(express).toHaveFocus();
    await expect(express).toBeChecked();
    await expect(standard).not.toBeChecked();
    await userEvent.keyboard("{ArrowDown}");
    await expect(standard).toBeChecked();
  },
});

export const Disabled = meta.story({
  render: () => (
    <fieldset disabled style={{ display: "grid" }}>
      <legend>Delivery speed after checkout</legend>
      <RadioButton name="saved-delivery" value="standard" defaultChecked>
        Standard delivery
      </RadioButton>
      <RadioButton name="saved-delivery" value="express">
        Express delivery
      </RadioButton>
    </fieldset>
  ),
  play: async ({ canvas }) => {
    const selected = canvas.getByRole("radio", { name: "Standard delivery" });
    await expect(selected).toBeDisabled();
    await expect(selected).toBeChecked();
  },
});
