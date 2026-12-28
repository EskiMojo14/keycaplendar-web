import { MarkdownBody } from "#/shared/components/markdown/body";
import preview from "#storybook/preview";

import { ReadingPane } from ".";

import "./index.css";

const meta = preview.meta({
  title: "Components/Pane/Reading",
  component: ReadingPane,
  args: {
    children: (
      <MarkdownBody>
        <h2>Sort and group your sets</h2>
        <p>Explore, Search, and My Sets now share the same sorting controls.</p>
      </MarkdownBody>
    ),
  },
  argTypes: { children: { control: false } },
  parameters: { layout: "padded" },
});

export const Default = meta.story({});
