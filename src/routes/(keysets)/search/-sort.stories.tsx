import { useState } from "react";
import { expect, fn } from "storybook/test";

import type { SortSelection } from "#/shared/components/sort-modal";
import preview from "#storybook/preview";

import { SearchSort } from "./-sort";
import type { SearchSortBy } from "./-sort-constants";

function SearchSortStory({
  onChange,
}: {
  onChange: (selection: SortSelection<SearchSortBy>) => void;
}) {
  const [selection, setSelection] = useState<SortSelection<SearchSortBy>>({
    sortBy: "relevance",
    sortDir: "asc",
  });
  const [grouped, setGrouped] = useState(true);
  return (
    <SearchSort
      {...selection}
      grouped={grouped}
      onGroupedChange={setGrouped}
      onChange={(next) => {
        setSelection(next);
        onChange(next);
      }}
    />
  );
}

const meta = preview.meta({
  title: "Features/Search/Sort",
  component: SearchSortStory,
  args: { onChange: fn() },
});

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole("button", { name: "Sort" });
    await expect(trigger).not.toHaveAccessibleDescription("Sort settings changed");
    await userEvent.click(trigger);
    const field = canvas.getByRole("combobox", { name: "Sort by" });
    await expect(field).toHaveValue("Best match");
    const grouping = canvas.getByRole("switch", { name: "Grouped" });
    await expect(grouping).toBeDisabled();
    await expect(canvas.queryByRole("group", { name: "Sort order" })).not.toBeInTheDocument();
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: "Group-buy launch" }));
    await expect(trigger).toHaveAccessibleDescription("Sort settings changed");
    await expect(grouping).toBeChecked();
    await userEvent.click(canvas.getByText("Grouped", { exact: true }));
    await expect(grouping).not.toBeChecked();
    await expect(canvas.getByRole("button", { name: "Newest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Oldest" }));
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "gb_launch", sortDir: "asc" });
  },
});
