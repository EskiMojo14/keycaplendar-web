import preview from "#storybook/preview";

import { Footer } from ".";

const meta = preview.meta({
  title: "Components/Footer",
  component: Footer,
  parameters: {
    docs: {
      description: {
        component:
          "The site footer, with a compact link to the project on GitHub. From 905px it stays in view below a page's scrolling pane.",
      },
    },
  },
});

export const Default = meta.story({});
