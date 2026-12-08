import preview from "#storybook/preview";

import { EditorPlaceholder } from ".";

const meta = preview.meta({
  title: "Features/Keyset/Editor placeholder",
  component: EditorPlaceholder,
  parameters: { controls: { disable: true } },
});

export const Default = meta.story({});
