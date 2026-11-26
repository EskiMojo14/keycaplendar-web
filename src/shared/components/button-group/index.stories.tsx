import { useState } from "react";

import { Button, InternalLinkButton } from "#/shared/components/button";
import { IconButton } from "#/shared/components/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ButtonGroup } from "./index";
import type { ButtonGroupProps } from "./index";

const sizes = ["extra-small", "small", "medium", "large", "extra-large"] as const;
const views = ["Day", "Week", "Month"];
const formats = [
  { value: "Bold", icon: "format_bold" },
  { value: "Italic", icon: "format_italic" },
  { value: "Underline", icon: "format_underlined" },
];

function SingleSelection(props: ButtonGroupProps) {
  const [selected, setSelected] = useState("Week");
  return (
    <ButtonGroup {...props} aria-label="Calendar view">
      {views.map((view) => (
        <Button
          key={view}
          color="tonal"
          selected={selected === view}
          onClick={() => setSelected(view)}
        >
          {view}
        </Button>
      ))}
    </ButtonGroup>
  );
}

function MultipleSelection(props: ButtonGroupProps) {
  const [selected, setSelected] = useState<Array<string>>([]);
  return (
    <ButtonGroup {...props} aria-label="Text formatting" style={{ maxInlineSize: 160 }}>
      {formats.map(({ value, icon }) => (
        <IconButton
          key={value}
          aria-label={value}
          tooltip={value}
          color="tonal"
          icon={<MdSymbol>{icon}</MdSymbol>}
          selected={selected.includes(value)}
          onClick={() => {
            setSelected((current) =>
              current.includes(value)
                ? current.filter((item) => item !== value)
                : [...current, value],
            );
          }}
        />
      ))}
    </ButtonGroup>
  );
}

const meta = preview.meta({
  title: "Components/ButtonGroup",
  component: ButtonGroup,
  args: { variant: "standard", shape: "round", size: "small" },
  argTypes: {
    variant: { control: "select", options: ["standard", "connected"] },
    shape: { control: "select", options: ["round", "square"] },
    size: { control: "select", options: sizes },
  },
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "MD3 standard and connected groups compose Button, IconButton, and their link variants without wrapping the controls. The group supplies a common size and shape, not colors or selection state. Standard groups hug their content and redistribute width on press using the fast spatial spring. Connected groups span their container, use 2px gaps, and morph only the pressed or selected control. Tab retains native navigation; Left/Right arrows, Home and End also move focus without selecting. Arrow direction follows RTL.",
      },
    },
  },
});

export const Standard = meta.story({
  render: (args) => (
    <ButtonGroup {...args} aria-label="Document actions">
      <Button color="tonal">Cancel</Button>
      <Button>Save changes</Button>
      <IconButton
        aria-label="More options"
        tooltip="More document options"
        color="tonal"
        icon={<MdSymbol>more_horiz</MdSymbol>}
      />
    </ButtonGroup>
  ),
});

export const SingleSelect = meta.story({
  render: (args) => (
    <div style={{ inlineSize: "min(480px, calc(100vw - 48px))" }}>
      <SingleSelection {...args} />
    </div>
  ),
});

export const Connected = SingleSelect.extend({ args: { variant: "connected" } });

export const Square = Connected.extend({ args: { shape: "square" } });

export const MultiSelect = meta.story({
  args: { variant: "connected" },
  render: (args) => <MultipleSelection {...args} />,
});

export const Sizes = meta.story({
  argTypes: { size: { table: { disable: true } } },
  render: ({ variant, shape }) => (
    <div style={{ maxInlineSize: "calc(100vw - 48px)", overflowX: "auto", padding: 24 }}>
      {sizes.map((size) => (
        <div key={size} style={{ marginBlock: 32, minInlineSize: "max-content" }}>
          <p>{size}</p>
          <SingleSelection size={size} variant={variant} shape={shape} />
        </div>
      ))}
    </div>
  ),
});

export const DisabledAndLinks = meta.story({
  render: (args) => (
    <ButtonGroup {...args} aria-label="Calendar actions">
      <InternalLinkButton to="/">Calendar</InternalLinkButton>
      <Button disabled color="tonal">
        Delete
      </Button>
      <IconButton
        aria-disabled
        aria-label="Share"
        tooltip="Sharing is unavailable offline"
        icon={<MdSymbol>share</MdSymbol>}
        color="tonal"
      />
    </ButtonGroup>
  ),
});
