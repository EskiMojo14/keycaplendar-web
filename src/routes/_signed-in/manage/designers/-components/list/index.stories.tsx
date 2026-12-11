import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { DesignerList } from ".";

import "#/routes/_signed-in/manage/designers/index.css";

const meta = preview.meta({
  title: "Features/Manage/Designers/List",
  component: DesignerList,
  args: {
    designers: [
      { username: "Alice", created_at: "2026-01-01T00:00:00Z", keyset_count: 2, can_delete: true },
      { username: "Bob", created_at: "2026-01-01T00:00:00Z", keyset_count: 1, can_delete: false },
    ],
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
  },
  argTypes: {
    designers: { control: false },
    onCreate: { control: false },
    onEdit: { control: false },
    onDelete: { control: false },
  },
});

export const Designers = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("2 keysets")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Edit Alice" }));
    await expect(args.onEdit).toHaveBeenCalledWith("Alice");
    await userEvent.click(canvas.getByRole("button", { name: "Delete Alice" }));
    await expect(args.onDelete).toHaveBeenCalledWith("Alice");
    await expect(canvas.getByRole("button", { name: "Delete Bob" })).toBeDisabled();
    await expect(canvas.getByText("1 keyset")).toBeVisible();
  },
});

export const Empty = meta.story({
  args: { designers: [] },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("heading", { name: "No designers yet" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Add a designer" }));
    await expect(args.onCreate).toHaveBeenCalledOnce();
  },
});
