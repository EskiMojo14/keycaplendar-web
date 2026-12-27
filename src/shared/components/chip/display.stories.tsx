import { MdSymbol } from "#/shared/components/symbol";
import { keysetStatusColors } from "#/shared/constants/keyset-status";
import preview from "#storybook/preview";

import { DisplayChip } from ".";

const meta = preview.meta({
  title: "Components/Chip/Display",
  component: DisplayChip,
  args: { children: "Shipped", color: "green" },
  argTypes: {
    children: { control: "text" },
    icon: { control: false },
    action: { control: false },
    color: {
      control: "select",
      options: ["purple", "amber", "green", "grey", "red", "blue-grey"],
    },
  },
  parameters: {
    a11y: { test: "error" },
    docs: {
      description: {
        component:
          "A non-interactive label using shared chip geometry and named extended colours harmonised with the surrounding palette. It has no button role, tab stop, ripple or automatic live announcement. Use the seed colour toolbar to compare palettes.",
      },
    },
  },
});

export const Shipped = meta.story({});

export const Statuses = meta.story({
  argTypes: { children: { control: false }, color: { control: false } },
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <DisplayChip color={keysetStatusColors.ic}>Interest check</DisplayChip>
      <DisplayChip color={keysetStatusColors.future}>Upcoming</DisplayChip>
      <DisplayChip color={keysetStatusColors.ongoing}>Live</DisplayChip>
      <DisplayChip color={keysetStatusColors.closed}>Closed</DisplayChip>
      <DisplayChip color={keysetStatusColors.canceled}>Cancelled</DisplayChip>
      <DisplayChip color="green" icon={<MdSymbol>local_shipping</MdSymbol>}>
        Shipped
      </DisplayChip>
    </div>
  ),
});

export const LongLabel = meta.story({
  args: { children: "Awaiting international vendor fulfilment", color: "blue-grey" },
  render: (args) => (
    <div style={{ inlineSize: 180 }}>
      <DisplayChip {...args} />
    </div>
  ),
});
