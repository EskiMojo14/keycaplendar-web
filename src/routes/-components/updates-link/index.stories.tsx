import preview from "#storybook/preview";

import { UpdatesLink } from ".";

const meta = preview.meta({
  title: "Features/Updates/App bar link",
  component: UpdatesLink,
  args: { unseen: 0 },
});

export const Default = meta.story({});

export const Unseen = meta.story({ args: { unseen: 3 } });

/** A visitor who has never opened Updates gets a dot, as there's nothing to count from. */
export const NewVisitor = meta.story({ args: { unseen: null } });
