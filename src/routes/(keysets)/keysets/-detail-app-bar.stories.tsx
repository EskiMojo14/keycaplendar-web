import { expect, screen, waitFor } from "storybook/test";

import { PreferencesAction } from "#/shared/components/prefs/dialog";
import { TopAppBar } from "#/shared/components/top-app-bar";
import type { TopAppBarProps } from "#/shared/components/top-app-bar";
import preview from "#storybook/preview";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";

type PaletteAppBarStoryArgs = TopAppBarProps & { palette?: string };

const meta = preview.meta({
  title: "Features/Keysets/Detail app bar",
  component: TopAppBar,
  args: {
    palette: katLich.seed_color?.slice(1),
    title: "KAT Lich",
    actions: <PreferencesAction />,
  },
  argTypes: {
    palette: { control: false },
    actions: { control: false },
  },
  render: ({ palette, ...args }: PaletteAppBarStoryArgs) => (
    <>
      {palette && (
        <link rel="stylesheet" href={`/palettes/v1/${palette}.css`} precedence="palette" />
      )}
      <TopAppBar {...args} data-palette={palette} />
    </>
  ),
});

export const WithSeedColour = meta.story({
  play: async ({ canvas, userEvent }) => {
    const preferences = canvas.getByRole("button", { name: "Preferences" });
    await userEvent.click(preferences);
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Preferences" })).toBeVisible());
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await expect(preferences).toHaveFocus();
  },
});

export const WithoutSeedColour = meta.story({
  args: { palette: undefined, title: `${wsMizu.profile} ${wsMizu.colorway}` },
});
