import preview from "#storybook/preview";

import { MdSymbol } from ".";
import { ShippingOffSymbol } from "./shipping-off";

const meta = preview.meta({
  title: "Components/MdSymbol/Shipping Off",
  component: ShippingOffSymbol,
  parameters: { layout: "centered", a11y: { test: "error" } },
  args: { size: 24, fill: false, "aria-label": "Not shipped" },
  argTypes: {
    fill: { control: "boolean" },
    size: { control: { type: "range", min: 18, max: 72, step: 1 } },
    weight: { control: { type: "range", min: 100, max: 700, step: 1 } },
    grade: { control: { type: "number", min: -25, max: 200, step: 1 } },
    opticalSize: { control: { type: "number", min: 20, max: 48, step: 1 } },
  },
  render: (args) => (
    <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <MdSymbol
          size={args.size}
          fill={args.fill}
          weight={args.weight}
          grade={args.grade}
          opticalSize={args.opticalSize}
          aria-label="Shipped"
        >
          local_shipping
        </MdSymbol>
        <ShippingOffSymbol {...args} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <MdSymbol
          size={args.size}
          fill={args.fill}
          weight={args.weight}
          grade={args.grade}
          opticalSize={args.opticalSize}
          aria-label="Volume on"
        >
          volume_up
        </MdSymbol>
        <MdSymbol
          size={args.size}
          fill={args.fill}
          weight={args.weight}
          grade={args.grade}
          opticalSize={args.opticalSize}
          aria-label="Volume off"
        >
          volume_off
        </MdSymbol>
      </div>
    </div>
  ),
});

export const Outlined = meta.story({});

export const Filled = meta.story({ args: { fill: true } });
