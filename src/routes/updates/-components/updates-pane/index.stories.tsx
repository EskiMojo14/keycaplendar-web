import { UpdatePost } from "#/routes/updates/-components/update-post";
import preview from "#storybook/preview";

import { UpdatesPane } from ".";

import "#/routes/updates/-components/update-post/index.css";
import "./index.css";

const meta = preview.meta({
  title: "Features/Updates/Pane",
  component: UpdatesPane,
  args: {
    children: (
      <UpdatePost
        update={{
          slug: "sorting-and-grouping",
          title: "Sort and group your sets",
          date: "2026-09-18",
          author: { avatar: "/eskimojo.jpeg", username: "eskimojo" },
          icon: "sort",
          shape: "Puffy",
          colour: "tertiary",
        }}
      >
        <p>Explore, Search, and My Sets now share the same sorting controls.</p>
      </UpdatePost>
    ),
  },
  argTypes: { children: { control: false } },
  parameters: { layout: "padded" },
});

export const Default = meta.story({});
