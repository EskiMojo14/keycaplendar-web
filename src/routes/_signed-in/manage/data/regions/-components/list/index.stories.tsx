import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { RegionList } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const meta = preview.meta({
  title: "Features/Manage/Regions/List",
  component: RegionList,
  args: {
    regions: [
      { name: "Asia", created_at: "2026-01-01T00:00:00Z", listing_count: 0 },
      { name: "Europe", created_at: "2026-01-01T00:00:00Z", listing_count: 2 },
    ],
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
  },
  argTypes: {
    regions: { control: false },
    onCreate: { control: false },
    onEdit: { control: false },
    onDelete: { control: false },
  },
});

export const Regions = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("2 listings")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Delete Europe" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Edit Asia" }));
    await expect(args.onEdit).toHaveBeenCalledWith("Asia");
    await userEvent.click(canvas.getByRole("button", { name: "Delete Asia" }));
    await expect(args.onDelete).toHaveBeenCalledWith("Asia");
  },
});

export const Empty = meta.story({
  args: { regions: [] },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("heading", { name: "No regions yet" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Add a region" }));
    await expect(args.onCreate).toHaveBeenCalledOnce();
  },
});
