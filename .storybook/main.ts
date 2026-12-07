import { defineMain } from "@storybook/tanstack-react/node";
import remarkGfm from "remark-gfm";

// Storybook loads its configuration with Node's native TypeScript support.
// oxlint-disable-next-line project/prefer-directory-imports
import { paletteStylesheetPlugin } from "./palette-plugin.ts";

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
  storySorts: [{ method: "alphabetical", order: ["Foundations", "Components"] }],
  viteFinal(config) {
    config.plugins ??= [];
    config.plugins.push(paletteStylesheetPlugin());
    return config;
  },
});
