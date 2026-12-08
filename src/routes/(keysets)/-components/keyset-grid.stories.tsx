import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import preview from "#storybook/preview";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

import { KeysetGrid } from "./keyset-grid";

import "#/routes/(keysets)/search/-results.css";

const keysets = [
  { ...katLich, thumbnail: katLichThumbnail },
  { ...wsMizu, thumbnail: wsMizuThumbnail },
];

const meta = preview.meta({
  title: "Features/Keyset/Grid",
  component: KeysetGrid,
  args: { keysets },
  parameters: { controls: { include: ["groupBy"] } },
});

export const Ungrouped = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS Mizu", level: 2 })).toBeVisible();
  },
});

export const GroupedByProfile = meta.story({
  args: { groupBy: "name" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "KAT", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "WS", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 3 })).toBeVisible();
  },
});

export const GroupedByMonth = meta.story({
  args: { groupBy: "gb_launch" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "January 2020", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "July 2024", level: 2 })).toBeVisible();
  },
});

const addToFavourites = fn();

export const WithActions = meta.story({
  args: {
    renderActions: (keyset) => (
      <Button onClick={() => addToFavourites(keyset.id)}>
        Add {keyset.profile} {keyset.colorway} to favourites
      </Button>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add KAT Lich to favourites" }));
    await expect(addToFavourites).toHaveBeenCalledWith(katLich.id);
  },
});
