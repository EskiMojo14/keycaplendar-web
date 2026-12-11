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
    await expect(canvas.getByRole("heading", { name: "Example" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "Another" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "No swatch" })).toBeVisible();
    await expect(canvas.getByText("#123456")).toBeVisible();
    const blueEditButton = canvas.getByRole("button", { name: "Edit Example Blue" });
    const redEditButton = canvas.getByRole("button", { name: "Edit Another Red" });
    const unspecifiedEditButton = canvas.getByRole("button", {
      name: "Edit No swatch Unspecified",
    });
    await expect(blueEditButton).toHaveClass("data-management-colour-edit-button");
    await expect(redEditButton).toHaveClass("data-management-colour-edit-button");
    await expect(unspecifiedEditButton).toHaveClass("data-management-colour-edit-button");
    await expect(blueEditButton).toHaveAttribute("data-extended-color", "123456");
    await expect(redEditButton).toHaveAttribute("data-extended-color", "ff0000");
    await expect(unspecifiedEditButton).not.toHaveAttribute("data-extended-color");
    await expect(
      document.querySelector('link[rel="stylesheet"][href="/extended-colors/v1/123456.css"]'),
    ).toBeInTheDocument();
    await expect(
      document.querySelector('link[rel="stylesheet"][href="/extended-colors/v1/ff0000.css"]'),
    ).toBeInTheDocument();
    await userEvent.click(blueEditButton);
    await expect(args.onEdit).toHaveBeenCalledWith(colour);
  },
});
