import preview from "#storybook/preview";

import { UpdatesLink } from ".";

const meta = preview.meta({
  title: "Features/Updates/App bar link",
  component: UpdatesLink,
  args: { hasUnseen: false },
});

export const Default = meta.story({});

export const Unseen = meta.story({ args: { hasUnseen: true } });
