import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

const placements = ["top", "bottom", "left", "right", "start", "end"] as const;

const meta = preview.meta({
  title: "Components/Tooltip",
  component: Button,
  args: {
    children: "Save",
    tooltip: "Save your changes",
  },
  argTypes: {
    tooltip: { control: "text" },
    tooltipAsLabel: { control: false },
    tooltipOpts: { control: "object" },
    popoverRef: { control: false },
  },
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "Opt-in Material 3 plain and rich tooltips, ported from EskiMojo14/eskimojo. Both button components accept tooltip, tooltipOpts, and popoverRef without an extra trigger wrapper. The first hover waits 500ms; switching while a hint is open is immediate. Keyboard focus is immediate; leaving the trigger and hint waits 1.5 seconds before dismissal. Escape and outside presses dismiss. Only one hint is visible at a time, with no overlapping exit animation when switching. Plain hints appear 4px above their trigger; rich hints appear below, with viewport-aware flipping where CSS anchors are supported. Keep essential information outside tooltips, and avoid repeating visible text-button labels.",
      },
    },
  },
});

export const Plain = meta.story({});

export const Rich = Plain.extend({
  args: {
    children: "Storage",
    tooltip: {
      subhead: "Local storage",
      supporting: "Preferences are remembered only in this browser.",
      actions: <Button color="text">Learn more</Button>,
    },
  },
  argTypes: { tooltip: { control: false } },
});

export const Icon = Plain.extend({
  parameters: { controls: { disable: true } },
  render: () => (
    <IconButton
      aria-label="Favourite"
      icon={<MdSymbol>favorite</MdSymbol>}
      tooltip="Add to favourites"
    />
  ),
});

export const Placements = Plain.extend({
  argTypes: {
    children: { table: { disable: true } },
    tooltipOpts: { table: { disable: true } },
  },
  render: (args) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 32, padding: 48 }}>
      {placements.map((placement) => (
        <Button {...args} key={placement} tooltipOpts={{ placement }}>
          {placement}
        </Button>
      ))}
    </div>
  ),
});

export const Disabled = Plain.extend({
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 32 }}>
      <Button disabled tooltip="Native disabled controls cannot invoke hints">
        Disabled
      </Button>
      <Button aria-disabled="true" tooltip="Select an event first">
        Unavailable
      </Button>
    </div>
  ),
});
