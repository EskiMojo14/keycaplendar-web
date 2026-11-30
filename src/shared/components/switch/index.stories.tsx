import { useState } from "react";
import { expect, userEvent } from "storybook/test";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { Switch } from "./index";
import type { SwitchProps } from "./index";

function ControlledSwitch(args: SwitchProps) {
  const [checked, setChecked] = useState(false);

  return <Switch {...args} checked={checked} onCheckedChange={setChecked} />;
}

const meta = preview.meta({
  id: "components-switch",
  title: "Components/Switch",
  component: Switch,
  render: (args) => <ControlledSwitch {...args} />,
  argTypes: {
    checked: { table: { disable: true } },
    disabled: { control: "boolean" },
    selectedIcon: { control: false },
    unselectedIcon: { control: false },
  },
  parameters: {
    controls: { include: ["disabled", "selectedIcon", "unselectedIcon"] },
    docs: {
      description: {
        component:
          "Based on the [MD3 switch specs](https://m3.material.io/components/switch/specs). A native checkbox with the switch role, named with aria-label or aria-labelledby. Optional selectedIcon and unselectedIcon render 16px icons and enlarge the handle from 16px to 24px for that state; pressing grows it to 28px. Changes give selection haptic feedback. The 52x32px track keeps a 48px hit target and does not scale with density.",
      },
    },
    layout: "centered",
  },
});

export const Default = meta.story({
  args: { "aria-label": "Wi-Fi" },
  play: async ({ canvas }) => {
    const control = canvas.getByRole("switch", { name: "Wi-Fi" });
    await userEvent.click(control);
    await expect(control).toBeChecked();
  },
});

export const WithIcons = Default.extend({
  args: {
    selectedIcon: <MdSymbol>check</MdSymbol>,
    unselectedIcon: <MdSymbol>close</MdSymbol>,
  },
});

export const SelectedIconOnly = Default.extend({
  args: { selectedIcon: <MdSymbol>check</MdSymbol> },
});

export const States = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, auto)", gap: 24 }}>
      <Switch aria-label="Unselected" />
      <Switch aria-label="Selected" defaultChecked />
      <Switch aria-label="Disabled unselected" disabled />
      <Switch aria-label="Disabled selected" disabled defaultChecked />
      <Switch
        aria-label="Unselected with icons"
        selectedIcon={<MdSymbol>check</MdSymbol>}
        unselectedIcon={<MdSymbol>close</MdSymbol>}
      />
      <Switch
        aria-label="Selected with icons"
        defaultChecked
        selectedIcon={<MdSymbol>check</MdSymbol>}
        unselectedIcon={<MdSymbol>close</MdSymbol>}
      />
      <Switch
        aria-label="Disabled unselected with icons"
        disabled
        selectedIcon={<MdSymbol>check</MdSymbol>}
        unselectedIcon={<MdSymbol>close</MdSymbol>}
      />
      <Switch
        aria-label="Disabled selected with icons"
        disabled
        defaultChecked
        selectedIcon={<MdSymbol>check</MdSymbol>}
        unselectedIcon={<MdSymbol>close</MdSymbol>}
      />
    </div>
  ),
});
