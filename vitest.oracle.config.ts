import { defineConfig } from "vite-plus";

import config, { nodeTestConfig } from "./vite.config";

export default defineConfig((env) => ({
  ...config(env),
  test: {
    ...nodeTestConfig,
    include: ["test/oracles/**/*.oracle.node.test.ts"],
  },
}));
