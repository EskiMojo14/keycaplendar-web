import { defineMain } from "@storybook/tanstack-react/node";

import { cssConfig } from "../config/css.config.ts";

export default defineMain({
  stories: ["../src/**/*.mdx", "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"],
  addons: [
    "@storybook/addon-vitest",
    "@storybook/addon-a11y",
    "@storybook/addon-docs",
    "@storybook/addon-mcp",
  ],
  framework: "@storybook/tanstack-react",
  viteFinal: (viteConfig) => ({
    ...viteConfig,
    css: { ...viteConfig.css, ...cssConfig },
  }),
});
