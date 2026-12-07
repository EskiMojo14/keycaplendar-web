import { defineConfig } from "vite-plus";

import config, { nodeTestConfig } from "./vite.config";

export default defineConfig({
  ...config,
  test: {
    ...nodeTestConfig,
    include: ["test/oracles/**/*.oracle.node.test.ts"],
  },
});
