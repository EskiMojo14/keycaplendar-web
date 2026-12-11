import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { MaterialList } from ".";

import "#/routes/_signed-in/manage/materials/index.css";

const meta = preview.meta({
  title: "Features/Manage/Materials/List",
  component: MaterialList,
  args: {
    materials: [
      { name: "ABS", created_at: "2026-01-01T00:00:00Z", keyset_count: 2 },
      { name: "PBT", created_at: "2026-01-01T00:00:00Z", keyset_count: 0 },
    ],
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
  },
  argTypes: {
    materials: { control: false },
    onCreate: { control: false },
    onEdit: { control: false },
    onDelete: { control: false },
  },
});

export const Materials = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("2 keysets")).toBeVisible();
    await expect(canvas.getByText("0 keysets")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Delete ABS" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Edit PBT" }));
    await expect(args.onEdit).toHaveBeenCalledWith("PBT");
    await userEvent.click(canvas.getByRole("button", { name: "Delete PBT" }));
    await expect(args.onDelete).toHaveBeenCalledWith("PBT");
  },
});

export const Empty = meta.story({
  args: { materials: [] },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("heading", { name: "No materials yet" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Add a material" }));
    await expect(args.onCreate).toHaveBeenCalledOnce();
  },
});
