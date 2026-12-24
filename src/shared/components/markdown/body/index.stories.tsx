import preview from "#storybook/preview";

import { MarkdownBody } from ".";

const meta = preview.meta({
  title: "Components/Markdown/Body",
  component: MarkdownBody,
  args: {
    children: (
      <>
        <h2>In the box</h2>
        <p>
          A soft pastel keyset with <em>plenty of personality</em>.
        </p>
        <ul>
          <li>Base kit</li>
          <li>Novelties</li>
        </ul>
      </>
    ),
  },
  argTypes: { children: { control: false } },
});

export const Default = meta.story({});
