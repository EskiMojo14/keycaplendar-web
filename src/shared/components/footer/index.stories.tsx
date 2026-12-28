import preview from "#storybook/preview";

import { Footer } from ".";

const meta = preview.meta({
  title: "Components/Footer",
  component: Footer,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The site footer, with a wavy divider above an introduction, columns of links, and the legal pages. Its layout follows its own width, so it also fits panes. From 905px, pages with a scrolling pane show it at the end of the pane instead.",
      },
    },
  },
});

export const Default = meta.story({});

/** The introduction moves above the link columns, which stay side by side. */
export const Narrow = meta.story({
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 360, maxInlineSize: "100%" }}>
        <Story />
      </div>
    ),
  ],
});
