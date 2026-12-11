import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { ColourList } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const colour = {
  system_name: "Example",
  code: "Blue",
  hex: "#123456",
  created_at: "2026-01-01T00:00:00Z",
};

const meta = preview.meta({
  title: "Features/Manage/Colours/Colour List",
  component: ColourList,
  args: {
    colours: [colour, { ...colour, system_name: "Another", code: "Red", hex: null }],
    onEdit: fn(),
    onDelete: fn(),
  },
  argTypes: {
    colours: { control: false },
    onEdit: { control: false },
    onDelete: { control: false },
  },
});

export const Grouped = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("heading", { name: "Example" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "Another" })).toBeVisible();
    await expect(canvas.getByText("#123456")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Edit Example Blue" }));
    await expect(args.onEdit).toHaveBeenCalledWith(colour);
  },
});
