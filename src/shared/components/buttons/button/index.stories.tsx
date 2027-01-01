import { useState } from "react";
import { expect, userEvent } from "storybook/test";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { Button, ExternalLinkButton, InternalLinkButton } from ".";
import type { ButtonProps } from ".";

const colors = ["elevated", "filled", "tonal", "outlined", "text"] as const;
const sizes = ["extra-small", "small", "medium", "large", "extra-large"] as const;
const toggleColors = ["elevated", "filled", "tonal", "outlined"] as const;

type SelectionDemoProps = Pick<ButtonProps, "children" | "color" | "disabled" | "size">;

function SelectionDemo({
  children = "Pin item",
  color = "tonal",
  disabled,
  size,
}: SelectionDemoProps) {
  const [selected, setSelected] = useState(false);

  return (
    <Button
      color={color}
      disabled={disabled}
      size={size}
      selected={selected}
      onClick={() => setSelected(!selected)}
    >
      {children}
    </Button>
  );
}

const meta = preview.meta({
  id: "components-button",
  title: "Components/Buttons/Buttons",
  component: Button,
  args: {
    children: "Button",
    color: "filled",
    size: "small",
  },
  argTypes: {
    color: { control: "select", options: colors },
    loading: { control: "boolean" },
    loadingShape: {
      control: "inline-radio",
      options: ["flat", "wavy"],
      if: { arg: "loading", truthy: true },
    },
    selected: { control: "boolean" },
    size: { control: "select", options: sizes },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Native Material 3 button with five colour styles and sizes from extra-small to extra-large. Pass a leading decorative icon with the icon prop, for example icon={<MdSymbol>edit</MdSymbol>}. Use IconButton for icon-only actions with icon-specific sizing and a required accessible name. Use selected as a controlled toggle value; it maps to aria-pressed and keeps the button label unchanged. Density adjusts container height in 4px steps without changing typography, icon size, or horizontal spacing. An invisible, absolutely positioned target keeps the hit area at least 48x48px without reserving layout space; leave room around compact buttons so targets do not overlap or get clipped.",
      },
    },
    layout: "centered",
  },
});

export const Variants = meta.story({});

export const Sizes = meta.story({
  argTypes: {
    size: { table: { disable: true } },
    children: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        story:
          "Uses the [Material 3 button size tokens](https://m3.material.io/components/buttons/specs): extra-small and small use label-large, medium uses title-medium, large uses headline-small, and extra-large uses headline-large. Every font token is paired with its matching letter-spacing token, retaining the project's typefaces. From XS through XL, horizontal padding is 12/16/24/48/64px, icon size is 20/20/24/32/40px, and icon-label gap is 4/8/8/12/16px.",
      },
    },
  },
  render: (args) => (
    <div>
      {sizes.map((size) => (
        <p key={size} style={{ marginBlock: 24 }}>
          <Button {...args} size={size}>
            {size}
          </Button>
        </p>
      ))}
    </div>
  ),
});

export const SizesWithIcon = Sizes.extend({
  args: { icon: <MdSymbol>edit</MdSymbol> },
  argTypes: { icon: { control: false } },
});

export const OutlinedSizes = Sizes.extend({
  args: { color: "outlined" },
  argTypes: { color: { table: { disable: true } } },
  parameters: {
    docs: {
      description: {
        story:
          "Outlined buttons use outline-variant. The outline is 1px from extra-small to medium, 2px at large, and 3px at extra-large.",
      },
    },
  },
});

export const WithIcon = meta.story({
  args: { children: "Edit" },
  argTypes: { icon: { table: { disable: true } } },
  render: (args) => <Button {...args} icon={<MdSymbol>edit</MdSymbol>} />,
});

export const WithTooltip = meta.story({
  args: { children: "Save locally", tooltip: "Preferences stay in this browser" },
});

