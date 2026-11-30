// @ts-check

import { defineRule } from "vite-plus/lint/plugins";

import {
  isProjectSource,
  isRuntimeEnvironmentAccess,
  isTestOrStory,
  normalizedFilename,
} from "./helpers.js";

export default defineRule({
  meta: {
    messages: {
      useValidatedEnv:
        "Read runtime environment variables through the validated exports in env.ts.",
    },
  },
  create(context) {
    const filename = normalizedFilename(context.filename);
    if (
      !isProjectSource(filename) ||
      isTestOrStory(filename) ||
      filename.endsWith("/src/shared/lib/env.ts")
    ) {
      return {};
    }

    return {
      MemberExpression(node) {
        if (isRuntimeEnvironmentAccess(node)) {
          context.report({ node, messageId: "useValidatedEnv" });
        }
      },
    };
  },
});
