import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { DataPagination } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const designers = Array.from({ length: 120 }, (_, index) => `Designer ${index + 1}`);

const meta = preview.meta({
  title: "Features/Manage/Data/Pagination",
  component: DataPagination<string>,
  args: {
    items: designers,
    children: (items) => (
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    ),
  },
  argTypes: {
    items: { control: false },
    children: { control: false },
  },
});

export const MoreResults = meta.story({
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("Designer 1", { exact: true })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Load more results" }));
    await expect(canvas.getByText("Designer 49", { exact: true })).toBeVisible();
  },
});

export const Complete = meta.story({
  args: { items: designers.slice(0, 3) },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("button", { name: "Load more results" }),
    ).not.toBeInTheDocument();
  },
});
