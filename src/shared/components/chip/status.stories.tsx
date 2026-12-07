import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { StatusChip } from ".";

const meta = preview.meta({
  title: "Components/Chip/Status",
  component: StatusChip,
  args: { children: "Shipped", color: "green" },
  argTypes: {
    children: { control: "text" },
    icon: { control: false },
    color: {
      control: "select",
      options: ["blue", "purple", "teal", "green", "blue-grey", "red"],
    },
  },
  parameters: {
    a11y: { test: "error" },
    docs: {
      description: {
        component:
          "A non-interactive status label using shared chip geometry and named extended colours. It has no button role, tab stop, ripple or automatic live announcement.",
      },
    },
  },
});

export const Shipped = meta.story({});

export const WithIcon = meta.story({
  args: { icon: <MdSymbol>local_shipping</MdSymbol> },
});

export const LongLabel = meta.story({
  args: { children: "Awaiting international vendor fulfilment", color: "blue-grey" },
  render: (args) => (
    <div style={{ inlineSize: 180 }}>
      <StatusChip {...args} />
    </div>
  ),
});
