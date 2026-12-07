import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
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
};

const meta = preview.meta({
  title: "Features/Keyset Card",
  component: KeysetCard,
  args: {
    keyset: fixtures.katLich,
    fixture: "katLich",
    headingLevel: 2,
  },
  parameters: { a11y: { test: "error" } },
  argTypes: {
    keyset: { table: { disable: true } },
    fixture: { control: "select", options: ["katLich", "wsMizu"] },
    keysetOverrides: { table: { disable: true } },
    headingLevel: { control: "select", options: [2, 3, 4, 5, 6] },
    onOpen: { control: false },
    actions: { control: false },
    dragged: { table: { disable: true } },
  },
  render: ({ fixture, keysetOverrides, keyset: _keyset, ...args }: KeysetCardStoryArgs) => (
    <div style={{ inlineSize: "min(360px, calc(100vw - 32px))", maxInlineSize: "100%" }}>
      <KeysetCard {...args} keyset={{ ...fixtures[fixture], ...keysetOverrides }} />
    </div>
  ),
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
    await expect(canvas.getByText("eskimojo")).toBeVisible();
    await expect(canvas.queryByText("Closed")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Shipped")).not.toBeInTheDocument();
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

export const WithoutDesigner = meta.story({
  args: { keysetOverrides: { designers: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
    await expect(canvas.queryByText("eskimojo")).not.toBeInTheDocument();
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
      colorway: "Lich with international, novelty and alternative modifier kits",
    },
  },
});

export const Openable = meta.story({
  args: { onOpen: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const { profile, colorway } = fixtures[args.fixture];
    const open = canvas.getByRole("button", { name: `${profile} ${colorway}` });
    await userEvent.tab();
    await expect(open).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onOpen).toHaveBeenCalledOnce();
  },
});

const addToFavourites = fn();

export const FooterActions = meta.story({
  args: {
    actions: <Button color="tonal">Add to favourites</Button>,
  },
});

export const SeparateActions = meta.story({
  args: {
    onOpen: fn(),
    actions: (
      <Button color="tonal" onClick={addToFavourites}>
        Add to favourites
      </Button>
    ),
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await expect(args.onOpen).toHaveBeenCalledOnce();
    await userEvent.tab();
    const favourite = canvas.getByRole("button", { name: "Add to favourites" });
    await expect(favourite).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(addToFavourites).toHaveBeenCalledOnce();
    await expect(args.onOpen).toHaveBeenCalledOnce();
  },
});
