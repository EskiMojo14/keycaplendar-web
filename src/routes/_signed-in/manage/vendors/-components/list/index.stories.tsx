import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { VendorList } from ".";

import "#/routes/_signed-in/manage/vendors/index.css";

const meta = preview.meta({
  title: "Features/Manage/Vendors/List",
  component: VendorList,
  args: {
    vendors: [
      {
        name: "Example Keys",
        country: "GB",
        created_at: "2026-01-01T00:00:00Z",
        listings: [{ count: 2 }],
      },
      {
        name: "Other Keys",
        country: null,
        created_at: "2026-01-01T00:00:00Z",
        listings: [{ count: 0 }],
      },
    ],
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
  },
  argTypes: {
    vendors: { control: false },
    onCreate: { control: false },
    onEdit: { control: false },
    onDelete: { control: false },
  },
});

export const Vendors = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("GB · 2 listings")).toBeVisible();
    await expect(canvas.getByText("0 listings")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Edit Example Keys" }));
    await expect(args.onEdit).toHaveBeenCalledWith("Example Keys");
    await userEvent.click(canvas.getByRole("button", { name: "Delete Example Keys" }));
    await expect(args.onDelete).toHaveBeenCalledWith("Example Keys");
  },
});

export const Empty = meta.story({
  args: { vendors: [] },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("heading", { name: "No vendors yet" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Add a vendor" }));
    await expect(args.onCreate).toHaveBeenCalledOnce();
  },
});
