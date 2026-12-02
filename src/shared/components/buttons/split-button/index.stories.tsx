import { fn } from "storybook/test";

import { MenuItem } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { SplitButton } from "./index";

const meta = preview.meta({
  id: "components-split-button",
  title: "Components/Buttons/Split button",
  component: SplitButton,
  args: {
    color: "filled",
    size: "small",
    icon: <MdSymbol>send</MdSymbol>,
    onClick: fn(),
  },
  argTypes: {
    children: { control: "text" },
    color: { control: "select", options: ["filled", "tonal", "elevated", "outlined"] },
    size: {
      control: "select",
      options: ["extra-small", "small", "medium", "large", "extra-large"],
    },
    icon: { control: false },
    menu: { table: { disable: true } },
    menuLabel: { control: "text" },
    menuAlign: { control: "select", options: ["start", "end"] },
    disabled: { control: "boolean" },
  },
  parameters: {
    controls: {
      include: ["children", "color", "size", "icon", "menuLabel", "menuAlign", "disabled"],
    },
    docs: {
      description: {
        component:
          "MD3 split buttons combine an independent primary action and a native popover menu. They use five token-derived sizes, four colour styles, 2px spacing and minimum 48px hit targets. The dropdown rotates inward and rounds its inner corners while open; Tab reaches each action independently.",
      },
    },
  },
});

export const Default = meta.story({
  args: {
    children: "Send",
    menuLabel: "More send options",
    menu: (
      <>
        <MenuItem icon={<MdSymbol>schedule</MdSymbol>} onClick={fn()}>
          Schedule send
        </MenuItem>
        <MenuItem icon={<MdSymbol>draft</MdSymbol>} onClick={fn()}>
          Save draft
        </MenuItem>
      </>
    ),
  },
});
export const Tonal = Default.extend({ args: { color: "tonal" } });
export const Elevated = Default.extend({ args: { color: "elevated" } });
export const Outlined = Default.extend({ args: { color: "outlined" } });
export const Disabled = Default.extend({ args: { disabled: true } });
export const WithoutLeadingIcon = Default.extend({ args: { icon: undefined } });

export const Sizes = Default.extend({
  parameters: { controls: { disable: true } },
  render: (args) => (
    <div style={{ display: "grid", justifyItems: "start", gap: 24, padding: 8 }}>
      {(["extra-small", "small", "medium", "large", "extra-large"] as const).map((size) => (
        <SplitButton {...args} key={size} size={size} />
      ))}
    </div>
  ),
});

export const LongLabel = Default.extend({
  args: { children: "Send this message to everyone in the group" },
  render: (args) => (
    <div style={{ inlineSize: "min(240px, 100%)" }}>
      <SplitButton {...args} />
    </div>
  ),
});
