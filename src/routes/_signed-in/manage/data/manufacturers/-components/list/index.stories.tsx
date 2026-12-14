import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { ManufacturerList } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const meta = preview.meta({
  title: "Features/Manage/Manufacturers/List",
  component: ManufacturerList,
  args: {
    manufacturers: [
      {
        name: "Example Keys",
        country: "GB",
        created_at: "2026-01-01T00:00:00Z",
        keyset_count: 2,
        profile_count: 0,
      },
      {
        name: "Other Keys",
        country: null,
        created_at: "2026-01-01T00:00:00Z",
        keyset_count: 0,
        profile_count: 0,
      },
      {
        name: "Profile Keys",
        country: null,
        created_at: "2026-01-01T00:00:00Z",
        keyset_count: 0,
        profile_count: 1,
      },
    ],
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
  },
  argTypes: {
    manufacturers: { control: false },
    onCreate: { control: false },
    onEdit: { control: false },
    onDelete: { control: false },
  },
});

export const Manufacturers = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("🇬🇧 2 keysets, 0 profiles")).toBeVisible();
    await expect(canvas.getByText("0 keysets, 1 profile")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Delete Example Keys" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Delete Profile Keys" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Edit Other Keys" }));
    await expect(args.onEdit).toHaveBeenCalledWith("Other Keys");
    await userEvent.click(canvas.getByRole("button", { name: "Delete Other Keys" }));
    await expect(args.onDelete).toHaveBeenCalledWith("Other Keys");
  },
});

export const Empty = meta.story({
  args: { manufacturers: [] },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("heading", { name: "No manufacturers yet" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Add a manufacturer" }));
    await expect(args.onCreate).toHaveBeenCalledOnce();
  },
});
