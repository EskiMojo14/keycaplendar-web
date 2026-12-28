import preview from "#storybook/preview";

import { Footer } from ".";

const meta = preview.meta({
  title: "Components/Footer",
  component: Footer,
  parameters: {
    docs: {
      description: {
        component:
          "The site footer, with a wavy divider above a compact link to the project on GitHub. From 905px, pages with a scrolling pane show it at the end of the pane instead.",
      },
    },
  },
});

export const Default = meta.story({});
