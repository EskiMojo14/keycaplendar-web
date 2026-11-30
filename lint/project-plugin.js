// @ts-check

import { definePlugin } from "vite-plus/lint/plugins";

import noBrowserStyleAssertions from "./rules/no-browser-style-assertions.js";
import noDirectRuntimeEnv from "./rules/no-direct-runtime-env.js";
import noHardcodedUiCopy from "./rules/no-hardcoded-ui-copy.js";

export default definePlugin({
  meta: { name: "project" },
  rules: {
    "no-browser-style-assertions": noBrowserStyleAssertions,
    "no-direct-runtime-env": noDirectRuntimeEnv,
    "no-hardcoded-ui-copy": noHardcodedUiCopy,
  },
});
