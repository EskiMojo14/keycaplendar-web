// @ts-check

import { defineRule } from "vite-plus/lint/plugins";

import { normalizedFilename, propertyName } from "./helpers.js";

const browserTestFilename = /\.(?:browser|e2e)\.test\.[jt]sx?$/;

export default defineRule({
  meta: {
    messages: {
      assertBehavior: "Assert user-visible behavior rather than CSS classes or computed styles.",
    },
  },
  create(context) {
    if (!browserTestFilename.test(normalizedFilename(context.filename))) {
      return {};
    }

    return {
      CallExpression(node) {
        if (node.callee.type !== "MemberExpression") {
          return;
        }

        const matcher = propertyName(node.callee);
        if (matcher === "toHaveClass" || matcher === "toHaveStyle") {
          context.report({ node: node.callee, messageId: "assertBehavior" });
        }
      },
    };
  },
});
