import { useState } from "react";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import {
  ExploreFilterDrawer,
  ExploreFiltersAction,
} from "#/routes/(keysets)/(explore)/-components/explore-filter-drawer";
import { exploreSortDefaults } from "#/routes/(keysets)/(explore)/-constants";
import { defaultKeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { TopAppBar } from "#/shared/components/top-app-bar";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";

import { ExploreContent } from ".";

import "./index.css";
import "#/routes/(keysets)/(explore)/-components/explore-filter-drawer/index.css";

type ExploreStoryProps = ComponentProps<typeof ExploreContent>;

function ExploreStory(args: ExploreStoryProps) {
  const [selection, setSelection] = useState({
    sortBy: args.sortBy,
    sortDir: args.sortDir,
    groupBy: args.groupBy,
  });
  const defaults = exploreSortDefaults[args.tab];
  const modified =
    selection.sortBy !== defaults.sortBy ||
    selection.sortDir !== defaults.sortDir ||
    selection.groupBy !== defaultKeysetGrouping(defaults.sortBy);
  return (
    <>
      <TopAppBar title="KeycapLendar" actions={<ExploreFiltersAction modified={modified} />} />
      <ExploreContent
        {...args}
        {...selection}
        modified={modified}
        onSortChange={(next) => {
          setSelection((previous) => ({
            ...next,
            groupBy:
              previous.sortBy === next.sortBy
                ? previous.groupBy
                : defaultKeysetGrouping(next.sortBy),
          }));
          args.onSortChange(next);
        }}
        onGroupByChange={(groupBy) => {
          setSelection((previous) => ({ ...previous, groupBy }));
          args.onGroupByChange(groupBy);
        }}
        onResetSort={() => {
          setSelection({ ...defaults, groupBy: defaultKeysetGrouping(defaults.sortBy) });
          args.onResetSort();
        }}
      />
    </>
  );
}

const meta = preview.meta({
  title: "Features/Explore",
  component: ExploreContent,
  subcomponents: { ExploreFilterDrawer, ExploreFiltersAction },
  args: {
    tab: "calendar",
    ...exploreSortDefaults.calendar,
    groupBy: "gb_launch",
    modified: false,
    onSortChange: fn(),
    onGroupByChange: fn(),
    onResetSort: fn(),
  },
  render: (args) => <ExploreStory {...args} />,
  parameters: {
    layout: "fullscreen",
    controls: { include: ["tab"] },
  },
  decorators: [
    (Story) => {
      const [store] = useState(makeStore);
      return (
        <Provider store={store}>
          <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
            <Story />
          </div>
        </Provider>
      );
    },
  ],
});

export const Filters = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const filter = canvas.getByRole("button", { name: "Sort and filter" });
    await expect(filter).not.toHaveAccessibleDescription();
    await userEvent.click(filter);
    await waitFor(() =>
      expect(canvas.getByRole("dialog", { name: "Sort and filter" })).toBeVisible(),
    );
    await expect(canvas.getByRole("heading", { name: /^Sort$/ })).toBeVisible();
    const sort = canvas.getByRole("combobox", { name: "Sort by" });
    const grouping = canvas.getByRole("combobox", { name: "Group by" });
    const reset = canvas.getByRole("button", { name: /^Reset$/ });
    await expect(reset).toBeDisabled();
    await expect(sort).toHaveValue("Group-buy launch");
    await expect(grouping).toHaveValue("Group-buy month");
    await expect(canvas.getByRole("button", { name: "Oldest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(sort);
    await userEvent.click(canvas.getByRole("option", { name: /^Designer$/ }));
    await expect(sort).toHaveValue("Designer");
    await expect(grouping).toHaveValue("Designer");
    await expect(args.onSortChange).toHaveBeenLastCalledWith({
      sortBy: "designer",
      sortDir: "asc",
    });
    await expect(filter).toHaveAccessibleDescription("Sort settings changed");
    await expect(reset).toBeEnabled();
    await userEvent.click(grouping);
    await userEvent.click(canvas.getByRole("option", { name: /^None$/ }));
    await expect(grouping).toHaveValue("None");
    await expect(args.onGroupByChange).toHaveBeenLastCalledWith("none");
    await userEvent.click(canvas.getByRole("button", { name: "Z-A" }));
    await expect(grouping).toHaveValue("None");
    await expect(args.onSortChange).toHaveBeenLastCalledWith({
      sortBy: "designer",
      sortDir: "desc",
    });
    await userEvent.click(reset);
    await expect(sort).toHaveValue("Group-buy launch");
    await expect(grouping).toHaveValue("Group-buy month");
    await expect(canvas.getByRole("button", { name: "Oldest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(args.onResetSort).toHaveBeenCalledOnce();
    await expect(filter).not.toHaveAccessibleDescription();
    await expect(reset).toBeDisabled();
    await expect(canvas.getByRole("heading", { name: "Filters" })).toBeVisible();
    await expect(canvas.getByText("Filters are coming soon.")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Sort and filter" })).not.toBeInTheDocument(),
    );
  },
});

export const DateSort = meta.story({
  args: { sortBy: "gb_launch", sortDir: "desc", groupBy: "none" },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await expect(canvas.getByRole("combobox", { name: "Sort by" })).toHaveValue("Group-buy launch");
    await expect(canvas.getByRole("combobox", { name: "Group by" })).toHaveValue("None");
    await expect(canvas.getByRole("button", { name: "Newest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Oldest" }));
    await expect(args.onSortChange).toHaveBeenLastCalledWith({
      sortBy: "gb_launch",
      sortDir: "asc",
    });
  },
});

export const InterestChecks = meta.story({
  args: { tab: "ic", ...exploreSortDefaults.ic, groupBy: "ic_date" },
});

export const Previous = meta.story({
  args: { tab: "previous", ...exploreSortDefaults.previous, groupBy: "gb_launch" },
});

export const Archive = meta.story({
  args: { tab: "archive", ...exploreSortDefaults.archive, groupBy: "profile" },
});
