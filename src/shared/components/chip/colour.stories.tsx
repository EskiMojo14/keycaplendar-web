import { useState, type PropsWithChildren } from "react";
import { Provider } from "react-redux";

import { SnackbarHost } from "#/shared/components/snackbar";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";

import { ColourChip } from ".";

function ColourChipStoryProvider({ children }: PropsWithChildren) {
  const [store] = useState(makeStore);
  return (
    <Provider store={store}>
      {children}
      <SnackbarHost />
    </Provider>
  );
}

const meta = preview.meta({
  title: "Components/Chip/Colour",
  component: ColourChip,
  args: {
    children: "Colour code",
    hex: "#f44336",
    copyable: false,
    suspendPalette: true,
    tonal: false,
  },
  argTypes: {
    children: { control: "text" },
    hex: { control: "color" },
    copyable: { control: "boolean" },
    suspendPalette: { control: false },
    tonal: { control: "boolean" },
  },
  decorators: [
    (Story) => (
      <ColourChipStoryProvider>
        <Story />
      </ColourChipStoryProvider>
    ),
  ],
  parameters: {
    a11y: { test: "error" },
    docs: {
      description: {
        component:
          "A colour label with an exact-colour swatch and a dynamic extended-colour container, with an optional Tonal Spot variant and button for copying the hex.",
      },
    },
  },
});

export const Red = meta.story({});

export const Tonal = meta.story({
  args: { children: "Tonal Spot", tonal: true },
});

export const Copyable = meta.story({
  args: { copyable: true },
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
  args: {
    children: "A particularly long colour code and system name",
    copyable: true,
    hex: "#8a5070",
  },
  render: (args) => (
    <div style={{ inlineSize: 180 }}>
      <ColourChip {...args} />
    </div>
  ),
});
