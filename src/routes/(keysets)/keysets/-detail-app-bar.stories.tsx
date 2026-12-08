import { expect, screen, waitFor } from "storybook/test";

import { PreferencesAction } from "#/shared/components/prefs/dialog";
import preview from "#storybook/preview";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";

import { KeysetDetailAppBar } from "./-detail-app-bar";

const meta = preview.meta({
  title: "Features/Keysets/Detail app bar",
  component: KeysetDetailAppBar,
  args: {
    keyset: katLich,
    title: "KAT Lich",
    actions: <PreferencesAction />,
  },
  argTypes: {
    keyset: { control: false },
    actions: { control: false },
  },
  render: (args) => (
    <>
      {args.keyset.seed_color && (
        <link
          rel="stylesheet"
          href={`/palettes/v1/${args.keyset.seed_color.slice(1)}.css`}
          precedence="palette"
        />
      )}
      <KeysetDetailAppBar {...args} />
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
  args: { keyset: { ...wsMizu, seed_color: null }, title: "WS Mizu" },
});
