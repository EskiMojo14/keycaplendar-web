import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { ColourChip } from ".";

const meta = preview.meta({
  title: "Components/Chip/Colour",
  component: ColourChip,
  args: { children: "Colour code", hex: "#f44336", suspendPalette: true, tonal: false },
  argTypes: {
    children: { control: "text" },
    hex: { control: "color" },
    suspendPalette: { control: false },
    tonal: { control: "boolean" },
  },
  parameters: {
    a11y: { test: "error" },
    docs: {
      description: {
        component:
          "A non-interactive colour label with an exact-colour swatch and a dynamic extended-colour container, with an optional Tonal Spot variant.",
      },
    },
  },
});

export const Red = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Colour code")).toBeVisible();
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
  },
});

export const Blue = meta.story({ args: { children: "Pantone 2935 C", hex: "#0067b9" } });

export const Neutral = meta.story({ args: { children: "RAL 9003", hex: "#ecece7" } });

export const Tonal = meta.story({
  args: { children: "Tonal Spot", tonal: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Tonal Spot")).toBeVisible();
  },
});

export const MultipleColours = meta.story({
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <ColourChip hex="#f44336" suspendPalette>
        Red
      </ColourChip>
      <ColourChip hex="#0067b9" suspendPalette>
        Blue
      </ColourChip>
      <ColourChip hex="#ecece7" suspendPalette>
        White
      </ColourChip>
    </div>
  ),
  argTypes: {
    children: { control: false },
    hex: { control: false },
  },
});

export const LongLabel = meta.story({
  args: { children: "A particularly long colour code and system name", hex: "#8a5070" },
  render: (args) => (
    <div style={{ inlineSize: 180 }}>
      <ColourChip {...args} />
    </div>
  ),
});
