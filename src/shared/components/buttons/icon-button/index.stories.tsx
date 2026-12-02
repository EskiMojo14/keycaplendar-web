import { materialShape } from "@kyralabs/m3e-shapes";
import { useId, useState } from "react";
import { expect, fn, userEvent } from "storybook/test";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ExternalLinkIconButton, IconButton, InternalLinkIconButton } from "./index";
import type { IconButtonProps } from "./index";

const colors = ["filled", "tonal", "outlined", "standard"] as const;
const sizes = ["extra-small", "small", "medium", "large", "extra-large"] as const;
const shapes = ["round", "square"] as const;
const widths = ["narrow", "default", "wide"] as const;
const flower = materialShape("Flower");
const sunny = materialShape("Sunny");
const verySunny = materialShape("VerySunny");

function SelectionDemo(args: IconButtonProps) {
  const [selected, setSelected] = useState(false);

  return <IconButton {...args} selected={selected} onClick={() => setSelected(!selected)} />;
}

const meta = preview.meta({
  id: "components-iconbutton",
  title: "Components/Buttons/Icon buttons",
  component: IconButton,
  args: {
    color: "filled",
    shape: "round",
    size: "small",
    width: "default",
  },
  argTypes: {
    color: { control: "select", options: colors },
    loading: { control: "boolean" },
    loadingShape: {
      control: "inline-radio",
      options: ["flat", "wavy"],
      if: { arg: "loading", truthy: true },
    },
    icon: { control: false },
    selected: { control: "boolean" },
    shape: { control: "select", options: shapes },
    size: { control: "select", options: sizes },
    width: { control: "select", options: widths },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Based on the [MD3 icon button specs](https://m3.material.io/components/icon-buttons/specs). Use icon={<MdSymbol>favorite</MdSymbol>} with aria-label="Favourite", or provide aria-labelledby. Defaults to filled, small, round, and default width. An independent native button with ripple feedback bounded by the current container shape, disabled handling, and spring transitions. Pointer ripples begin at the press location; keyboard ripples begin at the centre. The icon is decorative; its ligature does not contribute to the accessible name. Tooltips are opt-in: pass tooltip for a styled hint or title for native hover text. A supplied tooltip suppresses the native title. The project-wide squircle treatment remains in effect.',
      },
    },
    layout: "centered",
  },
});

export const Default = meta.story({
  args: { "aria-label": "Favourite", icon: <MdSymbol>favorite</MdSymbol> },
});

export const WithTooltip = Default.extend({
  args: { tooltip: "Add to favourites" },
});

export const Loading = Default.extend({
  args: { loading: true },
  parameters: {
    docs: {
      description: {
        story:
          "Replaces the decorative icon visually with a centred, trackless circular indicator in the same colour and icon-token size, clamped to fit compact-density containers. It defaults to flat; use loadingShape to choose the wavy variant. The accessible name, button dimensions, focus, and selection remain unchanged. Loading blocks activation and ripples without applying disabled colours.",
      },
    },
  },
});

export const WavyLoading = Loading.extend({
  args: { loadingShape: "wavy", size: "large" },
});

export const Links = Default.extend({
  parameters: {
    controls: {
      include: ["color", "disabled", "loading", "loadingShape", "shape", "size", "width"],
    },
  },
  render: ({ color, disabled, loading, loadingShape, shape, size, width }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
      <ExternalLinkIconButton
        href="https://m3.material.io/"
        target="_blank"
        rel="noreferrer"
        aria-label="Material Design (opens in a new tab)"
        icon={<MdSymbol>open_in_new</MdSymbol>}
        tooltip="Material Design documentation"
        color={color}
        disabled={disabled}
        loading={loading}
        loadingShape={loadingShape}
        shape={shape}
        size={size}
        width={width}
      />
      <InternalLinkIconButton
        to="/{-$tab}"
        aria-label="Home"
        icon={<MdSymbol>home</MdSymbol>}
        tooltip="Return to the calendar"
        color={color}
        disabled={disabled}
        loading={loading}
        loadingShape={loadingShape}
        shape={shape}
        size={size}
        width={width}
      />
    </div>
  ),
});

export const LabelledBy = Default.extend({
  parameters: { controls: { disable: true } },
  render: function LabelledByDemo() {
    const labelId = useId();

    return (
      <div>
        <span id={labelId} hidden>
          Edit event
        </span>
        <IconButton aria-labelledby={labelId} icon={<MdSymbol>edit</MdSymbol>} title="Edit event" />
      </div>
    );
  },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Edit event" });
    await expect(button).not.toHaveAttribute("aria-pressed");
  },
});

