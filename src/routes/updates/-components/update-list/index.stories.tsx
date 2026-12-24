import preview from "#storybook/preview";

import { UpdateList } from ".";

import "./index.css";

const meta = preview.meta({
  title: "Features/Updates/List",
  component: UpdateList,
  args: {
    updates: [
      {
        slug: "vendor-statistics",
        title: "See which vendors list the most sets",
        summary: "Statistics now has a Vendors tab, with regional and yearly breakdowns.",
        date: "2026-11-02",
      },
      {
        slug: "sorting-and-grouping",
        title: "Sort and group your sets",
        summary:
          "Put the sets you care about first. Sort by date, designer, or profile, and group the results to match, in Explore, Search, and My Sets.",
        date: "2026-09-18",
      },
    ],
  },
  parameters: { layout: "padded" },
});

export const Default = meta.story({});

export const Empty = meta.story({ args: { updates: [] } });
