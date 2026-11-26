import { useState } from "react";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { AssistChip, ExternalLinkFilterChip, FilterChip, InternalLinkFilterChip } from "./index";
import type { FilterChipProps } from "./index";

import "./stories.css";

type FilterDemoProps = Pick<FilterChipProps, "disabled">;

function FilterDemo({ disabled }: FilterDemoProps) {
  const [selected, setSelected] = useState(["Unread"]);

  return (
    <fieldset className="chip-story-set" aria-label="Message filters">
      {["Unread", "Starred", "Attachments"].map((label) => (
        <FilterChip
          key={label}
          selected={selected.includes(label)}
          disabled={disabled}
          icon={label === "Starred" ? <MdSymbol>star</MdSymbol> : undefined}
          onClick={() => {
            setSelected(
              selected.includes(label)
                ? selected.filter((item) => item !== label)
                : [...selected, label],
            );
          }}
        >
          {label}
        </FilterChip>
      ))}
    </fieldset>
  );
}

const meta = preview.meta({
  title: "Components/Chip/Filter",
  component: FilterChip,
  args: { children: "Unread", selected: false },
  argTypes: {
    disabled: { control: "boolean" },
    elevated: { control: "boolean" },
    selected: { control: "boolean" },
    icon: { control: false },
    trailingIcon: { control: false },
    onRemove: { control: false },
    removeLabel: { control: "text" },
  },
  parameters: {
    layout: "centered",
    controls: { include: ["children", "disabled", "elevated", "selected", "icon"] },
    docs: {
      description: {
        component:
          "MD3 filter chips narrow a collection or open filtering options. Selection is controlled; its checkmark replaces the leading icon. Use a decorative trailingIcon for a menu indicator, or onRemove with removeLabel for a separate remove action, not both. Link versions derive selection from aria-current rather than exposing selected.",
      },
    },
  },
});

export const Playground = meta.story({});

export const Filters = meta.story({
  parameters: { controls: { include: ["disabled"] } },
  render: ({ disabled }) => <FilterDemo disabled={disabled} />,
});

export const Elevated = meta.story({
  parameters: { controls: { include: ["disabled"] } },
  render: ({ disabled }) => (
    <div className="chip-story-set">
      <FilterChip elevated disabled={disabled} selected={false}>
        Nearby
      </FilterChip>
      <FilterChip elevated disabled={disabled} selected>
        Open now
      </FilterChip>
    </div>
  ),
});

export const Menu = meta.story({
  args: { children: "Price" },
  parameters: { controls: { include: ["children", "disabled"] } },
  render: ({ children, disabled }) => (
    <FilterChip
      disabled={disabled}
      trailingIcon={<MdSymbol>arrow_drop_down</MdSymbol>}
      popoverTarget="chip-price-options"
      aria-haspopup="dialog"
    >
      {children}
    </FilterChip>
  ),
  decorators: [
    (Story) => (
      <>
        <Story />
        <dialog
          id="chip-price-options"
          className="chip-story-menu"
          popover="auto"
          aria-label="Price options"
        >
          <p>Choose a maximum price</p>
          <AssistChip popoverTarget="chip-price-options" popoverTargetAction="hide">
            Any price
          </AssistChip>
        </dialog>
      </>
    ),
  ],
});

export const Links = meta.story({
  parameters: { controls: { include: ["disabled"] } },
  render: ({ disabled }) => (
    <div className="chip-story-set">
      <ExternalLinkFilterChip href="#nearby" aria-current="page" disabled={disabled}>
        Nearby
      </ExternalLinkFilterChip>
      <InternalLinkFilterChip to="/{-$tab}" disabled={disabled}>
        Home
      </InternalLinkFilterChip>
    </div>
  ),
});
