import preview from "#storybook/preview";

import { MdSymbol } from ".";
import { CherriesSymbol } from "./cherries";

const meta = preview.meta({
  title: "Components/MdSymbol/Cherries",
  component: CherriesSymbol,
  parameters: { layout: "centered", a11y: { test: "error" } },
  args: { size: 24, fill: false },
  argTypes: {
    off: { table: { disable: true } },
    fill: { control: "boolean" },
    size: { control: { type: "range", min: 18, max: 72, step: 1 } },
    weight: { control: { type: "range", min: 100, max: 700, step: 1 } },
    grade: { control: { type: "number", min: -25, max: 200, step: 1 } },
  },
  render: (args) => (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <CherriesSymbol {...args} aria-label="Cherry" />
      <CherriesSymbol {...args} off aria-label="Not Cherry" />
      <MdSymbol size={args.size} fill={args.fill} weight={args.weight} grade={args.grade}>
        volume_up
      </MdSymbol>
      <MdSymbol size={args.size} fill={args.fill} weight={args.weight} grade={args.grade}>
        volume_off
      </MdSymbol>
    </div>
  ),
});

export const Outlined = meta.story({});

export const Filled = meta.story({ args: { fill: true } });
