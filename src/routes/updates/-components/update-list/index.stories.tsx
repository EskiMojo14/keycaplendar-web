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
        author: { avatar: "/eskimojo.jpeg", username: "eskimojo" },
        image: { icon: "storefront", shape: "Bun", colour: "primary" },
      },
      {
        slug: "image-palettes",
        title: "Colours to match every set",
        summary: "Each set's page now takes its colours from the set's own image.",
        date: "2026-10-12",
        author: { avatar: "/eskimojo.jpeg", username: "eskimojo" },
        image: { url: "/peach.svg", alt: "A peach with two green leaves" },
      },
      {
        slug: "sorting-and-grouping",
        title: "Sort and group your sets",
        summary: "Put the sets you care about first in Explore, Search, and My Sets.",
        date: "2026-09-18",
        author: { avatar: "/eskimojo.jpeg", username: "eskimojo" },
        image: { icon: "sort", shape: "Puffy", colour: "tertiary" },
      },
    ],
  },
  parameters: { layout: "padded" },
});

export const Default = meta.story({});

export const Empty = meta.story({ args: { updates: [] } });
