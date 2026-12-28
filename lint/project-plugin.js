// @ts-check

import { definePlugin } from "vite-plus/lint/plugins";

import noBrowserStyleAssertions from "./rules/no-browser-style-assertions.js";
import noDirectRuntimeEnv from "./rules/no-direct-runtime-env.js";
import noHardcodedUiCopy from "./rules/no-hardcoded-ui-copy.js";
import preferDirectoryImports from "./rules/prefer-directory-imports.js";
import preferNodeNamespaceImports from "./rules/prefer-node-namespace-imports.js";
import preferPromiseAllKeyed from "./rules/prefer-promise-all-keyed.js";
import preferPromiseWithResolvers from "./rules/prefer-promise-with-resolvers.js";
import preferRadEventListeners from "./rules/prefer-rad-event-listeners.js";
import preferSharedIntl from "./rules/prefer-shared-intl.js";

export default definePlugin({
  meta: { name: "project" },
  rules: {
    "no-browser-style-assertions": noBrowserStyleAssertions,
    "no-direct-runtime-env": noDirectRuntimeEnv,
    "no-hardcoded-ui-copy": noHardcodedUiCopy,
    "prefer-directory-imports": preferDirectoryImports,
    "prefer-node-namespace-imports": preferNodeNamespaceImports,
    "prefer-promise-all-keyed": preferPromiseAllKeyed,
    "prefer-promise-with-resolvers": preferPromiseWithResolvers,
    "prefer-rad-event-listeners": preferRadEventListeners,
    "prefer-shared-intl": preferSharedIntl,
  },
});
