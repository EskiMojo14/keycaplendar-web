import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { MarkdownPreview } from "./index";

const meta = preview.meta({
  title: "Components/Markdown/Preview",
  component: MarkdownPreview,
  args: {
    value: `# A little colour for your desk

Meet **Peach**, a soft pastel keyset with the \`#peach\` accent and *plenty of personality*.

## In the box

- Base kit
- Novelties
- A splash of ~~beige~~ grey

> Make yourself at home.

| Kit | Colour |
| --- | --- |
| Base | Peach |
| Accents | Cream |

- [x] Choose your colours
- [ ] Find your favourite board

Read the [Markdown guide](https://www.markdownguide.org/).

\`\`\`css
.keycap { color: peachpuff; }
\`\`\`
`,
  },
  parameters: {
    a11y: { test: "error" },
    controls: { include: ["value"] },
  },
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { name: "A little colour for your desk", level: 1 }),
    ).toBeVisible();
    await expect(canvas.getByRole("cell", { name: "Peach" })).toBeVisible();
    await expect(canvas.getByRole("checkbox", { checked: true })).toBeDisabled();
    await expect(canvas.getByRole("link", { name: "Markdown guide" })).toHaveAttribute(
      "href",
      "https://www.markdownguide.org/",
    );
  },
});

export const Empty = meta.story({
  args: { value: "" },
});

export const Narrow = meta.story({
  args: {
    value: `## A longer description

A colourway with a rather long name: PeachAndCreamWithASplashOfGreyAndPlentyOfPersonality.

| Kit | Included colours | Notes |
| --- | --- | --- |
| Base | Peach, cream and grey | A little something for every board |

\`\`\`css
.keycap { color: peachpuff; background-color: papayawhip; border-color: lightgrey; }
\`\`\`
`,
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 280, maxInlineSize: "100%" }}>
        <Story />
      </div>
    ),
  ],
});
