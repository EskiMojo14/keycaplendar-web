import { useState } from "react";
import { expect, userEvent, waitFor } from "storybook/test";

import { Menu as PopupMenu, MenuItem } from "#/shared/components/menu";
import type { MenuTriggerProps } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ExternalLinkFilterChip, FilterChip, InternalLinkFilterChip } from ".";
import type { FilterChipProps } from ".";

import "./stories.css";

type FilterDemoProps = Pick<FilterChipProps, "disabled">;

function ExpressiveFilterDemo() {
  const [selected, setSelected] = useState(false);

  return (
    <div className="chip-story-set">
      <FilterChip selected={selected} onClick={() => setSelected((value) => !value)}>
        Nearby
      </FilterChip>
      <FilterChip selected>Restaurants</FilterChip>
    </div>
  );
}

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

type FilterMenuDemoProps = Pick<FilterChipProps, "children" | "disabled">;

function FilterMenuDemo({ children, disabled }: FilterMenuDemoProps) {
  const [maximumPrice, setMaximumPrice] = useState("Any price");
  const renderTrigger = (props: MenuTriggerProps) => (
    <FilterChip {...props} disabled={disabled}>
      {children}
      {maximumPrice !== "Any price" && `: ${maximumPrice}`}
    </FilterChip>
  );

  return (
    <div className="chip-story-demo">
      <PopupMenu aria-label="Maximum price" trigger={renderTrigger}>
        {["Any price", "Under $50", "Under $100", "Under $200"].map((price) => (
          <MenuItem key={price} onClick={() => setMaximumPrice(price)}>
            {price}
          </MenuItem>
        ))}
      </PopupMenu>
      <output>Maximum price: {maximumPrice}</output>
    </div>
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
          "MD3 Expressive filter chips use 12px corners when unselected and fully rounded corners when selected. They narrow a collection or open filtering options. Selection is controlled; its checkmark replaces the leading icon. aria-expanded adds a decorative dropdown indicator unless a trailingIcon is supplied. Use onRemove with removeLabel for a separate remove action. Link versions derive selection from aria-current rather than exposing selected.",
      },
    },
  },
});

export const Playground = meta.story({});

export const Filters = meta.story({
  parameters: { controls: { include: ["disabled"] } },
  render: ({ disabled }) => <FilterDemo disabled={disabled} />,
  play: async ({ canvas, userEvent: storyUserEvent }) => {
    const starred = canvas.getByRole("button", { name: "Starred" });
    await storyUserEvent.click(starred);
    await expect(starred).toHaveAttribute("aria-pressed", "true");
  },
});

export const Expressive = meta.story({
  parameters: { controls: { disable: true } },
  render: () => <ExpressiveFilterDemo />,
  play: async ({ canvas, userEvent: storyUserEvent }) => {
    const nearby = canvas.getByRole("button", { name: "Nearby" });
    await storyUserEvent.click(nearby);
    await expect(nearby).toHaveAttribute("aria-pressed", "true");
  },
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

export const DropdownIndicators = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div className="chip-story-set">
      <FilterChip aria-expanded={false}>Closed</FilterChip>
      <FilterChip aria-expanded>Open</FilterChip>
      <FilterChip>No menu</FilterChip>
      <FilterChip aria-expanded={false} trailingIcon={<MdSymbol>tune</MdSymbol>}>
        Custom indicator
      </FilterChip>
      <ExternalLinkFilterChip href="#filters" aria-expanded="false">
        Link
      </ExternalLinkFilterChip>
    </div>
  ),
});

export const Menu = meta.story({
  args: { children: "Price" },
  parameters: { controls: { include: ["children", "disabled"] } },
  render: ({ children, disabled }) => (
    <FilterMenuDemo disabled={disabled}>{children}</FilterMenuDemo>
  ),
});

export const MenuInteractionTest = Menu.extend({
  tags: ["!dev"],
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Price" });
    await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    await expect(trigger).not.toHaveAttribute("aria-pressed");
    await userEvent.click(trigger);
    await canvas.findByRole("menu", { name: "Maximum price" });
    await userEvent.click(canvas.getByRole("menuitem", { name: "Under $100" }));
    await waitFor(async () => {
      await expect(trigger).toHaveAccessibleName("Price: Under $100");
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await expect(trigger).toHaveFocus();
    });
    await expect(canvas.getByRole("status")).toHaveTextContent("Maximum price: Under $100");
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(async () => {
      await expect(canvas.getByRole("menuitem", { name: "Any price" })).toHaveFocus();
    });
    await userEvent.keyboard("{Escape}");
    await waitFor(async () => {
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await expect(trigger).toHaveFocus();
    });
  },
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
