import { useState } from "react";
import { expect, fn } from "storybook/test";

import {
  defaultKeysetGrouping,
  type KeysetGrouping,
} from "#/routes/(keysets)/-components/keyset-group";
import type { SearchSortBy } from "#/routes/(keysets)/search/-sort-constants";
import type { SortSelection } from "#/shared/components/sort-modal";
import preview from "#storybook/preview";

import { SearchSort } from ".";

interface SearchSortStoryProps {
  onChange: (selection: SortSelection<SearchSortBy>) => void;
}

function SearchSortStory({ onChange }: SearchSortStoryProps) {
  const [selection, setSelection] = useState<SortSelection<SearchSortBy>>({
    sortBy: "relevance",
    sortDir: "asc",
  });
  const [groupBy, setGroupBy] = useState<KeysetGrouping>("none");
  return (
    <SearchSort
      {...selection}
      groupBy={groupBy}
      onGroupByChange={setGroupBy}
      onChange={(next) => {
        if (next.sortBy !== selection.sortBy) setGroupBy(defaultKeysetGrouping(next.sortBy));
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
    const field = await canvas.findByRole("combobox", { name: "Sort by" });
    await expect(field).toHaveValue("Best match");
    const grouping = canvas.getByRole("combobox", { name: "Group by" });
    await expect(grouping).toHaveValue("None");
    await userEvent.click(grouping);
    await expect(canvas.queryByRole("option", { name: "Default" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("option", { name: "Group-buy month" }));
    await expect(grouping).toHaveValue("Group-buy month");
    await expect(trigger).toHaveAccessibleDescription("Sort settings changed");
    await expect(canvas.queryByRole("group", { name: "Sort order" })).not.toBeInTheDocument();
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: "Group-buy launch" }));
    await expect(trigger).toHaveAccessibleDescription("Sort settings changed");
    await expect(grouping).toHaveValue("Group-buy month");
    await userEvent.click(grouping);
    await userEvent.click(canvas.getByRole("option", { name: "None" }));
    await expect(grouping).toHaveValue("None");
    await expect(canvas.getByRole("button", { name: "Newest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Oldest" }));
    await expect(grouping).toHaveValue("None");
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "gb_launch", sortDir: "asc" });
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: "Name" }));
    await expect(grouping).toHaveValue("Profile");
    await userEvent.click(grouping);
    await userEvent.click(canvas.getByRole("option", { name: "Designer" }));
    await expect(grouping).toHaveValue("Designer");
    await userEvent.click(canvas.getByRole("button", { name: "Z-A" }));
    await expect(grouping).toHaveValue("Designer");
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: /^Designer$/ }));
    await expect(grouping).toHaveValue("Designer");
    await expect(canvas.getByRole("button", { name: "A-Z" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "designer", sortDir: "asc" });
    await userEvent.click(canvas.getByRole("button", { name: "Z-A" }));
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "designer", sortDir: "desc" });
  },
});

export const Vendor = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort" }));
    await userEvent.click(await canvas.findByRole("combobox", { name: "Sort by" }));
    await userEvent.click(canvas.getByRole("option", { name: "Vendor" }));
    const grouping = canvas.getByRole("combobox", { name: "Group by" });
    await expect(grouping).toHaveValue("Vendor");
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "vendor", sortDir: "asc" });
    await userEvent.click(canvas.getByRole("button", { name: "Z-A" }));
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "vendor", sortDir: "desc" });
    await userEvent.click(grouping);
    await userEvent.click(canvas.getByRole("option", { name: "None" }));
    await userEvent.click(canvas.getByRole("button", { name: "A-Z" }));
    await expect(grouping).toHaveValue("None");
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "vendor", sortDir: "asc" });
  },
});
