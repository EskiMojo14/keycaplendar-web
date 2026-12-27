import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { ColourList } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const colour = {
  system_name: "Example",
  code: "Blue",
  hex: "#123456",
  allow_copy: false,
  created_at: "2026-01-01T00:00:00Z",
};

const meta = preview.meta({
  title: "Features/Manage/Colours/Colour List",
  component: ColourList,
  parameters: { layout: "padded" },
  args: {
    colours: [
      colour,
      { ...colour, system_name: "Another", code: "Red", hex: "#ff0000" },
      { ...colour, system_name: "No swatch", code: "Unspecified", hex: null },
    ],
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
    await expect(canvas.getByRole("tab", { name: "Example" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(canvas.getByText("#123456")).toBeVisible();
    const blueEditButton = canvas.getByRole("button", { name: "Edit Example Blue" });
    await userEvent.click(blueEditButton);
    await expect(args.onEdit).toHaveBeenCalledWith(colour);
    await userEvent.click(canvas.getByRole("tab", { name: "Another" }));
    await expect(canvas.findByRole("tabpanel", { name: "Another" })).resolves.toBeVisible();
    await expect(canvas.getByRole("button", { name: "Edit Another Red" })).toBeVisible();
    await expect(blueEditButton).not.toBeVisible();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect(canvas.findByRole("tabpanel", { name: "No swatch" })).resolves.toBeVisible();
    await expect(canvas.getByRole("button", { name: "Edit No swatch Unspecified" })).toBeVisible();
  },
});

export const ItemPalettes = meta.story({
  args: {
    colours: [
      ["Beige", "#d6c3a3"],
      ["Black", "#000000"],
      ["Blue", "#2196f3"],
      ["Green", "#4caf50"],
      ["Orange", "#ff9800"],
      ["Pink", "#e91e63"],
      ["White", "#ffffff"],
      ["Yellow", "#ffeb3b"],
    ].map(([code = "", hex = null]) => ({ ...colour, system_name: "Generic", code, hex })),
  },
});