export const Disabled = meta.story({
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        story:
          "Disabled containers use on-surface at 10%, and labels use on-surface at 38%. Outlines keep their enabled colour, as in Material Web, because Compose's 10% is too faint to see.",
      },
    },
  },
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
      {colors.map((color) => (
        <Button key={color} color={color} disabled>
          {color}
        </Button>
      ))}
    </div>
  ),
});

export const Loading = meta.story({
  args: { children: "Save changes", loading: true },
  parameters: {
    docs: {
      description: {
        story:
          "A centred, trackless circular indicator inherits the label colour. It defaults to flat; use loadingShape to choose the wavy variant. The label and optional icon keep their layout space and accessible name. Loading sets aria-busy and aria-disabled, suppresses activation and ripples, and preserves focus and active colours. Toggle loading in Controls to compare states.",
      },
    },
  },
});

export const WavyLoading = Loading.extend({
  args: { loadingShape: "wavy", size: "large" },
});

export const Links = meta.story({
  render: ({ color, disabled, loading, loadingShape, size }) => (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 24 }}>
      <ExternalLinkButton
        href="https://m3.material.io/"
        target="_blank"
        rel="noreferrer"
        color={color}
        disabled={disabled}
        loading={loading}
        loadingShape={loadingShape}
        size={size}
        icon={<MdSymbol>open_in_new</MdSymbol>}
        tooltip="Material Design documentation (opens in a new tab)"
      >
        Material Design
      </ExternalLinkButton>
      <InternalLinkButton
        to="/{-$tab}"
        color={color}
        disabled={disabled}
        loading={loading}
        loadingShape={loadingShape}
        size={size}
      >
        Home
      </InternalLinkButton>
    </div>
  ),
  parameters: {
    controls: { include: ["color", "disabled", "loading", "loadingShape", "size"] },
    docs: {
      description: {
        story:
          "ExternalLinkButton renders a native anchor with href. InternalLinkButton is createLink(ExternalLinkButton), retaining typed router props such as to, search, hash and preload. Links keep native Enter, modified-click and new-tab behaviour. Current-page links use aria-current rather than aria-pressed; TanStack Router supplies it automatically.",
      },
    },
  },
});

export const Selection = meta.story({
  args: { children: "Pin item", color: "tonal" },
  parameters: {
    controls: { include: ["children", "color", "disabled", "size"] },
    docs: {
      description: {
        story:
          "Follows [MD3 toggle buttons](https://m3.material.io/components/buttons/specs): selection changes the colour roles and resting corners (12px for XS/S, 16px for M, 28px for L/XL). Selected text uses the matching emphasised typography and letter-spacing tokens: label-large for XS/S, title-medium for M, headline-small for L, and headline-large for XL. WillEmphasize reserves both label widths and owns smooth, reduced-motion-aware typography transitions. Pressed corners are separate (8px, 12px, 16px). Shape uses the fast spatial spring, with a finite half-height starting radius; colours use the fast effects spring. Reduced motion skips shape and typography animations. Omit selected for an ordinary action button. MD3 has no text-style toggle.",
      },
    },
  },
  render: (args) => <SelectionDemo {...args} />,
});

export const ToggleColours = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div>
      {toggleColors.map((color) => (
        <p key={color}>
          <SelectionDemo color={color}>{color}</SelectionDemo>
        </p>
      ))}
      <p>
        <SelectionDemo disabled>Unavailable</SelectionDemo>
      </p>
    </div>
  ),
});

export const ToggleSizes = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div>
      {sizes.map((size) => (
        <p key={size} style={{ marginBlock: 24 }}>
          <SelectionDemo size={size}>{size}</SelectionDemo>
        </p>
      ))}
    </div>
  ),
});

export const IconInteractionTest = WithIcon.extend({
  tags: ["!dev"],
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Edit" });
    await expect(button).toHaveAccessibleName("Edit");
  },
});

export const InteractionTest = Selection.extend({
  tags: ["!dev"],
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Pin item" });
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toHaveAccessibleName("Pin item");
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "false");
  },
});
