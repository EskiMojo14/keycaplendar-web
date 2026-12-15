// @ts-check

import { defineRule } from "vite-plus/lint/plugins";

export default defineRule({
  meta: {
    messages: {
      useNamespace: "Import Node.js modules as namespaces.",
    },
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        if (typeof node.source.value !== "string" || !node.source.value.startsWith("node:")) {
          return;
        }

        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportNamespaceSpecifier") {
            context.report({ node: specifier, messageId: "useNamespace" });
          }
        }
      },
    };
  },
});