export const Colours = Default.extend({
  argTypes: {
    color: { table: { disable: true } },
    "aria-label": { table: { disable: true } },
  },
  render: (args) => (
    <div>
      {colors.map((color) => (
        <p key={color}>
          <IconButton {...args} color={color} aria-label={`${color} action`} />
        </p>
      ))}
    </div>
  ),
});

export const Sizes = Default.extend({
  argTypes: {
    size: { table: { disable: true } },
    "aria-label": { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        story:
          "At default density, XS/S/M/L/XL container heights are 32/40/56/96/136px; icons are 20/24/24/32/40px. Density adjusts only container height in 4px steps, leaving icons and widths unchanged. Outline widths are 1/1/1/2/3px. Every button has at least a 48x48px hit target without enlarging its visible container. Leave enough space between small buttons for these expanded targets; they do not reserve layout space and must not be clipped.",
      },
    },
  },
  render: (args) => (
    <div>
      {sizes.map((size) => (
        <p key={size} style={{ marginBlock: 24 }}>
          <IconButton {...args} size={size} aria-label={`${size} action`} />
        </p>
      ))}
    </div>
  ),
});

export const Widths = Default.extend({
  argTypes: {
    width: { table: { disable: true } },
    "aria-label": { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        story:
          "Narrow/default/wide container widths (px): XS 28/32/40, S 32/40/52, M 48/56/72, L 64/96/128, XL 104/136/184.",
      },
    },
  },
  render: (args) => (
    <div>
      {widths.map((width) => (
        <p key={width}>
          <IconButton {...args} width={width} aria-label={`${width} action`} />
        </p>
      ))}
    </div>
  ),
});

export const Shapes = Default.extend({
  argTypes: {
    shape: { table: { disable: true } },
    "aria-label": { table: { disable: true } },
  },
  render: (args) => (
    <div>
      {shapes.map((shape) => (
        <p key={shape}>
          <IconButton {...args} shape={shape} aria-label={`${shape} action`} />
        </p>
      ))}
    </div>
  ),
});

export const Selection = Default.extend({
  argTypes: {
    selected: { table: { disable: true } },
    onClick: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        story:
          "Pass selected as a controlled value; it maps to aria-pressed. Keep the accessible name stable. Selection changes colour, fills an inherited MdSymbol, and swaps the resting round/square shape. Square corners are 12/12/16/28/28px for XS through XL; pressed corners are independently 8/8/12/16/16px. Shape and colour use the shared fast spring tokens, including reduced-motion preferences. Omit selected for an ordinary action.",
      },
    },
  },
  render: (args) => <SelectionDemo {...args} />,
});

export const CustomShapes = Default.extend({
  args: { shape: flower, selectedShape: sunny, pressedShape: verySunny },
  argTypes: {
    shape: { control: false },
    selectedShape: { control: false },
    pressedShape: { control: false },
    selected: { table: { disable: true } },
    onClick: { table: { disable: true } },
  },
  render: (args) => <SelectionDemo {...args} />,
});

export const ToggleColours = Selection.extend({
  argTypes: {
    color: { table: { disable: true } },
    "aria-label": { table: { disable: true } },
  },
  render: (args) => (
    <div>
      {colors.map((color) => (
        <p key={color}>
          <SelectionDemo {...args} color={color} aria-label={`${color} favourite`} />
        </p>
      ))}
    </div>
  ),
});

export const Disabled = Default.extend({
  args: { onClick: fn() },
  argTypes: {
    disabled: { table: { disable: true } },
    "aria-disabled": { table: { disable: true } },
    "aria-label": { table: { disable: true } },
  },
  render: (args) => (
    <div>
      <p>
        <IconButton {...args} disabled aria-label="Disabled action" />
      </p>
      <p>
        <IconButton {...args} aria-disabled="true" aria-label="Unavailable action" />
      </p>
    </div>
  ),
});

export const InteractionTest = Selection.extend({
  tags: ["!dev"],
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favourite" });
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard(" ");
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toHaveAccessibleName("Favourite");
  },
});

export const DisabledInteractionTest = Disabled.extend({
  tags: ["!dev"],
  play: async ({ args, canvas }) => {
    const disabled = canvas.getByRole("button", { name: "Disabled action" });
    const unavailable = canvas.getByRole("button", { name: "Unavailable action" });
    await expect(disabled).toBeDisabled();
    await expect(unavailable).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(disabled);
    await userEvent.click(unavailable);
    await expect(unavailable).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await expect(args.onClick).not.toHaveBeenCalled();
  },
});
