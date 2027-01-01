import { materialShape } from "@kyralabs/m3e-shapes";
import { expect, fn } from "storybook/test";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { DataList } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const meta = preview.meta({
  title: "Features/Manage/Data/List",
  component: DataList,
  args: {
    items: [
      { name: "Asia", supporting: "0 listings", canDelete: true },
      { name: "Europe", supporting: "2 listings", canDelete: false },
    ],
    icon: <MdSymbol>public</MdSymbol>,
    backdrop: materialShape("Sunny"),
    emptyTitle: "No regions yet",
    emptyAction: "Add a region",
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
  },
  argTypes: {
    items: { control: false },
    icon: { control: false },
    backdrop: { control: false },
    onCreate: { control: false },
    onEdit: { control: false },
    onDelete: { control: false },
  },
});

export const Items = meta.story({
  argTypes: { emptyTitle: { control: false }, emptyAction: { control: false } },
});

export const Empty = meta.story({
  args: { items: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "No regions yet" })).toBeVisible();
  },
});
