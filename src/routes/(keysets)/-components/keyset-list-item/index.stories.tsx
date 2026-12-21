import { today } from "@internationalized/date";
import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect } from "storybook/test";

import { List } from "#/shared/components/list";
import { SnackbarHost } from "#/shared/components/snackbar";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import { testAccount } from "#test/common/fixtures/account";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetListItem } from ".";
import type { KeysetListItemProps } from ".";

const fixtures = {
  katLich: { ...katLich, thumbnail: katLichThumbnail },
  wsMizu: { ...wsMizu, thumbnail: wsMizuThumbnail },
};

interface StoryArgs {
  fixture: keyof typeof fixtures;
  initiallyFavourite: boolean;
  busy: boolean;
  keysetOverrides?: Partial<KeysetListItemProps["keyset"]>;
  /** The list's width in pixels, before fitting it to the viewport. */
  width?: number;
}

function ListItemStory({
  fixture,
  initiallyFavourite,
  busy,
  keysetOverrides,
  width = 600,
}: StoryArgs) {
  const keyset = { ...fixtures[fixture], ...keysetOverrides };

  return (
    <List aria-label="Keycap sets" style={{ inlineSize: `min(${width}px, calc(100vw - 32px))` }}>
      <KeysetListItem
        keyset={keyset}
        favouriteSelected={busy ? undefined : initiallyFavourite}
        suspendPalette
      />
    </List>
  );
}

const meta = preview.meta({
  title: "Features/Keyset/List item",
  component: ListItemStory,
  args: {
    fixture: "katLich",
    initiallyFavourite: false,
    busy: false,
  },
  argTypes: {
    fixture: { control: "select", options: ["katLich", "wsMizu"] },
    keysetOverrides: { table: { disable: true } },
    width: { control: { type: "range", min: 280, max: 600, step: 8 } },
  },
  parameters: {
    a11y: { test: "error" },
    tanstack: { router: { context: { account: null } } },
  },
  decorators: [
    (Story) => {
      const [store] = useState(makeStore);
      const [queryClient] = useState(makeQueryClient);
      return (
        <Provider store={store}>
          <QueryClientProvider client={queryClient}>
            <Story />
            <SnackbarHost />
          </QueryClientProvider>
        </Provider>
      );
    },
  ],
});

export const SignedOut = meta.story({
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "KAT Lich" });
    await expect(link).toHaveAttribute("href", `/keysets/${katLich.id}/KAT%20Lich`);
    await expect(canvas.getByText("eskimojo")).toBeVisible();
    await expect(canvas.getByText("7 Jan until 31 Jan 2020")).toBeVisible();
    await expect(canvas.getByRole("img", { name: "KAT Lich keycaps" })).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Favourite KAT Lich" }),
    ).not.toBeInTheDocument();
    await expect(
      canvas.queryByRole("link", { name: /Open page for KAT Lich/ }),
    ).not.toBeInTheDocument();
  },
});

export const SignedIn = meta.story({
  parameters: {
    tanstack: {
      router: {
        context: {
          account: {
            id: "storybook-account",
            name: "Example user",
            metadata: { avatar_color: null },
            roles: new Set(),
          },
        },
      },
    },
  },
  play: async ({ canvas, userEvent }) => {
    const favourite = canvas.getByRole("button", { name: "Favourite KAT Lich" });
    await expect(favourite).toHaveAttribute("aria-pressed", "false");
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: /^KAT Lich$/ })).toHaveFocus();
    await userEvent.tab();
    await expect(favourite).toHaveFocus();
    await expect(favourite).toHaveAccessibleName("Favourite KAT Lich");
  },
});

export const Favourite = SignedIn.extend({ args: { initiallyFavourite: true }, play: undefined });
export const Editor = SignedIn.extend({
  parameters: {
    tanstack: {
      router: {
        context: {
          account: testAccount({
            id: "storybook-account",
            name: "Example editor",
            metadata: { avatar_color: "blue" },
            roles: ["editor"],
          }),
        },
      },
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.tab();
    const edit = canvas.getByRole("link", { name: "Edit KAT Lich" });
    await expect(edit).toHaveFocus();
    await expect(edit).toHaveAttribute("href", `/manage/keysets/edit/${katLich.id}`);
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Favourite KAT Lich" })).toHaveFocus();
  },
});
export const LoadingFavourite = SignedIn.extend({
  args: { busy: true },
  play: async ({ canvas, userEvent }) => {
    const favourite = canvas.getByRole("button", { name: "Favourite KAT Lich" });
    await expect(favourite).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(favourite);
    await expect(favourite).not.toHaveAttribute("aria-pressed", "true");
  },
});
export const Mizu = meta.story({ args: { fixture: "wsMizu" } });
export const Revision = SignedIn.extend({
  args: {
    keysetOverrides: { profile: "SA", colorway: "Pulse", revision: "MK II" },
  },
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "SA Pulse MK II" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", `/keysets/${katLich.id}/SA%20Pulse%20MK%20II`);
    await expect(canvas.getByRole("button", { name: "Favourite SA Pulse MK II" })).toBeVisible();
  },
});
export const Material = SignedIn.extend({
  args: {
    keysetOverrides: {
      profile: "MT3",
      colorway: "Susuwatari",
      material: "PBT",
      non_default_material: "PBT",
    },
  },
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "MT3 PBT Susuwatari" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", `/keysets/${katLich.id}/MT3%20PBT%20Susuwatari`);
    await expect(canvas.getByRole("img", { name: "MT3 PBT Susuwatari keycaps" })).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Favourite MT3 PBT Susuwatari" }),
    ).toBeVisible();
  },
});
export const WithoutSeedColour = meta.story({
  args: { keysetOverrides: { seed_color: null, keyset_colors: [] } },
});
export const ImageUnavailable = meta.story({
  args: { keysetOverrides: { thumbnail: "" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "KAT Lich: image unavailable" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toBeVisible();
  },
});
export const LongName = SignedIn.extend({
  args: {
    keysetOverrides: {
      colorway: "Lich with international, novelty, and alternative modifier kits",
      designers: ["Example designer", "Collaborator"],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /^Favourite KAT Lich with/ })).toBeVisible();
  },
});

function groupBuyEndingIn(days: number): Partial<KeysetListItemProps["keyset"]> {
  const current = today("UTC");
  return {
    status: "ongoing",
    gb_launch: current.subtract({ days: 14 }).toString(),
    gb_launch_precision: "day",
    gb_end: current.add({ days: days - 1 }).toString(),
  };
}

export const Live = meta.story({
  args: { keysetOverrides: groupBuyEndingIn(21) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Live")).toBeVisible();
  },
});
export const FinalWeek = SignedIn.extend({
  args: { keysetOverrides: groupBuyEndingIn(3) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Live" })).toBeVisible();
    await expect(canvas.getByText("3 days left")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Favourite KAT Lich" })).toBeVisible();
  },
});
export const NarrowFinalWeek = FinalWeek.extend({
  args: { width: 360 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Live" })).toBeVisible();
    // Assistive technology still reads the visually hidden countdown.
    await expect(canvas.getByText("3 days left")).toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toBeVisible();
  },
});
