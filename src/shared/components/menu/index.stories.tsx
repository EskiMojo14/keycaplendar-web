import { useState } from "react";
import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import {
  ExternalLinkMenuItem,
  InternalLinkMenuItem,
  Menu,
  MenuDivider,
  MenuGroup,
  MenuItem,
} from ".";
import type { MenuTriggerProps } from ".";

const actions = (
  <>
    <MenuItem icon={<MdSymbol>content_copy</MdSymbol>} trailingText="Ctrl+C" onClick={fn()}>
      Copy
    </MenuItem>
    <MenuItem icon={<MdSymbol>edit</MdSymbol>} onClick={fn()}>
      Rename
    </MenuItem>
    <MenuItem icon={<MdSymbol>content_paste</MdSymbol>} disabled>
      Paste
    </MenuItem>
    <MenuDivider />
    <MenuItem icon={<MdSymbol>delete</MdSymbol>} onClick={fn()}>
      Delete
    </MenuItem>
  </>
);

const meta = preview.meta({
  title: "Components/Menu",
  component: Menu,
  args: {
    color: "standard" as const,
  },
  argTypes: {
    align: { control: "select", options: ["start", "end"] },
    color: { control: "select", options: ["standard", "vibrant"] },
    trigger: { table: { disable: true } },
    children: { table: { disable: true } },
  },
  parameters: {
    controls: { include: ["align", "color"] },
    docs: {
      description: {
        component:
          "MD3 Expressive vertical menus with standard or vibrant colours, 48px rows and inset item shapes. MenuGroup creates gap-separated surfaces; MenuDivider separates actions within a surface. Native popover, arrow keys, Home/End and typeahead preserve the command-menu interaction.",
      },
    },
  },
});

const base = meta.story({
  args: {
    children: actions,
    trigger: (props: MenuTriggerProps) => (
      <Button {...props} icon={<MdSymbol>arrow_drop_down</MdSymbol>}>
        Actions
      </Button>
    ),
  },
});

export const Default = base.extend({});

export const StartAligned = base.extend({ args: { align: "start" } });

export const IconButtonTrigger = meta.story({
  args: {
    align: "end",
    children: actions,
    trigger: (props: MenuTriggerProps) => (
      <IconButton
        {...props}
        tooltip="More options"
        color="standard"
        icon={<MdSymbol>more_vert</MdSymbol>}
      />
    ),
  },
});

export const Vibrant = Default.extend({ args: { color: "vibrant" } });

export const TrailingIcons = IconButtonTrigger.extend({
  args: {
    children: (
      <>
        <MenuItem trailingIcon={<MdSymbol>refresh</MdSymbol>} onClick={fn()}>
          Refresh
        </MenuItem>
        <MenuItem trailingIcon={<MdSymbol>settings</MdSymbol>} onClick={fn()}>
          Settings
        </MenuItem>
        <MenuItem trailingIcon={<MdSymbol>help</MdSymbol>} onClick={fn()}>
          Help
        </MenuItem>
        <MenuItem trailingIcon={<MdSymbol>more_vert</MdSymbol>} onClick={fn()}>
          More
        </MenuItem>
      </>
    ),
  },
});

export const WithoutIcons = base.extend({
  args: {
    children: (
      <>
        <MenuItem onClick={fn()}>Copy</MenuItem>
        <MenuItem onClick={fn()}>Rename</MenuItem>
        <MenuItem disabled>Paste</MenuItem>
        <MenuItem onClick={fn()}>Delete</MenuItem>
      </>
    ),
  },
});

export const MixedIcons = base.extend({
  args: {
    children: (
      <>
        <MenuItem icon={<MdSymbol>content_copy</MdSymbol>} onClick={fn()}>
          Copy
        </MenuItem>
        <MenuItem onClick={fn()}>Rename</MenuItem>
        <MenuItem icon={<MdSymbol>content_paste</MdSymbol>} disabled>
          Paste
        </MenuItem>
        <MenuItem onClick={fn()}>Delete</MenuItem>
      </>
    ),
  },
});

export const WithGroups = base.extend({
  args: {
    children: (
      <>
        <MenuGroup aria-label="Clipboard">
          <MenuItem icon={<MdSymbol>content_copy</MdSymbol>} trailingText="Ctrl+C" onClick={fn()}>
            Copy
          </MenuItem>
          <MenuItem icon={<MdSymbol>content_paste</MdSymbol>} disabled>
            Paste
          </MenuItem>
        </MenuGroup>
        <MenuGroup label="Manage">
          <MenuItem icon={<MdSymbol>edit</MdSymbol>} onClick={fn()}>
            Rename
          </MenuItem>
          <MenuDivider />
          <MenuItem icon={<MdSymbol>delete</MdSymbol>} onClick={fn()}>
            Delete
          </MenuItem>
        </MenuGroup>
      </>
    ),
  },
});
export const VibrantGroups = WithGroups.extend({ args: { color: "vibrant" } });

