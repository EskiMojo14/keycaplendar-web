import { today } from "@internationalized/date";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn } from "storybook/test";

import { List } from "#/shared/components/list";
import { SnackbarHost } from "#/shared/components/snackbar";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import { testAccount } from "#test/common/fixtures/account";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";
import { mockShareSupport } from "#test/common/share-support";

import { KeysetListItem } from ".";
import type { KeysetListItemProps } from ".";

const fixtures = {
  katLich: { ...katLich, thumbnail: katLichThumbnail },
  wsMizu: { ...wsMizu, thumbnail: wsMizuThumbnail },
};

interface StoryArgs {
  fixture: keyof typeof fixtures;
  keysetOverrides?: Partial<KeysetListItemProps["keyset"]>;
  /** The list's width in pixels, before fitting it to the viewport. */
  recordDate?: KeysetListItemProps["recordDate"];
  width?: number;
}

function ListItemStory({ fixture, keysetOverrides, recordDate, width = 600 }: StoryArgs) {
  const keyset = { ...fixtures[fixture], ...keysetOverrides };

  return (
    <List aria-label="Keycap sets" style={{ inlineSize: `min(${width}px, calc(100vw - 32px))` }}>
      <KeysetListItem keyset={keyset} recordDate={recordDate} suspendPalette />
    </List>
  );
}

const meta = preview.meta({
  title: "Features/Keyset/List item",
  component: ListItemStory,
  args: {
    fixture: "katLich",
  },
  argTypes: {
    fixture: { control: "select", options: ["katLich", "wsMizu"] },
    keysetOverrides: { table: { disable: true } },
    recordDate: { control: "select", options: [undefined, "created_at", "updated_at"] },
    width: { control: { type: "range", min: 280, max: 600, step: 8 } },
  },
  // Sharing reports its outcome in a snackbar; stories copy links unless they opt into native sharing.
  beforeEach() {
    const cleanup = mockShareSupport(undefined, undefined);
    return () => cleanup.dispose();
  },
  decorators: [
    (Story) => {
      const [store] = useState(makeStore);
      return (
        <Provider store={store}>
          <Story />
          <SnackbarHost />
        </Provider>
      );
    },
  ],
  parameters: {
    a11y: { test: "error" },
    tanstack: { router: { context: { account: null } } },
  },
});

export const SignedOut = meta.story({
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "KAT Lich" });
    await expect(link).toHaveAttribute("href", `/keysets/${katLich.id}/KAT%20Lich`);
    await expect(canvas.getByText("eskimojo")).toBeVisible();
    await expect(canvas.getByText("7 Jan until 31 Jan 2020")).toBeVisible();
    await expect(canvas.getByRole("img", { name: "KAT Lich keycaps" })).toBeVisible();
    const openPage = canvas.getByRole("link", { name: "Open page for KAT Lich" });
    await expect(openPage).toHaveAttribute("href", katLich.details);
    await expect(openPage).toHaveAttribute("target", "_blank");
    await expect(canvas.queryByRole("link", { name: /^Edit / })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Copy link to KAT Lich" })).toBeVisible();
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
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: /^KAT Lich$/ })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Copy link to KAT Lich" })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "Open page for KAT Lich" })).toHaveFocus();
    await expect(canvas.queryByRole("button", { name: /^Favourite / })).not.toBeInTheDocument();
  },
});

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
    await expect(canvas.queryByRole("button", { name: /^Copy link / })).not.toBeInTheDocument();
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "Open page for KAT Lich" })).toHaveFocus();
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
    await expect(canvas.getByRole("link", { name: "Open page for SA Pulse MK II" })).toBeVisible();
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
      canvas.getByRole("link", { name: "Open page for MT3 PBT Susuwatari" }),
    ).toBeVisible();
  },
});
export const Added = meta.story({
  args: { recordDate: "created_at", keysetOverrides: { created_at: "2026-03-04T23:30:00Z" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Added 4 Mar 2026")).toBeVisible();
  },
});

export const Updated = meta.story({
  args: { recordDate: "updated_at", keysetOverrides: { updated_at: "2026-12-30T20:47:00Z" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Updated 30 Dec 2026")).toBeVisible();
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
    await expect(canvas.getByRole("link", { name: /^Open page for KAT Lich with/ })).toBeVisible();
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
});
export const FinalWeek = SignedIn.extend({
  args: { keysetOverrides: groupBuyEndingIn(3) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Live" })).toBeVisible();
    await expect(canvas.getByText("3 days left")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Open page for KAT Lich" })).toBeVisible();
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

const share = fn(async (_data: ShareData) => {});

export const NativeShare = meta.story({
  beforeEach() {
    const cleanup = mockShareSupport(share, () => true);
    return () => cleanup.dispose();
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Share KAT Lich" }));
    await expect(share).toHaveBeenCalledWith({
      url: `https://keycaplendar.eskimojo.dev/keysets/${katLich.id}/KAT%20Lich`,
    });
  },
});
