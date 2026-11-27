import { fn } from "storybook/test";

import { Button } from "#/shared/components/button";
import { IconButton } from "#/shared/components/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ExternalLinkMenuItem, InternalLinkMenuItem, Menu, MenuDivider, MenuItem } from "./index";
import type { MenuTriggerProps } from "./index";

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
    align: "start",
  },
  argTypes: {
    align: { control: "select", options: ["start", "end"] },
    trigger: { table: { disable: true } },
    children: { table: { disable: true } },
  },
  parameters: {
    controls: { include: ["align"] },
    docs: {
      description: {
        component:
          "Native auto popover menus anchored to a Button or IconButton. Spread the trigger props onto a native button component. Arrow keys, Home/End and typeahead navigate enabled actions; Escape and Tab dismiss the menu.",
      },
    },
  },
});

export const Default = meta.story({
  args: {
    children: actions,
    trigger: (props: MenuTriggerProps) => (
      <Button {...props} icon={<MdSymbol>arrow_drop_down</MdSymbol>}>
        Actions
      </Button>
    ),
  },
});

export const IconButtonTrigger = meta.story({
  args: {
    align: "end",
    children: actions,
    trigger: (props: MenuTriggerProps) => (
      <IconButton
        {...props}
        aria-label="More options"
        color="standard"
        icon={<MdSymbol>more_vert</MdSymbol>}
      />
    ),
  },
});

export const ViewportEdges = Default.extend({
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

export const WithLinks = Default.extend({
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
