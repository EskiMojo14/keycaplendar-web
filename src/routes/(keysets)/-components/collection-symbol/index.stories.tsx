import preview from "#storybook/preview";
import { Constants } from "#types/supabase";

import { CollectionSymbol } from ".";

const meta = preview.meta({
  title: "Features/Collections/Symbol",
  component: CollectionSymbol,
  parameters: { layout: "centered", a11y: { test: "error" } },
  args: { icon: "collections_bookmark", size: 48, fill: false },
  argTypes: {
    icon: { table: { disable: true } },
    fill: { control: "boolean" },
    size: { control: { type: "range", min: 18, max: 72, step: 1 } },
  },
  render: (args) => (
    <div style={{ display: "flex", gap: 16 }}>
      {Constants.public.Enums.collection_icon.map((icon) => (
        <CollectionSymbol key={icon} {...args} icon={icon} />
      ))}
    </div>
  ),
});

export const Unselected = meta.story({});

export const Selected = meta.story({ args: { fill: true } });
