import { expect } from "storybook/test";

import preview from "#storybook/preview";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";

import { KeysetDetailFooter } from "./-detail-footer";

import "./-detail.css";

const meta = preview.meta({
  title: "Features/Keysets/Detail footer",
  component: KeysetDetailFooter,
  args: { keyset: katLich },
  argTypes: { keyset: { control: false } },
  render: (args) => (
    <>
      {args.keyset.seed_color && (
        <link
          rel="stylesheet"
          href={`/palettes/v1/${args.keyset.seed_color.slice(1)}.css`}
          precedence="palette"
        />
      )}
      <KeysetDetailFooter {...args} />
    </>
  ),
});

export const WithSeedColour = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "View on GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/EskiMojo14/keycaplendar-web",
    );
  },
});

export const WithoutSeedColour = meta.story({
  args: { keyset: { ...wsMizu, seed_color: null } },
});
