import { today } from "@internationalized/date";
import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect } from "storybook/test";

import { SnackbarHost } from "#/shared/components/snackbar";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetCard } from ".";
import type { KeysetCardData, KeysetCardProps } from ".";

const fixtures = {
  katLich: { ...katLich, thumbnail: katLichThumbnail },
  wsMizu: { ...wsMizu, thumbnail: wsMizuThumbnail },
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
  argTypes: {
    keyset: { table: { disable: true } },
    fixture: { control: "select", options: ["katLich", "wsMizu"] },
    containerWidth: { control: { type: "range", min: 190, max: 720, step: 1 } },
    keysetOverrides: { table: { disable: true } },
    headingLevel: { control: "select", options: [2, 3, 4, 5, 6] },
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

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toHaveAttribute(
      "href",
      `/keysets/${katLich.id}/KAT%20Lich`,
    );
    await expect(canvas.getByText("eskimojo")).toBeVisible();
    await expect(canvas.queryByRole("link", { name: "Open page" })).not.toBeInTheDocument();
    await expect(canvas.queryByText("Closed")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Shipped")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Live")).not.toBeInTheDocument();
  },
});

export const Mizu = meta.story({
  args: { fixture: "wsMizu" },
  play: async ({ args, canvas }) => {
    const { profile, colorway } = fixtures[args.fixture];
    const name = `${profile} ${colorway}`;
    await expect(canvas.getByRole("heading", { name })).toBeVisible();
    await expect(canvas.getByText("Rensuya")).toBeVisible();
    await expect(canvas.getByRole("img", { name: `${name} keycaps` })).toBeVisible();
  },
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
    await expect(canvas.getByText("18 Jul until 13 Aug 2024")).toBeVisible();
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
  play: async ({ canvas }) => {
    await expect(canvas.getByText("From Q3 2026")).toBeVisible();
  },
});

export const InterestCheckDate = meta.story({
  args: { keysetOverrides: { gb_launch: null, gb_end: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("IC posted 31 Oct 2019")).toBeVisible();
  },
});

export const ImageUnavailable = meta.story({
  args: { keysetOverrides: { thumbnail: "/missing-keyset-thumbnail.png" } },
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

export const LongName = meta.story({
  args: {
    keysetOverrides: {
      colorway: "Lich with international, novelty, and alternative modifier kits",
    },
  },
});

export const SignedIn = meta.story({
  args: { favouriteSelected: false },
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
    const favourite = canvas.getByRole("button", { name: "Favourite KAT Lich" });
    await expect(favourite).toHaveFocus();
    await expect(favourite).toHaveAttribute("aria-pressed", "false");
  },
});

export const Favourite = SignedIn.extend({
  args: { favouriteSelected: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Favourite KAT Lich" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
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
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Favourite KAT Lich" })).toHaveFocus();
  },
});
