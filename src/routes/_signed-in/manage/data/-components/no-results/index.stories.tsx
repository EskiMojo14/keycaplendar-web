import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { DataNoResults } from ".";

const meta = preview.meta({
  title: "Features/Manage/Data/No results",
  component: DataNoResults,
});

export const NoResults = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "No matching results" })).toBeVisible();
  },
});
