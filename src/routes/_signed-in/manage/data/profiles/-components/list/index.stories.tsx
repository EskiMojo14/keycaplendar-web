import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { ProfileList } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const meta = preview.meta({
  title: "Features/Manage/Profiles/List",
  component: ProfileList,
  args: {
    profiles: [
      {
        name: "Cherry",
        cherry: true,
        created_at: "2026-01-01T00:00:00Z",
        keyset_count: 2,
        default_manufacturer: null,
        default_material: null,
        default_sculpt: null,
      },
      {
        name: "Single",
        cherry: false,
        created_at: "2026-01-01T00:00:00Z",
        keyset_count: 1,
        default_manufacturer: null,
        default_material: null,
        default_sculpt: null,
      },
      {
        name: "Unused",
        cherry: false,
        created_at: "2026-01-01T00:00:00Z",
        keyset_count: 0,
        default_manufacturer: null,
        default_material: null,
        default_sculpt: null,
      },
    ],
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
  },
  argTypes: {
    profiles: { control: false },
    onCreate: { control: false },
    onEdit: { control: false },
    onDelete: { control: false },
  },
});

export const Profiles = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("button", { name: "Delete Cherry" })).toBeDisabled();
    await expect(canvas.getByText("2 keysets")).toBeVisible();
    await expect(canvas.getByText("1 keyset")).toBeVisible();
    await expect(canvas.getByText("0 keysets")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Delete Single" })).toBeDisabled();
    await expect(args.onDelete).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Delete Unused" }));
    await expect(args.onDelete).toHaveBeenCalledWith("Unused");
  },
});

export const Empty = meta.story({
  args: { profiles: [] },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("heading", { name: "No profiles yet" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Add a profile" }));
    await expect(args.onCreate).toHaveBeenCalledOnce();
  },
});
