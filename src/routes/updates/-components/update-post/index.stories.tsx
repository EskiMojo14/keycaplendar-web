import preview from "#storybook/preview";

import { UpdatePost } from ".";

import "./index.css";

const meta = preview.meta({
  title: "Features/Updates/Post",
  component: UpdatePost,
  args: {
    update: {
      slug: "sorting-and-grouping",
      title: "Sort and group your sets",
      date: "2026-09-18",
      author: { avatar: "/eskimojo.jpeg", username: "eskimojo" },
      image: { icon: "sort", shape: "Puffy", colour: "tertiary" },
    },
    children: (
      <>
        <p>
          Explore, Search, and My Sets now share the same <strong>sorting controls</strong>.
        </p>
        <h2>Grouping</h2>
        <p>Groups follow the sort order by default, or you can choose your own:</p>
        <ul>
          <li>Month</li>
          <li>Designer</li>
          <li>Profile</li>
        </ul>
        <blockquote>
          <p>Sets by several designers appear in each designer's group.</p>
        </blockquote>
      </>
    ),
  },
  argTypes: { children: { control: false } },
  parameters: { layout: "padded" },
});

export const Default = meta.story({});

/** Fixed colours stay the same in light and dark themes. */
export const FixedColour = meta.story({
  args: {
    update: {
      slug: "sorting-and-grouping",
      title: "Sort and group your sets",
      date: "2026-09-18",
      author: { avatar: "/eskimojo.jpeg", username: "eskimojo" },
      image: { icon: "sort", shape: "Puffy", colour: "tertiary-fixed" },
    },
  },
});

export const Image = meta.story({
  args: {
    update: {
      slug: "sorting-and-grouping",
      title: "Sort and group your sets",
      date: "2026-09-18",
      author: { avatar: "/eskimojo.jpeg", username: "eskimojo" },
      image: { url: "/peach.svg", alt: "A peach with two green leaves" },
    },
  },
});
