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
    showStatus: true,
    headingLevel: 2,
    variant: "filled",
  },
  parameters: { a11y: { test: "error" } },
  argTypes: {
    keyset: { table: { disable: true } },
    fixture: { control: "select", options: ["katLich", "wsMizu"] },
    keysetOverrides: { table: { disable: true } },
    showStatus: { control: "boolean" },
    headingLevel: { control: "select", options: [2, 3, 4, 5, 6] },
    variant: { control: "select", options: ["filled", "elevated", "outlined"] },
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

export const Shipped = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Closed")).toBeVisible();
    await expect(canvas.getByText("Shipped")).toBeVisible();
  },
});

export const Mizu = meta.story({
  args: { fixture: "wsMizu" },
  play: async ({ args, canvas }) => {
    const { profile, colorway } = fixtures[args.fixture];
    const name = `${profile} ${colorway}`;
    await expect(canvas.getByRole("heading", { name })).toBeVisible();
    await expect(canvas.getByRole("img", { name: `${name} keycaps` })).toBeVisible();
  },
});

export const WithoutStatus = meta.story({
  args: { showStatus: undefined },
  play: async ({ args, canvas }) => {
    const { profile, colorway } = fixtures[args.fixture];
    await expect(canvas.getByRole("heading", { name: `${profile} ${colorway}` })).toBeVisible();
    await expect(canvas.queryByText("Closed")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Shipped")).not.toBeInTheDocument();
  },
});

export const InterestCheck = meta.story({
  args: { keysetOverrides: { status: "ic", shipped: false } },
});

export const Upcoming = meta.story({
  args: { keysetOverrides: { status: "future", shipped: false } },
});

export const LiveGroupBuy = meta.story({
  args: { keysetOverrides: { status: "ongoing", shipped: false } },
});

export const ClosedGroupBuy = meta.story({
  args: { keysetOverrides: { shipped: false } },
});

export const Cancelled = meta.story({
  args: { keysetOverrides: { status: "canceled", shipped: false } },
});

export const UnknownStatus = meta.story({
  args: { keysetOverrides: { status: null, shipped: null } },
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
