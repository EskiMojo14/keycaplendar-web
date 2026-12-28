import preview from "#storybook/preview";

import { Pane } from "./pane";

const meta = preview.meta({
  title: "Components/Pane/Pane",
  component: Pane,
  args: { children: <p>Explore, Search, and My Sets now share the same sorting controls.</p> },
  argTypes: { children: { control: false }, className: { table: { disable: true } } },
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({});
