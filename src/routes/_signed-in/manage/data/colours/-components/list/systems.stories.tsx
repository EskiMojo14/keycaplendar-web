import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { ColourSystemsList } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const system = { name: "Example", is_generic: false, created_at: "2026-01-01T00:00:00Z" };

const meta = preview.meta({
  title: "Features/Manage/Colours/System List",
  component: ColourSystemsList,
  args: { systems: [system], onCreate: fn(), onEdit: fn(), onDelete: fn() },
  argTypes: {
    systems: { control: false },
    onCreate: { control: false },
    onEdit: { control: false },
    onDelete: { control: false },
  },
});

export const Systems = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete colour system Example" }));
    await expect(args.onDelete).toHaveBeenCalledWith(system);
  },
});

export const Empty = meta.story({
  args: { systems: [] },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("heading", { name: "No colour systems yet" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Create colour system" }));
    await expect(args.onCreate).toHaveBeenCalledOnce();
  },
});

export const GenericSystem = meta.story({
  args: { systems: [{ ...system, name: "Generic", is_generic: true }] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Edit colour system Generic" })).toBeDisabled();
    await expect(
      canvas.getByRole("button", { name: "Delete colour system Generic" }),
    ).toBeDisabled();
  },
});
