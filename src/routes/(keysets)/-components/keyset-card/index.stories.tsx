import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import preview from "#storybook/preview";
import { KatLich } from "#test/common/fixtures/kat-lich";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";

import { KeysetCard } from ".";

const katLich = { ...KatLich, thumbnail: katLichThumbnail };

const meta = preview.meta({
  title: "Features/Keyset Card",
  component: KeysetCard,
  args: { keyset: katLich, showStatus: true, headingLevel: 2, variant: "filled" },
  parameters: { a11y: { test: "error" } },
  argTypes: {
    keyset: { control: "object" },
    showStatus: { control: "boolean" },
    headingLevel: { control: "select", options: [2, 3, 4, 5, 6] },
    variant: { control: "select", options: ["filled", "elevated", "outlined"] },
    onOpen: { control: false },
    actions: { control: false },
    dragged: { table: { disable: true } },
  },
  render: (args) => (
    <div style={{ inlineSize: "min(360px, calc(100vw - 32px))", maxInlineSize: "100%" }}>
      <KeysetCard {...args} />
    </div>
  ),
});

export const Shipped = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Closed")).toBeVisible();
    await expect(canvas.getByText("Shipped")).toBeVisible();
  },
});

export const WithoutStatus = meta.story({
  args: { showStatus: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
    await expect(canvas.queryByText("Closed")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Shipped")).not.toBeInTheDocument();
  },
});

export const InterestCheck = meta.story({
  args: { keyset: { ...katLich, status: "ic", shipped: false } },
});

export const Upcoming = meta.story({
  args: { keyset: { ...katLich, status: "future", shipped: false } },
});

export const LiveGroupBuy = meta.story({
  args: { keyset: { ...katLich, status: "ongoing", shipped: false } },
});

export const ClosedGroupBuy = meta.story({
  args: { keyset: { ...katLich, shipped: false } },
});

export const Cancelled = meta.story({
  args: { keyset: { ...katLich, status: "canceled", shipped: false } },
});

export const UnknownStatus = meta.story({
  args: { keyset: { ...katLich, status: null, shipped: null } },
});

export const ImageUnavailable = meta.story({
  args: { keyset: { ...katLich, thumbnail: "/missing-keyset-thumbnail.png" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("img", { name: "KAT Lich: image unavailable" }),
    ).resolves.toBeVisible();
    await expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
    await expect(canvas.queryByText("Image unavailable")).not.toBeInTheDocument();
  },
});

export const LongName = meta.story({
  args: {
    keyset: {
      ...katLich,
      colorway: "Lich with international, novelty and alternative modifier kits",
    },
  },
});

export const Openable = meta.story({
  args: { onOpen: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const open = canvas.getByRole("button", { name: "KAT Lich" });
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