export const MixedIconGroups = base.extend({
  args: {
    children: (
      <>
        <MenuGroup label="Clipboard">
          <MenuItem icon={<MdSymbol>content_copy</MdSymbol>} onClick={fn()}>
            Copy
          </MenuItem>
          <MenuItem onClick={fn()}>Paste</MenuItem>
        </MenuGroup>
        <MenuGroup label="Manage">
          <MenuItem onClick={fn()}>Rename</MenuItem>
          <MenuDivider />
          <MenuItem trailingText="Del" onClick={fn()}>
            Delete
          </MenuItem>
        </MenuGroup>
      </>
    ),
  },
});

export const ViewportEdges = base.extend({
  parameters: { layout: "fullscreen" },
  render: (args) => (
    <div
      style={{
        minBlockSize: "100dvh",
        display: "flex",
        alignItems: "end",
        justifyContent: "end",
        padding: 16,
      }}
    >
      <Menu {...args} />
    </div>
  ),
});

export const WithLinks = base.extend({
  args: {
    children: (
      <>
        <InternalLinkMenuItem to="/{-$tab}" icon={<MdSymbol>calendar_month</MdSymbol>}>
          Calendar
        </InternalLinkMenuItem>
        <ExternalLinkMenuItem
          href="https://m3.material.io/components/menus/overview"
          target="_blank"
          rel="noreferrer"
          icon={<MdSymbol>open_in_new</MdSymbol>}
        >
          Material Design menus
        </ExternalLinkMenuItem>
        <ExternalLinkMenuItem href="https://example.com" disabled>
          Unavailable destination
        </ExternalLinkMenuItem>
        <MenuDivider />
        <MenuItem onClick={fn()}>Copy link</MenuItem>
      </>
    ),
  },
});

const sizes = ["Small", "Medium", "Large"] as const;

function SingleSelectionMenu(props: Parameters<typeof Menu>[0]) {
  const [size, setSize] = useState<(typeof sizes)[number]>("Medium");
  return (
    <Menu {...props}>
      {sizes.map((option) => (
        <MenuItem key={option} selected={option === size} onClick={() => setSize(option)}>
          {option}
        </MenuItem>
      ))}
    </Menu>
  );
}

export const SingleSelection = base.extend({
  render: (args) => <SingleSelectionMenu {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Actions" }));
    await userEvent.click(await canvas.findByRole("menuitemradio", { name: "Large" }));
    await userEvent.click(canvas.getByRole("button", { name: "Actions" }));
    await expect(await canvas.findByRole("menuitemradio", { name: "Large" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(canvas.getByRole("menuitemradio", { name: "Medium" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  },
});

const columns = [
  { name: "Designer", icon: "person" },
  { name: "Vendor", icon: "store" },
  { name: "Ship date", icon: "local_shipping" },
] as const;

function MultipleSelectionMenu(props: Parameters<typeof Menu>[0]) {
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set(["Designer"]));
  return (
    <Menu {...props}>
      {columns.map(({ name, icon }) => (
        <MenuItem
          key={name}
          selection="multiple"
          selected={shown.has(name)}
          icon={<MdSymbol>{icon}</MdSymbol>}
          onClick={() =>
            setShown((current) => {
              const next = new Set(current);
              if (!next.delete(name)) next.add(name);
              return next;
            })
          }
        >
          {name}
        </MenuItem>
      ))}
    </Menu>
  );
}

export const MultipleSelection = base.extend({
  render: (args) => <MultipleSelectionMenu {...args} />,
});

const mixedChoices = (
  <>
    <MenuItem onClick={fn()}>Reset columns</MenuItem>
    <MenuItem selection="multiple" selected onClick={fn()}>
      Designer
    </MenuItem>
    <MenuItem selection="multiple" selected={false} onClick={fn()}>
      Vendor
    </MenuItem>
  </>
);

export const MixedChoicesAndCommands = base.extend({ args: { children: mixedChoices } });

export const MixedChoicesWithIcons = base.extend({
  args: {
    children: (
      <>
        <MenuItem icon={<MdSymbol>settings</MdSymbol>} onClick={fn()}>
          Settings
        </MenuItem>
        {mixedChoices}
      </>
    ),
  },
});
