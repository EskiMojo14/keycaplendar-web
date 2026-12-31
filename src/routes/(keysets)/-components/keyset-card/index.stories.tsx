import { today } from "@internationalized/date";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import { SnackbarHost } from "#/shared/components/snackbar";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import katLichSquare from "#test/common/fixtures/kat-lich-square.png?url";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuSquare from "#test/common/fixtures/ws-mizu-square.jpg?url";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";
import { mockShareSupport } from "#test/common/share-support";

import { KeysetCard } from ".";
import type { KeysetCardData, KeysetCardProps } from ".";

const fixtures = {
  katLich: { ...katLich, thumbnail: katLichThumbnail, square_thumbnail: katLichSquare },
  wsMizu: { ...wsMizu, thumbnail: wsMizuThumbnail, square_thumbnail: wsMizuSquare },
};

type KeysetCardStoryArgs = KeysetCardProps & {
  fixture: keyof typeof fixtures;
  keysetOverrides?: Partial<KeysetCardData>;
  containerWidth: number;
};

const meta = preview.meta({
  title: "Features/Keyset/Card",
  component: KeysetCard,
  args: {
    keyset: fixtures.katLich,
    fixture: "katLich",
    headingLevel: 2,
    containerWidth: 360,
    suspendPalette: true,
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
  argTypes: {
    keyset: { table: { disable: true } },
    fixture: { control: "select", options: ["katLich", "wsMizu"] },
    containerWidth: { control: { type: "range", min: 190, max: 720, step: 1 } },
    keysetOverrides: { table: { disable: true } },
    headingLevel: { control: "select", options: [2, 3, 4, 5, 6] },
    recordDate: { control: "select", options: [undefined, "created_at", "updated_at"] },
    dragged: { table: { disable: true } },
    transitionOccurrence: { table: { disable: true } },
  },
  render: ({
    fixture,
    keysetOverrides,
    keyset: _keyset,
    containerWidth,
    ...args
  }: KeysetCardStoryArgs) => (
    <div
      style={{
        inlineSize: `min(${containerWidth}px, calc(100vw - 32px))`,
        maxInlineSize: "100%",
        container: "keyset-cards / inline-size",
      }}
    >
      <KeysetCard {...args} keyset={{ ...fixtures[fixture], ...keysetOverrides }} />
    </div>
  ),
});

export const Default = meta.story({});

export const Mizu = meta.story({
  args: { fixture: "wsMizu" },
});

export const Revision = meta.story({
  args: { keysetOverrides: { profile: "SA", colorway: "Pulse", revision: "r3.10" } },
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "SA Pulse r3.10" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", `/keysets/${katLich.id}/SA%20Pulse%20r3.10`);
    await expect(canvas.getByRole("img", { name: "SA Pulse r3.10 keycaps" })).toBeVisible();
  },
});

export const Material = meta.story({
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
  },
});

export const Narrow = Default.extend({
  args: { containerWidth: 220 },
});

function groupBuyEndingIn(days: number): Partial<KeysetCardData> {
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

export const FinalWeek = meta.story({
  args: { keysetOverrides: groupBuyEndingIn(3) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Live" })).toBeVisible();
    await expect(canvas.getByText("3 days left")).toBeVisible();
  },
});

export const FinalWeekNarrow = FinalWeek.extend({ args: { containerWidth: 300 } });

export const DesignerAndPeriod = meta.story({
  args: {
    keysetOverrides: {
      designers: ["Example designer", "Collaborator"],
      gb_launch: "2024-07-18",
      gb_launch_precision: "day",
      gb_end: "2024-08-13",
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Example designer and Collaborator")).toBeVisible();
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

export const WithoutTransitions = meta.story({
  args: {
    transitionEnabled: false,
    transitionOccurrence: JSON.stringify(["Collaborator", katLich.id]),
  },
});

export const WithoutSeedColour = meta.story({
  args: { keysetOverrides: { seed_color: null, keyset_colors: [] } },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("button", { name: "Apply seed colour" }),
    ).not.toBeInTheDocument();
  },
});

export const ImpreciseLaunchPeriod = meta.story({
  args: {
    keysetOverrides: {
      gb_launch: "2026-07-01",
      gb_launch_precision: "quarter",
      gb_end: null,
    },
  },
});

export const InterestCheckDate = meta.story({
  args: { keysetOverrides: { gb_launch: null, gb_end: null } },
});

export const ImageUnavailable = meta.story({
  args: {
    keysetOverrides: {
      thumbnail: "/missing-keyset-thumbnail.png",
      square_thumbnail: "/missing-keyset-thumbnail.png",
    },
  },
  play: async ({ args, canvas }) => {
    const { profile, colorway } = fixtures[args.fixture];
    const name = `${profile} ${colorway}`;
    await expect(
      canvas.findByRole("img", { name: `${name}: image unavailable` }),
    ).resolves.toBeVisible();
    await expect(canvas.getByRole("heading", { name })).toBeVisible();
    await expect(canvas.queryByText("Image unavailable")).not.toBeInTheDocument();
  },
});

export const SquareImageUnavailable = meta.story({
  args: { keysetOverrides: { square_thumbnail: "/missing-square-thumbnail.png" } },
  // Narrow enough for the card to choose its square thumbnail.
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: async ({ canvas }) => {
    await waitFor(async () => {
      const image = canvas.getByRole<HTMLImageElement>("img", { name: "KAT Lich keycaps" });
      await expect(image.currentSrc).toBe(new URL(katLichThumbnail, document.baseURI).href);
      await expect(image.naturalWidth).toBeGreaterThan(0);
    });
  },
});

export const LongName = meta.story({
  args: {
    keysetOverrides: {
      colorway: "Lich with international, novelty, and alternative modifier kits",
    },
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
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toHaveFocus();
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
          account: {
            id: "storybook-account",
            name: "Example editor",
            metadata: { avatar_color: null },
            roles: new Set(["editor"]),
          },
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
