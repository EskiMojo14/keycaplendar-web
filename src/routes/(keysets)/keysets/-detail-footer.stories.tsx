import type { ComponentProps } from "react";
import { expect } from "storybook/test";

import { Footer } from "#/shared/components/footer";
import preview from "#storybook/preview";
import { katLich } from "#test/common/fixtures/keysets";

interface PaletteFooterStoryArgs extends ComponentProps<typeof Footer> {
  palette?: string;
}

const meta = preview.meta({
  title: "Features/Keysets/Detail footer",
  component: Footer,
  args: { palette: katLich.seed_color?.slice(1) },
  argTypes: { palette: { control: false } },
  render: ({ palette, ...args }: PaletteFooterStoryArgs) => (
    <>
      {palette && (
        <link rel="stylesheet" href={`/palettes/v1/${palette}.css`} precedence="palette" />
      )}
      <Footer {...args} data-palette={palette} />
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
  args: { palette: undefined },
});
