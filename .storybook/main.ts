import { defineMain } from "@storybook/tanstack-react/node";
import remarkGfm from "remark-gfm";

import { cssConfig } from "../config/css.config.ts";

export default defineMain({
  stories: ["../src/**/*.mdx", "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"],
  addons: [
    "@storybook/addon-vitest",
    "@storybook/addon-a11y",
    {
      name: "@storybook/addon-docs",
      // MDX 3 needs GFM for Markdown tables.
      options: { mdxPluginOptions: { mdxCompileOptions: { remarkPlugins: [remarkGfm] } } },
    },
    "@storybook/addon-mcp",
  ],
  framework: "@storybook/tanstack-react",
  viteFinal: (viteConfig) => ({
    ...viteConfig,
    css: { ...viteConfig.css, ...cssConfig },
  }),
});
