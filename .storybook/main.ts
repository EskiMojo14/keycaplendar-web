import { defineMain } from "@storybook/tanstack-react/node";
import remarkGfm from "remark-gfm";

export default defineMain({
  // Updates and legal pages are MDX too, but they are pages of the application rather than docs.
  stories: ["../src/shared/**/*.mdx", "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"],
  addons: [
    "@storybook/addon-vitest",
    "@storybook/addon-a11y",
    {
      name: "@storybook/addon-docs",
      // MDX 3 needs GFM for Markdown tables.
      options: { mdxPluginOptions: { mdxCompileOptions: { remarkPlugins: [remarkGfm] } } },
    },
    "@storybook/addon-mcp",
    "msw-storybook-addon",
  ],
  framework: "@storybook/tanstack-react",
  storySorts: [{ method: "alphabetical", order: ["Foundations", "Components"] }],
});
